import {expect,test} from "bun:test";
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from "node:fs";
import {tmpdir,hostname} from "node:os";
import {join,resolve} from "node:path";
import {spawn} from "node:child_process";
import {acquireProcessLock,lockedSpawnSync} from "../scripts/process-lock-lib.mjs";
test("lock preserves foreign, live and ambiguous records; release is owner-bound",()=>{
  const root=mkdtempSync(join(tmpdir(),"owner-lock-")),path=join(root,"lock");
  try{
    const lock=acquireProcessLock(path);
    expect(()=>acquireProcessLock(path)).toThrow("lock exists");
    const old=readFileSync(path,"utf8");
    expect(JSON.parse(old).host).toBe(hostname());
    writeFileSync(path,JSON.stringify({pid:process.pid,host:hostname(),token:"replacement"}));
    lock.release();expect(existsSync(path)).toBe(true);
    expect(()=>acquireProcessLock(path)).toThrow("lock exists");
    writeFileSync(path,"{broken");expect(()=>acquireProcessLock(path)).toThrow("lock exists");
    expect(readFileSync(path,"utf8")).toBe("{broken");
  }finally{rmSync(root,{recursive:true,force:true});}
});
test.skipIf(process.platform === "win32")("SIGTERM releases owned lock and another process can acquire",async()=>{
  const root=mkdtempSync(join(tmpdir(),"term-lock-")),path=join(root,"lock");
  const lib=resolve(import.meta.dir,"../scripts/process-lock-lib.mjs");
  const runner=join(root,"runner.mjs");
  writeFileSync(runner,"import {acquireProcessLock} from "+JSON.stringify(lib)+";\nacquireProcessLock(process.argv[2]);console.log('ready');setInterval(()=>{},1000);\n");
  const child=spawn(process.execPath,[runner,path],{stdio:["ignore","pipe","pipe"]});
  const exit=new Promise((res,rej)=>{child.once("exit",(code,signal)=>res({code,signal}));child.once("error",rej);});
  try{
    await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error("lock holder did not become ready")),5000);child.stdout.once("data",()=>{clearTimeout(timer);res();});child.once("error",e=>{clearTimeout(timer);rej(e);});});
    expect(existsSync(path)).toBe(true);
    expect(()=>acquireProcessLock(path)).toThrow("lock exists");
    child.kill("SIGTERM");const result=await exit;
    expect(result.code).toBe(143);expect(existsSync(path)).toBe(false);
    const next=acquireProcessLock(path);next.release();expect(existsSync(path)).toBe(false);
  }finally{if(child.exitCode===null&&child.signalCode===null){child.kill("SIGKILL");await exit;}rmSync(root,{recursive:true,force:true});}
},15000);

test.skipIf(process.platform === "win32")("interrupted subprocess leaves its lock for explicit reconciliation",()=>{
 const root=mkdtempSync(join(tmpdir(),"child-lock-")),path=join(root,"lock");
 try{
  const lock=acquireProcessLock(path);
  const result=lockedSpawnSync(process.execPath,["-e","process.kill(process.pid,'SIGTERM')"],{encoding:"utf8"});
  expect(result.status).toBeNull();expect(result.signal).toBe("SIGTERM");
  lock.release();expect(existsSync(path)).toBe(true);
  expect(()=>acquireProcessLock(path)).toThrow("lock exists");
 }finally{rmSync(root,{recursive:true,force:true});}
},15000);
