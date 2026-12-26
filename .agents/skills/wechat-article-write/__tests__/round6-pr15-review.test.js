#!/usr/bin/env bun
/**
 * Round-6 PR #15 review regression tests (7 P1 + 8 P2 = 15 discussion threads + 432-case matrix).
 * Includes the reviewer's 12×12×3 combination matrix verbatim as a first-class regression test.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity } from "../scripts/content-parity-lib.mjs";
import { summarizeMobileMeasurements } from "../scripts/wechat-mobile-preview.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

test("12 种单值在三种卡片中应严格对应 (432-case matrix)", () => {
  const values = [
    "1", "1,500", "10万", "10万亿", "10亿", "10亿美元",
    "10GB", "10GB/s", "10TB", "10TBps", "1,500 美元", "-1,500 美元",
  ];
  const failures = [];
  for (const src of values) {
    const md = `| 产品 | 指标 |\n| --- | --- |\n| 甲 | ${src} |`;
    for (const dst of values) {
      const layouts = [
        `<p>${dst}</p>`,
        `<p>指标：${dst}</p>`,
        `<p>指标</p><p>${dst}</p>`,
      ];
      for (const layout of layouts) {
        const html = `<section><p>甲</p>${layout}</section>`;
        const { ok } = validateWechatStructuralParity(md, html);
        if (ok !== (src === dst)) failures.push({ src, dst, layout, ok });
      }
    }
  }
  expect(failures).toEqual([]);
});

describe("Round-6 review findings (15 threads)", () => {
  test("5061105466: attribution wrappers before or around 进 YC 时 never hide event timing; Demo Day equivalents pass (parameterized)", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    const badTemplates = [
      (t) => `据创始人回忆：${t}，公司已有 10k MRR。`,
      (t) => `进 YC 时，根据公司发布的财报，公司已有 10k MRR。`.replace("进 YC 时", t),
      (t) => `进 YC 时，根据公司提供的财报，公司已有 10k MRR。`.replace("进 YC 时", t),
      (t) => `据称${t}公司已有 10k MRR。`,
      (t) => `据称，${t}公司已有 10k MRR。`,
    ];
    for (const fn of badTemplates) {
      expect(checkClaimCoverage(fn("进 YC 时"), l).ok).toBe(false);
      expect(checkClaimCoverage(fn("到 Demo Day 时"), l).ok).toBe(true);
    }
  });

  test("5061105587: parenthesized current value bound to label is NOT discarded for next-piece prior-period value", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率（15%）</p><p>上期 29%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率（29%）</p><p>上期 15%</p></section>").ok).toBe(true);
  });

  test("5061105839: row label & text values share boundary rule everywhere (A≠A1, 阿里云≠阿里云盘; 搜索，支持 two values in one segment pass)", () => {
    const mdA = "| Product | Rate |\n|---|---|\n| A | 29% |\n| A1 | 15% |";
    expect(validateWechatStructuralParity(mdA, "<section><p>A1</p><p>29%</p></section><section><p>A1</p><p>15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(mdA, "<section><p>A</p><p>29%</p></section><section><p>A1</p><p>15%</p></section>").ok).toBe(true);

    const mdCloud = "| 产品 | 指标 |\n|---|---|\n| 阿里云 | 29% |\n| 阿里云盘 | 15% |";
    expect(validateWechatStructuralParity(mdCloud, "<p>阿里云盘，29%</p><p>阿里云盘，15%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(mdCloud, "<p>阿里云盘，29%</p><p>阿里云，15%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(mdCloud, "<p>阿里云，29%</p><p>阿里云盘，15%</p>").ok).toBe(true);

    expect(validateWechatStructuralParity("| 功能 | 状态 |\n|---|---|\n| 搜索 | 支持 |", "<p>搜索，支持</p>").ok).toBe(true);
  });

  test("5061105964: inline code operators and spaces literal (2**3**2 != 232; print(\"a b\") != print(\"ab\")) in BOTH parity checks", () => {
    const src = "| 名称 | 命令 |\n| --- | --- |\n| 甲 | `2**3**2` |\n";
    expect(validateMarkdownParity(src, src).ok).toBe(true);
    expect(validateMarkdownParity(src, src.replace("2**3**2", "232")).ok).toBe(false);
    expect(validateWechatStructuralParity(src, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td><code>2**3**2</code></td></tr></table>").ok).toBe(true);
    expect(validateWechatStructuralParity(src, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td><code>232</code></td></tr></table>").ok).toBe(false);

    const ps = "| 名称 | 命令 |\n|---|---|\n| 甲 | `print(\"a b\")` |";
    expect(validateWechatStructuralParity(ps, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td>print(\"a b\")</td></tr></table>").ok).toBe(true);
    expect(validateWechatStructuralParity(ps, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td>print(\"ab\")</td></tr></table>").ok).toBe(false);
    expect(validateMarkdownParity(ps, ps.replace('print("a b")', 'print("ab")')).ok).toBe(false);
  });

  test("5061106113 & 5061119673: magnitude units and split-label thousand separators covered by 432 matrix; explicit spot checks", () => {
    expect(validateWechatStructuralParity("| 产品 | 数量 |\n|---|---|\n| 甲 | 1,500 |", "<section><p>甲</p><p>数量</p><p>1,500</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity("| 产品 | 数量 |\n|---|---|\n| 甲 | 1 |", "<section><p>甲</p><p>数量</p><p>1,500</p></section>").ok).toBe(false);
  });

  test("5061119675: two columns with identical 29% consume distinct token IDs (complete card passes, missing column fails)", () => {
    const md = "| 产品 | 增长率 | 流失率 |\n|---|---|---|\n| 甲 | 29% | 29% |";
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%，流失率29%</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%，流失率29%和流失率29%</p>").ok).toBe(true); // 3 values contain 2 distinct + extra -> consumed by label positions? Ensure two pieces case:
    expect(validateWechatStructuralParity(md, "<p>甲</p><p>增长率29%，流失率29%</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率</p><p>29%</p></section>").ok).toBe(false);
  });

  test("5061119678: outer <section> wrapper around card + following prose does NOT shrink table interval to empty", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n结语。";
    for (const html of [
      "<div><p>甲</p><p>29%</p></div><p>结语。</p>",
      "<section><div><p>甲</p><p>29%</p></div><p>结语。</p></section>",
      "<section><p>甲</p><p>29%</p><p>结语。</p></section>",
    ]) {
      expect(validateWechatStructuralParity(md, html).ok, html).toBe(true);
    }
  });

  test("5061105699: pure 待补 placeholder rejected; reason with '待确认的只有读者是否启用缓存…' passes", () => {
    expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：待补。\n").ok).toBe(false);
    expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：待确认的只有读者是否启用缓存，本文仅给出操作步骤。\n").ok).toBe(true);
  });

  test("5060106460: inline HTML <strong> tags treated as markup while literal entities & inline code stay literal", () => {
    const md = "## A\n\n这是 <strong>重要结论</strong>，代码是 `a < b`，符号是 &lt;tag&gt;。\n";
    expect(validateWechatStructuralParity(md, "<h2>A</h2><p>这是 <strong>重要结论</strong>，代码是 <code>a &lt; b</code>，符号是 &lt;tag&gt;。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<h2>A</h2><p>这是 重要结论，代码是 a b，符号是 。</p>").ok).toBe(false);
  });

  test("5060106461: delayed log delivery with earlier timestamp after terminal stays in production", () => {
    const dir = tempDir("delayed-log-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      JSON.stringify({ event: "terminal", session_id: "s1", ts: "2026-12-25T10:00:00Z" }),
      JSON.stringify({ id: "late", session_id: "s1", ts: "2026-12-25T09:00:00Z", input: 100, cached: 90, output: 10 }),
    ].join("\n"));
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(out.total.input).toBe(100);
    expect(out.post_completion_wakeup?.input ?? 0).toBe(0);
  });

  test("5060106464: win32 branch waits for direct child exit and enforces timeout (simulated platform)", () => {
    const root = tempDir("win32-sim-");
    const slug = "2026-12-26-win32-sim";
    mkdirSync(join(root, slug), { recursive: true });
    // Simulate win32 by preloading a tiny shim overriding process.platform before importing native-command? Test via NODE_OPTIONS --require CJS shim.
    const shim = join(root, "win32.cjs");
    writeFileSync(shim, "Object.defineProperty(process, 'platform', { value: 'win32' });\n");
    const r = runBun("scripts/native-command.mjs", ["--timeout-ms", "1000", slug, "--", "node", "-r", shim, "-e", "setTimeout(()=>process.exit(0), 250)"], { PIPELINE_POSTS_ROOT: root, NODE_OPTIONS: `--require ${shim}` });
    const out = JSON.parse(r.stdout);
    expect(out.status).toBe("success");
    expect(out.exit_code).toBe(0);
  }, 15000);

  test("5060106466: derive_command real invocation returns valid theme requirements JSON", () => {
    const dir = tempDir("derive-");
    const mdFile = join(dir, "src.md");
    writeFileSync(mdFile, "## 第一章\n\n正文足够长用来测试下划线标记完整性与要求。\n\n## 第二章\n\n第二段正文也足够长可以测试签名要求。\n");
    const src = readFileSync(join(SKILL, "scripts/advance.mjs"), "utf8");
    expect(src).toContain("scripts/describe-gzh-theme.mjs");
    const r = spawnSync("bun", ["run", join(SKILL, "scripts/describe-gzh-theme.mjs"), "red-white", mdFile], { encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.theme_id).toBe("red-white");
    expect(out.h2_count).toBe(2);
  });

  test("5061119681: timeout fires at deadline (independent timer, not polling) AND parent-first-exit + hung worker timeout also works", () => {
    const root = tempDir("deadline-");
    const slug = "2026-12-26-deadline";
    mkdirSync(join(root, slug), { recursive: true });
    // Sleep 1.032 with timeout 1010 must be timeout (old polling let it return success).
    const r1 = runBun("scripts/native-command.mjs", ["--timeout-ms", "1010", slug, "--", "sleep", "1.032"], { PIPELINE_POSTS_ROOT: root });
    expect(JSON.parse(r1.stdout).status).toBe("timeout");

    // Parent exits 0 quickly, worker sleeps 2s (> 1.0s timeout) -> must timeout with aborted_by_wrapper:true.
    const marker = join(root, "worker.txt");
    const script = `const {spawn}=require("child_process");spawn("node",["-e","setTimeout(()=>require('fs').writeFileSync('${marker}','late'),2000)"],{stdio:"ignore"}).unref();process.exit(0);`;
    const r2 = runBun("scripts/native-command.mjs", ["--timeout-ms", "1000", slug, "--", "node", "-e", script], { PIPELINE_POSTS_ROOT: root });
    const o2 = JSON.parse(r2.stdout);
    expect(o2.status).toBe("timeout");
    expect(o2.aborted_by_wrapper).toBe(true);
  }, 15000);

  test("5061119688: clipped pre/code inside overflow:hidden reported, while scrollable code is excluded upstream (fixed geometry)", () => {
    for (const vp of [375, 390]) {
      const issues = summarizeMobileMeasurements([
        { viewport_css_px: vp, requested_width: vp, clipped_elements: [{ tag: "pre", width: 900, text: "code line" }] },
      ]);
      expect(issues.length).toBeGreaterThan(0);
      // Scrollable case -> measurement has empty clipped_elements (inLocalScroll already filtered) -> 0 issues:
      const okIssues = summarizeMobileMeasurements([
        { viewport_css_px: vp, requested_width: vp, clipped_elements: [] },
      ]);
      expect(okIssues).toEqual([]);
    }
  });
});
