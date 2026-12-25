#!/usr/bin/env bun
/** Capture a native Specialist CLI's noisy output without rewriting its workflow.
 * Caller remains responsible for interpreting native structured output and side effects.
 */
import { mkdirSync, realpathSync, openSync, closeSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { postDir, assertProjectCwd } from "./path-resolver.mjs";

/**
 * Decide which owned background tasks may be reclaimed at a run boundary. Pure function.
 * Tasks with external writes or unknown outcome are NEVER cancelled automatically; foreign tasks
 * are never touched. Never kills by process name.
 */
export function planOwnedTaskReclamation(tasks, { boundary = "end-of-run" } = {}) {
  const plan = { cancel: [], keep: [], reconcile_before_action: [] };
  for (const t of tasks ?? []) {
    if (!t || t.owned_by_this_run !== true) { plan.keep.push({ task_id: t?.task_id ?? null, reason: "foreign or unowned task — never touch" }); continue; }
    if (t.external_write === true || t.outcome_unknown === true) { plan.reconcile_before_action.push({ task_id: t?.task_id ?? null, reason: "external write or unknown outcome — verify result first, never interrupt blindly" }); continue; }
    if (t.status === "completed" || t.status === "exited") { plan.keep.push({ task_id: t?.task_id ?? null, reason: "already exited" }); continue; }
    if (t.obsoleted === true || boundary === "context-handoff") plan.cancel.push({ task_id: t?.task_id ?? null, action: t.can_cancel === false ? "cannot-cancel-record-remaining-state" : "cancel-via-native-task-handle" });
    else plan.keep.push({ task_id: t?.task_id ?? null, reason: "still needed at current boundary" });
  }
  return plan;
}

function main(argv){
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
  const id=randomUUID(),stdout=resolve(dir,id+".stdout"),stderr=resolve(dir,id+".stderr");
  const out=openSync(stdout,"wx",0o600);
  let err,result;
  try{
    err=openSync(stderr,"wx",0o600);
    result=spawnSync(command,args,{cwd:process.cwd(),stdio:["ignore",out,err],shell:false,...(timeoutMs?{timeout:timeoutMs,killSignal:"SIGTERM"}:{})});
  }finally{closeSync(out);if(err!==undefined)closeSync(err);}
  const timedOut=Boolean(result.error?.code==="ETIMEDOUT");
  const ok=result.status===0&&!result.error&&!result.signal;
  console.log(JSON.stringify({status:ok?"success":(timedOut?"timeout":"failure"),log_id:id,command:String(command),exit_code:result.status,signal:result.signal??null,
    timed_out:timedOut,task_handle:{log_id:id,pid_child_reaped:result.status!==null||result.signal!==null,note:"Synchronous wrapper: child process completed or was terminated by timeout before return; no persistent background task left running."},
    ...(result.error?{error_code:result.error.code??"SPAWN_ERROR"}:{}),
    stdout_file:stdout,stderr_file:stderr,stdout_bytes:statSync(stdout).size,stderr_bytes:statSync(stderr).size,
    instruction:"Inspect only required native result fields or relevant failure lines. Exit success is not artifact validation or proof of remote delivery."}));
  process.exitCode=ok?0:(result.status>0&&result.status<=125?result.status:2);
}
if(import.meta.main){try{main(process.argv.slice(2));}catch(error){console.error("native-command: "+error.message);process.exitCode=2;}}
