import {test,expect} from "bun:test";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {layoutIssues,reviewTask} from "../scripts/agent-review.mjs";
import {validateDeliveryStructure} from "../scripts/delivery-structure.mjs";

for (const [header,first,last] of [["年度","去年","100万元"],["名称","甲","北京、上海"]]) {
  test("literal cell survives card layout: "+last,()=>{
    const md = "| "+header+" | 值 |\n| --- | --- |\n| "+first+" | "+last+" |\n";
    for (const label of [true,false]) {
      const html="<section><p>"+(label?header+"：":"")+first+"</p><p>"+(label?"值：":"")+last+"</p></section>";
      expect(validateDeliveryStructure(md,html).ok).toBe(true);
      expect(layoutIssues(md,html).find(x=>x.kind==="table").absent_count).toBe(0);
      expect(layoutIssues(md,html.replace(last,"其他")).find(x=>x.kind==="table").absent_count).toBeGreaterThan(0);
    }
  });
}

test("equal value sets still need review and changes invalidate prior acknowledgement",()=>{
  const dir=mkdtempSync(join(tmpdir(),"review-"));
  try {
    const source="| 项目 | 比例 |\n|---|---|\n| 甲 | 10% |\n| 乙 | 20% |\n";
    const path=join(dir,"article-wechat-source_排版_测试(theme).html");
    writeFileSync(join(dir,"article-wechat-source.md"),source);
    writeFileSync(path,"<p>甲20% 乙10%</p>");
    const review=(hash,token="a")=>reviewTask(dir,"build.layout",token,hash);
    const report=review();
    expect(report.issues[0].kind).toBe("table");
    expect(review(report.review_digest)).toBeNull();
    expect(review(report.review_digest,"b").code).toBe("AGENT_REVIEW");
    writeFileSync(path.replace(".html","_预览.html"),"<p>mobile</p>");
    const changed=review(report.review_digest);
    expect(changed.code).toBe("AGENT_REVIEW");
    expect(review(changed.review_digest)).toBeNull();
    writeFileSync(path,"<p>甲10% 乙20%</p>");
    expect(review(changed.review_digest).review_digest).not.toBe(changed.review_digest);
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test("literal loss, code changes and images remain mechanical failures",()=>{
  for (const md of ["原文必须保留。","~~~js\nconst a=1\n~~~","![图](imgs/chart.png)"])
    expect(validateDeliveryStructure(md,"<p>其他</p>").ok).toBe(false);
});
