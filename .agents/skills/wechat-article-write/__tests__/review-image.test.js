import {expect,test} from "bun:test";
import {mkdtempSync,mkdirSync,readFileSync,rmSync,existsSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import sharp from "sharp";
const PROJECT=resolve(import.meta.dir,"../../../.."),SCRIPT=resolve(import.meta.dir,"../scripts/review-image.mjs"),SLUG="2026-12-14-preview";
test("preview is bounded and byte-derived; crop preserves source pixels; source unchanged",async()=>{
 const root=mkdtempSync(join(tmpdir(),"review-image-")),base=join(root,SLUG),source=join(base,"figure.png");
 try{
  mkdirSync(base);
  await sharp({create:{width:2400,height:3600,channels:3,background:"#4782ab"}}).png().toFile(source);
  const before=readFileSync(source);
  const run=(...args)=>spawnSync(process.execPath,[SCRIPT,SLUG,...args],{cwd:PROJECT,env:{...process.env,PIPELINE_POSTS_ROOT:root},encoding:"utf8"});
  const result=run("figure.png");expect(result.status,result.stderr).toBe(0);
  const preview=JSON.parse(result.stdout);expect(preview.width).toBe(768);expect(preview.height).toBe(1152);
  expect(existsSync(preview.preview)).toBe(true);
  expect(JSON.parse(run("figure.png").stdout).preview).toBe(preview.preview);
  const cropped=run("figure.png","--crop","100,200,900,800");expect(cropped.status,cropped.stderr).toBe(0);
  const c=JSON.parse(cropped.stdout);expect(c.width).toBe(900);expect(c.height).toBe(800);expect(c.source_sha256).toBe(preview.source_sha256);
  expect(readFileSync(source).equals(before)).toBe(true);
  expect(run("figure.png","--crop","2300,200,900,800").status).not.toBe(0);
  expect(run("figure.png","--width","99999").status).not.toBe(0);
  expect(run("../outside.png").status).not.toBe(0);
  symlinkSync(source,join(base,"link.png"));expect(run("link.png").status).not.toBe(0);
 }finally{rmSync(root,{recursive:true,force:true});}
},15000);
