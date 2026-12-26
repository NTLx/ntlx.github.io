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
    return { id, stdout, stderr, childCode: null, childSignal: null, timedOut: false, errorCode: spawnErr.code ?? "SPAWN_ERROR", groupExited: null };
  }
  const pgid = child.pid;
  const startMs = Date.now();
  const result = await new Promise((resolvePromise) => {
    let leaderExited = false, leaderCode = null, leaderSignal = null, leaderSettledAt = null;
    let timedOut = false, timer = null, graceTimer = null, killLoop = null, hardCeiling = null;
    let finished = false;
    const cleanupTimers = () => { for (const t of [timer, graceTimer, killLoop, hardCeiling]) if (t) { clearTimeout(t); clearInterval(t); } };
    const tryFinish = () => {
      if (finished) return;
      // Finish ONLY when BOTH direct child has exited AND process group is confirmed gone (or unverifiable on win32).
      const groupGone = process.platform === "win32" ? true : !groupAlive(pgid);
      if (leaderExited && groupGone) {
        finished = true;
        cleanupTimers();
        resolvePromise({ childCode: leaderCode, childSignal: leaderSignal, timedOut, childExitMs: leaderSettledAt - startMs });
      }
    };
    child.once("exit", (code, signal) => {
      leaderExited = true; leaderCode = code; leaderSignal = signal; leaderSettledAt = Date.now();
      // Never clear graceTimer here: orphan grandchildren may still need SIGKILL after leader exit.
      if (!timedOut && timer) { clearTimeout(timer); timer = null; }
      tryFinish();
    });
    child.once("error", (e) => {
      leaderExited = true; leaderCode = null; leaderSignal = null; leaderSettledAt = Date.now();
      if (!timer && !graceTimer) { finished = true; cleanupTimers(); resolvePromise({ childCode: null, childSignal: null, timedOut, errorCode: e.code }); }
      tryFinish();
    });
    if (timeoutMs) {
      timer = setTimeout(() => {
        timedOut = true;
        signalGroup(pgid, "SIGTERM");
        graceTimer = setTimeout(() => {
          signalGroup(pgid, "SIGKILL");
          killLoop = setInterval(() => {
            if (!groupAlive(pgid)) { tryFinish(); return; }
            signalGroup(pgid, "SIGKILL");
          }, 100);
          // Hard ceiling: if direct child still hasn't exited after repeated SIGKILL, report what is known.
          hardCeiling = setTimeout(() => {
            finished = true;
            cleanupTimers();
            resolvePromise({ childCode: leaderCode, childSignal: leaderSignal, timedOut, childExitMs: leaderSettledAt ? leaderSettledAt - startMs : null });
          }, 1500);
        }, 600);
      }, timeoutMs);
    }
  });
  let groupGone = process.platform === "win32" ? null : !groupAlive(pgid);
  const groupDeadline = Date.now() + 800;
  while (groupGone === false && Date.now() < groupDeadline) {
    await new Promise((r) => setTimeout(r, 50));
    groupGone = !groupAlive(pgid);
  }
  return {
    id, stdout, stderr,
    childCode: result.childCode, childSignal: result.childSignal,
    timedOut: result.timedOut,
    errorCode: result.errorCode,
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
  if(!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug??"")||separator!=="--"||!command)
    throw Error("usage: native-command.mjs [--timeout-ms N] <date-slug> -- <native executable> [args...]");
  const base=realpathSync(postDir(slug)),dir=resolve(base,".native-logs");
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(realpathSync(dir)!==dir)throw Error("unsafe native log directory");
  const r = await runBounded(base, dir, command, args, timeoutMs);
  const ok = r.childCode === 0 && !r.childSignal && !r.errorCode && !r.timedOut;
  const exitCodeOut = r.childCode ?? null;
  const processExitCode = ok ? 0 : (r.timedOut ? 2 : (exitCodeOut !== null && exitCodeOut > 0 && exitCodeOut <= 125 ? exitCodeOut : 2));
  console.log(JSON.stringify({
    status: ok ? "success" : (r.timedOut ? "timeout" : "failure"),
    log_id: r.id, command: String(command),
    // exit_code and signal report the DIRECT CHILD's real exit status even if a timeout occurred:
    exit_code: exitCodeOut, signal: r.childSignal ?? null,
    timed_out: Boolean(r.timedOut), elapsed_ms: r.elapsedMs,
    task_handle:{
      log_id: r.id,
      direct_child_exit_code: exitCodeOut,
      direct_child_signal: r.childSignal ?? null,
      process_group_exited: r.groupExited,
      all_descendants_verified_gone: r.groupExited,
      note: r.groupExited === true
        ? "Direct child exit reported separately from process-group liveness; OS confirmed no group members remain."
        : r.groupExited === false
          ? "Direct child exited, but descendants in the process group were still alive — inspect/cancel by known handle; do NOT assume background grandchildren stopped."
          : "Platform does not support POSIX process-group verification — descendant exit is UNKNOWN.",
    },
    ...(r.errorCode?{error_code:r.errorCode}:{}),
    stdout_file:r.stdout,stderr_file:r.stderr,stdout_bytes:statSync(r.stdout).size,stderr_bytes:statSync(r.stderr).size,
    instruction:"Inspect only required native result fields or relevant failure lines. Exit success is not artifact validation or proof of remote delivery.",
  }));
  process.exitCode = processExitCode;
}
if(import.meta.main){main(process.argv.slice(2)).catch(error=>{console.error("native-command: "+error.message);process.exitCode=2;});}
