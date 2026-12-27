#!/usr/bin/env bun
/**
 * Round-8 PR #15 review regression tests (15 threads, 8 P1 + 7 P2) plus verbatim 18+18 new matrices.
 * Verifies convergence invariants: forward-only position consumption, complete-field comparison, literal code preservation.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity } from "../scripts/content-parity-lib.mjs";
import { classifyInnerClippedItem } from "../scripts/wechat-mobile-preview.mjs";
import { buildDeriveInvocation } from "../scripts/gzh-fidelity-lib.mjs";
import { chmodSync } from "node:fs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";

test("同一章节两张表按 H3 时段顺序消费，禁止先向后找再回头匹配 (verbatim 18-case)", () => {
  const mdTable = v => "| 产品 | 增长率 |\n| --- | --- |\n| 甲 | " + v + " |";
  const md = "## 经营数据\n\n### 上半年\n\n" + mdTable("29%") + "\n\n### 下半年\n\n" + mdTable("15%");
  const layout = {
    p: v => "<p>甲增长率" + v + "</p>",
    card: v => "<section><p>甲</p><p>" + v + "</p></section>",
    table: v => "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>" + v + "</td></tr></table>"
  };
  const failures = [];
  for (const a of Object.keys(layout)) for (const b of Object.keys(layout)) {
    for (const swapped of [false, true]) {
      const h = "<h2>经营数据</h2><h3>上半年</h3>" + layout[a](swapped ? "15%" : "29%")
        + "<h3>下半年</h3>" + layout[b](swapped ? "29%" : "15%");
      const { ok } = validateWechatStructuralParity(md, h);
      if (ok !== !swapped) failures.push({ a, b, swapped, ok });
    }
  }
  expect(failures).toEqual([]);
});

test("卡片保留完整数值字段，逗号不能把坏字段变成正确前缀 (verbatim 18-case)", () => {
  const failures = [];
  for (const [src, shown, want] of [
    ["1", "1,5000", false], ["1,500", "1,5000", false],
    ["1,234,567", "1234567", true], ["1234567", "1,234,567", true],
    ["1,234,567", "1,234,567", true], ["1,234,567", "1,234", false]
  ]) {
    const md = "| 产品 | 指标 |\n| --- | --- |\n| 甲 | " + src + " |";
    for (const parts of [[shown], ["指标：" + shown], ["指标", shown]]) {
      const h = "<section><p>甲</p>" + parts.map(x => "<p>" + x + "</p>").join("") + "</section>";
      const { ok } = validateWechatStructuralParity(md, h);
      if (ok !== want) failures.push({ src, parts, want, ok });
    }
  }
  expect(failures).toEqual([]);
});

describe("Round-8 review threads (all 15 discussion IDs covered above & below)", () => {
  test("5063870580: claim-ledger-lib.mjs passes `node --check` ESM syntax check without duplicate declarations", () => {
    const r = spawnSync("node", ["--check", resolve(PROJECT, ".agents/skills/wechat-article-write/scripts/claim-ledger-lib.mjs")], { encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
  });

  test("5063864814: source disclosure with 显示 and relative-time 离…还有 do not override 进 YC 时; Demo Day direct forms pass", () => {
    const l = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时，据 Demo Day 公布的财报显示，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("进 YC 时，离 Demo Day 还有两个月，公司已有 10k MRR。", l).ok).toBe(false);
    expect(checkClaimCoverage("到 Demo Day 时，据 Demo Day 公布的财报显示，公司已有 10k MRR。", l).ok).toBe(true);
    expect(checkClaimCoverage("到 Demo Day 时，公司已有 10k MRR。", l).ok).toBe(true);
  });

  test("5063864930: punctuation-decorated placeholders (待补！/ 待定！ / TODO!) rejected", () => {
    for (const r of ["待补！", "待定！", "TODO!", "TODO！", "！待补！"]) {
      expect(validateLedgerStructure("## 允许援引的事实\n无可证伪断言，理由：" + r + "\n").ok, r).toBe(false);
    }
  });

  test("5063864868: period+column+value bound together across periods; same-period duplicate label still fails when other col missing", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率上期29%，本期15%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率上期15%，本期29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>本期</p><p>增长率：29%</p><p>上期</p><p>增长率：15%</p></section>").ok).toBe(true);
    // Same-period duplicate label cannot cover missing 流失率 (still fails):
    const md2 = "| 产品 | 增长率 | 流失率 |\n|---|---|---|\n| 甲 | 29% | 29% |";
    expect(validateWechatStructuralParity(md2, "<section><p>甲</p><p>增长率：29%</p><p>增长率：29%</p></section>").ok).toBe(false);
  });

  test("5063870569: H3 cross-period tables strictly forward-only (also covered by 18-case matrix above)", () => {
    const md = "## 经营数据\n\n### 上半年\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n### 下半年\n\n| 产品 | 增长率 |\n|---|---|\n| 甲 | 15% |";
    expect(validateWechatStructuralParity(md, "<h2>经营数据</h2><h3>上半年</h3><p>甲增长率15%</p><h3>下半年</h3><p>甲增长率29%</p>").ok).toBe(false);
  });

  test("5063870571: empty header column preserves original column index for labels and cells", () => {
    const md = "| 产品 | | 增长率 |\n| --- | --- | --- |\n| 甲 | 15% | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>15%</p><p>增长率：29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p>增长率：15%</p><p>29%</p></section>").ok).toBe(false);
  });

  test("5063870574: unlabelled data columns compare in source order (免费版/专业版 不支持/支持 swap fails; explicit label pairs swap passes)", () => {
    const md = "| 功能 | 免费版 | 专业版 |\n|---|---|---|\n| 导出 | 不支持 | 支持 |";
    expect(validateWechatStructuralParity(md, "<section><p>导出</p><p>支持</p><p>不支持</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>导出</p><p>不支持</p><p>支持</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>导出</p><p>专业版：支持</p><p>免费版：不支持</p></section>").ok).toBe(true);
    // Extra value beyond columns fails:
    expect(validateWechatStructuralParity("| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |", "<section><p>甲</p><p>29%</p><p>15%</p></section>").ok).toBe(false);
  });

  test("5063864978: code spaces in cards and double spaces in native <code> cells preserved verbatim", () => {
    const md = "| 产品 | 命令 |\n|---|---|\n| 甲 | `git status` |";
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p><code>gitstatus</code></p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>甲</p><p><code>git status</code></p></section>").ok).toBe(true);
    const mdDouble = "| 产品 | 命令 |\n|---|---|\n| 甲 | `echo  hi` |";
    expect(validateWechatStructuralParity(mdDouble, "<table><tr><th>产品</th><th>命令</th></tr><tr><td>甲</td><td><code>echo  hi</code></td></tr></table>").ok).toBe(true);
    expect(validateWechatStructuralParity(mdDouble, "<table><tr><th>产品</th><th>命令</th></tr><tr><td>甲</td><td><code>echo hi</code></td></tr></table>").ok).toBe(false);
  });

  test("5063833488: mixed code cell checks non-code prose too (不要执行 cannot disappear leaving code)", () => {
    const md = "| 动作 | 命令 |\n|---|---|\n| 危险操作 | 不要执行 `git reset --hard` |";
    const good = "<table><tr><th>动作</th><th>命令</th></tr><tr><td>危险操作</td><td>不要执行 <code>git reset --hard</code></td></tr></table>";
    const lostProse = "<table><tr><th>动作</th><th>命令</th></tr><tr><td>危险操作</td><td><code>git reset --hard</code></td></tr></table>";
    expect(validateWechatStructuralParity(md, good).ok).toBe(true);
    expect(validateWechatStructuralParity(md, lostProse).ok).toBe(false);
  });

  test("5063833492: substantive parentheses in values O(n) and 支持（实验性） preserved; period note still stripped", () => {
    expect(validateWechatStructuralParity("| 指标 | 复杂度 |\n|---|---|\n| 甲 | O(n) |".replace("| 指标 | 复杂度 |", "| 产品 | 指标 |").replace("|---|---|\n| 甲 | O(n) |", "|---|---|\n| 甲 | O(n) |"), "<section><p>甲</p><p>O(n)</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity("| 产品 | 指标 |\n|---|---|\n| 甲 | O(n) |", "<section><p>产品：甲</p><p>指标：O(n)</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity("| 产品 | 状态 |\n|---|---|\n| 甲 | 支持（实验性） |", "<section><p>甲</p><p>支持（实验性）</p></section>").ok).toBe(true);
  });

  test("5063870577: code spans in prose checked per-block (first correct code cannot prove second wrong code)", () => {
    const md = "请执行 `git status`。\n\n## 结果\n\n运行 `git status`。\n";
    expect(validateWechatStructuralParity(md, "<p>请执行 <code>git status</code>。</p><h2>结果</h2><p>运行 <code>gitstatus</code>。</p>").ok).toBe(false);
    // Both rendered with span tags: normal HTML rendering -> passes without false positive:
    expect(validateWechatStructuralParity(md, "<p>请执行 <span>git status</span>。</p><h2>结果</h2><p>运行 <span>git status</span>。</p>").ok).toBe(true);
  });

  test("5063870579: 7-column row split into 7 standalone <p>s passes; missing or wrong last column fails", () => {
    const md = "| 地区 | 产量 | 成本 | 利润 | 销售 | 门店 | 服务 |\n|---|---|---|---|---|---|---|\n| 华东 | 10 | 20 | 30 | 40 | 50 | 60 |";
    const cols = ["华东", "10", "20", "30", "40", "50", "60"];
    expect(validateWechatStructuralParity(md, cols.map(c => `<p>${c}</p>`).join("")).ok).toBe(true);
    expect(validateWechatStructuralParity(md, cols.slice(0, 6).map(c => `<p>${c}</p>`).join("")).ok).toBe(false);
    expect(validateWechatStructuralParity(md, [...cols.slice(0, 6), "61"].map(c => `<p>${c}</p>`).join("")).ok).toBe(false);
  });

  test("5063865086: derive command real Bash equivalence (also in round7) — direct unit assertion on buildDeriveInvocation", () => {
    const dir = tempDir("b d ");
    const stubDir = join(dir, "bin");
    const { mkdirSync } = require("node:fs");
    mkdirSync(stubDir, { recursive: true });
    const scriptPath = join(dir, "describe-gzh-theme.mjs");
    writeFileSync(join(stubDir, "bun"), '#!/bin/sh\nprintf "%s\\n" "$@" > "' + join(dir, "out.txt") + '"\n');
    chmodSync(join(stubDir, "bun"), 0o755);
    const src = join(dir, "s 源.md");
    const inv = buildDeriveInvocation("red-white", src, scriptPath);
    const r = spawnSync("bash", ["-c", inv.derive_command], { env: { ...process.env, PATH: stubDir + ":" + process.env.PATH }, encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(readFileSync(join(dir, "out.txt"), "utf8").trim().split("\n")).toEqual(inv.derive_argv.slice(1));
  });
});
