import {test,expect} from "bun:test";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {registeredGzhThemes} from "../scripts/gzh-fidelity-lib.mjs";
test("registered theme names derive canonical IDs from native index",()=>{
  const theme=registeredGzhThemes().find(t=>t.id==="graphite-minimal");
  expect(theme?.clean).toBe("article-wechat-source_排版_石墨极简风(graphite-minimal).html");
  expect(theme?.preview).toBe("article-wechat-source_排版_石墨极简风(graphite-minimal)_预览.html");
});
test("offline usage totals and unknown phase remain explicit",()=>{
  const dir=mkdtempSync(resolve(tmpdir(),"usage-analysis-"));
  try{
    const file=resolve(dir,"usage.jsonl");
    writeFileSync(file,[{input:100,cached:90,output:3,phase:"draft"},{input:200,cached:150,output:7}].map(r=>JSON.stringify(r)).join("\n"));
    const run=spawnSync(process.execPath,[resolve(import.meta.dir,"../evals/analyze-run.mjs"),file],{encoding:"utf8"});
    expect(run.status).toBe(0);
    const result=JSON.parse(run.stdout);
    expect(result.total).toEqual({requests:2,input:300,cached:240,uncached:60,output:10,input_p50:100,input_p90:200,input_max:200});
    expect(result.phases.unknown.requests).toBe(1);
    writeFileSync(file,JSON.stringify({input:1,cached:2,output:0}));
    expect(spawnSync(process.execPath,[resolve(import.meta.dir,"../evals/analyze-run.mjs"),file]).status).not.toBe(0);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
