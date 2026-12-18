import {expect,test} from "bun:test";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {prepareHumanizerBody,humanizerBodyPath,completeHumanizerBody} from "../scripts/humanizer-body-lib.mjs";
const PROJECT=resolve(import.meta.dir,"../../../.."),SLUG="2026-12-18-economy";
function fixture(){
  const root=mkdtempSync(join(tmpdir(),"economy-")),base=join(root,SLUG);mkdirSync(base);
  const run=(script,...args)=>spawnSync(process.execPath,[resolve(import.meta.dir,"../scripts",script),SLUG,...args],{cwd:PROJECT,env:{...process.env,PIPELINE_POSTS_ROOT:root},encoding:"utf8"});
  return {base,run,cleanup:()=>rmSync(root,{recursive:true,force:true})};
}
test("humanizer edits isolated body and reassembly preserves exact metadata bytes; retries are idempotent",()=>{
  const f=fixture(),token=randomUUID(),draft=join(f.base,"draft.md");
  try{
    const prefix='---\r\ntitle: 中文\r\nprimarySourceUrls: ["https://example.com/"]\r\n---\r\n';
    writeFileSync(draft,prefix+"\r\n旧句。\r\n");
    const sha=prepareHumanizerBody(f.base,token),body=humanizerBodyPath(f.base,token);
    expect(readFileSync(body,"utf8")).toBe("\r\n旧句。\r\n");
    writeFileSync(body,"\r\n新句。\r\n");completeHumanizerBody(f.base,token,sha);
    expect(readFileSync(draft,"utf8")).toBe(prefix+"\r\n新句。\r\n");
    completeHumanizerBody(f.base,token,sha);
    writeFileSync(draft,prefix.replaceAll('"','“')+"\r\n新句。\r\n");
    expect(()=>completeHumanizerBody(f.base,token,sha)).toThrow("changed outside");
  }finally{f.cleanup();}
});
test("source cache returns only byte-verified local versions and respects different URL scopes",()=>{
  const f=fixture();
  try{
    mkdirSync(join(f.base,"material"));const raw=join(f.base,"material","source.txt");writeFileSync(raw,"original");
    const url="https://example.com/a?q=1",call=(...args)=>f.run("source-cache.mjs",...args);
    expect(JSON.parse(call("find",url).stdout).status).toBe("miss");
    expect(call("record",url,"source.txt","local","whole").status).toBe(0);
    expect(JSON.parse(call("find",url).stdout).status).toBe("hit");
    expect(JSON.parse(call("find","https://example.com/a?q=2").stdout).status).toBe("miss");
    writeFileSync(raw,"changed");expect(JSON.parse(call("find",url).stdout).status).toBe("miss");
    expect(call("record",url,"../draft.md","local","whole").status).not.toBe(0);
  }finally{f.cleanup();}
});
test("native output wrapper retains complete logs without echoing them or hiding exit failure",()=>{
  const f=fixture();
  try{
    const r=f.run("native-command.mjs","--",process.execPath,"-e","console.log('secret-output'.repeat(10000));console.error('error-output');process.exit(7)");
    expect(r.status).toBe(7);expect(r.stdout.length).toBeLessThan(2000);expect(r.stdout).not.toContain("secret-output");expect(r.stdout).not.toContain("error-output");
    const result=JSON.parse(r.stdout);expect(result.status).toBe("failure");expect(readFileSync(result.stdout_file,"utf8").length).toBeGreaterThan(100000);expect(readFileSync(result.stderr_file,"utf8")).toContain("error-output");
  }finally{f.cleanup();}
});
