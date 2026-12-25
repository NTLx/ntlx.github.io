import {expect,test} from "bun:test";
import {withActualCover} from "../scripts/frontmatter-lib.mjs";
import {assertPublishableHtml} from "../scripts/wechat-preflight-lib.mjs";
test("derived cover field is the only changed byte range",()=>{
 const draft="---\r\ntitle: 封面\r\ncoverImage: cover.png\r\nsummary: 原文\r\n---\r\n正文 coverImage: cover.png\r\n";
 expect(withActualCover(draft,"cover.jpg")).toBe(draft.replace("coverImage: cover.png","coverImage: cover.jpg"));
 expect(()=>withActualCover(draft.replace("summary: 原文","coverImage: cover.jpg"),"cover.jpg")).toThrow();
 expect(()=>withActualCover(draft,"../cover.jpg")).toThrow();
});

import {mkdtempSync,mkdirSync,rmSync,readFileSync,writeFileSync,existsSync,statSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import sharp from "sharp";
import {syncCompressionResults} from "../scripts/visual-asset-sync.mjs";
test("native compression result synchronizes image nodes, outline and backups idempotently",async()=>{
 const base=mkdtempSync(join(tmpdir(),"compression-sync-"));
 try {
  mkdirSync(join(base,"imgs"));
  const draft="---\ntitle: test\ncoverImage: cover.png\n---\n\n开头。\n\n## H2\n\n正文。\n";
  const visual=draft.replace("## H2","![lead](imgs/00-infographic-core-summary.png)\n\n## H2")+"\n![diagram](imgs/diagram.png)\n";
  writeFileSync(join(base,"draft.md"),draft);writeFileSync(join(base,"visual-draft.md"),visual);
  writeFileSync(join(base,"imgs/outline.md"),"**Filename**: `diagram.png`\n");
  const raster=sharp({create:{width:235,height:100,channels:3,background:"white"}});
  await raster.clone().png().toFile(join(base,"imgs/diagram.png"));
  await raster.clone().png().toFile(join(base,"imgs/diagram_original.png"));
  await raster.clone().webp().toFile(join(base,"imgs/diagram.webp"));
  const input=join(base,"imgs/diagram.png"),output=join(base,"imgs/diagram.webp");
  writeFileSync(join(base,"compression-results.json"),JSON.stringify({input,output,outputSize:statSync(output).size}));
  expect(syncCompressionResults(base).changed).toBeGreaterThan(0);
  expect(readFileSync(join(base,"draft.md"),"utf8")).toBe(draft);
  expect(readFileSync(join(base,"visual-draft.md"),"utf8")).toBe(visual.replace("diagram.png","diagram.webp"));
  expect(readFileSync(join(base,"imgs/outline.md"),"utf8")).toBe("**Filename**: `diagram.webp`\n");
  expect(existsSync(join(base,"imgs/candidates/diagram_original.png"))).toBe(true);
  expect(existsSync(join(base,"imgs/candidates/diagram.png"))).toBe(true);
  expect(syncCompressionResults(base).changed).toBe(0);
  writeFileSync(join(base,"compression-results.json"),JSON.stringify({input,output:"../outside.webp",outputSize:1}));
  expect(()=>syncCompressionResults(base)).toThrow("outside root");
 }finally{rmSync(base,{recursive:true,force:true});}
});

test("P1-2 pure shrink requires output smaller than input; no-benefit output keeps original",async()=>{
 const base=mkdtempSync(join(tmpdir(),"compression-shrink-"));
 try {
  mkdirSync(join(base,"imgs"));
  const draft="---\ntitle: test\ncoverImage: cover.png\n---\n\n开头。\n\n## H2\n\n正文。\n";
  const visual=draft.replace("## H2","![lead](imgs/00-infographic-core-summary.png)\n\n## H2");
  writeFileSync(join(base,"draft.md"),draft);writeFileSync(join(base,"visual-draft.md"),visual);
  writeFileSync(join(base,"imgs/outline.md"),"**Filename**: `00-infographic-core-summary.png`\n");
  const raster=sharp({create:{width:235,height:100,channels:3,background:"white"}});
  await raster.clone().png().toFile(join(base,"imgs/00-infographic-core-summary.png"));
  await raster.clone().png().toFile(join(base,"imgs/00-infographic-core-summary_orig.png"));
  // A same-extension output that is not smaller than its input has no benefit.
  // Rename the original so the "output" is a separate file with the same extension.
  const input=join(base,"imgs/00-infographic-core-summary.png");
  const bigger=join(base,"imgs/00-infographic-core-summary_orig.png");
  writeFileSync(join(base,"compression-results.json"),JSON.stringify({input,output:bigger,outputSize:statSync(bigger).size,formatCompatReason:"not allowed for same ext"}));
  const result=syncCompressionResults(base);
  expect(result.changed).toBeGreaterThan(0);
  expect(result.skipped?.[0]?.reason).toContain("no size benefit");
  // Original referenced image is still the png; the no-benefit output byproduct no longer
  // sits at imgs/ top level (moved into the private candidates dir).
  expect(readFileSync(join(base,"visual-draft.md"),"utf8")).toContain("00-infographic-core-summary.png");
  expect(existsSync(join(base,"imgs/00-infographic-core-summary_orig.png"))).toBe(false);
  expect(existsSync(join(base,"imgs/candidates/00-infographic-core-summary_orig.png"))).toBe(true);
  // Repeat sync is idempotent (no further change).
  expect(syncCompressionResults(base).changed).toBe(0);
 }finally{rmSync(base,{recursive:true,force:true});}
});

test("P1-2 in-place compression requires pre-compression digest and a recoverable backup",async()=>{
 const base=mkdtempSync(join(tmpdir(),"compression-inplace-"));
 const crypto=await import("node:crypto");
 const sha=p=>crypto.createHash("sha256").update(readFileSync(p)).digest("hex");
 try {
  mkdirSync(join(base,"imgs"));
  const draft="---\ntitle: test\ncoverImage: cover.png\n---\n\n开头。\n\n## H2\n\n正文。\n";
  const visual=draft.replace("## H2","![lead](imgs/00-infographic-core-summary.png)\n\n## H2");
  writeFileSync(join(base,"draft.md"),draft);writeFileSync(join(base,"visual-draft.md"),visual);
  writeFileSync(join(base,"imgs/outline.md"),"**Filename**: `00-infographic-core-summary.png`\n");
  const raster=sharp({create:{width:235,height:100,channels:3,background:"white"}});
  const target=join(base,"imgs/00-infographic-core-summary.png");
  await raster.clone().png().toFile(target);
  const original=readFileSync(target);
  // Without inputSha256 proof the same-path overwrite must be rejected.
  writeFileSync(join(base,"compression-results.json"),JSON.stringify({input:target,output:target,outputSize:original.length}));
  expect(()=>syncCompressionResults(base)).toThrow("inputSha256");
  // With a pre-compression digest but no backup, reject.
  const originalSha=crypto.createHash("sha256").update(original).digest("hex");
  writeFileSync(join(base,"compression-results.json"),JSON.stringify({input:target,output:target,outputSize:original.length,inputSha256:originalSha}));
  expect(()=>syncCompressionResults(base)).toThrow("backup not found");
  // Reviewer scenario: a real (larger) in-place output with backup and digests -> restore.
  mkdirSync(join(base,"imgs/candidates"),{recursive:true});
  writeFileSync(join(base,"imgs/candidates/00-infographic-core-summary_original.png"),original);
  const larger=await sharp({create:{width:235,height:100,channels:3,background:"#dddddd"}}).png({compressionLevel:0}).toBuffer();
  expect(larger.length).toBeGreaterThan(original.length);
  writeFileSync(target,larger);
  const outputSha=crypto.createHash("sha256").update(larger).digest("hex");
  writeFileSync(join(base,"compression-results.json"),JSON.stringify({input:target,output:target,outputSize:larger.length,inputSha256:originalSha,outputSha256:outputSha,inputSize:original.length}));
  const r1=syncCompressionResults(base);
  expect(r1.skipped?.[0]?.reason).toContain("no size benefit");
  expect(sha(target)).toBe(originalSha);
  // Repeat is idempotent.
  expect(syncCompressionResults(base).changed).toBe(0);
  expect(sha(target)).toBe(originalSha);
 }finally{rmSync(base,{recursive:true,force:true});}
});
