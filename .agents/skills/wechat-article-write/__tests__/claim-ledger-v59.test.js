#!/usr/bin/env bun
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { extractLedgerRows, extractClaims, checkClaimCoverage, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });

const ledger = (rows) => `# Understanding Brief\n\n## 允许援引的事实\n${rows}\n`;

describe("F1 unified ledger parsing", () => {
  test("H1 containing 账本/信任账本 never shadows the real H2 ledger; absolute file line numbers", () => {
    const withH1 = "# Understanding Brief — 信任账本\n\n" + ledger("- 甲增长29% ← S1");
    expect(extractLedgerRows(withH1).rows.length).toBe(1);
    expect(extractLedgerRows(withH1).rows[0].line).toBe(6);
    expect(checkClaimCoverage("甲增长29%。", withH1).ok).toBe(true);

    const missingLine = "# Understanding Brief — 信任账本\n\n## 证据\n文字。\n\n## 允许援引的事实\n- 缺来源坏行\n";
    const l = extractLedgerRows(missingLine);
    expect(l.errors[0].code).toBe("MISSING_SOURCE");
    expect(l.errors[0].line).toBe(7);
  });

  test("H3 shorthand arrow rows without list marker parse; fenced examples and narrative never register facts", () => {
    const shorthand = "## 允许援引的事实\n### 财务\n恢复耗时数天 ← \"took days\"（原文）\n";
    expect(extractLedgerRows(shorthand).rows.length).toBe(1);
    const fenced = "## 允许援引的事实\n```markdown\n- 示例增长50% ← 假来源\n```\n普通说明文字，无箭头。\n";
    const l = extractLedgerRows(fenced);
    expect(l.rows.length).toBe(0);
    expect(validateLedgerStructure(fenced).code).toBe("LEDGER_NO_ROWS");
  });

  test("two same-priority ledger headings are a conflict with locations, never silently first", () => {
    const two = "## 允许援引的事实\n- 甲增长29% ← S1\n\n## 允许援引的事实\n- 乙增长15% ← S2\n";
    const l = extractLedgerRows(two);
    expect(l.rows).toEqual([]);
    expect(l.errors[0].code).toBe("AMBIGUOUS_LEDGER_SECTION");
    expect(l.errors[0].fix).toContain("1");
    expect(l.errors[0].fix).toContain("4");
  });

  test("explicit no-assertion rationale is legal for tutorials, but real claims still get blocked", () => {
    const noAssert = "## 允许援引的事实\n本项目不产生外部可证伪断言，理由见适用范围。\n";
    expect(validateLedgerStructure(noAssert).ok).toBe(true);
    expect(checkClaimCoverage("操作只需三步说明，没有外部指标。", noAssert).ok).toBe(true);
    expect(checkClaimCoverage("新版本性能提升了 45%。", noAssert).ok).toBe(false);
  });
});

describe("F2 amount extraction and timing milestones", () => {
  test("high-risk amounts, ranges, Chinese numerals, counts and context PR/repo/bug numbers are extracted", () => {
    const cases = ["10k MRR", "$50M", "约一万美元", "15 到 20 美元", "10,000 多名开发者", "5 美分", "合并了 42 个 PR", "150 个仓库", "修复 20 个 bug"];
    for (const c of cases) expect(extractClaims(c).length, c).toBeGreaterThan(0);
    expect(extractClaims("15 到 20 美元").map(c => c.text)).toEqual(["15 到 20 美元"]);
    // URL percent-encoding, fenced code and bare versions are not claims.
    expect(extractClaims("见 https://a.com/10%20space 与 https://x.io/95%25 以及 v5.8.0").filter(c => c.cls === "quantity")).toEqual([]);
  });

  test("unregistered amounts are found; Demo Day milestone cannot be shifted to YC admission", () => {
    const brief = ledger("- [F09] 在 YC Demo Day 时展示的聊天产品有 10k MRR ← \"ten k MRR at Demo Day\"（transcript 段 133；speaker: Daksh Gupta）");
    expect(checkClaimCoverage("他们在 YC Demo Day 时展示的聊天产品有 10k MRR。", brief).ok).toBe(true);
    const shifted = checkClaimCoverage("进 YC 时已经有约 10k MRR（月经常性收入约一万美元）。", brief, { all: true, suggest: true });
    expect(shifted.ok).toBe(false);
    expect(shifted.by_reason["timing-or-qualifier-conflict"]).toBeGreaterThan(0);
    // Without registering anything, $50M is found.
    expect(checkClaimCoverage("这家公司融资了 $50M。", ledger("- 无关 ← s"), { all: true }).uncovered_count).toBe(1);
  });
});

describe("F3 diagnostics grouping and full detail retention", () => {
  test("same value in one sentence is one group with BOTH coordinates and phrases", () => {
    const r = checkClaimCoverage("甲增长29%，乙增长29%。", ledger("- 增长29% ← S1"), { all: true, suggest: true });
    expect(r.ok).toBe(false);
    expect(r.groups.length).toBe(1);
    expect(r.groups[0].issues.length).toBe(2);
    expect(r.groups[0].issues.map(i => i.phrase)).toEqual(["甲增长29%", "乙增长29%"]);
    expect(r.groups[0].issues[0].column).not.toBe(r.groups[0].issues[1].column);
  });

  test("controller draft.write blocks before writing on bad ledger and saves full claim diagnostics", () => {
    const root = mkdtempSync(join(tmpdir(), "v59-claims-")); roots.push(root);
    const slug = "2026-12-25-v59-claims";
    const dir = join(root, slug); mkdirSync(dir, { recursive: true });
    const materials = "## 原始来源\n- pasted: 本地测试材料\n\n## 背景调研\n本地证据。\n";
    writeFileSync(join(dir, "materials.md"), materials);
    writeFileSync(join(dir, "draft.md"), "---\ntitle: 测试\ndate: 2026-12-25\nsummary: 可恢复的文章工作流。\ncategory: ai-agents\nblogSlug: v59-claims\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/v59-claims\n---\n\n开头。\n\n## 机制\n\n" + Array.from({ length: 30 }, (_, i) => `第${i + 1}组甲增长77%，乙增长77%。`).join("\n") + "\n");
    writeFileSync(join(dir, "blog-memory.md"), "无重复。");
    writeFileSync(join(dir, "blog-memory.json"), JSON.stringify({ materials_sha256: createHash("sha256").update(materials).digest("hex"), primary_source_urls: [], same_source_matches: [] }));
    const state = { slug, strategy: "tutorial", last_complete_step: 0, publish: { blog: "pending", wechat: "pending" }, failed_step: null };
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify(state));
    const run = (...args) => JSON.parse(spawnSync("bun", ["run", resolve(import.meta.dir, "../scripts/advance.mjs"), slug, ...args], { cwd: PROJECT, env: { ...process.env, PIPELINE_POSTS_ROOT: root }, encoding: "utf8" }).stdout);

    const collect = run("--strategy", "tutorial");
    writeFileSync(join(dir, "materials.md"), materials);
    const understand = run("--complete", collect.action.token);
    // Bad ledger: missing source on file line 4 -> caught at Step 1.8 BEFORE draft.write.
    writeFileSync(join(dir, "understanding-brief.md"), "## 证据\n本地证据。\n## 工程目标\n验证。\n## 边界\n测试。\n## 工程步骤\n测试。\n## 允许援引的事实\n- 甲增长29%\n");
    const badGate = run("--complete", understand.action.token);
    expect(badGate.status).toBe("BLOCKED");
    expect(badGate.diagnostic.code).toBe("LEDGER_STRUCTURE_INVALID");
    expect(badGate.diagnostic.ledger_errors[0].line).toBe(10);

    // Fresh isolated workspace positioned at draft stage (Step 1 complete) to test controller draft.write gate.
    writeFileSync(join(dir, "understanding-brief.md"), ledger("- 无关事实 ← 本地来源"));
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({ ...state, last_complete_step: 1, allow_no_references: true }));
    let cur = run();
    expect(cur.action.id).toBe("draft.write");
    const blocked = run("--complete", cur.action.token);
    expect(blocked.status).toBe("REVIEW_REQUIRED");
    const details = JSON.parse(readFileSync(blocked.diagnostic.details_file, "utf8"));
    expect(details.issues.filter(i=>i.text==="77%")).toHaveLength(60);
    expect(blocked.diagnostic.issues.length).toBeLessThan(details.issues.length);
  }, 30000);
});
