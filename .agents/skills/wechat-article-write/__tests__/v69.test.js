import {test,expect} from "bun:test";
import {evidenceKey,layoutIssues} from "../scripts/agent-review.mjs";
import {correctionAnchors} from "../scripts/visual-native.mjs";

test("only valid complete dates and grouped thousands normalize",()=>{
  expect(evidenceKey("2024年2月29日")).toBe("2024-02-29");
  expect(evidenceKey("-7,000.2%")).toBe("-7000.2%");
  for(const s of ["2025年2月29日","2026年2月","7,00","7,000万","$4M","99%","+99","99美元"])
    expect(evidenceKey(s)).toBe(s);
});

test("timestamp and caption groups do not swallow substantive edits",()=>{
  const issues=layoutIssues("原文。\n\n![现场 2012](imgs/a.png)","<p>原文。</p><p>现场 2012</p><p>37:55</p><p>新增 99%</p>");
  expect(issues.some(x=>x.kind==="caption_or_time"&&x.offsets.length>=2)).toBe(true);
  expect(issues.some(x=>x.kind==="number"&&x.text==="99%")).toBe(true);
});

test("lead retry accepts only short frozen passages",()=>{
  const draft="32% 希望更安全地开发 AI";
  expect(correctionAnchors('["更安全地开发 AI"]',draft)).toContain("更安全地开发 AI");
  for(const raw of ['["认为 AI 安全"]','[]','[""]','{}'])expect(()=>correctionAnchors(raw,draft)).toThrow();
});
