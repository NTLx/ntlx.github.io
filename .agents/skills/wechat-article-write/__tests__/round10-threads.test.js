#!/usr/bin/env bun
/**
 * Round-10 PR #15 review thread tests (beyond round10-matrix.test.js which holds the 78-case matrix).
 * Each test names its discussion_id / review summary item.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity } from "../scripts/content-parity-lib.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

describe("Round-10 review findings and threads", () => {
  test("5065196877: 据 Demo Day 财报 / 距 Demo Day 不到两个月 keep 进 YC 时 event time; 到 Demo Day 时 passes", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时，根据 Demo Day 财报显示，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("进 YC 时，据 Demo Day 财报显示，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("进 YC 时，距 Demo Day 不到两个月，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("到 Demo Day 时，公司已有 10k MRR。", l).ok).toBe(true);
  });

  test("5065197032: placeholder abbreviation dots/spaces (T.B.D., 待 定, T.O.D.O.) rejected; substantive reason passes", () => {
    for (const r of ["T.B.D.", "待 定", "T.O.D.O."]) {
      const ledger = "## 允许援引的事实\n无可证伪断言，理由：" + r + "\n";
      expect(validateLedgerStructure(ledger).ok, r).toBe(false);
      expect(checkClaimCoverage("按下开关即可。", ledger).ok, r).toBe(false);
    }
    const good = "## 允许援引的事实\n无可证伪断言，理由：仅演示如何检查是否启用缓存，本步骤为纯操作演示。\n";
    expect(validateLedgerStructure(good).ok).toBe(true);
  });

  test("5065196948: 本期 with Unicode minus (U+2212 / U+FF0D) fails; 甲 / 本期：29% and 本期：29% positive forms pass", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：29%，本期−15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：29%，本期－15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲 / 本期：29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>本期：29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>产品：甲</p><p>本期：29%</p></section>").ok).toBe(true);
  });

  test("5065202497: 第1组 value in second column is never split as rowKey", () => {
    const md = "| 产品 | 分组 |\n|---|---|\n| 甲 | 第1组 |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>第1组</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>分组：第1组</p><p>产品：甲</p></section>").ok).toBe(true);
  });

  test("5065197239: body code in section/div/blockquote and repeated same-paragraph deletion all verified per own occurrence", () => {
    const md = "运行 `git status`。\n\n## 结果\n\n运行 `git status`。\n";
    expect(validateWechatStructuralParity(md, "<p>运行 <code>git status</code>。</p><h2>结果</h2><section>运行 <code>gitstatus</code>。</section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>运行 <code>git status</code>。</p><h2>结果</h2><div>运行 <code>gitstatus</code>。</div>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>运行 <code>git status</code>。</p><h2>结果</h2><blockquote>运行 <code>gitstatus</code>。</blockquote>").ok).toBe(false);
    expect(validateWechatStructuralParity("运行 `git status`。\n\n运行 `git status`。\n", "<p>运行 <code>git status</code>。</p>").ok).toBe(false);
    // Historical span-rendered code preserved:
    expect(validateWechatStructuralParity(md, "<p>运行 <span>git status</span>。</p><h2>结果</h2><p>运行 <span>git status</span>。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity("运行 `git status`。\n\n结果 `ok`。\n", "<p>运行 <span>git status</span>。</p><p>结果 <code>ok</code>。</p>").ok).toBe(true);
  });

  test("5065191947 (Codex): inline-code semicolons and Chinese commas inside cards are never split as separators", () => {
    expect(validateWechatStructuralParity("| 产品 | 命令 |\n|---|---|\n| 甲 | `git status; git diff` |", "<section><p>甲</p><p><code>git status; git diff</code></p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity("| 产品 | 命令 |\n|---|---|\n| 甲 | `print(\"a，b\")` |", "<section><p>甲</p><p><code>print(\"a，b\")</code></p></section>").ok).toBe(true);
    // Tampered command still rejected:
    expect(validateWechatStructuralParity("| 产品 | 命令 |\n|---|---|\n| 甲 | `git status; git diff` |", "<section><p>甲</p><p><code>git status;git diff</code></p></section>").ok).toBe(false);
  });

  test("5065191953 (Codex): paired tildes inside URL destinations preserved in markdown and structural parity", () => {
    expect(validateMarkdownParity("[文档](https://example.com/a~~b~~)", "[文档](https://example.com/ab)").ok).toBe(false);
    expect(validateMarkdownParity("[文档](https://example.com/a~~b~~)", "[文档](https://example.com/a~~b~~)").ok).toBe(true);
    expect(validateWechatStructuralParity("见 [文档](https://example.com/a~~b~~)。", "<p>见 文档（链接：https://example.com/ab）。</p>").ok).toBe(false);
    expect(validateWechatStructuralParity("见 [文档](https://example.com/a~~b~~)。", "<p>见 文档（链接：https://example.com/a~~b~~）。</p>").ok).toBe(true);
  });

  test("5065202502: replaying the same terminal request (same session + id) is idempotent for window assignment (100/200)", () => {
    const dir = mkdtempSync(join(tmpdir(), "m1-replay-"));
    try {
      const f = join(dir, "u.jsonl");
      for (const flagProp of [{ terminal: true }, { event: "terminal" }, { kind: "terminal" }]) {
        const term = { id: "r", session_id: "s1", input: 100, cached: 50, output: 10, ...flagProp };
        writeFileSync(f, [
          JSON.stringify(term),
          JSON.stringify({ ...term }),
          JSON.stringify({ id: "n", session_id: "s1", input: 200, cached: 20, output: 10 }),
        ].join("\n"));
        const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
        expect(out.total.requests).toBe(1);
        expect(out.total.input).toBe(100);
        expect(out.post_completion_wakeup.requests).toBe(1);
        expect(out.post_completion_wakeup.input).toBe(200);
      }
      // Different-id independent terminal still cuts a separate boundary; late-timestamped record before terminal ts stays in production:
      writeFileSync(f, [
        JSON.stringify({ id: "t1", session_id: "s1", ts: "2026-12-25T10:00:00Z", input: 100, cached: 50, output: 10, terminal: true }),
        JSON.stringify({ id: "late", session_id: "s1", ts: "2026-12-25T09:00:00Z", input: 30, cached: 10, output: 5 }),
      ].join("\n"));
      const late = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
      expect(late.total.input).toBe(130);
      expect(late.post_completion_wakeup?.input ?? 0).toBe(0);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("5065202510: explicit zero usage or cache_write-only terminal rows count as 1 request; combined and split forms equivalent", () => {
    const dir = mkdtempSync(join(tmpdir(), "m1-zero-"));
    try {
      const f = join(dir, "u.jsonl");
      // 1) cache_write-only terminal with 0 input/cached/output:
      const cwTerm = { id: "t", session_id: "s1", input: 0, cached: 0, output: 0, cache_write: 100, terminal: true };
      const cwWake = { id: "w", session_id: "s1", input: 200, cached: 20, output: 10 };
      writeFileSync(f, [JSON.stringify(cwTerm), JSON.stringify(cwWake)].join("\n"));
      const outCombined = JSON.parse(runBun("evals/analyze-run.mjs", [f, "--has-cache-write"]).stdout);
      expect(outCombined.total.requests).toBe(1);
      expect(outCombined.total.cache_write).toBe(100);
      expect(outCombined.post_completion_wakeup.input).toBe(200);

      // Split into a usage row + pure terminal marker (equivalent accounting):
      const cwSplitUsage = { id: "t", session_id: "s1", input: 0, cached: 0, output: 0, cache_write: 100 };
      const pureMarker = { session_id: "s1", event: "terminal" };
      writeFileSync(f, [JSON.stringify(cwSplitUsage), JSON.stringify(pureMarker), JSON.stringify(cwWake)].join("\n"));
      const outSplit = JSON.parse(runBun("evals/analyze-run.mjs", [f, "--has-cache-write"]).stdout);
      expect(outSplit.total.requests).toBe(1);
      expect(outSplit.total.cache_write).toBe(100);
      expect(outSplit.post_completion_wakeup.input).toBe(200);

      // 2) Explicit three zeros without cache_write:
      const zeroTerm = { id: "t", input: 0, cached: 0, output: 0, terminal: true };
      writeFileSync(f, [JSON.stringify(zeroTerm)].join("\n"));
      const outZero = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
      expect(outZero.total.requests).toBe(1);

      // 3) Pure marker `{"terminal":true}` still adds NO requests:
      writeFileSync(f, [JSON.stringify({ id: "a", input: 50, cached: 10, output: 5 }), JSON.stringify({ terminal: true })].join("\n"));
      const outPure = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
      expect(outPure.total.requests).toBe(1);
      expect(outPure.total.input).toBe(50);

      // 4) Normalizer-produced terminal lines vs direct combined input produce identical production/wakeup summaries:
      const hostFile = join(dir, "host.jsonl");
      writeFileSync(hostFile, [
        JSON.stringify({ id: "a", input: 100, cached: 50, output: 10 }),
        JSON.stringify({ id: "t", terminal: true, usage: { input_tokens: 0, cached_tokens: 0, output_tokens: 0 } }),
        JSON.stringify({ id: "w", input: 200, cached: 20, output: 10 }),
      ].join("\n"));
      const norm = runBun("evals/normalize-host-jsonl.mjs", [hostFile, "--input-mode", "includes-cached"]);
      expect(norm.status).toBe(0);
      const nf = join(dir, "norm.jsonl");
      writeFileSync(nf, norm.stdout);
      const viaNorm = JSON.parse(runBun("evals/analyze-run.mjs", [nf]).stdout);
      expect(viaNorm.total.input).toBe(100);
      expect(viaNorm.post_completion_wakeup.input).toBe(200);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
