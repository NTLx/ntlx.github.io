#!/usr/bin/env bun
/** Capture a native Specialist CLI's noisy output without rewriting its workflow.
 * Caller remains responsible for interpreting native structured output and side effects.
 */
import { observeGeneration } from "./visual-native.mjs";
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
  let errFd, child, spawnSyncErr = null;
  try {
    errFd = openSync(stderr, "wx", 0o600);
    // Resolve the running Bun binary directly, never a Windows .cmd shim.
    const executable = process.versions.bun && /^(?:bun|bun\.exe|bun\.cmd)$/iu.test(command) ? process.execPath : command;
    child = spawn(executable, args, {
      cwd: process.cwd(), stdio: ["ignore", out, errFd], shell: false,
      detached: process.platform !== "win32",
    });
  } catch (e) { spawnSyncErr = e; }
  finally { closeSync(out); if (errFd !== undefined) closeSync(errFd); }
  if (spawnSyncErr) {
    return { id, stdout, stderr, childCode: null, childSignal: null, timedOut: false, abortedByWrapper: false, errorCode: spawnSyncErr.code ?? "SPAWN_ERROR", groupExited: null, elapsedMs: 0 };
  }
  const pgid = child.pid;
  const startMs = Date.now();
  const result = await new Promise((resolvePromise) => {
    let leaderCode = null, leaderSignal = null, spawnErrorCode = null;
    let timedOut = false, abortedByWrapper = false;
    let graceTimer = null, hardCeiling = null, pollTimer = null, leaderExitedFlag = false;
    let finished = false;
    const cleanupTimers = () => { for (const t of [timeoutTimer, graceTimer, hardCeiling, pollTimer]) if (t) { clearTimeout(t); clearInterval(t); } };
    const finishOnce = (errCode = null) => {
      if (finished) return;
      finished = true;
      cleanupTimers();
      resolvePromise({ childCode: leaderCode, childSignal: leaderSignal, timedOut, abortedByWrapper, errorCode: errCode ?? spawnErrorCode });
    };
    const groupGoneNow = () => process.platform === "win32" || !groupAlive(pgid);

    // Independent timeout deadline — fires AT timeoutMs, NOT on polling cadence. Never cancelled by leader exit
    // while group is still alive on POSIX; on Windows runs until direct child exits.
    const timeoutTimer = timeoutMs ? setTimeout(() => {
      // If group already gone (or win32 leader already exited), do nothing — exit/child handler will finish.
      if (process.platform === "win32" ? leaderExitedFlag : groupGoneNow()) { finishOnce(); return; }
      timedOut = true; abortedByWrapper = true;
      signalGroup(pgid, "SIGTERM");
      graceTimer = setTimeout(() => {
        signalGroup(pgid, "SIGKILL");
        hardCeiling = setTimeout(() => finishOnce(), 1500);
      }, 600);
    }, timeoutMs) : null;

    // Pure liveness poller (never signals): confirms group completion when all members naturally exit.
    pollTimer = setInterval(() => {
      const done = process.platform === "win32" ? leaderExitedFlag : groupGoneNow();
      if (done) finishOnce();
    }, 25);

    child.once("exit", (code, signal) => {
      leaderExitedFlag = true; leaderCode = code; leaderSignal = signal;
      if (process.platform === "win32") { finishOnce(); return; }
      if (groupGoneNow()) finishOnce();
    });
    child.once("error", (err) => {
      spawnErrorCode = err.code ?? "SPAWN_ERROR";
      leaderExitedFlag = true; leaderCode = null; leaderSignal = null;
      finishOnce(spawnErrorCode);
    });
  });

  let groupGone = process.platform === "win32" ? null : !groupAlive(pgid);
  return {
    id, stdout, stderr,
    childCode: result.childCode, childSignal: result.childSignal,
    timedOut: result.timedOut, abortedByWrapper: result.abortedByWrapper,
    errorCode: result.errorCode,
    groupExited: result.errorCode ? null : groupGone,
    elapsedMs: Date.now() - startMs,
  };
}

async function main(argv){
  assertProjectCwd();
  if(argv[1]==="--timeout-ms" && argv[3]==="--")argv=[argv[1],argv[2],argv[0],...argv.slice(3)];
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
  const capture=observeGeneration(base,command,args);
  const r = await runBounded(base, dir, command, args, timeoutMs);
  const ok = r.childCode === 0 && !r.childSignal && !r.errorCode && !r.timedOut && !r.abortedByWrapper;
  const image = ok && capture ? capture(r.stdout) : null;
  const exitCodeOut = r.childCode ?? null;
  const processExitCode = ok ? 0 : (r.timedOut ? 2 : (exitCodeOut !== null && exitCodeOut > 0 && exitCodeOut <= 125 ? exitCodeOut : 2));
  console.log(JSON.stringify({
    status: ok ? "success" : (r.timedOut ? "timeout" : "failure"),
    ...(image ? {image} : {}),
    ...(ok && !statSync(r.stdout).size && !statSync(r.stderr).size ? {
      warning:"Process exited without output. Inspect expected artifacts or reconcile remote effects before any retry."
    }:{}),
    log_id: r.id, command: String(command),
    // exit_code and signal report the DIRECT CHILD's real exit status even if a timeout occurred:
    exit_code: exitCodeOut, signal: r.childSignal ?? null,
    timed_out: Boolean(r.timedOut), aborted_by_wrapper: Boolean(r.abortedByWrapper), elapsed_ms: r.elapsedMs,
    task_handle:{
      log_id: r.id,
      direct_child_exit_code: exitCodeOut,
      direct_child_signal: r.childSignal ?? null,
      process_group_exited: r.groupExited,
      // POSIX process-group disappearance does NOT prove all descendants exited: a child spawned with
      // detached:true creates its own session/process group and survives the original group. We do not
      // independently track every descendant PID, so all_descendants_verified_gone stays unknown (null).
      all_descendants_verified_gone: null,
      note: r.groupExited === true
        ? "Process group is gone (verified via POSIX kill(-pgid, 0)); descendants spawned in detached/new sessions or process groups are NOT tracked, so all_descendants_verified_gone is unknown (null) — never treat process-group exit as proof all descendants exited."
        : r.groupExited === false
          ? "Direct child exited, but descendants in the process group were still alive — inspect/cancel by known handle; do NOT assume background grandchildren stopped."
          : "Platform does not support POSIX process-group verification — descendant exit is UNKNOWN (all_descendants_verified_gone is null).",
    },
    ...(r.errorCode?{error_code:r.errorCode,process_error_code:r.errorCode}:{}),
    stdout_file:r.stdout,stderr_file:r.stderr,stdout_bytes:statSync(r.stdout).size,stderr_bytes:statSync(r.stderr).size,
    instruction:r.timedOut?"Reconcile the actual output, native logs and lock owner before retry. Never delete a shared lock or assume detached children exited.":"Inspect only required native result fields or relevant failure lines. Exit success is not artifact validation or proof of remote delivery.",
  }));
  process.exitCode = processExitCode;
}
if(import.meta.main){main(process.argv.slice(2)).catch(error=>{console.error("native-command: "+error.message);process.exitCode=2;});}
