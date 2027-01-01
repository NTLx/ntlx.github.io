#!/usr/bin/env bun
/**
 * Round-3 PR #15 review regression tests (5 P1 + 8 NTLx P2 + 3 Codex P2 = 16 findings).
 * Each test name carries the GitHub discussion_id.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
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

describe("Round-3 5 P1 findings", () => {
  test("5058284643: time adverbials (进 YC 时 / 进 YC 当天 / IPO 时) give identical results with or without comma", () => {
    const ledger = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    for (const adv of ["进 YC 时", "进 YC 当天", "IPO 时", "上市时", "种子轮时"]) {
      const noComma = checkClaimCoverage(`${adv}公司已有 10k MRR。`, ledger).ok;
      const withComma = checkClaimCoverage(`${adv}，公司已有 10k MRR。`, ledger).ok;
      expect(noComma, `${adv} noComma`).toBe(false);
      expect(withComma, `${adv} withComma`).toBe(false);
    }
    // Positive Demo Day both forms and dual-clause independent evidence:
    expect(checkClaimCoverage("到 YC Demo Day 时，公司已有 10k MRR。", ledger).ok).toBe(true);
    expect(checkClaimCoverage("进 YC 时收入为 1 万美元，Demo Day 时收入为 2 万美元。", L(["- 进 YC 时收入为 1 万美元 ← A", "- Demo Day 时收入为 2 万美元 ← B"])).ok).toBe(true);
  });

  test("5058284748: single explicit label binds its own value (not another col's); full-width minus rejected; reorder positive passes", () => {
    const md = "| 产品 | 增长率 | 流失率 |\n|---|---|---|\n| 甲 | 29% | 15% |";
    expect(validateWechatStructuralParity(md, "<p>甲 29%，增长率 15%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲 29%，流失率 15%</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<p>甲流失率 15% 增长率 29%</p>").ok).toBe(true);
    const mdPos = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(mdPos, "<p>甲增长率 －29%</p>").ok).toBe(false); // U+FF0D
    expect(validateWechatStructuralParity(mdPos, "<p>甲增长率 −29%</p>").ok).toBe(false); // U+2212
  });

  test("5058298955: two same-header tables swapped across periods fail; correct order and mixed card/table pass", () => {
    const md = "## 半年对比\n\n上半年情况如下。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n下半年情况如下。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 15% |\n";
    const t = (v) => `<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>${v}%</td></tr></table>`;
    expect(validateWechatStructuralParity(md, `<h2>半年对比</h2><p>上半年情况如下。</p>${t(15)}<p>下半年情况如下。</p>${t(29)}`).ok).toBe(false);
    expect(validateWechatStructuralParity(md, `<h2>半年对比</h2><p>上半年情况如下。</p>${t(29)}<p>下半年情况如下。</p>${t(15)}`).ok).toBe(true);
    // Mixed card-before-table and table-before-card still pass:
    const mix = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n| 产品 | 增长率 |\n|---|---|\n| 乙 | 15% |";
    const tA = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr></table>";
    const tB = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>乙</td><td>15%</td></tr></table>";
    expect(validateWechatStructuralParity(mix, `<p>甲增长率29%</p>${tB}`).ok).toBe(true);
    expect(validateWechatStructuralParity(mix, `${tA}<p>乙增长率15%</p>`).ok).toBe(true);
  });

  test("5058298962: correct body prose cannot mask a wrong native table in the same section; real card conversion still passes", () => {
    const md = "甲增长率29%。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%。</p><table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>129%</td></tr></table>").ok).toBe(false);
    // Genuine card conversion without native table passes:
    expect(validateWechatStructuralParity(md, "<p>甲增长率29%。</p><section><p>甲</p><p>29%</p></section>").ok).toBe(true);
  });

  test("5058298968: raw HTML block decoded entities (<lov-write>, x<10, x>20) survive; dropping them fails both parity checks", () => {
    const md1 = "## 结论\n\n<p>使用 <code>&lt;lov-write&gt;</code> 命令。</p>\n";
    expect(validateMarkdownParity(md1, md1).ok).toBe(true);
    expect(validateMarkdownParity(md1, "## 结论\n\n<p>使用命令。</p>\n").ok).toBe(false);
    expect(validateWechatStructuralParity(md1, "<h2>结论</h2><p>使用 &lt;lov-write&gt; 命令。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md1, "<h2>结论</h2><p>使用命令。</p>").ok).toBe(false);

    const md2 = "## 结论\n\n<p>若 x &lt; 10 则启用 A，若 x &gt; 20 则启用 B。</p>\n";
    expect(validateWechatStructuralParity(md2, "<h2>结论</h2><p>若 x &lt; 10 则启用 A，若 x &gt; 20 则启用 B。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md2, "<h2>结论</h2><p>若x20则启用B。</p>").ok).toBe(false);
  });
});

describe("Round-3 P2 findings (NTLx + Codex)", () => {
  test("5058298974: 是否 inside reason explanation allowed; no 40-char cap; pending/negated statement still rejected", () => {
    expect(validateLedgerStructure("## 允许援引的事实\n本项目不产生外部可证伪断言，理由：仅演示如何检查是否启用缓存。\n").ok).toBe(true);
    const longReason = "## 允许援引的事实\n本项目不产生外部可证伪断言，理由：" + "本文仅解释本地配置文件的字段含义与加载优先级以及调试步骤".repeat(4) + "。\n";
    expect(validateLedgerStructure(longReason).ok).toBe(true);
    expect(validateLedgerStructure("## 允许援引的事实\n待确认是否无额外可证伪主张。\n").ok).toBe(false);
    expect(validateLedgerStructure("## 允许援引的事实\n并非无可证伪主张。\n").ok).toBe(false);
    expect(checkClaimCoverage("本地配置步骤。", "## 允许援引的事实\n本项目不产生外部可证伪断言，理由：仅演示如何检查是否启用缓存。\n").ok).toBe(true);
  });

  test.skipIf(process.platform === "win32")("5058298977: child exiting 42 on SIGTERM preserves exit_code 42 while group cleanup still works", () => {
    const root = tempDir("exit42-");
    const slug = "2026-12-26-exit-42";
    mkdirSync(join(root, slug), { recursive: true });
    const r = runBun("scripts/native-command.mjs", ["--timeout-ms", "1000", slug, "--", "node", "-e", "process.on('SIGTERM',()=>process.exit(42));setTimeout(()=>{},30000);"], { PIPELINE_POSTS_ROOT: root });
    expect(r.status).not.toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.timed_out).toBe(true);
    expect(out.exit_code).toBe(42);
    expect(out.signal).toBeNull();
    expect(out.task_handle.process_group_exited).toBe(true);
  }, 15000);

  test("5058298980: cumulative partial cache rollback (100,90,10)->(120,40,10) never yields negative uncached or verified=true", () => {
    const dir = tempDir("part-reset-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      { id: "a", session_id: "s1", input: 100, cached: 90, output: 10 },
      { id: "b", session_id: "s1", input: 120, cached: 40, output: 10 },
    ].map(JSON.stringify).join("\n"));
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [f, "--cumulative", "--expected-requests", "2", "--expected-input", "120", "--expected-cached", "130", "--expected-output", "10"]).stdout);
    expect(out.total.uncached >= 0).toBe(true);
    expect(out.alignment.independently_verified).toBe(false);
    // Normal full reset still works (all three counters drop together -> values treated as new baseline reset):
    // Test normal cumulative without partial reset: (100,90,10) -> (250,120,30) passes cleanly.
    writeFileSync(f, [
      { id: "a", session_id: "s1", input: 100, cached: 90, output: 10 },
      { id: "b", session_id: "s1", input: 250, cached: 120, output: 30 },
    ].map(JSON.stringify).join("\n"));
    const good = JSON.parse(runBun("evals/analyze-run.mjs", [f, "--cumulative"]).stdout);
    expect(good.total.input).toBe(250);
    expect(good.total.uncached).toBe(130);
  });

  test("5058298983: incomplete_usage_records counts rows missing ANY core field (2 rows each missing 1 vs 1 row missing 2)", () => {
    const dir = tempDir("inc-rows-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      { id: "a", input: 10, output: 1 },
      { id: "b", input: 10, cached: 0 },
    ].map(JSON.stringify).join("\n"));
    const r1 = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(r1.total.incomplete_usage_records).toBe(2);
    expect(r1.total.missing_fields).toMatchObject({ cached: 1, output: 1 });

    writeFileSync(f, JSON.stringify({ id: "a", input: 10 }) + "\n");
    const r2 = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(r2.total.incomplete_usage_records).toBe(1);
    expect(r2.total.missing_fields).toMatchObject({ cached: 1, output: 1 });
  });

  test("5058298988: --flag=value and --flag value both honored for cache-write-in-input and emit-cache-write", () => {
    const dir = tempDir("eq-flag-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, JSON.stringify({ usage: { input_tokens: 10, cache_read_input_tokens: 90, cache_creation_input_tokens: 4, output_tokens: 5 } }) + "\n");
    for (const args of [
      ["--cache-write-in-input=true", "--emit-cache-write=true"],
      ["--cache-write-in-input", "true", "--emit-cache-write", "true"],
    ]) {
      const r = runBun("evals/normalize-host-jsonl.mjs", [f, ...args]);
      expect(r.status, r.stderr).toBe(0);
      expect(JSON.parse(r.stdout.trim())).toMatchObject({ input: 104, cached: 90, cache_write: 4, output: 5 });
    }
  });

  test("5058284827: terminal reply carrying usage emits usage in production, THEN terminal marker for next row", () => {
    const dir = tempDir("term-use-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, [
      JSON.stringify({ id: "a", text: "DONE", usage: { input_tokens: 10, cached_tokens: 2, output_tokens: 1 } }),
      JSON.stringify({ id: "b", usage: { input_tokens: 90, cached_tokens: 2, output_tokens: 1 } }),
    ].join("\n"));
    const conv = runBun("evals/normalize-host-jsonl.mjs", [f, "--terminal-pattern", "^DONE$"]);
    expect(conv.status).toBe(0);
    expect(conv.stdout).not.toContain("DONE"); // text never leaked
    const nf = join(dir, "norm.jsonl");
    writeFileSync(nf, conv.stdout);
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [nf]).stdout);
    expect(out.total.requests).toBe(1);
    expect(out.total.input).toBe(10);
    expect(out.post_completion_wakeup.requests).toBe(1);
    expect(out.post_completion_wakeup.input).toBe(90);
  });

  test("5058284878: differing cached_tokens vs cache_read_input_tokens always rejected even with explicit input-mode; equal + mode passes", () => {
    const dir = tempDir("cc-conflict-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, JSON.stringify({ usage: { input_tokens: 100, cached_tokens: 90, cache_read_input_tokens: 5, output_tokens: 1 } }) + "\n");
    for (const mode of ["includes-cached", "excludes-cached"]) {
      const r = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", mode]);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toMatch(/conflicting cached token counts/);
    }
    // Equal values + explicit mode passes:
    writeFileSync(f, JSON.stringify({ usage: { input_tokens: 100, cached_tokens: 90, cache_read_input_tokens: 90, output_tokens: 1 } }) + "\n");
    const okR = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "includes-cached"]);
    expect(okR.status).toBe(0);
    expect(JSON.parse(okR.stdout.trim())).toMatchObject({ input: 100, cached: 90 });
  });

  test("5058284956: missing cached in excludes-cached survives normalizer->analyzer chain as NOT verifiable; explicit 0 and non-zero pass", () => {
    const dir = tempDir("chain-cached-");
    const f = join(dir, "in.jsonl");
    const chain = (usage) => {
      writeFileSync(f, JSON.stringify({ id: "a", usage }) + "\n");
      const conv = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "excludes-cached"]);
      expect(conv.status).toBe(0);
      const nf = join(dir, "norm.jsonl");
      writeFileSync(nf, conv.stdout);
      const parsed = JSON.parse(conv.stdout.trim());
      if (usage.cache_read_input_tokens === undefined) expect("input" in parsed).toBe(false); // never computed as 0+c
      return JSON.parse(runBun("evals/analyze-run.mjs", [nf, "--expected-input", "10"]).stdout);
    };
    expect(chain({ input_tokens: 10, output_tokens: 1 }).alignment.independently_verified).toBe(false);
    expect(chain({ input_tokens: 10, cache_read_input_tokens: 0, output_tokens: 1 }).alignment.verification_status).toBe("partially_verified");
    expect(chain({ input_tokens: 10, cache_read_input_tokens: 20, output_tokens: 1 }).alignment.verification_status).toBe("mismatch"); // input 30 != 10
  });

  test("5055716730 & 5055716735: value-first native cards and ASCII-letter labels in section cards pass without fusing pieces", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>29%</p><p>甲</p></section>").ok).toBe(true);
    const mdEn = "| Product | Rate |\n|---|---|\n| A | 29% |";
    expect(validateWechatStructuralParity(mdEn, "<section><p>A</p><p>29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(mdEn, "<section><p>29%</p><p>A</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(mdEn, "<section><p>A</p><p>129%</p></section>").ok).toBe(false);
  });

  test("5055716737: terminal timestamp comparison uses epoch instants across timezone offsets", () => {
    const dir = tempDir("tz-epoch-");
    const f = join(dir, "u.jsonl");
    // Request at 11:00+02:00 = 09:00Z (1h BEFORE terminal at 10:00Z).
    writeFileSync(f, [
      JSON.stringify({ id: "a", session_id: "s1", ts: "2026-12-25T11:00:00+02:00", input: 100, cached: 50, output: 10 }),
      JSON.stringify({ event: "terminal", ts: "2026-12-25T10:00:00Z" }),
    ].join("\n"));
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(out.total.requests).toBe(1);
    expect(out.post_completion_wakeup?.requests ?? 0).toBe(0);
    // Row after terminal instant (11:00Z) goes to wakeup even with later +offset string comparison trap:
    writeFileSync(f, [
      JSON.stringify({ event: "terminal", ts: "2026-12-25T10:00:00Z" }),
      JSON.stringify({ id: "b", session_id: "s1", ts: "2026-12-25T11:00:00Z", input: 100, cached: 50, output: 10 }),
    ].join("\n"));
    const out2 = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(out2.total.requests).toBe(0);
    expect(out2.post_completion_wakeup.requests).toBe(1);
  });
});
