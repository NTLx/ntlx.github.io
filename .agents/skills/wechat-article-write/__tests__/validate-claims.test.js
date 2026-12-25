#!/usr/bin/env bun

import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const SCRIPT = join(import.meta.dir, "../scripts/validate-claims.mjs");
const REPO_ROOT = join(import.meta.dir, "../../../..");
const SLUG = "2026-09-14-claim-coverage";

function fixture() {
  const root = join(tmpdir(), `claims-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const dir = join(root, SLUG);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({
    slug: SLUG,
    strategy: "reader-response",
    last_complete_step: 3,
    publish: { blog: "pending", wechat: "pending" },
    failed_step: null,
  }) + "\n");
  return { root, dir };
}

function run(root, extra = []) {
  return spawnSync("bun", ["run", SCRIPT, SLUG, "--json", ...extra], {
    cwd: REPO_ROOT,
    env: { ...process.env, PIPELINE_POSTS_ROOT: root },
    encoding: "utf8",
  });
}

function write(dir, name, text) {
  writeFileSync(join(dir, name), text);
}

const ledger = (rows) => `# Understanding Brief\n\n## 允许援引的事实\n${rows}\n`;

describe("claim coverage Gate", () => {
  const cleanup = [];
  afterEach(() => {
    for (const dir of cleanup.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  test("passes when every claim is covered and writes nothing", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", "---\ntitle: 恢复\n---\n\n一次失败后的协调耗时数天。\n");
    write(fx.dir, "understanding-brief.md", ledger('- 协调耗时数天 ← "took days"（原文）'));
    const stateBefore = readFileSync(join(fx.dir, ".pipeline-state.json"), "utf8");
    const filesBefore = readdirSync(fx.dir).sort();

    const result = run(fx.root);
    expect(result.status, result.stderr || result.stdout).toBe(0);
    const payload = JSON.parse(result.stdout);
    expect(payload.ok).toBe(true);
    expect(payload.ledger_rows).toBe(1);

    // A Step-3-adjacent Gate must stay read-only: no artifact, no state movement.
    expect(readFileSync(join(fx.dir, ".pipeline-state.json"), "utf8")).toBe(stateBefore);
    expect(readdirSync(fx.dir).sort()).toEqual(filesBefore);
  });

  test("flags the five real defects this Gate exists to catch", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", [
      "---",
      "title: 技术债",
      "summary: OpenAI 主动欠的两笔债都还清了",
      "---",
      "",
      "他们花了几周想避免那次故障。这种规模的迁移从「一个团队半年」压缩到了「两个人一个季度」。",
      "Habitat 最早是 2024 年年中的一个 Python 库。MRU 和 LIFO 是同一件事的两种叫法。",
      "",
    ].join("\n"));
    write(fx.dir, "understanding-brief.md", ledger('- 一个无关登记 ← "unrelated"（原文）'));

    const result = run(fx.root, ["--all"]);
    expect(result.status).toBe(2);
    const payload = JSON.parse(result.stdout);
    const flagged = payload.uncovered.join("\n");
    expect(flagged).toContain("都还清了");            // frontmatter summary
    expect(flagged).toContain("几周");                // duration
    expect(flagged).toContain("从「一个团队半年」压缩到"); // fabricated counterfactual
    expect(flagged).toContain("2024 年");             // unadjudicated timeline
    expect(flagged).toContain("是同一件事");           // cross-source identity
    expect(payload.by_class.duration).toBeGreaterThan(0);
  });

  test("scans percentages and decimals as quantities", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", "---\ntitle: t\n---\n\n新服务处理 95% 的生产请求，内存效率是 12.5% 的水平，单进程占用约 1.5 GB。\n");
    write(fx.dir, "understanding-brief.md", ledger('- 一个无关登记 ← "unrelated"（原文）'));
    const result = run(fx.root, ["--all"]);
    expect(result.status).toBe(2);
    const payload = JSON.parse(result.stdout);
    const flagged = payload.uncovered.join("\n");
    expect(flagged).toContain("95%");
    expect(flagged).toContain("12.5%");
    expect(flagged).toContain("1.5 GB");
    expect(payload.by_class.quantity).toBeGreaterThan(0);
  });

  test("treats a ledger row without a source/derived/rhetoric marker as structural failure", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", "---\ntitle: t\n---\n\n恢复耗时数天。\n");
    write(fx.dir, "understanding-brief.md", ledger("- 协调耗时数天"));
    const result = run(fx.root);
    expect(result.status).toBe(2);
    expect(JSON.parse(result.stdout).errors[0]).toMatch(/missing source span/);
  });

  test("fails when the brief has no ledger section at all", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", "---\ntitle: t\n---\n\n恢复耗时数天。\n");
    write(fx.dir, "understanding-brief.md", "# Understanding Brief\n\n## 证据\n只记了证据。\n");
    const result = run(fx.root);
    expect(result.status).toBe(2);
    expect(JSON.parse(result.stdout).errors[0]).toMatch(/no 允许援引的事实 ledger/);
  });

  test("accepts a rhetoric row for a claim-shaped phrase that carries no fact", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", "---\ntitle: t\n---\n\n识别速度决定了它是几小时的排查还是几周的悬案。\n");
    write(fx.dir, "understanding-brief.md", ledger("- 几周的悬案 ← rhetoric: 不承载事实"));
    const result = run(fx.root);
    expect(result.status, result.stderr || result.stdout).toBe(0);
  });

  test("a rhetoric row must not blanket-cover the same token elsewhere in the body", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    write(fx.dir, "draft.md", "---\ntitle: t\n---\n\n他们花了几周想避免那次故障。识别速度决定了它是几小时的排查还是几周的悬案。\n");
    write(fx.dir, "understanding-brief.md", ledger("- 几周的悬案 ← rhetoric: 不承载事实"));
    const result = run(fx.root, ["--all"]);
    expect(result.status).toBe(2);
    expect(JSON.parse(result.stdout).uncovered.join("\n")).toContain("几周");
  });

  test("does not scan link URLs or fenced code blocks", () => {
    const fx = fixture();
    cleanup.push(fx.root);
    const draft = [
      "---",
      "title: t",
      "---",
      "",
      "Meta 在[那次复盘](https://engineering.fb.com/2014/11/14/link-imbalance/)里命名了这个机制。",
      "",
      "```text",
      "1234 年",
      "```",
      "",
    ].join("\n");
    write(fx.dir, "draft.md", draft);
    write(fx.dir, "understanding-brief.md", ledger('- 一个无关登记 ← "unrelated"（原文）'));
    const result = run(fx.root);
    expect(result.status, result.stderr || result.stdout).toBe(0);
  });

  test("reports usage when no slug is given", () => {
    const result = spawnSync("bun", ["run", SCRIPT], { cwd: REPO_ROOT, encoding: "utf8" });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/usage: validate-claims/);
  });
});
import { checkClaimCoverage, checkSpeakerContract, extractClaims, extractLedgerRows, multiSpeakerSourceTypes } from "../scripts/claim-ledger-lib.mjs";
test("contextual evidence cannot authorize another subject or a numeric suffix",()=>{
  const result=checkClaimCoverage("产品 A 提升了 26 倍。产品 B 提升了 26 倍。产品 A 提升了 6 倍。",ledger('- 产品 A 提升了 26 倍 ← "source"'),{all:true});
  expect(result.ok).toBe(false);expect(result.issues.map(x=>x.sentence)).toEqual(["产品 B 提升了 26 倍","产品 A 提升了 6 倍"]);
  expect(checkClaimCoverage("恢复耗时数天。",ledger("- 恢复耗时数天 ←")).ok).toBe(false);
});

test("stable fact aliases preserve explicit contextual coverage and reject invalid references",()=>{
  const rows=ledger('- [F01] 产品 A 提升了 26 倍 ← "source"\n- 产品 A 的提升幅度为 26 倍 ← fact:F01');
  expect(checkClaimCoverage("产品 A 的提升幅度为 26 倍。",rows).ok).toBe(true);
  expect(checkClaimCoverage("产品 B 的提升幅度为 26 倍。",rows).ok).toBe(false);
  expect(checkClaimCoverage("产品 A 的提升幅度为 6 倍。",rows).ok).toBe(false);
  for(const bad of ['- 产品 A 提升了 26 倍 ← fact:F99','- [F01] 几周的悬案 ← rhetoric: no fact','- [F01] 产品 A 提升了 26 倍 ← source\n- [F01] 产品 B 提升了 26 倍 ← another','- [F01] 产品 A 提升了 26 倍 ← fact:F01'])expect(checkClaimCoverage("产品 A 提升了 26 倍。",ledger(bad)).ok).toBe(false);
});

test("one evidence row can register equivalent phrasings without duplicating facts",()=>{
  const rows=ledger('- 300 million uses | 该产品累计使用量达到 3 亿次 ← "300 million uses"（原始博客）');
  expect(checkClaimCoverage("该产品累计使用量达到 3 亿次。",rows).ok).toBe(true);
  expect(checkClaimCoverage("英文原文说 300 million uses。",rows).ok).toBe(true);
  // A different subject with the same number must still fail: alternatives are contextual,
  // not a global number allowlist.
  expect(checkClaimCoverage("另一款产品累计使用量达到 3 亿次。",rows).ok).toBe(false);
  // An empty alternative is a malformed row, not a pass.
  expect(checkClaimCoverage("该产品累计使用量达到 3 亿次。",ledger('- 该产品累计使用量达到 3 亿次 |  ← "source"')).ok).toBe(false);
  // A rhetoric row masks every registered phrasing.
  const rhetoric=ledger('- 几小时的排查 | 几周的悬案 ← rhetoric: 不承载事实');
  expect(checkClaimCoverage("几小时的排查之后，几周的悬案才收场。",rhetoric).ok).toBe(true);
});

test("speaker contract warns only when a multi-speaker source attributes a claim without speaker: field",()=>{
  const multi=["播客"];
  const attributed=extractLedgerRows(ledger('- swyx 说 raven-1 支持最多 500 万 token 的轨迹 ← "up to five million tokens of traces"（transcript 段 14）')).rows;
  const contract=checkSpeakerContract(attributed,multi);
  expect(contract.ok).toBe(false);
  expect(contract.missing[0].named).toBe("swyx");
  const declared=extractLedgerRows(ledger('- swyx 说 raven-1 支持最多 500 万 token 的轨迹 ← "up to five million tokens of traces"（transcript 段 14；speaker: swyx）')).rows;
  expect(checkSpeakerContract(declared,multi).ok).toBe(true);
  // A transcript that explicitly cannot attribute the speaker is exempt.
  const unattributed=extractLedgerRows(ledger('- 节目中谈会议 agent 是搬上下文 ← "moving of agents into meetings"（transcript 段 146；转写未明确标注说话人）')).rows;
  expect(checkSpeakerContract(unattributed,multi).ok).toBe(true);
  // Plain article sources do not require speaker labels.
  expect(checkSpeakerContract(attributed,[]).ok).toBe(true);
  expect(multiSpeakerSourceTypes("## 原始来源\n- 类型：播客单集（80 min）\n")).toContain("播客");
  expect(multiSpeakerSourceTypes("## 原始来源\n- url: https://example.com/article\n")).toEqual([]);
});

test("v5.8.0 extracts full numeric values with units and coordinates (no truncation)",()=>{
  const cases=[["5,414 家","5,414 家"],["8,000 人","8,000 人"],["1.28 年","1.28 年"],["19.3 个百分点","19.3 个百分点"],["300 million uses","300 million uses"],["1.5 billion users","1.5 billion users"]];
  for(const [input,expected] of cases){
    const claims=extractClaims(input);
    expect(claims.length,input).toBeGreaterThan(0);
    expect(claims.map(c=>c.text)).toContain(expected);
  }
  // Coordinates point back to the original text.
  const body="企业样本覆盖 5,414 家。";
  const claim=extractClaims(body).find(c=>c.text==="5,414 家");
  expect(claim.line).toBe(1);
  expect(body.slice(claim.column-1,claim.column-1+claim.text.length)).toBe("5,414 家");
});

test("v5.8.0 full-width digits are folded and never silently pass",()=>{
  expect(extractClaims("７２％").map(c=>c.text)).toContain("72%");
  expect(checkClaimCoverage("样本覆盖 72 %",ledger('- 样本覆盖７２％ ← "source"')).ok).toBe(true);
  // Previously: zero extractions -> pass. Now: extracted and blocked on unrelated ledger.
  expect(extractClaims("样本覆盖７２％").length).toBeGreaterThan(0);
  expect(checkClaimCoverage("样本覆盖７２％",ledger('- 无关登记 ← "x"')).ok).toBe(false);
});

test("v5.8.0 thousand separators are equivalent only for valid three-digit grouping",()=>{
  expect(checkClaimCoverage("样本共5,414人",ledger('- 样本共5414人 ← "x"')).ok).toBe(true);
  expect(checkClaimCoverage("样本共5414人",ledger('- 样本共5,414人 ← "x"')).ok).toBe(true);
  // Malformed grouping is a different value, not equal.
  expect(checkClaimCoverage("样本共5,41人",ledger('- 样本共541人 ← "x"')).ok).toBe(false);
  expect(checkClaimCoverage("样本共1,2,3人",ledger('- 样本共123人 ← "x"')).ok).toBe(false);
});

test("v5.8.0 rejects cross-subject reuse and explicit negation conflicts",()=>{
  const genericLedger=ledger('- 增长29% ← 测试占位来源');
  const both=checkClaimCoverage("甲增长29%。乙增长29%。",genericLedger,{all:true});
  expect(both.ok).toBe(false);
  expect(checkClaimCoverage("甲没有增长29%。",genericLedger,{all:true}).ok).toBe(false);
  // Full contextual wording passes each subject independently.
  expect(checkClaimCoverage("甲增长29%。",ledger('- 甲增长29% ← 测试占位来源')).ok).toBe(true);
  expect(checkClaimCoverage("乙增长29%。",ledger('- 乙增长29% ← 测试占位来源')).ok).toBe(true);
  expect(checkClaimCoverage("甲没有增长29%。",ledger('- 甲没有增长29% ← 测试占位来源')).ok).toBe(true);
  // A negated phrasing does not cover an affirmative claim and vice versa.
  expect(checkClaimCoverage("甲增长29%。",ledger('- 甲没有增长29% ← 测试占位来源')).ok).toBe(false);
});

test("v5.8.0 English quantity extraction is non-empty and contextual",()=>{
  const rows=ledger('- 300 million uses | 该产品累计使用量达到 3 亿次 ← "300 million uses"（原始博客）');
  expect(extractClaims("英文原文说 300 million uses。").length).toBeGreaterThan(0);
  expect(checkClaimCoverage("英文原文说 300 million uses。",rows).ok).toBe(true);
  // Cross-subject reuse of the bare phrase in the same draft is rejected.
  expect(checkClaimCoverage("英文原文说 300 million uses。另一款产品有 300 million uses。",rows,{all:true}).ok).toBe(false);
});

test("v5.8.0 classifies invalid IDs with line numbers and a fix",()=>{
  const cases=[
    ['- [F31b] 说法 ← "x"',"INVALID_ID"],
    ['- [f31] 说法 ← "x"',"INVALID_ID"],
    ['- [F31] 说法 ← fact:F31',"SELF_ALIAS"],
    ['- [F31] 说法 ← "x"\n- [F31] 另一个 ← "y"',"DUPLICATE_ID"],
    ['- 别名 ← fact:F99',"UNKNOWN_REFERENCE"],
    ['- [F31] 说法 ← rhetoric: 不承载事实',"ID_ON_RHETORIC"],
    ['- [F31] 说法 |  ← "x"',"EMPTY_ALTERNATIVE"],
    ['- 无来源说法',"MISSING_SOURCE"],
  ];
  for(const [row,code] of cases){
    const r=extractLedgerRows(ledger(row));
    expect(r.errors.map(e=>e.code),row).toContain(code);
    const err=r.errors.find(e=>e.code===code);
    expect(err.line).toBeGreaterThan(0);
    expect(err.fix.length).toBeGreaterThan(0);
  }
  // Valid alias and parallel aliases still work.
  const okRows=extractLedgerRows(ledger('- [F31] 甲增长29% ← "x"\n- 甲增长29% | 甲的增幅为29% ← fact:F31'));
  expect(okRows.errors).toEqual([]);
  expect(okRows.rows.flatMap(r=>r.alternatives)).toContain("甲的增幅为29%");
});

test("v5.8.0 --suggest returns grouped diagnostics with bounded candidates",()=>{
  const draft="产品 A 提升了 26 倍。产品 B 提升了 26 倍。产品 A 提升了 6 倍。";
  const r=checkClaimCoverage(draft,ledger('- 产品 A 提升了 26 倍 ← "source"'),{all:true,suggest:true});
  expect(r.ok).toBe(false);
  expect(r.groups.length).toBeGreaterThan(0);
  const g26=r.groups.find(g=>g.value==="26 倍");
  expect(g26).toBeTruthy();
  expect(g26.candidates.some(c=>c.claim==="产品 A 提升了 26 倍")).toBe(true);
  // Ambiguous candidate is marked as needing re-check, never auto-suggested as same fact.
  expect(g26.candidates.every(c=>typeof c.reason==="string")).toBe(true);
  const g6=r.groups.find(g=>g.value==="6 倍");
  expect(g6.candidates).toEqual([]);
});

test("R4 regression: bare tokens, signs, malformed grouping and ranges are not silently accepted",()=>{
  const L = (rows) => ledger(rows);
  // Bare numeric token never covers a contextual claim.
  expect(checkClaimCoverage("甲增长29%",L('- 29% ← s')).ok).toBe(false);
  // A minus sign must be preserved by the side.
  expect(checkClaimCoverage("甲增长-29%",L('- 29% ← s')).ok).toBe(false);
  expect(checkClaimCoverage("甲增长-29%",L('- 增长29% ← s')).ok).toBe(false);
  expect(checkClaimCoverage("甲增长-29%",L('- 甲增长-29% ← s')).ok).toBe(true);
  // Range: one endpoint does not cover a range; the whole range does.
  expect(checkClaimCoverage("样本为10–20人",L('- 20人 ← s')).ok).toBe(false);
  expect(checkClaimCoverage("样本为10–20人",L('- 样本为10–20人 ← s')).ok).toBe(true);
  // Malformed thousand grouping is not equivalent to the plain number.
  expect(checkClaimCoverage("样本为1234,567人",L('- 样本为1234567人 ← s')).ok).toBe(false);
  // Multiple numbers in one complete sentence pass together.
  expect(checkClaimCoverage("用户从10人增至20人",L('- 用户从10人增至20人 ← s')).ok).toBe(true);
  expect(checkClaimCoverage("覆盖 95%–100%",L('- 覆盖 95%–100% ← s')).ok).toBe(true);
  // Negation sentence passes with the full negated wording; negation conflict is rejected.
  expect(checkClaimCoverage("甲尚未完成",L('- 甲尚未完成 ← s')).ok).toBe(true);
  expect(checkClaimCoverage("甲没有增长29%",L('- 增长29% ← s')).ok).toBe(false);
  // Cross-subject generic phrase is rejected; each full contextual sentence passes.
  expect(checkClaimCoverage("甲增长29%。乙增长29%。",L('- 增长29% ← s'),{all:true}).ok).toBe(false);
  expect(checkClaimCoverage("甲增长29%。",L('- 甲增长29% ← s')).ok).toBe(true);
});

test("R4 round-2: same-sentence cross-subject, local negation, approximation qualifier",()=>{
  const L = (rows) => ledger(rows);
  // Same-sentence (comma) cross-subject generic phrase must not cover.
  expect(checkClaimCoverage("甲增长29%，乙增长29%",L('- 增长29% ← x'),{all:true}).ok).toBe(false);
  expect(checkClaimCoverage("甲覆盖29人，乙覆盖29人",L('- 覆盖29人 ← x'),{all:true}).ok).toBe(false);
  // Local negation in a later clause must not taint the earlier claim.
  expect(checkClaimCoverage("甲增长29%，乙没有增长",L('- 甲增长29% ← x'),{all:true}).ok).toBe(true);
  // Approximation qualifier must be preserved.
  expect(checkClaimCoverage("约29%的人",L('- 29%的人 ← x')).ok).toBe(false);
  expect(checkClaimCoverage("约29%的人",L('- 约29%的人 ← x')).ok).toBe(true);
  // Same-clause multiple numbers and a full sentence still pass.
  expect(checkClaimCoverage("用户从10人增至20人",L('- 用户从10人增至20人 ← x')).ok).toBe(true);
});

test("R4 round-3: connector-delimited cross-subject, postfix approximation and same-subject reuse",()=>{
  const L = (rows) => ledger(rows);
  expect(checkClaimCoverage("甲增长29%、乙增长29%",L('- 增长29% ← x'),{all:true}).ok).toBe(false);
  expect(checkClaimCoverage("甲增长29%而乙增长29%",L('- 增长29% ← x'),{all:true}).ok).toBe(false);
  expect(checkClaimCoverage("甲增长29%左右",L('- 甲增长29% ← x')).ok).toBe(false);
  expect(checkClaimCoverage("甲增长29%左右",L('- 甲增长29%左右 ← x')).ok).toBe(true);
  // The same full subject+claim phrase repeated on the same subject remains valid.
  expect(checkClaimCoverage("甲增长29%，随后甲增长29%",L('- 甲增长29% ← x'),{all:true}).ok).toBe(true);
  // Multiple numbers in one clause still pass.
  expect(checkClaimCoverage("用户从10人增至20人",L('- 用户从10人增至20人 ← x')).ok).toBe(true);
});

test("R4 round-4: negation with 再, 也-subject, and full multi-number evidence",()=>{
  const L = (rows) => ledger(rows);
  // Negation before 再 must be preserved.
  expect(checkClaimCoverage("用户数不再增长29%",L('- 增长29% ← x')).ok).toBe(false);
  expect(checkClaimCoverage("甲没有再增加20人",L('- 增加20人 ← x')).ok).toBe(false);
  // 也 does not cut the subject.
  expect(checkClaimCoverage("甲也增长29%，乙也增长29%",L('- 增长29% ← x'),{all:true}).ok).toBe(false);
  // A full sentence covering multiple numbers must pass.
  expect(checkClaimCoverage("甲增长29%而乙增长15%",L('- 甲增长29%而乙增长15% ← x')).ok).toBe(true);
  expect(checkClaimCoverage("公司有10人随后增至20人",L('- 公司有10人随后增至20人 ← x')).ok).toBe(true);
  expect(checkClaimCoverage("甲增长29%而乙增长29%",L('- 甲增长29%而乙增长29% ← x')).ok).toBe(true);
  // Negated full sentence still passes when registered in full.
  expect(checkClaimCoverage("甲没有再增加20人",L('- 甲没有再增加20人 ← x')).ok).toBe(true);
});

test("R4 round-5: negation and approximation are constrained to the local preceding subject",()=>{
  const rows = (items) => `## 允许援引的事实\n` + items.map((s, i) => `- ${s} ← 合成证据${i}`).join("\n") + "\n";
  expect(checkClaimCoverage("甲未增长29%，乙增长15%", rows(["甲未增长29%", "乙增长15%"]), { all: true }).ok).toBe(true);
  expect(checkClaimCoverage("乙增长15%，甲未增长29%", rows(["甲未增长29%", "乙增长15%"]), { all: true }).ok).toBe(true);
  expect(checkClaimCoverage("甲约有20人，乙有30人", rows(["甲约有20人", "乙有30人"]), { all: true }).ok).toBe(true);
  expect(checkClaimCoverage("乙有30人，甲约有20人", rows(["甲约有20人", "乙有30人"]), { all: true }).ok).toBe(true);
});
