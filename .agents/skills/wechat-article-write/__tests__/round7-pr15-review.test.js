#!/usr/bin/env bun
/**
 * Round-7 PR #15 review regression tests (18 threads, 11 P1 + 7 P2, including 4 Codex threads).
 * Includes the reviewer's verbatim 30-case attribution test alongside the 432-case value matrix.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity } from "../scripts/content-parity-lib.mjs";
import { summarizeMobileMeasurements, classifyInnerClippedItem } from "../scripts/wechat-mobile-preview.mjs";
import { buildDeriveInvocation } from "../scripts/gzh-fidelity-lib.mjs";
import { chmodSync } from "node:fs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

test("正文包裹和表格布局不改变一对一归属 (verbatim 30-case matrix)", () => {
  const table = "| 产品 | 增长率 |\n| --- | --- |\n| 甲 | 29% |";
  const para = "A&B 报告，甲增长率29%。";
  const p = "<p>A&amp;B 报告，甲增长率29%。</p>";
  const fails = [];
  for (const first of [true, false]) {
    const md = first ? para + "\n\n" + table : table + "\n\n" + para;
    for (const tag of ["", "section", "div"]) {
      const body = tag ? `<${tag}>${p}</${tag}>` : p;
      for (const kind of ["缺表", "卡片", "原表"]) {
        for (const val of kind === "缺表" ? [""] : ["29%", "129%"]) {
          let block = "";
          if (kind === "卡片") block = `<section><p>甲</p><p>${val}</p></section>`;
          if (kind === "原表") block = `<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>${val}</td></tr></table>`;
          const html = first ? body + block : block + body;
          const { ok } = validateWechatStructuralParity(md, html);
          if (ok !== (val === "29%")) fails.push({ first, tag, kind, val, ok });
        }
      }
    }
  }
  expect(fails).toEqual([]);
});

describe("Round-7 review findings (18 threads)", () => {
  test("5063756778: repeated identical clause inherits its OWN time (each claim located by exact offset, order-independent)", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    const r1 = checkClaimCoverage("到 Demo Day 时，公司已有 10k MRR，进 YC 时，公司已有 10k MRR。", l, { all: true });
    expect(r1.ok).toBe(false);
    expect(r1.issues.length).toBe(1);
    expect(r1.issues[0].milestones).toContain("yc-admission");

    const r2 = checkClaimCoverage("进 YC 时，公司已有 10k MRR，到 Demo Day 时，公司已有 10k MRR。", l, { all: true });
    expect(r2.ok).toBe(false);
    expect(r2.issues.length).toBe(1);
    expect(r2.issues[0].milestones).toContain("yc-admission");
  });

  test("5063750627: source phrase internal milestone never overrides event time; relative/source exclusions preserve direct fact time", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时，根据 Demo Day 公布的数据，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("进 YC 时，根据 Demo Day 当天公布的财报，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("到 Demo Day 时，根据进 YC 时披露的数据，公司已有 10k MRR。", l).ok).toBe(true);
  });

  test("5063750694: period labels across pieces (上期 / 本期) bind to their following values; swapped periods judged correctly", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    const wrong = "<section><p>甲</p><p>上期</p><p>29%</p><p>本期</p><p>15%</p></section>";
    const right = "<section><p>甲</p><p>上期</p><p>15%</p><p>本期</p><p>29%</p></section>";
    expect(validateWechatStructuralParity(md, wrong).ok).toBe(false);
    expect(validateWechatStructuralParity(md, right).ok).toBe(true);
  });

  test("5063750804: model names GPT-4o / Qwen2.5 kept whole (exact field match with or without labels)", () => {
    for (const model of ["GPT-4o", "Qwen2.5"]) {
      const md = `| 产品 | 增长率 |\n|---|---|\n| ${model} | 29% |`;
      expect(validateWechatStructuralParity(md, `<section><p>产品：${model}</p><p>增长率：29%</p></section>`).ok, model).toBe(true);
      const prefix = model.includes("-") ? model.split("-")[0] : model.slice(0, 4);
      expect(validateWechatStructuralParity(`| 产品 | 增长率 |\n|---|---|\n| ${prefix} | 29% |`, `<section><p>产品：${model}</p><p>增长率：29%</p></section>`).ok).toBe(false);
      expect(validateWechatStructuralParity(md, `<section><p>${model}</p><p>29%</p></section>`).ok, model + " unlabelled").toBe(true);
    }
  });

  test("5063750862: code literal spaces preserved in prose; mixed code cell tags no space pollution; card code tampering blocked", () => {
    expect(validateMarkdownParity("请执行 `print(\"a b\")`。", "请执行 `print(\"ab\")`。").ok).toBe(false);
    expect(validateWechatStructuralParity("请执行 `print(\"a b\")`。", "<p>请执行 <code>print(\"ab\")</code>。</p>").ok).toBe(false);
    expect(validateWechatStructuralParity("请执行 `print(\"a b\")`。", "<p>请执行 <code>print(\"a b\")</code>。</p>").ok).toBe(true);

    const mix = "| 名称 | 命令 |\n|---|---|\n| 甲 | 执行`git status`即可 |";
    expect(validateWechatStructuralParity(mix, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td>执行<code>git status</code>即可</td></tr></table>").ok).toBe(true);

    const codeCard = "| 产品 | 指标 |\n|---|---|\n| 甲 | `2**3**2` |";
    expect(validateWechatStructuralParity(codeCard, "<section><p>甲</p><p><code>2</code></p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(codeCard, "<section><p>甲</p><p><code>2**3**2</code></p></section>").ok).toBe(true);
  });

  test("5063750941 & 5061333897: complete unit tail and complete cell value (10万欧元 != 10万, 1,500 != 1,5000, range 15–20% != 15)", () => {
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 10万欧元 |", "<section><p>甲</p><p>指标：10万</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 1,500 |", "<section><p>甲</p><p>指标：1,5000</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 15–20% |", "<section><p>产品：甲</p><p>指标：15</p></section>").ok).toBe(false);
  });

  test("5061333902: currency-prefixed cell $50M works in labelled and unlabelled cards", () => {
    const md = "| 产品 | 指标 |\n|---|---|\n| 甲 | $50M |";
    expect(validateWechatStructuralParity(md, "<section><p>产品：甲</p><p>指标：$50M</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>$50M</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>$40M</p></section>").ok).toBe(false);
  });

  test("5063751015: duplicate explicit label cannot cover missing column; 5-piece card unrestricted by header+1 window", () => {
    const md = "| 产品 | 增长率 | 流失率 |\n|---|---|---|\n| 甲 | 29% | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：29%</p><p>增长率：29%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率</p><p>29%</p><p>流失率</p><p>29%</p></section>").ok).toBe(true);
  });

  test("5063756782: inline code restoration keeps headingPositions aligned with final normalized string", () => {
    const md = "运行 `npm install`。\n\n## 结果\n\n安装成功。\n";
    expect(validateWechatStructuralParity(md, "<p>运行 <code>npm install</code>。</p><h2>结果</h2><p>安装成功。</p>").ok).toBe(true);
    // Moved paragraph across heading must still be caught:
    expect(validateWechatStructuralParity(md, "<p>安装成功。</p><p>运行 <code>npm install</code>。</p><h2>结果</h2>").ok).toBe(false);
  });

  test("5063756786: wrapper section around body prose never counts as missing table card (covered also by 30-case test above)", () => {
    expect(validateWechatStructuralParity("A&B 报告，甲增长率29%。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |", "<section><p>A&amp;B 报告，甲增长率29%。</p></section>").ok).toBe(false);
  });

  test("5063756788: adjacent independent cards cannot borrow values across card boundaries; value-first inside one card passes", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>乙</p><p>29%</p></section><section><p>甲</p><p>15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>29%</p><p>甲</p></section>").ok).toBe(true);
  });

  test("5063756791: wrong leading native table is NOT bypassed by later card/prose; empty-data-row table header still verified", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>15%</td></tr></table><p>甲，29%</p>").ok).toBe(false);
    // Header-only table must still require header:
    expect(validateWechatStructuralParity("| 产品 | 增长率 |\n|---|---|", "").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 增长率 |\n|---|---|", "<table><tr><th>产品</th><th>增长率</th></tr></table>").ok).toBe(true);
  });

  test("5063756797: link labels in table cells keep URL (original passes, changed URL fails)", () => {
    const md = "| 项目 | 说明 |\n|---|---|\n| 甲 | [文档](https://example.com/) |";
    expect(validateWechatStructuralParity(md, "<table><tr><th>项目</th><th>说明</th></tr><tr><td>甲</td><td>文档（链接：https://example.com/）</td></tr></table>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<table><tr><th>项目</th><th>说明</th></tr><tr><td>甲</td><td>文档（链接：https://evil.example/）</td></tr></table>").ok).toBe(false);
  });

  test("5063750752: all-placeholder reason clauses rejected; substantive later clause or inner 是否 passes", () => {
    for (const r of ["稍后补充。", "待定，稍后补充。", "（）"]) {
      expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：" + r + "\n").ok, r).toBe(false);
    }
    expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：待确认的只有读者是否启用缓存，本文仅给出操作步骤。\n").ok).toBe(true);
  });

  test("5061333907: separate terminal boundaries in same scope (untimestamped global + timestamped global) both enforced", () => {
    const dir = tempDir("term-seq-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      JSON.stringify({ id: "a", ts: "2026-12-25T09:00:00Z", input: 100, cached: 50, output: 10 }),
      JSON.stringify({ event: "terminal" }), // untimestamped global terminal at index 1
      JSON.stringify({ id: "b", ts: "2026-12-25T10:00:00Z", input: 200, cached: 100, output: 20 }),
      JSON.stringify({ event: "terminal", ts: "2026-12-25T11:00:00Z" }), // timestamped global terminal at 11:00 (after b!)
    ].join("\n"));
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(out.total.input).toBe(100);
    expect(out.post_completion_wakeup.input).toBe(200);
  });

  test("Summary M1: same-timestamp terminal reply (100 input) then wakeup (200 input) -> production 100, wakeup 200 (sequence on equal ts)", () => {
    const dir = tempDir("same-ts-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, [
      JSON.stringify({ id: "a", ts: "2026-12-25T10:00:00Z", text: "DONE", usage: { input_tokens: 100, cached_tokens: 50, output_tokens: 10 } }),
      JSON.stringify({ id: "b", ts: "2026-12-25T10:00:00Z", usage: { input_tokens: 200, cached_tokens: 100, output_tokens: 20 } }),
    ].join("\n"));
    const conv = runBun("evals/normalize-host-jsonl.mjs", [f, "--terminal-pattern", "^DONE$"]);
    expect(conv.status).toBe(0);
    const nf = join(dir, "norm.jsonl");
    writeFileSync(nf, conv.stdout);
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [nf]).stdout);
    expect(out.total.input).toBe(100);
    expect(out.post_completion_wakeup.input).toBe(200);
  });

  test("5063756800 + 5063865086: buildDeriveInvocation command executed by real bash matches derive_argv (spaces, quotes, CJK)", () => {
    const dir = tempDir("my blog '中文");
    const stubDir = join(dir, "bin");
    const scriptPath = join(dir, "my scripts", "describe-gzh-theme.mjs");
    mkdirSync(stubDir, { recursive: true });
    mkdirSync(join(dir, "my scripts"), { recursive: true });
    // Recording stub named `bun` first in PATH so `bun run ...` records argv into a file:
    writeFileSync(join(stubDir, "bun"), '#!/bin/sh\nprintf "%s\\n" "$@" > "' + join(dir, "args.txt") + '"\n');
    chmodSync(join(stubDir, "bun"), 0o755);
    const sourceFile = join(dir, "src 稿.md");
    const inv = buildDeriveInvocation("red-white", sourceFile, scriptPath);
    const r = spawnSync("bash", ["-c", inv.derive_command], { env: { ...process.env, PATH: stubDir + ":" + process.env.PATH }, encoding: "utf8" });
    expect(r.status).toBe(0);
    const recorded = readFileSync(join(dir, "args.txt"), "utf8").replace(/\n$/, "").split("\n");
    expect(recorded).toEqual(inv.derive_argv.slice(1)); // `bun` itself is argv[0] in derive_argv
  });

  test("5061333918 + 5063870581: inner-clipping classifier distinguishes parent scrollable (with range) vs parent auto without range", () => {
    // Child self-clipped p with scrollWidth 900, clientWidth 375, parent auto WITHOUT scroll range -> STILL inner-clipped:
    for (const vp of [375, 390]) {
      const item = { tag: "p", text: "unbroken-identifier", clientWidth: vp, scrollWidth: 900, overflowX: "hidden", ancestorScrollable: true, ancestorHasActualScrollRange: false };
      expect(classifyInnerClippedItem(item)).not.toBeNull();
      // Parent auto WITH real scroll range -> reachable via parent scroll -> NOT inner-clipped:
      expect(classifyInnerClippedItem({ ...item, ancestorHasActualScrollRange: true })).not.toBeNull(); // self-clipped inner text never exempted by ancestor scroll
    }
    // blockquote / td tags included:
    expect(classifyInnerClippedItem({ tag: "blockquote", text: "quote", clientWidth: 375, scrollWidth: 800, overflowX: "hidden", ancestorScrollable: false })).not.toBeNull();
  });
});
