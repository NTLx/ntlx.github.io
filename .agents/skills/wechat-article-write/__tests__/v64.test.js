import {test,expect,afterEach} from "bun:test";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,readdirSync,realpathSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import sharp from "sharp";
import {initializeVisualDraft} from "../scripts/visual-draft-lib.mjs";
import {decideCompressionForFile} from "../scripts/visual-asset-sync.mjs";
import {layoutIssues} from "../scripts/agent-review.mjs";
import {prepareBodyPreview} from "../scripts/review-image.mjs";
const roots=[],slug="2026-12-28-visual";
function fixture(){
  // Canonicalize macOS /var -> /private/var so realpathSync path assertions match.
  const root=realpathSync(mkdtempSync(join(tmpdir(),"visual64-")));roots.push(root);
  const base=join(root,slug);mkdirSync(base);
  const write=(f,s)=>writeFileSync(join(base,f),s);
  const run=(exe,file,...args)=>spawnSync(exe,[resolve(import.meta.dir,"..",file),...args],
    {cwd:resolve(import.meta.dir,"../../../.."),env:{...process.env,PIPELINE_POSTS_ROOT:root},encoding:"utf8"});
  return {base,write,run};
}
afterEach(()=>{for(const root of roots.splice(0))rmSync(root,{recursive:true,force:true});});

test("refresh only stale text and keep recoverable copies, never discard images",()=>{
  const {base,write}=fixture();
  write("draft.md","冻结稿\n");write("visual-draft.md","旧稿\n");
  expect(initializeVisualDraft(base,{refreshText:true})).toContain("REFRESHED_TEXT_ONLY");
  expect(readFileSync(join(base,readdirSync(base).find(n=>n.endsWith(".bak"))),"utf8")).toBe("旧稿\n");
  expect(initializeVisualDraft(base)).toBe("ALREADY_INITIALIZED");
  write("visual-draft.md","冻结稿\n\n![图](imgs/a.png)\n");
  expect(initializeVisualDraft(base)).toBe("RESUME_EXISTING");
  write("draft.md","不同正文");
  expect(()=>initializeVisualDraft(base,{refreshText:true})).toThrow("preserved");
  expect(readFileSync(join(base,"visual-draft.md"),"utf8")).toContain("imgs/a.png");
});

test("WeChat decisions avoid intermediate compression and preview keeps original bytes",async()=>{
  const info={format:"png",size_bytes:2000000};
  expect(decideCompressionForFile(info,{targetChannels:["blog"]}).compress_recommended).toBe(true);
  expect(decideCompressionForFile(info,{targetChannels:["blog","wechat"]}).compress_recommended).toBe(false);
  const {base,write,run}=fixture();
  const png=await sharp({create:{width:40,height:40,channels:3,background:"blue"}}).png().toBuffer();
  write("img.png",png);
  const jpg=await sharp(png).jpeg().toBuffer();
  const p=await prepareBodyPreview(base,"img.png",{
    detectImageFormatFromBuffer:()=>({contentType:"image/png",fileExt:".png"}),
    prepareWechatBodyImageUpload:async()=>({wasProcessed:true,filename:"test.jpg",buffer:jpg})
  });
  expect(readFileSync(p.preview).equals(jpg)).toBe(true);
  expect(readFileSync(join(base,"img.png")).equals(png)).toBe(true);
  for(const args of [["--width","512","img.png"],["img.png","--width","512"],["--crop","0,0,10,10","img.png"]]){
    const r=run("bun","scripts/review-image.mjs",slug,...args);
    expect(r.status,r.stderr).toBe(0);
  }
  const cmd=run("bun","scripts/native-command.mjs",slug,"--timeout-ms","5000","--","node","-e","process.exit(0)");
  expect(cmd.status,cmd.stderr).toBe(0);
});

test("presentation candidates retain review and distinct amounts",()=>{
  const issues=layoutIssues("正文","<p>01</p><p>02</p><p>正文 35 秒</p>");
  expect(issues.some(x=>x.kind==="possible_labels"&&x.count===2)).toBe(true);
  expect(issues.some(x=>x.text==="35")).toBe(true);
});

test("exact terminal response, duplicate stream snapshots and nonzero cache writes",()=>{
  const {base,write,run}=fixture();
  const row=id=>({sessionId:"s",message:{id,usage:{input_tokens:2,cache_read_input_tokens:5,cache_creation_input_tokens:3,output_tokens:1}}});
  write("in",["prod","prod","retro"].map(x=>JSON.stringify(row(x))).join("\n"));
  const n=run("node","evals/normalize-host-jsonl.mjs",join(base,"in"),"--dedupe-by","message-id","--terminal-message-id","prod","--emit-cache-write","true");
  expect(n.status,n.stderr).toBe(0);write("out",n.stdout);
  const a=run("node","evals/analyze-run.mjs",join(base,"out"),"--has-cache-write");
  expect(a.status,a.stderr).toBe(0);
  expect(JSON.parse(a.stdout).total).toMatchObject({requests:1,input:7,cached:5,cache_write:3});
});
