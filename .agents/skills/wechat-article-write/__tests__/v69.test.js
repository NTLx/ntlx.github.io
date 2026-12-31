import {test,expect} from "bun:test";
import {evidenceKey,layoutIssues,reviewTask} from "../scripts/agent-review.mjs";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync,realpathSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
import {createHash} from "node:crypto";
import {correctionAnchors,observeGeneration,verifyGeneration} from "../scripts/visual-native.mjs";

test("only valid complete dates and grouped thousands normalize",()=>{
  expect(evidenceKey("2024年2月29日")).toBe("2024-02-29");
  expect(evidenceKey("-7,000.2%")).toBe("-7000.2%");
  for(const s of ["2025年2月29日","2026年2月","7,00","7,000万","$4M","99%","+99","99美元"])
    expect(evidenceKey(s)).toBe(s);
});

test("draft review folds formatting while preserving changed units, sign and percent",()=>{
  const dir=mkdtempSync(join(tmpdir(),"draft-key-"));
  try{
    writeFileSync(join(dir,"understanding-brief.md"),"## 允许援引的事实\n- 2026年1月2日收到 7000 美元 ← 来源\n");
    const check=value=>{
      writeFileSync(join(dir,"draft.md"),"2026-01-02 收到 "+value+"。");
      return reviewTask(dir,"draft.write","token",null,{persist:false});
    };
    expect(check("7,000 美元")).toBeNull();
    for(const value of ["7,000 元","-7,000 美元","7,000%"])
      expect(check(value)?.code).toBe("AGENT_REVIEW");
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("timestamp and caption groups do not swallow substantive edits",()=>{
  const issues=layoutIssues("原文。\n\n![现场 2012](imgs/a.png)","<p>原文。</p><p>现场 2012</p><p>37:55</p><p>新增 99%</p>");
  expect(issues.some(x=>x.kind==="caption_or_time"&&x.offsets.length>=2)).toBe(true);
  expect(issues.some(x=>x.kind==="number"&&x.text==="99%")).toBe(true);
});

test("only a verified prior lead permits an original-text correction; backend sees no wrapper flags",()=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),"lead-retry-")));
  try{
    const draft="32% 希望更安全地开发 AI";
    mkdirSync(join(dir,".native-logs"));
    writeFileSync(join(dir,"draft.md"),draft);
    writeFileSync(join(dir,".pipeline-state.json"),JSON.stringify({step3_draft_sha256:createHash("sha256").update(draft).digest("hex")}));
    function generate(name,...extra){
      const output=join(dir,name);
      const args=["run",resolve(import.meta.dir,"../../baoyu-image-gen/scripts/main.ts"),"--promptfiles",join(dir,"draft.md"),"--image",output,"--json",...extra];
      const finish=observeGeneration(dir,"bun",args);
      expect(args.includes("--lead-correction")).toBe(false);
      const prompt=readFileSync(args[3],"utf8");
      expect(prompt.endsWith(draft)).toBe(true);
      expect(prompt.includes("请准确保留以下原文")).toBe(extra.length>0);
      writeFileSync(output,name);
      const log=join(dir,"result");
      writeFileSync(log,JSON.stringify({provider:"codex-cli",savedImage:output,prompt:prompt.slice(0,200)}));
      finish(log);
      verifyGeneration(dir,"baoyu-infographic",name);
    }
    const args=["--lead-correction",join(dir,"first.png"),'["更安全地开发 AI"]'];
    expect(()=>generate("second.png",...args)).toThrow();
    generate("first.png");
    generate("second.png",...args);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("lead retry accepts only short frozen passages",()=>{
  const draft="32% 希望更安全地开发 AI";
  expect(correctionAnchors('["更安全地开发 AI"]',draft)).toContain("更安全地开发 AI");
  for(const raw of ['["认为 AI 安全"]','[]','[""]','{}'])expect(()=>correctionAnchors(raw,draft)).toThrow();
});
