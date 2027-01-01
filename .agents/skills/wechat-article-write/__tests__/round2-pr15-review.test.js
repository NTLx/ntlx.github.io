#!/usr/bin/env bun
/**
 * Regression tests for PR #15 Round-2 review findings (5 P1 + 13 inline P2, plus Codex round-2 4 threads).
 * Each test name carries the GitHub discussion_id.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { checkClaimCoverage, extractClaims, validateLedgerStructure } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { extractSubstantiveMarkdownBlockEntries, validateMarkdownParity } from "../scripts/content-parity-lib.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runBun = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

describe("Round-2 P1 findings", () => {
  test("5055646714: prepositive time adverbial with or without comma binds to the following claim", () => {
    const ledger = L(["- 公司已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时公司已有 10k MRR。", ledger).ok).toBe(false);
    expect(checkClaimCoverage("进 YC 时，公司已有 10k MRR。", ledger).ok).toBe(false);
    expect(checkClaimCoverage("Demo Day 时，公司已有 10k MRR。", ledger).ok).toBe(true);
    expect(checkClaimCoverage("进 YC 时收入为 1 万美元，Demo Day 时收入为 2 万美元。", L(["- 进 YC 时收入为 1 万美元 ← A", "- Demo Day 时收入为 2 万美元 ← B"])).ok).toBe(true);
  });

  test("5055646716: inline | alias cannot self-certify a conflicting timing milestone; shared evidence phrasings work", () => {
    const bad = L(["- [F09] Demo Day 时已有 10k MRR | 进 YC 时已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("进 YC 时已有 10k MRR。", bad).ok).toBe(false);
    const okAlias = L(["- [F09] Demo Day 时已有 10k MRR | 路演当天已有 10k MRR ← ten k MRR at Demo Day"]);
    expect(checkClaimCoverage("路演当天已有 10k MRR。", okAlias).ok).toBe(true);
    expect(checkClaimCoverage("进 YC 时已有 10k MRR。", okAlias).ok).toBe(false);
  });

  test("5055646718: full-suffix MRR and ARR without k/M/B are scanned; 10000 passes, 10001 and metric swap blocked", () => {
    const ledger = L(["- 月收入 10k MRR ← S"]);
    const scan = checkClaimCoverage("月收入 10000 MRR。", ledger, { all: true });
    expect(scan.scanned_claims).toBeGreaterThan(0);
    expect(checkClaimCoverage("月收入 10000 MRR。", ledger).ok).toBe(true);
    expect(checkClaimCoverage("月收入 10001 MRR。", ledger).ok).toBe(false);
    expect(checkClaimCoverage("月收入 10001 ARR。", ledger).ok).toBe(false);
    expect(extractClaims("年经常性收入 50 ARR").length).toBeGreaterThan(0);
  });

  test("5055646723 + 5055588750: card checks column-label/value pairing and sign; reordered label+value and <section> cards pass", () => {
    const md = "| 产品 | 增长率 | 流失率 |\n|---|---|---|\n| 甲 | 29% | 15% |";
    expect(validateWechatStructuralParity(md, "<p>甲流失率 29% 增长率 15%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<p>甲流失率 15% 增长率 29%</p>").ok).toBe(true);
    const mdPos = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |";
    expect(validateWechatStructuralParity(mdPos, "<p>甲增长率 -29%</p>").ok).toBe(false);
    expect(validateWechatStructuralParity(mdPos, "<section><p>甲</p><p>29%</p></section>").ok).toBe(true);
    // Two distinct section cards, each with label <p> + value <p>
    const md2 = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n| 乙 | 15% |";
    expect(validateWechatStructuralParity(md2, "<section><p>甲</p><p>29%</p></section><section><p>乙</p><p>15%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md2, "<section><p>甲</p><p>15%</p></section><section><p>乙</p><p>29%</p></section>").ok).toBe(false);
  });

  test("5055646726: native tables verify header presence, exact column/row counts and permutation cell mapping", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n| 乙 | 15% |";
    expect(validateWechatStructuralParity(md, "<table><tr><td>甲</td><td>29%</td></tr><tr><td>乙</td><td>15%</td></tr></table>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<table><tr><th>增长率</th><th>产品</th></tr><tr><td>29%</td><td>甲</td></tr><tr><td>25%</td><td>丙</td></tr><tr><td>15%</td><td>乙</td></tr></table>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<table><tr><th>产品</th><th>增长率</th><th>成本</th></tr><tr><td>甲</td><td>29%</td><td>1</td></tr><tr><td>乙</td><td>15%</td><td>2</td></tr></table>").ok).toBe(false);
    // Legal column swap passes
    expect(validateWechatStructuralParity(md, "<table><tr><th>增长率</th><th>产品</th></tr><tr><td>29%</td><td>甲</td></tr><tr><td>15%</td><td>乙</td></tr></table>").ok).toBe(true);
  });
});

describe("Round-2 P2 and Codex round-2 findings", () => {
  test("5055646729: mixed card + native table in one section consumes cards and tables independently (both orders)", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n\n| 产品 | 增长率 |\n|---|---|\n| 乙 | 15% |";
    const tblA = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr></table>";
    const tblB = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>乙</td><td>15%</td></tr></table>";
    expect(validateWechatStructuralParity(md, `<p>甲增长率29%</p>${tblB}`).ok).toBe(true);
    expect(validateWechatStructuralParity(md, `${tblA}<p>乙增长率15%</p>`).ok).toBe(true);
    // Same card cannot serve both tables:
    expect(validateWechatStructuralParity(md, `<p>甲增长率29%</p>`).ok).toBe(false);
    // Two distinct tables same header still pass:
    expect(validateWechatStructuralParity(md, `${tblA}${tblB}`).ok).toBe(true);
  });

  test("5055646731: question/negated/pending no-assertion phrases rejected; explicit rationale accepted everywhere", () => {
    expect(validateLedgerStructure("## 允许援引的事实\n待确认是否无额外可证伪主张。\n").ok).toBe(false);
    expect(validateLedgerStructure("## 允许援引的事实\n并非无可证伪主张。\n").ok).toBe(false);
    expect(validateLedgerStructure("## 允许援引的事实\n本项目是否无额外可证伪主张？\n").ok).toBe(false);
    expect(validateLedgerStructure("## 允许援引的事实\n「本项目不产生外部可证伪断言」\n").ok).toBe(false);
    const good = "## 允许援引的事实\n本项目不产生外部可证伪断言，理由：纯本地配置。\n";
    expect(validateLedgerStructure(good).ok).toBe(true);
    expect(checkClaimCoverage("写入配置即可。", good).ok).toBe(true);
  });

  test("5055646733: bad alias is blocked AND candidates still locate original F09 with originId/line", () => {
    const r = checkClaimCoverage("进 YC 时已有 10k MRR。", L(["- [F09] Demo Day 时已有 10k MRR ← ten k MRR at Demo Day", "- 进 YC 时已有 10k MRR ← fact:F09"]), { all: true, suggest: true });
    expect(r.ok).toBe(false);
    expect(r.issues[0].candidates.some(c => c.id === "F09" && c.line === 2)).toBe(true);
    expect(r.groups[0].candidates.some(c => c.id === "F09")).toBe(true);
  });

  test("5053560268 variant / 5055646736: 4 distinct F IDs with same wording never lose 4th candidate without details_file", () => {
    const root = tempDir("cand4-");
    const slug = "2026-12-25-cand-four";
    const dir = join(root, slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "draft.md"), "甲增长29%。");
    writeFileSync(join(dir, "understanding-brief.md"), L([
      "- [F01] 乙增长29% ← S1",
      "- [F02] 丙增长29% ← S2",
      "- [F03] 丁增长29% ← S3",
      "- [F04] 戊增长29% ← S4",
    ]));
    writeFileSync(join(dir, "materials.md"), "## 原始来源\n- pasted: x\n");
    writeFileSync(join(dir, "blog-memory.md"), "无重复。");
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({ slug, strategy: "tutorial", last_complete_step: 1, allow_no_references: true, publish: { blog: "pending", wechat: "pending" }, failed_step: null }));
    const d = JSON.parse(runBun("scripts/advance.mjs", [slug], { PIPELINE_POSTS_ROOT: root }).stdout);
    const b = JSON.parse(runBun("scripts/advance.mjs", [slug, "--complete", d.action.token], { PIPELINE_POSTS_ROOT: root }).stdout);
    // Same number with a different subject is a semantic decision, not proof of an error.
    expect(d.action.review).toContain("Main verifies");
    expect(b.diagnostic?.code).not.toBe("CLAIM_EVIDENCE_MISSING");
    const hints=checkClaimCoverage(readFileSync(join(dir,"draft.md"),"utf8"),readFileSync(join(dir,"understanding-brief.md"),"utf8"),{all:true,suggest:true});
    for (const id of ["F01","F02","F03","F04"]) expect(JSON.stringify(hints)).toContain(id);
  }, 20000);

  test("5055646738: manifest rows without id/url/path are counted as unindexed failures, never dropped", () => {
    const root = tempDir("noid-");
    const slug = "2026-12-25-manifest-noid";
    const dir = join(root, slug);
    mkdirSync(join(dir, "material"), { recursive: true });
    writeFileSync(join(dir, "material", "ok.txt"), "hello");
    const rows = [
      { id: "u1", status: "ok", path: "material/ok.txt" },
      ...Array.from({ length: 15 }, () => ({ status: "failed", http_status: 403 })),
    ];
    writeFileSync(join(dir, "acq.json"), JSON.stringify(rows));
    const r = runBun("scripts/source-cache.mjs", [slug, "manifest", "acq.json"], { PIPELINE_POSTS_ROOT: root });
    expect(r.status).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.expected).toBe(16);
    expect(out.succeeded).toBe(1);
    expect(out.failed).toBe(15);
    expect(out.complete).toBe(false);
    // Claimed ok without path also fails/missing, never complete.
    writeFileSync(join(dir, "acq2.json"), JSON.stringify([{ id: "x", status: "ok" }]));
    const out2 = JSON.parse(runBun("scripts/source-cache.mjs", [slug, "manifest", "acq2.json"], { PIPELINE_POSTS_ROOT: root }).stdout);
    expect(out2.complete).toBe(false);
    expect(out2.succeeded).toBe(0);
  });

  test("5055646741 & 5055646743: terminal-pattern, window flags preserved; conflicting cache keys require explicit mode", () => {
    const dir = tempDir("term-pat-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, [
      JSON.stringify({ id: "a", usage: { input_tokens: 100, cache_read_input_tokens: 90, output_tokens: 5 } }),
      JSON.stringify({ text: "DONE" }),
      JSON.stringify({ id: "b", usage: { input_tokens: 200, cache_read_input_tokens: 150, output_tokens: 10 } }),
      JSON.stringify({ id: "c", usage: { input_tokens: 50, cache_read_input_tokens: 20, output_tokens: 2 }, window: "unattributed" }),
      JSON.stringify({ id: "d", usage: { input_tokens: 50, cache_read_input_tokens: 20, output_tokens: 2 }, after_completion: true }),
    ].join("\n"));
    const conv = runBun("evals/normalize-host-jsonl.mjs", [f, "--terminal-pattern", "^DONE$"]);
    expect(conv.status).toBe(0);
    const nf = join(dir, "norm.jsonl");
    writeFileSync(nf, conv.stdout);
    const out = JSON.parse(runBun("evals/analyze-run.mjs", [nf]).stdout);
    expect(out.total.requests).toBe(1); // production: a only
    expect(out.post_completion_wakeup.requests).toBe(2); // b (after terminal) + d (after_completion:true)
    expect(out.unattributed.requests).toBe(1); // c

    // Both cache_read_input_tokens and cached_tokens present without mode -> non-zero exit.
    writeFileSync(f, JSON.stringify({ id: "x", usage: { input_tokens: 100, cached_tokens: 90, cache_read_input_tokens: 90, output_tokens: 5 } }) + "\n");
    const rBoth = runBun("evals/normalize-host-jsonl.mjs", [f]);
    expect(rBoth.status).not.toBe(0);
    // With explicit --input-mode includes-cached: input stays 100, cached 90.
    const rBothOk = runBun("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "includes-cached"]);
    expect(rBothOk.status).toBe(0);
    expect(JSON.parse(rBothOk.stdout.trim())).toMatchObject({ input: 100, cached: 90 });
  });

  test("5055646746: excludes-cached total input is unknown when cached missing (even if expected --expected-input given)", () => {
    const dir = tempDir("excl-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, JSON.stringify({ id: "a", input: 10, output: 1 }) + "\n");
    const r1 = JSON.parse(runBun("evals/analyze-run.mjs", [f, "--input-excludes-cached", "--expected-input", "10"]).stdout);
    expect(r1.total.sums_complete).toBe(false);
    expect(r1.alignment.external_field_complete_in_window.input).toBe(false);
    expect(r1.alignment.independently_verified).toBe(false);
    expect(r1.alignment.verification_status).not.toBe("partially_verified");

    writeFileSync(f, JSON.stringify({ id: "a", input: 10, cached: 0, output: 1 }) + "\n");
    const r2 = JSON.parse(runBun("evals/analyze-run.mjs", [f, "--input-excludes-cached", "--expected-input", "10"]).stdout);
    expect(r2.alignment.verification_status).toBe("partially_verified"); // input matched (requests/cached/output unprovided)
    expect(r2.alignment.independently_verified).toBe(false);
  });

  test.skipIf(process.platform === "win32")("5055588745: parent exits on SIGTERM but grandchild ignores SIGTERM -> process group still killed, no late marker", () => {
    const root = tempDir("orphan-gc-");
    const slug = "2026-12-25-orphan-gc";
    mkdirSync(join(root, slug), { recursive: true });
    const marker = join(root, "late-marker.txt");
    // Parent exits immediately on SIGTERM; grandchild ignores SIGTERM and writes marker at 2.2s.
    const script = `const {spawn}=require("child_process");const g=spawn("node",["-e","process.on('SIGTERM',()=>{});setTimeout(()=>require('fs').writeFileSync('${marker}','alive'),2200)"],{stdio:"ignore"});process.on("SIGTERM",()=>process.exit(0));setTimeout(()=>{},30000);`;
    const r = runBun("scripts/native-command.mjs", ["--timeout-ms", "1000", slug, "--", "node", "-e", script], { PIPELINE_POSTS_ROOT: root });
    expect(r.status).not.toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.timed_out).toBe(true);
    expect(out.task_handle.process_group_exited).toBe(true);
    const t0 = Date.now();
    while (Date.now() - t0 < 2500) spawnSync("sleep", ["0.1"]);
    expect(existsSync(marker)).toBe(false);
  }, 15000);

  test("5055588755: cross-subject generic check uses numeric template equivalence too (1% vs 1.0%)", () => {
    const r = checkClaimCoverage("甲增长1%，乙增长1.0%。", L(["- 增长1% ← 甲增长1%"]), { all: true });
    expect(r.ok).toBe(false);
  });

  test("5055588758: raw HTML Markdown block visible text is protected in both parity checks", () => {
    const md = "## 结论\n\n<p>这是不能丢失的结论。</p>\n";
    const entries = extractSubstantiveMarkdownBlockEntries(md);
    expect(entries.some(e => e.text.includes("这是不能丢失的结论"))).toBe(true);
    expect(validateWechatStructuralParity(md, "<h2>结论</h2>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<h2>结论</h2><p>这是不能丢失的结论。</p>").ok).toBe(true);
    expect(validateMarkdownParity(md, "## 结论\n\n").ok).toBe(false);
  });
});
