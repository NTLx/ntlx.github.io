import {expect,test} from "bun:test";
import {checkMobilePreview} from "../scripts/wechat-mobile-preview.mjs";
import {existsSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {collectMarkdownImages,collectVisualImages} from "../scripts/markdown-structure-lib.mjs";
import {checkImageEvidence} from "../scripts/wechat-image-evidence.mjs";
import rehypeImagePerformance from "../../../../src/plugins/rehype-image-performance.mjs";

test("image topology follows parsed alt brackets and ignores literal code",()=>{
  const md="正文\r\n\r\n![R[i,j] 第 3 图](imgs/a.png)\n\n![escaped \\]](imgs/b.png)\n\n`![ignore](x)`";
  const refs=collectMarkdownImages(md);
  expect(refs.map(x=>x.src)).toEqual(["imgs/a.png","imgs/b.png"]);
  expect(refs.map(x=>x.index)).toEqual([md.indexOf("![R"),md.indexOf("![escaped")]);
  expect(collectVisualImages(md)[0].alt).toBe("R[i,j] 第 3 图");
});

test("success with a failed body upload or wrong ID never certifies an illustrated draft",()=>{
  const dir=mkdtempSync(join(tmpdir(),"wechat-evidence-"));
  try{
    const id=randomUUID(),logs=join(dir,".native-logs");
    mkdirSync(logs);
    const file=join(logs,id);
    writeFileSync(file+".stdout",JSON.stringify({success:true,media_id:"test",title:"文章"}));
    const check=()=>checkImageEvidence(dir,["a","b"],"test",id,"文章");
    const attempt="[wechat-api] Uploading body image: a\n",end="[wechat-api] Published successfully! media_id: test\n";
    writeFileSync(file+".stderr",attempt+end);
    expect(check).toThrow("Incomplete");
    const both=attempt+"[wechat-api] Uploading body image: b\n";
    writeFileSync(file+".stderr",both+"[wechat-api] Failed to upload b: 9500003 image upload process timeout\n"+end);
    expect(check).toThrow("upload failed");
    writeFileSync(file+".stderr",both+end);
    expect(()=>checkImageEvidence(dir,["b","a"],"test",id,"文章")).toThrow("order");
    expect(check().server_verified).toBe(false);
    expect(()=>checkImageEvidence(dir,["a","b"],"other",id,"文章")).toThrow("match");
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test.skipIf(!existsSync("/usr/bin/google-chrome")&&!process.env.CHROME_BIN)("mobile preview loads article and captures a bounded 375px overview",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"mobile-article-"));
  try{
    const page=join(dir,"test.html");
    writeFileSync(page,'<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><section style="height:6000px">Top</section><p>End</p></body></html>');
    const result=await checkMobilePreview(page,{widths:[375],outDir:dir});
    expect(result.ok,JSON.stringify(result)).toBe(true);
    expect(existsSync(result.measurements[0].overview)).toBe(true);
  }finally{rmSync(dir,{recursive:true,force:true});}
},30000);

test("article lead priority survives Windows separators",()=>{
  for(const path of ["D:\\docs\\articles\\example.md","/docs/articles/example.md"]){
    const img={type:"element",tagName:"img",properties:{}};
    rehypeImagePerformance()({children:[img]},{path});
    expect(img.properties.fetchpriority??img.properties.fetchPriority).toBe("high");
  }
});
