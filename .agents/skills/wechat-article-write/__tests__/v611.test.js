import {expect,test} from "bun:test";
import {mkdtempSync,rmSync,existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {checkDraftImages} from "../scripts/wechat-image-evidence.mjs";
import {layoutIssues} from "../scripts/agent-review.mjs";

test("review preserves quarter/year boundaries and still flags changed quantities",()=>{
  const md="报告在 Q4 2026 于 2026 年 12 月 15 日记录 75% 的样本。";
  const html="<p>"+md.replace("2026 年 12 月 15 日","2026年12月15日")+"</p>";
  expect(layoutIssues(md,html)).toEqual([]);
  expect(layoutIssues(md,html.replace("75%","76%")).some(x=>x.text==="76%")).toBe(true);
});

test("draft readback prefers data-src and rejects missing, foreign or reordered images",()=>{
  const html='<img src="a" alt="A"><img src="b" alt="B">';
  const a='<img src="placeholder" data-src="https://mmbiz.qpic.cn/a" alt="A">';
  const b='<img src="https://mmbiz.qpic.cn/b" alt="B">';
  const check=(content,title="T")=>checkDraftImages(html,"T",{news_item:[{title,content}]});
  expect(check(a+b)).toMatchObject({server_verified:true,count:2,matched_alts:2});
  for(const content of [a,b+a,a.replace(".cn/",".cn.invalid/")+b,a+"<!--"+b+"-->"])expect(()=>check(content)).toThrow();
  expect(()=>check(a+b,"Other")).toThrow();
});

test("brief never creates work or replays a pending publication without channels",()=>{
  const root=mkdtempSync(join(tmpdir(),"brief-")),slug="2027-01-01-readonly",base=join(root,slug);
  const read=(...args)=>spawnSync(process.execPath,[join(import.meta.dir,"../scripts/advance.mjs"),slug,"--brief",...args],
    {encoding:"utf8",cwd:join(import.meta.dir,"../../../.."),env:{...process.env,PIPELINE_POSTS_ROOT:root}});
  try{
    expect(JSON.parse(read().stdout).status).toBe("SNAPSHOT");
    expect(existsSync(base)).toBe(false);
    mkdirSync(base);
    const file=join(base,".pipeline-state.json");
    const raw=JSON.stringify({last_complete_step:6,workflow_cursor:{stage:"publish",channels:["wechat"],pending:{id:"publish.wechat",token:"pending"}}});
    writeFileSync(file,raw);
    expect(JSON.parse(read().stdout)).toMatchObject({status:"PENDING",channels:["wechat"],action:{token:"pending"}});
    expect(read("--complete","pending").status).not.toBe(0);
    expect(readFileSync(file,"utf8")).toBe(raw);
  }finally{rmSync(root,{recursive:true,force:true});}
});
