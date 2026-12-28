import { test, expect } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync,writeFileSync,rmSync } from "node:fs";
import { buildWechatContentBlocks } from "../scripts/wechat-content-blocks.mjs";
import { verifyGeneration } from "../scripts/visual-native.mjs";
import { nativeFixture } from "./visual-native-fixture.mjs";

test("inline delimiters disappear but literal backticks survive in paragraphs and lists",()=>{
  const {blocks}=buildWechatContentBlocks("使用 **`foo`**\n\n- 执行 ``a`b``");
  expect(blocks[0].display_text).toBe("使用 foo");
  expect(blocks[0].markdown_text).toContain("`foo`");
  expect(blocks[1].items[0].display_text).toBe("执行 a`b");
  expect(blocks[1].display_text).toBe(blocks[1].items[0].display_text);
});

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
