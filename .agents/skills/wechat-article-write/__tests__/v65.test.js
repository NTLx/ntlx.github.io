import { expect, test } from "bun:test";
import { assertPublishableHtml, findWechatListIssues } from "../scripts/wechat-preflight-lib.mjs";

const PROFILE = { name: "NTLx", bio: "热衷于分享 AI 观察与干货", signature: "我是 NTLx，热衷于分享 AI 观察与干货。" };

test("section/flex paragraph-block lists pass cleanly", () => {
  const html = [
    '<section style="max-width:677px;"><p><span leaf="">我是 NTLx，热衷于分享 AI 观察与干货。</span></p>',
    '<section style="display:flex;align-items:flex-start;gap:10px;margin-bottom:12px;">',
    '<span style="display:inline-block;width:6px;height:6px;background:#ed7b2f;border-radius:50%;flex-shrink:0;margin-top:9px;"><span leaf=""><br></span></span>',
    '<p style="margin:0;flex:1;"><span leaf="">无序项一</span></p></section>',
    '<section style="display:flex;align-items:flex-start;gap:10px;margin-bottom:12px;">',
    '<span style="display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:1px 7px;flex-shrink:0;"><span leaf="">1</span></span>',
    '<p style="margin:0;flex:1;"><span leaf="">有序项一</span></p></section>',
    '</section>',
  ].join("");
  expect(findWechatListIssues(html)).toEqual([]);
  expect(() => assertPublishableHtml(html, PROFILE)).not.toThrow();
});

test("native ul/ol/li markup is rejected (WeChat editor rewrites lists into stray items)", () => {
  for (const html of [
    '<ul><li><section><span leaf="">项</span></section></li></ul>',
    '<ul><li><p><span leaf="">项</span></p></li></ul>',
    '<ol><li style="list-style-type:decimal;"><p><span leaf="">项</span></p></li></ol>',
  ]) {
    const issues = findWechatListIssues(html);
    expect(issues.length).toBe(1);
    expect(issues[0]).toContain("<ul>/<ol>/<li>");
    expect(() => assertPublishableHtml(
      '<p><span leaf="">我是 NTLx，热衷于分享 AI 观察与干货。</span></p>' + html,
      PROFILE,
    )).toThrow(/list compatibility/);
  }
});
