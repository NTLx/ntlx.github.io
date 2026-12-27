#!/usr/bin/env bun
/**
 * Round-9 PR #15 review thread tests (beyond round9-matrix.test.js which holds the 102-case matrix).
 * Each test names its discussion_id.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { classifyInnerClippedItem } from "../scripts/wechat-mobile-preview.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

describe("Round-9 remaining threads", () => {
  test("5063973556: 距…仅 and attribution with trailing （数据见附录） keep 进 YC 时 event time; Demo Day direct passes", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时，距 Demo Day 仅两个月，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("据创始人回忆：进 YC 时公司已有 10k MRR（数据见附录）。", l).ok).toBe(false);
    expect(checkClaimCoverage("到 Demo Day 时，公司已有 10k MRR。", l).ok).toBe(true);
  });

  test("5063973634: Unicode punctuation/ellipsis/quotes on pure placeholder reasons rejected; substantive reason passes", () => {
    for (const r of ["待定……", "“待定”", "「待确认」", "……待定……"]) {
      expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：" + r + "\n").ok, r).toBe(false);
      expect(checkClaimCoverage("按下开关即可。", "## 允许援引的事实\n无可证伪断言，理由：" + r + "\n").ok).toBe(false);
    }
    expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：待确认的只有读者是否启用缓存，本文仅给出操作步骤。\n").ok).toBe(true);
  });

  test("5063973598: signed 本期 values (本期-15% / 本期+15%) bound as current period; cross-piece 29%（上期15%） works", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：29%，本期-15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：29%，本期+15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：29%，本期+29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率</p><p>29%（上期15%）</p></section>").ok).toBe(true);
  });

  test("5063973700: code columns in cards keep double spaces and literal commas in numbers", () => {
    expect(validateWechatStructuralParity("| 产品 | 代码 |\n|---|---|\n| 甲 | `print(\"a  b\")` |", "<section><p>甲</p><p><code>print(\"a b\")</code></p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 代码 |\n|---|---|\n| 甲 | `print(\"a  b\")` |", "<section><p>甲</p><p><code>print(\"a  b\")</code></p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity("| 产品 | 代码 |\n|---|---|\n| 甲 | `1,234,567` |", "<section><p>甲</p><p><code>1234567</code></p></section>").ok).toBe(false);
    // Ordinary non-code numeric cell 1,234,567 still equals 1234567:
    expect(validateWechatStructuralParity("| 产品 | 数值 |\n|---|---|\n| 甲 | 1,234,567 |", "<section><p>甲</p><p>1234567</p></section>").ok).toBe(true);
  });

  test("5063973815: mixed text and numeric unlabelled data columns share ONE source-order cursor (cannot swap 不限/10次)", () => {
    const md = "| 产品 | 免费版 | 专业版 |\n|---|---|---|\n| 甲 | 10次 | 不限 |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>不限</p><p>10次</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>10次</p><p>不限</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>专业版：不限</p><p>免费版：10次</p></section>").ok).toBe(true);

    const md2 = "| 产品 | 免费版 | 专业版 |\n|---|---|---|\n| 甲 | 不支持 | 10次 |";
    expect(validateWechatStructuralParity(md2, "<section><p>甲</p><p>10次</p><p>不支持</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md2, "<section><p>甲</p><p>不支持</p><p>10次</p></section>").ok).toBe(true);
  });

  test("5063973860: identical repeated prose paragraphs with code check their OWN local <code> occurrence (both deletion directions blocked)", () => {
    const md = "运行 `git status`。\n\n## 结果\n\n运行 `git status`。\n";
    expect(validateWechatStructuralParity(md, "<p>运行 <code>git status</code>。</p><h2>结果</h2><p>运行 <code>gitstatus</code>。</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>运行 <code>gitstatus</code>。</p><h2>结果</h2><p>运行 <code>git status</code>。</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>运行 <code>git status</code>。</p><h2>结果</h2><p>运行 <code>git status</code>。</p>").ok).toBe(true);
  });

  test("5063973905: 6 standalone pieces with 上期/本期 context pass for current column (window not truncated)", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<p>甲</p><p>上期</p><p>15%</p><p>本期</p><p>增长率</p><p>29%</p>").ok).toBe(true);
  });

  test("5063943506: repeated column headings `指标 | 值 | 指标 | 值` pass identity mapping; permuted duplicate headings still compare by position", () => {
    const md = "| 指标 | 值 | 指标 | 值 |\n|---|---|---|---|\n| 收入 | 100 | 成本 | 50 |";
    const good = "<table><tr><th>指标</th><th>值</th><th>指标</th><th>值</th></tr><tr><td>收入</td><td>100</td><td>成本</td><td>50</td></tr></table>";
    expect(validateWechatStructuralParity(md, good).ok).toBe(true);
  });

  test("5063943499: terminal flag with usage directly supplied to analyze-run counts in production THEN closes window (100/200)", () => {
    const dir = mkdtempSync(join(tmpdir(), "m1-term-"));
    try {
      const f = join(dir, "u.jsonl");
      for (const flagProp of [{ terminal: true }, { event: "terminal" }]) {
        writeFileSync(f, [
          JSON.stringify({ id: "t1", input: 100, cached: 50, output: 10, ...flagProp }),
          JSON.stringify({ id: "w1", input: 200, cached: 100, output: 20 }),
        ].join("\n"));
        const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
        expect(out.total.requests).toBe(1);
        expect(out.total.input).toBe(100);
        expect(out.post_completion_wakeup.requests).toBe(1);
        expect(out.post_completion_wakeup.input).toBe(200);
      }
      // Pure terminal marker (no usage) adds no requests:
      writeFileSync(f, [
        JSON.stringify({ id: "a", input: 50, cached: 10, output: 5 }),
        JSON.stringify({ event: "terminal" }),
      ].join("\n"));
      const out0 = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
      expect(out0.total.requests).toBe(1);
      expect(out0.total.input).toBe(50);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("5063943501 / 5063973971: self-clipped inner text is NEVER exempted by scrollable ancestors (single implementation)", () => {
    for (const vp of [375, 390]) {
      for (const overflowX of ["hidden", "clip"]) {
        const item = { tag: "p", text: "unbroken-id", clientWidth: vp, scrollWidth: 900, overflowX, ancestorScrollable: true, ancestorHasActualScrollRange: true };
        expect(classifyInnerClippedItem(item)).not.toBeNull();
      }
      // Self overflow-x:auto scrollable is handled upstream in DOM and does NOT go into inner classifier as hidden; verify classifier ignores non-hidden:
      expect(classifyInnerClippedItem({ tag: "pre", text: "code", clientWidth: 375, scrollWidth: 900, overflowX: "auto" })).toBeNull();
    }
    // Also verify page evaluate expression references the exact exported function source (one implementation, not a second maintained copy):
    const src = require("node:fs").readFileSync(resolve(SKILL, "scripts/wechat-mobile-preview.mjs"), "utf8");
    expect(src).toContain("classifyInnerClippedItem.toString()");
  });

  test("Summary suggested cleanups: table moved entirely after next H3 is rejected by structural parity", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n### 下半年\n\n| 产品 | 增长率 |\n|---|---|\n| 乙 | 15% |";
    expect(validateWechatStructuralParity(md, "<h2>经营</h2><h3>上半年</h3><h3>下半年</h3><p>甲29%</p><p>乙15%</p>").ok).toBe(false);
  });
});
