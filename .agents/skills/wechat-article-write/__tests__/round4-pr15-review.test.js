#!/usr/bin/env bun
/**
 * Round-4 PR #15 review regression tests (7 P1 + 8 P2, 15 discussion threads).
 * Covers convergence invariants: timing attribution, once-only block consumption, equivalent log formats.
 * Each test name carries the GitHub discussion_id.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity } from "../scripts/content-parity-lib.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

describe("Round-4 7 P1 findings", () => {
  test("5059872692: source-attribution clause keeps timing constraint; independent milestone clause stops inheritance; correct timing passes", () => {
    const ledger = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时，根据财务报表，公司已有 10k MRR。", ledger).ok).toBe(false);
    expect(checkClaimCoverage("团队进 YC 时仍在打磨原型，到 Demo Day 时，公司已有 10k MRR。", ledger).ok).toBe(true);
    expect(checkClaimCoverage("进 YC 时公司已有 10k MRR，到 Demo Day 时收入为 10k MRR。", L(["- 进 YC 时公司已有 10k MRR ← S1", "- 到 Demo Day 时收入为 10k MRR ← S2"])).ok).toBe(true);
  });

  test("5059872757: labels bind adjacent value only (no skipping past conflicting value); unlabelled multi-values keep order; label-value reorder passes", () => {
    const md = "| 产品 | 增长率 | 流失率 |\n|---|---|---|\n| 甲 | 29% | 15% |";
    expect(validateWechatStructuralParity(md, "<p>甲增长率 15%，其余 29%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率 15%</p><p>29%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲 15%，29%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>产品：甲，增长率29%，流失率15%</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<p>甲流失率 15% 增长率 29%</p>").ok).toBe(true);
    // Single-metric value-first card:
    expect(validateWechatStructuralParity("| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |", "<section><p>29%</p><p>甲</p></section>").ok).toBe(true);
  });

  test("5059872846: one native table consumed once (cursor never wraps to 0); missing table / wrong card fail regardless of trailing note; card+table positive passes", () => {
    const md = "## 半年对比\n\n上半年情况如下。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n下半年情况如下。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    const oneTbl = "<h2>半年对比</h2><p>上半年情况如下。</p><p>下半年情况如下。</p><table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr></table>";
    expect(validateWechatStructuralParity(md, oneTbl).ok).toBe(false);
    expect(validateWechatStructuralParity(md, oneTbl + "<p>尾注</p>").ok).toBe(false);
    const wrongCard = `<h2>半年对比</h2><p>上半年情况如下。</p><section><p>甲</p><p>129%</p></section><p>下半年情况如下。</p><table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr></table>`;
    expect(validateWechatStructuralParity(md, wrongCard).ok).toBe(false);
    const goodMix = `<h2>半年对比</h2><p>上半年情况如下。</p><section><p>甲</p><p>29%</p></section><p>下半年情况如下。</p><table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr></table>`;
    expect(validateWechatStructuralParity(md, goodMix).ok).toBe(true);
  });

  test("5059872924: body prose cannot mask wrong or missing table card; card correct passes (cursor-independent paths unified)", () => {
    const md = "甲增长率29%。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%。</p><section><p>甲</p><p>129%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%。</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%。</p><section><p>甲</p><p>29%</p></section>").ok).toBe(true);
  });

  test("5059879936: row label matches identifier-bounded text (A never matches AB; AB matches AB; value-first preserved)", () => {
    const md = "| Product | Rate |\n|---|---|\n| A | 29% |\n| AB | 15% |";
    expect(validateWechatStructuralParity(md, "<section><p>AB</p><p>29%</p></section><section><p>AB</p><p>15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>A</p><p>29%</p></section><section><p>AB</p><p>15%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>29%</p><p>A</p></section><section><p>15%</p><p>AB</p></section>").ok).toBe(true);
  });

  test("5059879940: inline code inside table cells (<lov-write>) protected in both Markdown and HTML parity", () => {
    const md = "| 名称 | 命令 |\n|---|---|\n| 甲 | `<lov-write>` |\n";
    expect(validateMarkdownParity(md, md).ok).toBe(true);
    expect(validateMarkdownParity(md, "| 名称 | 命令 |\n|---|---|\n| 甲 | `<lov-read>` |\n").ok).toBe(false);
    expect(validateMarkdownParity(md, "| 名称 | 命令 |\n|---|---|\n| 甲 |  |\n").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td><code>&lt;lov-write&gt;</code></td></tr></table>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td><code>&lt;lov-read&gt;</code></td></tr></table>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td></td></tr></table>").ok).toBe(false);
  });

  test("5059872988: mixed HTML block (style + <p>) protects visible paragraph while ignoring pure style blocks", () => {
    const mixed = "<section><style>p{color:blue}</style><p>不能丢失的结论。</p></section>";
    expect(validateMarkdownParity(mixed, mixed).ok).toBe(true);
    expect(validateMarkdownParity(mixed, "<section><style>p{color:blue}</style></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(mixed, "<style>p{color:blue}</style><p>不能丢失的结论。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(mixed, "<section></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("<style>p{color:blue}</style>", "").ok).toBe(true); // pure style block needs no text counterpart
  });
});

describe("Round-4 8 P2 findings", () => {
  test("5059873059: empty reason or 待确认 reason rejected; reason with 是否 and valid reasons pass", () => {
    for (const bad of ["无可证伪断言，理由：", "无可证伪断言，理由：待确认。"]) {
      const b = "## 允许援引的事实\n" + bad + "\n";
      expect(validateLedgerStructure(b).ok).toBe(false);
      expect(checkClaimCoverage("按下开关即可。", b).ok).toBe(false);
    }
    expect(validateLedgerStructure("## 允许援引的事实\n本项目不产生外部可证伪断言，理由：仅演示如何检查是否启用缓存。\n").ok).toBe(true);
  });

  test("5059879943: correct cards with 10k MRR, 10000 MRR, 10 万美元, 10GB, 50ms pass; unit changes / wrong numbers fail", () => {
    for (const val of ["10k MRR", "10000 MRR", "10 万美元", "10GB", "50ms"]) {
      const md = `| 产品 | 指标 |\n|---|---|\n| 甲 | ${val} |`;
      expect(validateWechatStructuralParity(md, `<section><p>甲</p><p>${val}</p></section>`).ok, val).toBe(true);
    }
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 10GB |", "<section><p>甲</p><p>10MB</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | -29% |", "<section><p>甲</p><p>29%</p></section>").ok).toBe(false);
  });

  test("5059879947: --cache-write-in-input requires cache_write present (missing stays unknown, explicit 0 works); no cache field without mode rejected", () => {
    const dir = tempDir("cw-req-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, JSON.stringify({ id: "a", usage: { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 1 } }) + "\n");
    const conv = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "excludes-cached", "--cache-write-in-input", "true", "--emit-cache-write", "true"]);
    expect(conv.status).toBe(0);
    const nf = join(dir, "norm.jsonl");
    writeFileSync(nf, conv.stdout);
    const analyzed = JSON.parse(runBun("evals/analyze-run.mjs", [nf, "--has-cache-write", "--expected-requests", "1", "--expected-input", "100", "--expected-cached", "90", "--expected-output", "1"]).stdout);
    expect(analyzed.alignment.independently_verified).toBe(false);
    expect(analyzed.total.sums_complete).toBe(false);

    // Explicit cache_creation_input_tokens: 0 -> computes input 100 and can be verified when all four expected fields provided.
    writeFileSync(f, JSON.stringify({ id: "a", usage: { input_tokens: 10, cache_read_input_tokens: 90, cache_creation_input_tokens: 0, output_tokens: 1 } }) + "\n");
    const conv0 = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "excludes-cached", "--cache-write-in-input", "true", "--emit-cache-write", "true"]);
    const nf0 = join(dir, "norm0.jsonl");
    writeFileSync(nf0, conv0.stdout);
    const an0 = JSON.parse(runBun("evals/analyze-run.mjs", [nf0, "--has-cache-write", "--expected-requests", "1", "--expected-input", "100", "--expected-cached", "90", "--expected-output", "1"]).stdout);
    expect(an0.alignment.independently_verified).toBe(true);

    // Nested usage without any cache field and without --input-mode -> must reject.
    writeFileSync(f, JSON.stringify({ usage: { input_tokens: 10, output_tokens: 1 } }) + "\n");
    expect(runBun("evals/normalize-host-jsonl.mjs", [f]).status).not.toBe(0);
  });

  test("5059879949: spawn failure (nonexistent binary) keeps error_code ENOENT with and without --timeout-ms", () => {
    const root = tempDir("enoent-");
    const slug = "2026-12-26-enoent-check";
    mkdirSync(join(root, slug), { recursive: true });
    for (const extra of [[], ["--timeout-ms", "1000"]]) {
      const r = runBun("scripts/native-command.mjs", [...extra, slug, "--", "definitely-nonexistent-binary-xyz-123"], { PIPELINE_POSTS_ROOT: root });
      expect(r.status).toBe(2);
      const out = JSON.parse(r.stdout);
      expect(out.status).toBe("failure");
      expect(out.error_code).toBe("ENOENT");
    }
  }, 15000);

  test("5059839603: leader exits normally before timeout while worker keeps running -> wrapper still reaps group and emits JSON receipt", () => {
    const root = tempDir("leader-exit-");
    const slug = "2026-12-26-leader-exit";
    mkdirSync(join(root, slug), { recursive: true });
    const marker = join(root, "leader-worker.txt");
    // Parent spawns unreferenced 2s worker and exits immediately with code 0. Wrapper must NOT return exit 0 with worker alive;
    // it must terminate worker and emit JSON receipt.
    const script = `const {spawn}=require("child_process");spawn("node",["-e","setTimeout(()=>require('fs').writeFileSync('${marker}','late'),2000)"],{stdio:"ignore"}).unref();process.exit(0);`;
    const r = runBun("scripts/native-command.mjs", ["--timeout-ms", "1000", slug, "--", "node", "-e", script], { PIPELINE_POSTS_ROOT: root });
    expect(r.stdout.trim().length).toBeGreaterThan(0);
    const out = JSON.parse(r.stdout);
    expect(out.task_handle.process_group_exited).toBe(true);
    const t0 = Date.now();
    while (Date.now() - t0 < 2200) spawnSync("sleep", ["0.1"]);
    expect(existsSync(marker)).toBe(false);
  }, 15000);

  test("5059839607: generic `cached` field respected when --input-mode explicit; cached_tokens respected in excludes-cached", () => {
    const dir = tempDir("gen-cached-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, JSON.stringify({ usage: { input: 100, cached: 50, output: 10 } }) + "\n");
    const r1 = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "includes-cached"]);
    expect(JSON.parse(r1.stdout.trim())).toMatchObject({ input: 100, cached: 50, output: 10 });
    const r2 = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "excludes-cached"]);
    expect(JSON.parse(r2.stdout.trim())).toMatchObject({ input: 150, cached: 50, output: 10 });

    writeFileSync(f, JSON.stringify({ usage: { input_tokens: 100, cached_tokens: 40, output_tokens: 10 } }) + "\n");
    const r3 = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "excludes-cached"]);
    expect(JSON.parse(r3.stdout.trim())).toMatchObject({ input: 140, cached: 40 });
  });

  test("5059872804: kind/event/boolean terminal on usage rows treated identically; message.content text blocks terminal pattern works", () => {
    const dir = tempDir("term-eq-");
    const runPair = (first, extraFlags = []) => {
      const f = join(dir, "in.jsonl");
      writeFileSync(f, [JSON.stringify(first), JSON.stringify({ id: "b", input: 90, cached: 2, output: 1 })].join("\n"));
      const conv = runBun("evals/normalize-host-jsonl.mjs", [f, ...extraFlags]);
      expect(conv.status).toBe(0);
      const nf = join(dir, "norm.jsonl");
      writeFileSync(nf, conv.stdout);
      return JSON.parse(runBun("evals/analyze-run.mjs", [nf]).stdout);
    };
    for (const markerProp of [{ kind: "terminal" }, { event: "terminal" }, { terminal: true }]) {
      const out = runPair({ id: "a", ...markerProp, input: 10, cached: 2, output: 1 });
      expect(out.total.requests).toBe(1);
      expect(out.total.input).toBe(10);
      expect(out.post_completion_wakeup.input).toBe(90);
    }
    for (const content of ["DONE", [{ type: "text", text: "DONE" }]]) {
      const out = runPair({ id: "a", message: { content, usage: { input_tokens: 10, cached_tokens: 2, output_tokens: 1 } } }, ["--terminal-pattern", "^DONE$"]);
      expect(out.total.input).toBe(10);
      expect(out.post_completion_wakeup.input).toBe(90);
    }
  });

  test("5059839599: usage with ts but NO terminal marker stays in production (null cutoff never triggers timestamp branch)", () => {
    const dir = tempDir("null-cutoff-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, JSON.stringify({ id: "a", ts: "2026-12-25T09:00:00Z", input: 100, cached: 50, output: 10 }) + "\n");
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(out.total.requests).toBe(1);
    expect(out.total.input).toBe(100);
    expect(out.post_completion_wakeup?.requests ?? 0).toBe(0);
  });
});
