#!/usr/bin/env bun
/** Capture a native Specialist CLI's noisy output without rewriting its workflow.
 * Caller remains responsible for interpreting native structured output and side effects.
 */
import { mkdirSync, realpathSync, openSync, closeSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { postDir, assertProjectCwd } from "./path-resolver.mjs";

function main([slug,separator,command,...args]){
  assertProjectCwd();
  if(!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug??"")||separator!=="--"||!command)
    throw Error("usage: native-command.mjs <date-slug> -- <native executable> [args...]");
  const base=realpathSync(postDir(slug)),dir=resolve(base,".native-logs");
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(realpathSync(dir)!==dir)throw Error("unsafe native log directory");
  const id=randomUUID(),stdout=resolve(dir,id+".stdout"),stderr=resolve(dir,id+".stderr");
  const out=openSync(stdout,"wx",0o600);
  let err,result;
  try{
    err=openSync(stderr,"wx",0o600);
    result=spawnSync(command,args,{cwd:process.cwd(),stdio:["ignore",out,err],shell:false});
  }finally{closeSync(out);if(err!==undefined)closeSync(err);}
  const ok=result.status===0&&!result.error&&!result.signal;
  console.log(JSON.stringify({status:ok?"success":"failure",exit_code:result.status,signal:result.signal??null,
    ...(result.error?{error_code:result.error.code??"SPAWN_ERROR"}:{}),
    stdout_file:stdout,stderr_file:stderr,stdout_bytes:statSync(stdout).size,stderr_bytes:statSync(stderr).size,
    instruction:"Inspect only required native result fields or relevant failure lines. Exit success is not artifact validation or proof of remote delivery."}));
  process.exitCode=ok?0:(result.status>0&&result.status<=125?result.status:2);
}
try{main(process.argv.slice(2));}catch(error){console.error("native-command: "+error.message);process.exitCode=2;}
