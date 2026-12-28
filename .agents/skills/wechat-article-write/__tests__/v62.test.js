import {test,expect} from "bun:test";
import {readFileSync,mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync, realpathSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {layoutIssues} from "../scripts/agent-review.mjs";
import {buildWechatContentBlocks} from "../scripts/wechat-content-blocks.mjs";
import {observeGeneration,verifyGeneration} from "../scripts/visual-native.mjs";

test("native generation accepts aliased parent, canonical receipt and subsequent verification",()=>{
  const dir=mkdtempSync(join(tmpdir(),"native-alias-"));
  try {
    const base=realpathSync(dir), alias=join(dir,"alias");
    symlinkSync(base,alias,"dir");
    mkdirSync(join(dir,"cover/prompts"),{recursive:true});
    mkdirSync(join(dir,".native-logs"));
    const prompt=join(alias,"cover/prompts/p.md"), target=join(alias,"cover.png");
    writeFileSync(prompt,"fixture");
    const args=["run",resolve(import.meta.dir,"../../baoyu-image-gen/scripts/main.ts"),"--promptfiles",prompt,"--image",target,"--ar","2.35:1","--json"];
    const finish=observeGeneration(base,"bun",args);
    writeFileSync(target,"generated");
    const log=join(dir,"result");
    writeFileSync(log,JSON.stringify({savedImage:realpathSync(target),provider:"codex-cli",prompt:readFileSync(args[3],"utf8").slice(0,200)}));
    finish(log);
    verifyGeneration(base,"baoyu-cover-image","cover.png");
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test("reference boundaries survive inline tags and changes remain visible",()=>{
  const source="原文 2026-12-18 https://example.org/a\n\n资料 https://example.org/b";
  const html="<p>原文 2026-12-18 https://example.org/<span>a</span></p><p>资料<br>https://example.org/b</p>";
  expect(layoutIssues(source,html)).toEqual([]);
  const changed=layoutIssues(source,html.replace("-18","-19").replace("/b</p>","/c</p>"));
  expect(changed.map(x=>x.text)).toEqual(expect.arrayContaining(["2026-12-18","2026-12-19","https://example.org/b","https://example.org/c"]));
});
test("ready text fragments preserve breaks and escape exactly once",()=>{
  const {blocks}=buildWechatContentBlocks("甲 & 乙\n\n- 来源  \n  https://example.org/a?x=1&y=2");
  expect(blocks[0].display_html).toBe("甲 &amp; 乙");
  expect(blocks[1].items[0].display_html).toBe("来源<br>https://example.org/a?x=1&amp;y=2");
});

test("usage excludes tool payloads and deduplicates only matching snapshots per session",()=>{
  const dir=mkdtempSync(join(tmpdir(),"usage-"));
  try {
    const file=join(dir,"host.jsonl");
    const run=(rows,...args)=>{
      writeFileSync(file,rows.map(x=>JSON.stringify(x)).join("\n"));
      return spawnSync("node",[resolve(import.meta.dir,"../evals/normalize-host-jsonl.mjs"),file,...args],{encoding:"utf8"});
    };
    const message={id:"m",usage:{input_tokens:2,cache_read_input_tokens:5,output_tokens:4}};
    const a={sessionId:"one",message}, rows=[{type:"call-started",input:"{}"},{input:{tool:1}},a,{...a,terminal:true},{sessionId:"two",message},{input:0,output:0,cached:0}];
    const option="--dedupe-by=message-id";
    expect(run(rows).stdout.trim().split("\n")).toHaveLength(5);
    const result=run(rows,option);
    expect(result.status,result.stderr).toBe(0);
    expect(result.stdout.trim().split("\n").map(x=>JSON.parse(x).event??"usage")).toEqual(["usage","terminal","usage","usage"]);
    expect(run([{...a,phase:"draft"},{...a,phase:"visuals"}],option).stderr).toContain("Conflicting usage");
    expect(run([a,{...a,message:{...message,usage:{...message.usage,output_tokens:8}}}],option).stderr).toContain("Conflicting usage");
  } finally {rmSync(dir,{recursive:true,force:true});}
});
