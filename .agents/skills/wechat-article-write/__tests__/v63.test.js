import {expect,test} from "bun:test";
import {resolve,join} from "node:path";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {nativeParagraphs,buildWechatContentBlocks} from "../scripts/wechat-content-blocks.mjs";
import {reviewTask} from "../scripts/agent-review.mjs";

test("native component preserves text, URLs and inline replacement literals without inventing emphasis",()=>{
  for(const theme of ["graphite-minimal","moyu-green","moyu-ticket","olive-journal","red-white","zen-whitespace"]){
    const {blocks}=buildWechatContentBlocks("正文  https://example.org/a?x=1&y=2\n\n## 标题\n\n- 项目");
    expect(nativeParagraphs(blocks,theme),theme).toBe(true);
    expect(blocks[0].native_html).toContain('overflow-wrap:anywhere');
    expect(blocks[0].native_html).toContain('<span leaf="">'+blocks[0].display_html+'</span>');
    expect(blocks[0].native_html).not.toContain("border-bottom");
    expect(blocks.slice(1).every(b=>!b.native_html)).toBe(true);
  }
});

test("source correction removes only the requested index entry and bibliography review preserves claims",()=>{
  const root=mkdtempSync(join(tmpdir(),"review-"));
  const slug="2026-12-28-test", base=join(root,slug), url="https://example.org/a";
  try {
    mkdirSync(join(base,"material"),{recursive:true});
    writeFileSync(join(base,"material/a.md"),"original");
    const run=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/source-cache.mjs"),slug,...args],
        {cwd:resolve(import.meta.dir,"../../../.."),env:{...process.env,PIPELINE_POSTS_ROOT:root},encoding:"utf8"});
      expect(r.status,r.stderr).toBe(0);
      return JSON.parse(r.stdout);
    };
    const record=()=>run("record",url,"a.md","fetch","full");
    const first=record();
    expect(record().id).toBe(first.id);
    run("record",url,"a.md","fetch","excerpt");
    expect(run("find",url).record_count).toBe(2);
    run("forget",url,first.id);
    expect(run("find",url).record_count).toBe(1);
    expect(readFileSync(join(base,"material/a.md"),"utf8")).toBe("original");
    writeFileSync(join(base,"understanding-brief.md"),"## 允许援引的事实\n- 服务处理 95% 的请求 ← 本地测试\n");
    writeFileSync(join(base,"draft.md"),"---\ntitle: 测试\n---\n正文 35 秒 https://example.org/body\n\n## 参考资料\n- https://example.org/a\n- https://example.org/b\n");
    const review=reviewTask(base,"draft.write","pending");
    expect(review.issues.map(x=>x.kind)).toEqual(["number","url","reference_urls"]);
    expect(review.issues[2].count).toBe(2);
  } finally {rmSync(root,{recursive:true,force:true});}
});
