#!/usr/bin/env bun
/**
 * Round-5 PR #15 review regression tests (7 P1 + 4 P2 = 11 threads).
 * Verifies three underlying contracts:
 *   1. Fact timing distinguishes event time vs source disclosure vs relative time.
 *   2. Unified decoded text fidelity, exact value matching & once-only block consumption.
 *   3. Process lifecycle strictly separates exit, completion, timeout and cancellation.
 * Each test name carries the GitHub discussion_id.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity, extractSubstantiveMarkdownBlockEntries } from "../scripts/content-parity-lib.mjs";
import { checkMobilePreview } from "../scripts/wechat-mobile-preview.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

describe("Round-5 P1 findings (7)", () => {
  test("5059962987: source disclosure timing / relative-time benchmarks never override revenue event time; correct timing passes", () => {
    const ledger = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时，根据 Demo Day 公布的财报，公司已有 10k MRR。", ledger).ok).toBe(false);
    expect(checkClaimCoverage("进 YC 时，距离 Demo Day 还有两个月，公司已有 10k MRR。", ledger).ok).toBe(false);
    expect(checkClaimCoverage("到 Demo Day 时，公司已有 10k MRR。", ledger).ok).toBe(true);
  });

  test("5059963058: label binds FIRST value token only (parenthetical prior-period 29% cannot rescue wrong current 15%)", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<p>甲增长率 15%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲增长率 15%（上期 29%）</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲增长率 29%（上期 15%）</p>").ok).toBe(true);
  });

  test("5059963109: entity-containing body prose located by shared decoded mapping; wrong/missing cards blocked; genuine duplicate text after table passes", () => {
    const md = "A&B 报告，甲增长率29%。\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<p>A&amp;B 报告，甲增长率29%。</p><section><p>甲</p><p>129%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>A&amp;B 报告，甲增长率29%。</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>A&amp;B 报告，甲增长率29%。</p><section><p>甲</p><p>29%</p></section>").ok).toBe(true);
    const mdAfter = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n甲增长率29%。";
    expect(validateWechatStructuralParity(mdAfter, "<section><p>甲增长率29%。</p></section><p>甲增长率29%。</p>").ok).toBe(true);
  });

  test("5059963222: labelled and unlabelled text values share bounded equality (A != AB; 支持 != 不支持)", () => {
    const mdAB = "| Product | Rate |\n|---|---|\n| A | 29% |\n| AB | 15% |";
    expect(validateWechatStructuralParity(mdAB, "<p>Product: AB, Rate: 29%</p><p>Product: AB, Rate: 15%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(mdAB, "<p>Product: A, Rate: 29%</p><p>Product: AB, Rate: 15%</p>").ok).toBe(true);
    const mdFn = "| 功能 | 状态 |\n|---|---|\n| 搜索 | 支持 |";
    expect(validateWechatStructuralParity(mdFn, "<p>功能：搜索，状态：不支持</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(mdFn, "<p>功能：搜索，状态：支持</p>").ok).toBe(true);
  });

  test.skipIf(process.platform === "win32")("5059968141: worker ready then scheduled to complete at 460ms is NOT aborted by leader exit -> completes with exit 0; timeout abort is reported as timeout", () => {
    const root = tempDir("ready-worker-");
    const slug = "2026-12-26-ready-worker";
    mkdirSync(join(root, slug), { recursive: true });
    const resultFile = join(root, "worker-result.txt");
    const readyFile = join(root, "ready.flag");
    const script = `const fs=require("fs"),{spawn}=require("child_process");const w=spawn("node",["-e",\`require('fs').writeFileSync('${readyFile}','1');process.on('SIGTERM',()=>{require('fs').writeFileSync('${resultFile}','aborted-term');process.exit(42)});setTimeout(()=>{require('fs').writeFileSync('${resultFile}','completed');process.exit(0)},460)\`],{stdio:"ignore"});const t=setInterval(()=>{if(fs.existsSync('${readyFile}')){clearInterval(t);process.exit(0)}},10);`;
    const r = runBun("scripts/native-command.mjs", ["--timeout-ms", "1500", slug, "--", "node", "-e", script], { PIPELINE_POSTS_ROOT: root });
    expect(r.status).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.status).toBe("success");
    expect(out.timed_out).toBe(false);
    expect(readFileSync(resultFile, "utf8")).toBe("completed");
    // Control case without timeout also completes naturally:
    writeFileSync(resultFile, "");
    const r2 = runBun("scripts/native-command.mjs", [slug, "--", "node", "-e", script], { PIPELINE_POSTS_ROOT: root });
    expect(r2.status).toBe(0);
    expect(readFileSync(resultFile, "utf8")).toBe("completed");
  }, 15000);

  test("5059968147: code literals max(1,100) vs max(1100) and x=1 vs x＝1 fail BOTH parity checks; original passes", () => {
    const srcMd = "| 名称 | 命令 |\n| --- | --- |\n| 甲 | `max(1,100)` |\n";
    const changedMd = "| 名称 | 命令 |\n| --- | --- |\n| 甲 | `max(1100)` |\n";
    expect(validateMarkdownParity(srcMd, srcMd).ok).toBe(true);
    expect(validateMarkdownParity(srcMd, changedMd).ok).toBe(false);
    expect(validateWechatStructuralParity(srcMd, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td><code>max(1,100)</code></td></tr></table>").ok).toBe(true);
    expect(validateWechatStructuralParity(srcMd, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td><code>max(1100)</code></td></tr></table>").ok).toBe(false);

    const eqMd = "| 名称 | 命令 |\n|---|---|\n| 甲 | `x=1` |";
    expect(validateWechatStructuralParity(eqMd, "<table><tr><th>名称</th><th>命令</th></tr><tr><td>甲</td><td>x＝1</td></tr></table>").ok).toBe(false);
    expect(validateMarkdownParity(eqMd, "| 名称 | 命令 |\n|---|---|\n| 甲 | `x＝1` |").ok).toBe(false);
    // Regression for `<lov-write>` kept:
    expect(validateMarkdownParity("| 名称 | 命令 |\n|---|---|\n| 甲 | `<lov-write>` |", "| 名称 | 命令 |\n|---|---|\n| 甲 | `<lov-read>` |").ok).toBe(false);
  });

  test("5059968150: unit completeness 10GB != 10GB/s, 10TB != 10TBps, 10TBps == 10TBps; 1,500 美元 with or without label prefix passes", () => {
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 10GB |", "<section><p>甲</p><p>10GB/s</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 10TB |", "<section><p>甲</p><p>10TBps</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | 10TBps |", "<section><p>甲</p><p>10TBps</p></section>").ok).toBe(true);
    const mdMoney = "| 产品 | 指标 |\n|---|---|\n| 甲 | 1,500 美元 |";
    expect(validateWechatStructuralParity(mdMoney, "<section><p>甲</p><p>指标：1,500 美元</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(mdMoney, "<section><p>甲</p><p>1,500 美元</p></section>").ok).toBe(true);
  });
});

describe("Round-5 P2 findings (4)", () => {
  test("5059963169: pure placeholder reasons (稍后再补 / 待补充 / 待确认后补充) rejected; real reason with 是否 passes", () => {
    for (const r of ["稍后再补。", "待补充。", "待确认后补充。"]) {
      const b = "## 允许援引的事实\n无可证伪断言，理由：" + r + "\n";
      expect(validateLedgerStructure(b).ok, r).toBe(false);
      expect(checkClaimCoverage("按下开关即可。", b).ok, r).toBe(false);
    }
    expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：仅介绍如何检查是否启用缓存。\n").ok).toBe(true);
  });

  test("5059931843: entity-escaped literal in Markdown prose (&lt;name&gt;) preserved in both parity checks", () => {
    const md = "## A\n\n参数是 &lt;name&gt;。\n";
    expect(extractSubstantiveMarkdownBlockEntries(md)[0].text).toBe("参数是<name>。");
    expect(validateWechatStructuralParity(md, "<h2>A</h2><p>参数是 &lt;name&gt;。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<h2>A</h2><p>参数是。</p>").ok).toBe(false);
    expect(validateMarkdownParity(md, "## A\n\n参数是。\n").ok).toBe(false);
  });

  test("5059931848: untimestamped global terminal not reopened by later session timestamped terminal", () => {
    const dir = tempDir("ut-term-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      JSON.stringify({ id: "a", session_id: "s1", ts: "2026-12-25T09:00:00Z", input: 100, cached: 50, output: 10 }),
      JSON.stringify({ event: "terminal" }), // global terminal without ts
      JSON.stringify({ id: "b", session_id: "s1", ts: "2026-12-25T10:00:00Z", input: 200, cached: 100, output: 20 }),
      JSON.stringify({ event: "terminal", session_id: "s1", ts: "2026-12-25T11:00:00Z" }),
    ].join("\n"));
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [f]).stdout);
    expect(out.total.requests).toBe(1);
    expect(out.total.input).toBe(100);
    expect(out.post_completion_wakeup.requests).toBe(1);
    expect(out.post_completion_wakeup.input).toBe(200);
  });

  test("5059931856: readable content clipped inside overflow:hidden ancestor reported as issue (375px viewport)", async () => {
    const dir = tempDir("clip-mobile-");
    const html = join(dir, "clipped.html");
    writeFileSync(html, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}.wrap{overflow-x:hidden;width:100%}p.fixed{width:900px;white-space:nowrap}</style><div class="wrap" id="js_content"><p class="fixed">这是一段非常宽的正文内容被固定宽度撑开超出了移动端屏幕的可读范围无法看到</p></div>`);
    const r = await checkMobilePreview(html, { widths: [375] });
    if (r.mode !== "structural-only") {
      expect(r.ok).toBe(false);
      expect(r.issues.some(i => i.includes("clipped"))).toBe(true);
    }
  }, 30000);
});
