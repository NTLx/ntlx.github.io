#!/usr/bin/env bun
/**
 * Round-11 PR #15 review thread tests (round11-matrix.test.js holds the 68-case matrix verbatim).
 * Each test names its discussion_id / review summary item and runs against real Bun + native remark.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity, astInlineVisible } from "../scripts/content-parity-lib.mjs";

const SKILL = resolve(import.meta.dir, "..");
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";

function runChain(hostRows, normFlags = [], anaFlags = []) {
  const dir = mkdtempSync(join(tmpdir(), "r11-chain-"));
  try {
    const hostFile = join(dir, "host.jsonl");
    const normFile = join(dir, "norm.jsonl");
    writeFileSync(hostFile, hostRows.map((r) => JSON.stringify(r)).join("\n") + "\n");
    const n = spawnSync(process.execPath, [resolve(SKILL, "evals/normalize-host-jsonl.mjs"), hostFile, ...normFlags], { encoding: "utf8" });
    if (n.status !== 0) throw new Error(n.stderr);
    writeFileSync(normFile, n.stdout);
    const a = spawnSync(process.execPath, [resolve(SKILL, "evals/analyze-run.mjs"), normFile, ...anaFlags], { encoding: "utf8" });
    if (a.status !== 0) throw new Error(a.stderr);
    return { normalized: n.stdout.trim().split("\n").map((l) => JSON.parse(l)), analysis: JSON.parse(a.stdout) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("Round-11 review findings and threads", () => {
  test("5065445963 (F2): attribution prefixes (据称/据创始人回忆/据他透露) keep 进 YC 时 event time; 只剩 relative offset also skipped", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    for (const t of [
      "据称进 YC 时，公司已有 10k MRR。",
      "据创始人回忆进 YC 时，公司已有 10k MRR。",
      "据他透露进 YC 时，公司已有 10k MRR。",
      "进 YC 时，距 Demo Day 只剩两个月，公司已有 10k MRR。",
      "进 YC 时，距离 Demo Day 只剩两个月，公司已有 10k MRR。",
      "进 YC 时，据 Demo Day 财报显示，公司已有 10k MRR。",
      "进 YC 时，距 Demo Day 不到两个月，公司已有 10k MRR。",
    ]) {
      expect(checkClaimCoverage(t, l).ok).toBe(false);
    }
    for (const t of [
      "据称到 Demo Day 时，公司已有 10k MRR。",
      "据创始人回忆到 Demo Day 时，公司已有 10k MRR。",
      "据他透露到 Demo Day 时，公司已有 10k MRR。",
      "到 Demo Day 时，据 Demo Day 公布的财报显示，公司已有 10k MRR。",
    ]) {
      expect(checkClaimCoverage(t, l).ok).toBe(true);
    }
    const ycLedger = L(["- 公司已有 10k MRR ← 进 YC 时 ten k MRR"]);
    expect(checkClaimCoverage("据称进 YC 时，公司已有 10k MRR。", ycLedger).ok).toBe(true);
  });

  test("5065446019 (W1): standalone label missing its value is NOT silently treated as unlabelled", () => {
    const md = "| 产品 | 增长率 | 利润率 |\n| --- | --- | --- |\n| 甲 | 29% | 15% |";
    // Label followed immediately by another label (missing value in between) must fail, not shift values.
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率</p><p>利润率</p><p>15%</p></section>").ok).toBe(false);
    // Correct order with standalone labels passes; swapped values fail (also in round11-matrix).
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率</p><p>29%</p><p>利润率</p><p>15%</p></section>").ok).toBe(true);
  });

  test("5065446083 (W1): code spans compare verbatim while ordinary numeric negative minus folding is preserved", () => {
    const s = "| 产品 | 命令 |\n| --- | --- |\n| 甲 | `git --version` |";
    expect(validateWechatStructuralParity(s, "<section><p>甲</p><p>命令：<code>git --version</code></p></section>").ok).toBe(true);
    // Non-code numeric cell keeps − / - equivalence:
    const n = "| 产品 | 增长率 |\n| --- | --- |\n| 甲 | -15% |";
    expect(validateWechatStructuralParity(n, "<section><p>甲</p><p>−15%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(n, "<section><p>甲</p><p>增长率：−15%</p></section>").ok).toBe(true);
  });

  test("5065446161 / 5065446219 / 5065450514 (W1): formatted H3, code attributes at paragraph start, surrogate-pair entities", () => {
    const md = "`git status`。";
    expect(validateWechatStructuralParity(md, '<p><code class="hl">git status</code>。</p>').ok).toBe(true);
    expect(validateWechatStructuralParity(md, '<p><code class="hl">gitstatus</code>。</p>').ok).toBe(false);
    for (const ent of ["&#128512;", "&#x1F600;", "😀"]) {
      expect(validateWechatStructuralParity("😀运行 `git status`。", `<p>${ent}运行 <code>git status</code>。</p>`).ok).toBe(true);
      expect(validateWechatStructuralParity("😀运行 `git status`。", `<p>${ent}运行 <code>gitstatus</code>。</p>`).ok).toBe(false);
    }
    expect(validateWechatStructuralParity("😀😀运行 `git status`。", "<p>&#128512;&#x1F600;运行 <code>git status</code>。</p>").ok).toBe(true);
  });

  test("5065407852 (W1 / Codex): reference-style links resolve definitions via native remark AST", () => {
    const md = (u) => `## 正文\n\n见 [文档][ref]。\n\n[ref]: ${u}\n`;
    expect(validateMarkdownParity(md("https://example.com/original"), md("https://example.com/original")).ok).toBe(true);
    expect(validateMarkdownParity(md("https://example.com/original"), md("https://example.com/different")).ok).toBe(false);
    expect(validateWechatStructuralParity(md("https://example.com/original"), "<h2>正文</h2><p>见文档（链接：https://example.com/original）。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md("https://example.com/original"), "<h2>正文</h2><p>见文档（链接：https://example.com/different）。</p>").ok).toBe(false);
    // Hand-built remark AST shape (linkReference + definition map passed explicitly):
    const node = { type: "paragraph", children: [{ type: "text", value: "见 " }, { type: "linkReference", identifier: "ref", label: "ref", children: [{ type: "text", value: "文档" }] }, { type: "text", value: "。" }] };
    const defs = new Map([["ref", { type: "definition", identifier: "ref", url: "https://example.com/original" }]]);
    expect(astInlineVisible(node, { definitions: defs })).toContain("https://example.com/original");
    // Table cell reference link also resolves:
    const t = (u) => `| 名称 | 链接 |\n| --- | --- |\n| 文档 | [官网][ref] |\n\n[ref]: ${u}\n`;
    expect(validateMarkdownParity(t("https://a.example"), t("https://b.example")).ok).toBe(false);
  });

  test("5065407849 + 5065450519 (M1 / Codex): normalizer -> analyzer chain preserves replay identity and cache_write-only usage", () => {
    const term = { session_id: "s1", id: "r", input: 100, cached: 50, output: 10, terminal: true };
    const later = { session_id: "s1", id: "r2", input: 200, cached: 100, output: 20 };
    for (const rows of [[term, later], [term, term, later]]) {
      const { normalized, analysis } = runChain(rows);
      expect(analysis.total.requests).toBe(1);
      expect(analysis.total.input).toBe(100);
      expect(analysis.windows.post_completion_wakeup.requests).toBe(1);
      expect(analysis.windows.post_completion_wakeup.input).toBe(200);
      expect(normalized.filter((r) => r.event === "terminal").every((r) => r.id === "r")).toBe(true);
    }
    // Three pure marker forms via normalizer (single & repeated delivery) stay 100/200:
    for (const pure of [{ session_id: "s1", event: "terminal" }, { session_id: "s1", terminal: true }, { session_id: "s1", kind: "terminal" }]) {
      for (const reps of [1, 2]) {
        const { analysis } = runChain([{ session_id: "s1", id: "a", input: 100, cached: 50, output: 10 }, ...Array(reps).fill(pure), later]);
        expect(analysis.total.input).toBe(100);
        expect(analysis.windows.post_completion_wakeup.input).toBe(200);
      }
    }
    // cache_write-only terminal record survives normalization with missing fields kept missing:
    for (const flags of [["--has-cache-write"], []]) {
      const { analysis } = runChain([{ session_id: "s", id: "r", cache_write: 100, terminal: true }], [], flags);
      expect(analysis.total.requests).toBe(1);
      expect(analysis.total.cache_write).toBe(100);
      expect(analysis.total.incomplete_usage_records).toBe(1);
    }
    // Nested usage explicit terminal also keeps boundary id so replay is idempotent:
    const nested = { session_id: "s1", id: "n1", message: { usage: { input_tokens: 100, cache_read_input_tokens: 50, output_tokens: 10 } }, terminal: true };
    const nestedLater = { session_id: "s1", id: "n2", message: { usage: { input_tokens: 200, cache_read_input_tokens: 100, output_tokens: 20 } } };
    const { analysis: nestedA } = runChain([nested, nested, nestedLater], ["--input-mode", "includes-cached"]);
    expect(nestedA.total.input).toBe(100);
    expect(nestedA.windows.post_completion_wakeup.input).toBe(200);
  });
});
