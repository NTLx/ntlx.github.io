import { test, expect } from "bun:test";
import { spawnSync } from "node:child_process";
import { join,resolve } from "node:path";
import { tmpdir } from "node:os";
import { mkdirSync,readFileSync,mkdtempSync,writeFileSync,rmSync } from "node:fs";
import { buildWechatContentBlocks } from "../scripts/wechat-content-blocks.mjs";
import { nativeVisual,verifyGeneration } from "../scripts/visual-native.mjs";
import { nativeFixture } from "./visual-native-fixture.mjs";

test("inline delimiters disappear but literal backticks survive in paragraphs and lists",()=>{
  const {blocks}=buildWechatContentBlocks("使用 **`foo`**\n\n- 执行 ``a`b``");
  expect(blocks[0].display_text).toBe("使用 foo");
  expect(blocks[0].markdown_text).toContain("`foo`");
  expect(blocks[1].items[0].display_text).toBe("执行 a`b");
  expect(blocks[1].display_text).toBe(blocks[1].items[0].display_text);
});

test("installed Baoyu CLI loads project settings and passes the complete prompt to isolated transport",()=>{
  const project=resolve(import.meta.dir,"../../../..");
  const config=readFileSync(join(project,".baoyu-skills/baoyu-image-gen/EXTEND.md"),"utf8");
  // Never run an unmocked provider if the project switches backend.
  if(!/^default_provider: codex-cli$/mu.test(config))return;
  const root=mkdtempSync(join(tmpdir(),"baoyu-transport-"));
  try {
    const base=join(root,"2026-12-28-native");
    mkdirSync(join(base,"cover/prompts"),{recursive:true});
    const prompt=join(base,"cover/prompts/cover.md"),target=join(base,"cover.png");
    const body="whole article ".repeat(30)+"end of prompt";
    writeFileSync(prompt,body);
    const stub=join(root,"transport.ts");
    writeFileSync(stub,`
      import {readFileSync,writeFileSync} from "node:fs";
      const value=k=>process.argv[process.argv.indexOf(k)+1];
      writeFileSync(value("--image"),readFileSync(value("--prompt-file")));
      console.log(JSON.stringify({status:"ok",path:value("--image")}));
    `);
    const {argv}=nativeVisual(base,"baoyu-cover-image").native_visual;
    const r=spawnSync(argv[0],argv.slice(1).map(a=>a==="<prompt.md>"?prompt:a==="<final-raster>"?target:a),
      {cwd:project,env:{...process.env,PIPELINE_POSTS_ROOT:root,BAOYU_CODEX_IMAGEGEN_BIN:stub},encoding:"utf8",timeout:10000});
    expect(r.status,r.stderr+r.stdout).toBe(0);
    expect(readFileSync(target,"utf8")).toBe(body);
    verifyGeneration(base,"baoyu-cover-image","cover.png");
  } finally {rmSync(root,{recursive:true,force:true});}
},15000);

test("generation evidence binds owner, full prompt, and raster; exact source bytes need no generation",()=>{
  const base=mkdtempSync(join(tmpdir(),"native-"));
  try {
    const target=join(base,"figure.png");
    writeFileSync(target,"synthetic image");
    const p=nativeFixture(base,"infographic","figure.png");
    const check=()=>verifyGeneration(base,"baoyu-infographic","figure.png");
    check();
    expect(()=>verifyGeneration(base,"baoyu-cover-image","figure.png")).toThrow();
    writeFileSync(p,"different");
    expect(check).toThrow();
    writeFileSync(p,"fixture infographic");
    writeFileSync(target,"changed image");
    expect(check).toThrow();
    const src=join(base,"original.png");
    writeFileSync(src,"changed image");
    verifyGeneration(base,"baoyu-article-illustrator","figure.png",[{absolute_path:src}]);
  } finally {rmSync(base,{recursive:true,force:true});}
});
