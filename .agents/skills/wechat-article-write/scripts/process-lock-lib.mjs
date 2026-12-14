/** Cooperative, process-owned file lock. No time-based or PID-only stale reaping.
 * A dead parent may have left a live child; an unknown lock requires operator reconciliation.
 */
import {openSync,closeSync,writeFileSync,readFileSync,unlinkSync,lstatSync} from "node:fs";
import {hostname} from "node:os";
import {randomUUID} from "node:crypto";
import {spawnSync} from "node:child_process";

const held=new Set();
// Keep an owner record if a child is still active or may have been interrupted.
// A child exit code is an ordinary failure; a signal/timeout can leave descendants.
export function lockedSpawnSync(...args){
  const locks=[...held];for(const lock of locks)lock.active++;
  try{
    const result=spawnSync(...args);
    if(result.signal||(result.error&&result.error.code!=="ENOENT"))for(const lock of locks)lock.uncertain=true;
    return result;
  }catch(error){for(const lock of locks)lock.uncertain=true;throw error;}
  finally{for(const lock of locks)lock.active--;}
}

export function describeLock(path) {
  try {
    if(!lstatSync(path).isFile())return "lock is not a regular file";
    const owner=JSON.parse(readFileSync(path,"utf8"));
    if(!Number.isSafeInteger(owner.pid)||owner.pid<=0)return "invalid owner record";
    if(owner.host!==hostname())return "owner host "+(owner.host??"unknown")+", PID "+owner.pid+"; liveness unknown";
    let status="PID exists (may have been reused)";
    try{process.kill(owner.pid,0);}catch(error){
      status=error.code==="ESRCH"?"PID absent; child activity remains unknown":"PID liveness unknown";
    }
    return "host "+owner.host+", PID "+owner.pid+": "+status;
  }catch{return "owner record unavailable or legacy/incomplete";}
}
export function acquireProcessLock(path) {
  const owner={pid:process.pid,host:hostname(),token:randomUUID()};
  let fd;
  try{fd=openSync(path,"wx",0o600);}catch(error){
    if(error.code==="EEXIST")throw Error("lock exists: "+path+" ("+describeLock(path)+"); reconcile processes and side effects before removing a stale lock");
    throw error;
  }
  try{writeFileSync(fd,JSON.stringify(owner)+"\n");}
  catch(error){try{unlinkSync(path);}catch{}throw error;}
  finally{closeSync(fd);}
  let released=false;
  const activity={active:0,uncertain:false};held.add(activity);
  const handlers=new Map();
  function release(){
    if(released)return;
    released=true;held.delete(activity);
    process.removeListener("exit",release);
    for(const [signal,handler] of handlers)process.removeListener(signal,handler);
    if(activity.active||activity.uncertain)return;
    // Never intentionally unlink a different owner's record. External manual
    // deletion/replacement while a writer is alive is outside this protocol.
    try{
      if(lstatSync(path).isFile()&&JSON.parse(readFileSync(path,"utf8")).token===owner.token)unlinkSync(path);
    }catch{}
  }
  process.once("exit",release);
  for(const [signal,code] of [["SIGINT",130],["SIGTERM",143],["SIGHUP",129]]){
    const handler=()=>{release();process.exit(code);};
    try{process.once(signal,handler);handlers.set(signal,handler);}catch{}
  }
  return {path,release};
}
