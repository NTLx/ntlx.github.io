#!/usr/bin/env bun
/** Capture a native Specialist CLI's noisy output without rewriting its workflow.
 * Caller remains responsible for interpreting native structured output and side effects.
 */
import { mkdirSync, realpathSync, openSync, closeSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { postDir, assertProjectCwd } from "./path-resolver.mjs";

/**
 * Decide which owned background tasks may be reclaimed at a run boundary. Pure function.
 * Tasks with external writes or unknown outcome are NEVER cancelled automatically; foreign tasks
 * are never touched. Never kills by process name.
 */
export function planOwnedTaskReclamation(tasks, _options = {}) {
  const plan = { cancel: [], keep: [], reconcile_before_action: [] };
  for (const t of tasks ?? []) {
    if (!t || t.owned_by_this_run !== true) { plan.keep.push({ task_id: t?.task_id ?? null, reason: "foreign or unowned task — never touch" }); continue; }
    if (t.external_write === true || t.outcome_unknown === true) { plan.reconcile_before_action.push({ task_id: t?.task_id ?? null, reason: "external write or unknown outcome — verify result first, never interrupt blindly" }); continue; }
    if (t.status === "completed" || t.status === "exited") { plan.keep.push({ task_id: t?.task_id ?? null, reason: "already exited" }); continue; }
    // Only explicitly obsoleted tasks that can be cancelled safely enter the cancel plan.
    // Context handoff triggers an inventory check, NEVER automatic cancellation of still-needed work.
    if (t.obsoleted === true) {
      plan.cancel.push({ task_id: t?.task_id ?? null, action: t.can_cancel === false ? "cannot-cancel-record-remaining-state" : "cancel-via-native-task-handle" });
    } else {
      plan.keep.push({ task_id: t?.task_id ?? null, reason: t.obsoleted === undefined ? "obsolescence undeclared — keep task handle" : "task not marked obsolete (still needed / handed over)" });
    }
  }
  return plan;
}

function groupAlive(pgid) {
  try { process.kill(-pgid, 0); return true; } catch (e) { return e?.code === "EPERM"; }
}
function signalGroup(pgid, sig) {
  try { process.kill(-pgid, sig); return true; } catch { try { process.kill(pgid, sig); return true; } catch { return false; } }
}

async function runBounded(base, dir, command, args, timeoutMs) {
  const id = randomUUID(), stdout = resolve(dir, id + ".stdout"), stderr = resolve(dir, id + ".stderr");
  const out = openSync(stdout, "wx", 0o600);
  let errFd, child, spawnErr = null;
  try {
    errFd = openSync(stderr, "wx", 0o600);
    // detached: true on POSIX makes child a process-group leader so we can terminate its whole tree.
    child = spawn(command, args, {
      cwd: process.cwd(), stdio: ["ignore", out, errFd], shell: false,
      detached: process.platform !== "win32",
    });
  } catch (e) {
    spawnErr = e;
  } finally {
    closeSync(out);
    if (errFd !== undefined) closeSync(errFd);
  }
  if (spawnErr) {
    return { id, stdout, stderr, status: null, signal: null, timedOut: false, errorCode: spawnErr.code ?? "SPAWN_ERROR", groupExited: null, directExited: false };
  }
  const pgid = child.pid;
  const startMs = Date.now();
  const exited = await new Promise((resolvePromise) => {
    let timer = null;
    let graceTimer = null;
    let settled = false;
    let timedOut = false;
    child.once("exit", (code, signal) => {
      // Do NOT cancel the group SIGKILL escalation merely because the leader exited:
      // grandchildren that ignored SIGTERM may still be running in this process group.
      if (graceTimer) return;
      if (!timedOut && timer) { clearTimeout(timer); timer = null; }
      if (settled) return;
      settled = true;
      resolvePromise({ code, signal, timedOut });
    });
    child.once("error", (e) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (graceTimer) clearTimeout(graceTimer);
      resolvePromise({ code: null, signal: null, timedOut, errorCode: e.code });
    });
    if (timeoutMs) {
      timer = setTimeout(() => {
        timedOut = true;
        // Stage 1: SIGTERM the process group (grace period up to 600 ms).
        signalGroup(pgid, "SIGTERM");
        graceTimer = setTimeout(() => {
          // Stage 2: SIGKILL any remaining group members until the process group is confirmed gone.
          signalGroup(pgid, "SIGKILL");
          const killLoop = setInterval(() => {
            if (!groupAlive(pgid)) {
              clearInterval(killLoop);
              if (!settled) { settled = true; resolvePromise({ code: null, signal: "SIGKILL", timedOut }); }
              return;
            }
            signalGroup(pgid, "SIGKILL");
          }, 100);
          // Hard ceiling for group confirmation: 1.5s max, then report truthfully via groupExited=false.
          setTimeout(() => {
            clearInterval(killLoop);
            if (!settled) { settled = true; resolvePromise({ code: null, signal: "SIGKILL", timedOut }); }
          }, 1500);
        }, 600);
      }, timeoutMs);
    }
    // Safety: if child ignores SIGKILL or never exits, resolve after a hard ceiling once timed out.
  });
  // After exit/timeout, verify the entire process group is gone (no lingering grandchildren).
  let groupGone = process.platform === "win32" ? null : !groupAlive(pgid);
  const groupDeadline = Date.now() + 1500;
  while (groupGone === false && Date.now() < groupDeadline) {
    await new Promise((r) => setTimeout(r, 50));
    groupGone = !groupAlive(pgid);
  }
  return {
    id, stdout, stderr,
    status: exited.code, signal: exited.signal,
    timedOut: exited.timedOut,
    rawExitCode: exited.code, rawSignal: exited.signal,
    errorCode: exited.errorCode,
    directExited: true,
    groupExited: groupGone,
    elapsedMs: Date.now() - startMs,
  };
}

async function main(argv){
  assertProjectCwd();
  let timeoutMs = null;
  if (argv[0] === "--timeout-ms") {
    timeoutMs = Number(argv[1]);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 3600000) throw Error("--timeout-ms must be integer 1000..3600000");
    argv = argv.slice(2);
  }
  const [slug,separator,command,...args]=argv;
  if(!/^(\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+)$/u.test(slug??"")||separator!=="--"||!command)
    throw Error("usage: native-command.mjs [--timeout-ms N] <date-slug> -- <native executable> [args...]");
  const base=realpathSync(postDir(slug)),dir=resolve(base,".native-logs");
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(realpathSync(dir)!==dir)throw Error("unsafe native log directory");
  const startedAt = Date.now();
  const r = await runBounded(base, dir, command, args, timeoutMs);
  const elapsedMs = Date.now() - startedAt;
  const timedOut = Boolean(r.timedOut);
  const ok = r.rawExitCode === 0 && !r.signal && !r.errorCode && !timedOut;
  const descendantsProven = r.groupExited !== false;
  const okExitCode = timedOut ? 2 : (r.status > 0 && r.status <= 125 ? r.status : (r.status === 0 && !ok ? 2 : (r.status ?? 2)));
  console.log(JSON.stringify({status:ok?"success":(timedOut?"timeout":"failure"),log_id:r.id,command:String(command),
    exit_code:r.status,signal:r.signal??null,
    timed_out:Boolean(timedOut),elapsed_ms:elapsedMs,
    task_handle:{
      log_id:r.id,
      direct_child_exited:r.directExited,
      process_group_exited:r.groupExited, // true = OS confirmed no member of the process group remains; false = still alive; null = platform cannot verify (win32)
      all_descendants_verified_gone:r.groupExited,
      note: r.groupExited === true
        ? "OS confirmed (process group signal 0 check) that no child or grandchild of this command remains running."
        : r.groupExited === false
          ? "DIRECT child exited, but process-group check could not confirm descendants exited within grace period — inspect and cancel by known handle; do NOT assume background grandchildren stopped."
          : "Platform does not support POSIX process-group verification — descendant exit is UNKNOWN.",
    },
    ...(r.errorCode?{error_code:r.errorCode}:{}),
    stdout_file:r.stdout,stderr_file:r.stderr,stdout_bytes:statSync(r.stdout).size,stderr_bytes:statSync(r.stderr).size,
    instruction:"Inspect only required native result fields or relevant failure lines. Exit success is not artifact validation or proof of remote delivery. Only trust descendant cleanup when process_group_exited is true (or all_descendants_verified_gone)."}));
  process.exitCode = ok ? 0 : okExitCode;
}
if(import.meta.main){main(process.argv.slice(2)).catch(error=>{console.error("native-command: "+error.message);process.exitCode=2;});}
