import {test, expect} from "bun:test";
import {mkdtempSync,writeFileSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {blogPreflight,requireClean} from "../scripts/blog-git-lib.mjs";
import {groupReviewHints} from "../scripts/agent-review.mjs";
import {decideCompressionForFile} from "../scripts/visual-asset-sync.mjs";

test("warn early without modifying unrelated files or relaxing publication",()=>{
  const root=mkdtempSync(join(tmpdir(),"article-git-"));
  try{
    execFileSync("git",["init","-q",root]);
    expect(blogPreflight(root,["blog"])).toEqual({});
    const file=join(root,"unrelated.txt");
    writeFileSync(file,"keep");
    expect(blogPreflight(root,["wechat"])).toEqual({});
    expect(blogPreflight(root,["blog"]).blog_worktree_warning).toContain("unrelated.txt");
    expect(existsSync(file)).toBe(true);
    expect(()=>requireClean(root)).toThrow();
  }finally{rmSync(root,{recursive:true,force:true});}
});

test("review keeps quantities first and retains every grouped location",()=>{
  const source="Figure 1 图 2：增长 35% https://a.example https://b.example";
  const issues=["1","2","35%","https://a.example","https://b.example"].map(text=>({
    kind:text.startsWith("http")?"url":"number",text,offset:source.indexOf(text),direction:"draft_only"
  }));
  groupReviewHints(issues,source,"draft_only");
  expect(issues.map(x=>x.kind)).toEqual(["number","inline_urls","figure_labels"]);
  expect(issues[0].text).toBe("35%");
  expect(issues[1].offsets).toHaveLength(2);
  expect(issues[2].offsets).toEqual([7,11]);
});

test("protect GIF, animated WebP and transparent PNG from routine compression",()=>{
  for(const info of [{format:"gif"},{format:"webp",pages:3},{format:"png",has_alpha:true}]){
    const asset={...info,path:"imgs/example."+info.format,size_bytes:900000};
    expect(decideCompressionForFile(asset,{targetChannels:["blog"]}).compress_recommended).toBe(false);
    if(!info.has_alpha)expect(decideCompressionForFile(asset).reasons.join(" ")).toContain("--wechat-body");
  }
});
