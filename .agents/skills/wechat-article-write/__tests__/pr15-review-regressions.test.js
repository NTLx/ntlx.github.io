#!/usr/bin/env bun
/**
 * Regression tests covering inline review findings on PR #15.
 * Round-1 had 23 inline threads (Codex 7 + NTLx 16): 20 tests cover all 23 discussion IDs,
 * plus 1 test for the summary-review explicit source-image preference; Round-2 threads are
 * covered in round2-pr15-review.test.js.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { checkClaimCoverage } from "../scripts/claim-ledger-lib.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity } from "../scripts/content-parity-lib.mjs";
import { checkMobilePreview, validatePreviewWidths } from "../scripts/wechat-mobile-preview.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SKILL = resolve(import.meta.dir, "..");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
const tempDir = (prefix) => { const d = mkdtempSync(join(tmpdir(), prefix)); roots.push(d); return d; };
const L = (rows) => "## 允许援引的事实\n" + rows.join("\n") + "\n";
const runNode = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });
const runBunScript = (script, args, env = {}) => spawnSync("bun", ["run", resolve(SKILL, script), ...args], { cwd: PROJECT, env: { ...process.env, ...env }, encoding: "utf8" });

describe("P1 factual and platform correctness (NTLx review)", () => {
  test("5053560236: alias cannot certify a new timing milestone; equivalent alias passes", () => {
    const base = ["- [F09] Demo Day 时有 10k MRR ← ten k MRR at Demo Day"];
    expect(checkClaimCoverage("进 YC 时已有 10k MRR。", L(base)).ok).toBe(false);
    const withAlias = L([...base, "- 进 YC 时已有 10k MRR ← fact:F09", "- 路演当天有 10k MRR ← fact:F09"]);
    expect(checkClaimCoverage("进 YC 时已有 10k MRR。", withAlias).ok).toBe(false);
    expect(checkClaimCoverage("路演当天有 10k MRR。", withAlias).ok).toBe(true);
  });

  test("5053560242: exact decimal precision (0.00002 vs 0.00003 blocked; 1万 vs 10000 equal)", () => {
    expect(checkClaimCoverage("甲增长0.00003%。", L(["- 甲增长0.00002% ← S"])).ok).toBe(false);
    expect(checkClaimCoverage("每次成本 0.00001 美元。", L(["- 每次成本 0.00002 美元 ← S"])).ok).toBe(false);
    expect(checkClaimCoverage("月收入 1 万美元。", L(["- 月收入 10000 美元 ← S"])).ok).toBe(true);
    expect(checkClaimCoverage("月收入 10k MRR。", L(["- 月收入 10000 MRR ← S"])).ok).toBe(true);
  });

  test("5053560247: native HTML tables enter real per-cell comparison (header rename & 129% blocked)", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n| 乙 | 15% |";
    const good = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr><tr><td>乙</td><td>15%</td></tr></table>";
    const badHead = "<table><tr><th>产品</th><th>流失率</th></tr><tr><td>甲</td><td>29%</td></tr><tr><td>乙</td><td>15%</td></tr></table>";
    const badVal = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>129%</td></tr><tr><td>乙</td><td>15%</td></tr></table>";
    expect(validateWechatStructuralParity(md, good).ok).toBe(true);
    expect(validateWechatStructuralParity(md, badHead).ok).toBe(false);
    expect(validateWechatStructuralParity(md, badVal).ok).toBe(false);
  });

  test("5053560251: cards cannot borrow numbers from next card; substring numeric match rejected; other section not usable", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n| 乙 | 15% |";
    expect(validateWechatStructuralParity(md, "<div>甲15%</div><div>乙29%</div><div>丙15%</div>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<div>甲129%</div><div>乙15%</div>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<div>甲29%</div><div>乙15%</div>").ok).toBe(true);
    const cross = `## 一\n\n${md}\n\n## 二\n\n第二段普通文本。\n`;
    const wrongPlacement = `<h2>一</h2><p>本节没有表格卡片。</p><h2>二</h2><div>甲29%</div><div>乙15%</div><p>第二段普通文本。</p>`;
    expect(validateWechatStructuralParity(cross, wrongPlacement).ok).toBe(false);
  });
});

describe("Codex inline findings + NTLx P2", () => {
  test("5053524188: long paragraph (>200 chars) differing only at the tail fails Markdown parity", () => {
    const head = "甲".repeat(230);
    expect(validateMarkdownParity(`${head}结尾版本 A。`, `${head}结尾版本 B。`).ok).toBe(false);
    expect(validateMarkdownParity(`${head}结尾版本 A。`, `${head}结尾版本 A。`).ok).toBe(true);
  });

  test("5053524194: two milestones in separate clauses each bind to their own claim", () => {
    const ledger = L(["- 进 YC 时收入为 1 万美元 ← S1", "- Demo Day 时收入为 2 万美元 ← S2"]);
    expect(checkClaimCoverage("进 YC 时收入为 1 万美元，Demo Day 时收入为 2 万美元。", ledger, { all: true }).ok).toBe(true);
    expect(checkClaimCoverage("进 YC 时收入为 1 万美元，Demo Day 时收入为 3 万美元。", L(["- 进 YC 时收入为 1 万美元 ← S1", "- Demo Day 时收入为 2 万美元 ← S2"]), { all: true }).ok).toBe(false);
  });

  test("5053524203 & 5053560286: manifest CLI accepts manifest op and verifies on disk (16 items, counts and missing IDs)", () => {
    const root = tempDir("manifest-cli-");
    const slug = "2026-12-25-manifest-cli";
    const dir = join(root, slug);
    mkdirSync(join(dir, "material"), { recursive: true });
    writeFileSync(join(dir, "material", "01.txt"), "real content");
    writeFileSync(join(dir, "material", "empty.txt"), "");
    // 16 expected items: u1 ok on disk, 7 failed (incl 403s), 8 missing (incl 1 claimed-ok-but-file-missing and 1 empty)
    const rows = [{ id: "u1", status: "ok", path: "material/01.txt" }];
    for (let i = 2; i <= 8; i++) rows.push({ id: `u${i}`, status: "failed", reason: "403", http_status: 403 });
    rows.push({ id: "u9", status: "ok", path: "material/does-not-exist.txt" }); // missing on disk
    for (let i = 10; i <= 15; i++) rows.push({ id: `u${i}`, status: "missing", reason: "not downloaded" });
    rows.push({ id: "u16", status: "ok", path: "material/empty.txt", bytes: 100 }); // claimed bytes lie, actual empty
    writeFileSync(join(dir, "acq.json"), JSON.stringify({ results: rows }));
    const cli = runNode("scripts/source-cache.mjs", [slug, "manifest", "acq.json"], { PIPELINE_POSTS_ROOT: root });
    expect(cli.status, cli.stderr).toBe(0);
    const out = JSON.parse(cli.stdout);
    expect(out.expected).toBe(16);
    expect(out.succeeded).toBe(1);
    expect(out.failed).toBe(8); // 7 failed + u16 empty-on-disk
    expect(out.missing).toBe(7); // u9 + u10..u15
    expect(out.succeeded + out.failed + out.missing).toBe(16);
    expect(out.complete).toBe(false);
    expect(out.missing_ids).toContain("u9");
    expect(out.missing_ids).toContain("u10");
    expect(out.failed_ids).toContain("u16");
    // No path -> cannot be complete.
    expect(out.complete).toBe(false);
  });

  test("5053524208: normalizer preserves flat records", () => {
    const dir = tempDir("flat-norm-");
    const f = join(dir, "in.jsonl");
    writeFileSync(f, JSON.stringify({ id: "msg_1", session_id: "s1", input: 100, cached: 90, output: 5, phase: "draft" }) + "\n");
    const r = runNode("evals/normalize-host-jsonl.mjs", [f]);
    expect(r.status).toBe(0);
    const lines = r.stdout.trim().split("\n").filter(Boolean).map(JSON.parse);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ id: "msg_1", input: 100, cached: 90, output: 5, phase: "draft" });
  });

  test("5053524216: two tables with identical headers match distinct HTML tables in order", () => {
    const md = "## 一\n\n| 产品 | 增长率 |\n|---|---|\n| A | 29% |\n\n| 产品 | 增长率 |\n|---|---|\n| B | 15% |\n";
    const th = (n, v) => `<table><tr><th>产品</th><th>增长率</th></tr><tr><td>${n}</td><td>${v}%</td></tr></table>`;
    expect(validateWechatStructuralParity(md, `<h2>一</h2>${th("A", 29)}${th("B", 15)}`).ok).toBe(true);
    expect(validateWechatStructuralParity(md, `<h2>一</h2>${th("A", 29)}${th("A", 29)}`).ok).toBe(false);
  });

  test("5053524223: global terminal marker applies to session-tagged records too", () => {
    const dir = tempDir("gterm-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      { id: "a", session_id: "s1", input: 100, cached: 50, output: 10 },
      { event: "terminal" },
      { id: "b", session_id: "s1", input: 200, cached: 100, output: 20 },
    ].map(JSON.stringify).join("\n"));
    const r = runNode("evals/analyze-run.mjs", [f]);
    const out = JSON.parse(r.stdout);
    expect(out.total.requests).toBe(1);
    expect(out.post_completion_wakeup.requests).toBe(1);
  });

  test.skipIf(process.platform === "win32")("5053524228 & 5053560291: timeout forcibly kills SIGTERM-ignoring child and its descendants (verified no late writes)", () => {
    const root = tempDir("nc-timeout-");
    const slug = "2026-12-25-nc-timeout";
    mkdirSync(join(root, slug), { recursive: true });
    const marker = join(root, "grandchild-marker.txt");
    // Child ignores SIGTERM and spawns a grandchild that writes after 2s if still alive.
    const script = `const {spawn}=require("child_process");process.on("SIGTERM",()=>{});spawn("sh",["-c","sleep 2.5; echo STILL_ALIVE >> '${marker}'"],{stdio:"ignore"});setTimeout(()=>{},30000);`;
    const started = Date.now();
    const r = runNode("scripts/native-command.mjs", ["--timeout-ms", "1000", slug, "--", "node", "-e", script], { PIPELINE_POSTS_ROOT: root });
    const elapsed = Date.now() - started;
    expect(r.status, r.stderr).not.toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.timed_out).toBe(true);
    expect(out.task_handle.process_group_exited).toBe(true);
    expect(elapsed).toBeLessThan(4500); // must be bounded (~1.0s + grace, not full 3.5s+)
    // Wait past the grandchild's delayed write to prove the whole group is dead.
    const t0 = Date.now();
    while (Date.now() - t0 < 2000) spawnSync("sleep", ["0.1"]);
    expect(existsSync(marker)).toBe(false);
  }, 15000);

  test("5053560259: zero-row ledger without explicit no-assertion rationale fails BOTH Step 1 structure and claim coverage", async () => {
    const { validateLedgerStructure } = await import("../scripts/claim-ledger-lib.mjs");
    expect(validateLedgerStructure("## 允许援引的事实\n").code).toBe("LEDGER_NO_ROWS");
    expect(checkClaimCoverage("教程说明。", "## 允许援引的事实\n").ok).toBe(false);
    // Clear ledger AFTER understanding passed (last_complete_step=1): controller draft.write dispatch AND
    // Step 3 freeze must BOTH block with the ledger structure reason (no `void r` ignoring results).
    const root = tempDir("cleared-ledger-");
    const slug = "2026-12-25-cleared-led";
    const dir = join(root, slug);
    mkdirSync(dir, { recursive: true });
    const draft = "---\ntitle: t\ndate: 2026-12-25\nsummary: 测试摘要文本。\ncategory: ai-agents\nblogSlug: cleared-led\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/cleared-led\n---\n\n正文。\n\n## 机制\n\n事实陈述。\n";
    writeFileSync(join(dir, "draft.md"), draft);
    writeFileSync(join(dir, "understanding-brief.md"), "## 允许援引的事实\n");
    writeFileSync(join(dir, "materials.md"), "## 原始来源\n- pasted: 测试\n");
    writeFileSync(join(dir, "blog-memory.md"), "无重复。");
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({ slug, strategy: "tutorial", last_complete_step: 1, allow_no_references: true, publish: { blog: "pending", wechat: "pending" }, failed_step: null }));
    const rDispatch = runBunScript("scripts/advance.mjs", [slug], { PIPELINE_POSTS_ROOT: root });
    const dispatchOut = JSON.parse(rDispatch.stdout);
    expect(rDispatch.status).not.toBe(0);
    expect(dispatchOut.status).toBe("BLOCKED");
    expect(dispatchOut.code).toBe("LEDGER_NO_ROWS");

    // Also verify atomic Step 3 freeze blocks on the cleared ledger (exit non-zero, error mentions ledger).
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({ slug, strategy: "tutorial", last_complete_step: 2, allow_no_references: true, publish: { blog: "pending", wechat: "pending" }, failed_step: null }));
    const rFreeze = runBunScript("scripts/step3-polish.mjs", [slug], { PIPELINE_POSTS_ROOT: root });
    expect(rFreeze.status).not.toBe(0);
    expect(rFreeze.stderr).toMatch(/允许援引的事实|账本/);

    const cc = checkClaimCoverage(draft, "## 允许援引的事实\n");
    expect(cc.ok).toBe(false);
    expect(cc.diagnostic_code).toBe("LEDGER_NO_ROWS");
    // Explicit no-assertion tutorial declaration passes without numbers, fails once numbers appear.
    const explicit = "## 允许援引的事实\n本项目不产生外部可证伪断言，理由：纯本地配置。\n";
    expect(checkClaimCoverage("按配置写入文件即可。", explicit).ok).toBe(true);
    expect(checkClaimCoverage("性能提升 45%。", explicit).ok).toBe(false);
  });

  test("5053560268: claimDiagnostic preserves all positions even below 10000 chars when > item limit", () => {
    const root = tempDir("claim-diag-");
    const slug = "2026-12-25-claim-diag";
    const dir = join(root, slug);
    mkdirSync(dir, { recursive: true });
    const body = Array.from({ length: 13 }, (_, i) => `增长了${80 + i}%。`).join("\n");
    writeFileSync(join(dir, "draft.md"), body);
    writeFileSync(join(dir, "understanding-brief.md"), L(["- 无关 ← s"]));
    const cov = checkClaimCoverage(body, L(["- 无关 ← s"]), { all: true, suggest: true });
    expect(cov.uncovered_count).toBe(13);
    expect(JSON.stringify(cov).length).toBeLessThan(10000); // well below byte threshold
    // Reach draft.write via state at step 1 to test advance's claimDiagnostic directly.
    writeFileSync(join(dir, "materials.md"), "## 原始来源\n- pasted: x\n");
    writeFileSync(join(dir, "blog-memory.md"), "无重复。");
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({ slug, strategy: "tutorial", last_complete_step: 1, allow_no_references: true, publish: { blog: "pending", wechat: "pending" }, failed_step: null }));
    const run = (...a) => JSON.parse(runBunScript("scripts/advance.mjs", [slug, ...a], { PIPELINE_POSTS_ROOT: root }).stdout);
    const d = run();
    expect(d.action.id).toBe("draft.write");
    const b = run("--complete", d.action.token);
    expect(b.status).toBe("REVIEW_REQUIRED");
    expect(b.diagnostic.details_file).toBeTruthy();
    const full = JSON.parse(readFileSync(b.diagnostic.details_file, "utf8"));
    expect(full.issues).toHaveLength(13);
    expect(full.issues.some(i => i.text === "92%")).toBe(true);
  }, 20000);

  test("5053560272: timing conflict retains F09 id/line in candidates while blocking", () => {
    const r = checkClaimCoverage("进 YC 时已有 10k MRR。", L(["- [F09] Demo Day 时有 10k MRR ← ten k MRR at Demo Day"]), { all: true, suggest: true });
    expect(r.ok).toBe(false);
    expect(r.issues[0].reason_code).toBe("timing-or-qualifier-conflict");
    expect(r.issues[0].candidates.some(c => c.id === "F09" && c.milestone_conflict === true)).toBe(true);
    expect(r.groups[0].candidates.some(c => c.id === "F09")).toBe(true);
  });

  test("5053560279: handoff refuses stale-revision pending cursors at BOTH boundaries and preserves tokens", () => {
    const root = tempDir("handoff-rev-");
    const slug = "2026-12-25-handoff-rev";
    const dir = join(root, slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "draft.md"), "frozen draft");
    const state = {
      slug, strategy: "tutorial", last_complete_step: 3,
      publish: { blog: "pending", wechat: "pending" }, failed_step: null,
      step3_draft_sha256: createHash("sha256").update("frozen draft").digest("hex"),
      workflow_cursor: { revision: "old-revision", stage: "visuals", index: 1, pending: { id: "visuals.cover", token: "tok-old-cover", kind: "semantic" } },
    };
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify(state));
    const r1 = runBunScript("scripts/advance.mjs", [slug, "--handoff-after-freeze"], { PIPELINE_POSTS_ROOT: root });
    expect(r1.status).not.toBe(0);
    const after1 = JSON.parse(readFileSync(join(dir, ".pipeline-state.json"), "utf8"));
    expect(after1.workflow_cursor.pending.token).toBe("tok-old-cover");
    expect(existsSync(join(dir, ".handoff-events.jsonl"))).toBe(false);

    // Build boundary: last_complete_step=4 with stale build.host pending.
    const st4 = { ...state, last_complete_step: 4, workflow_cursor: { revision: "old-revision", stage: "build", index: 0, pending: { id: "build.host", token: "tok-old-host", kind: "semantic" } } };
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify(st4));
    const r2 = runBunScript("scripts/advance.mjs", [slug, "--handoff-after-visuals"], { PIPELINE_POSTS_ROOT: root });
    expect(r2.status).not.toBe(0);
    expect(JSON.parse(readFileSync(join(dir, ".pipeline-state.json"), "utf8")).workflow_cursor.pending.token).toBe("tok-old-host");
    expect(existsSync(join(dir, ".handoff-events.jsonl"))).toBe(false);
  });

  test("Summary review: handoff distinguishes project default from explicit user choice (--no-reuse-source-images)", () => {
    const root = tempDir("img-pref-");
    const slug = "2026-12-25-img-pref";
    const dir = join(root, slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "draft.md"), "frozen draft");
    const baseState = {
      slug, strategy: "tutorial", last_complete_step: 3,
      publish: { blog: "pending", wechat: "pending" }, failed_step: null,
      step3_draft_sha256: createHash("sha256").update("frozen draft").digest("hex"),
    };
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify(baseState));
    const run = (...a) => JSON.parse(runBunScript("scripts/advance.mjs", [slug, ...a], { PIPELINE_POSTS_ROOT: root }).stdout);

    const hDefault = run("--handoff-after-freeze");
    expect(hDefault.status).toBe("HANDOFF_READY");
    expect(hDefault.explicit_user_preferences.reuse_source_images).toBeNull(); // NOT user-stated

    // Explicit user opt-out persisted ONCE (via --no-reuse-source-images); then WITHOUT resetting state
    // and WITHOUT re-passing the flag, --handoff-after-freeze must carry reuse_source_images: false.
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify(baseState));
    const rOptOut = runBunScript("scripts/advance.mjs", [slug, "--no-reuse-source-images"], { PIPELINE_POSTS_ROOT: root });
    // Dispatching visuals.cover is expected (non-error exit 0 ACTION_REQUIRED or handoff affordance). Clear only the
    // not-yet-executed fresh boundary cursor via plain --handoff-after-freeze (supported for same-revision boundary tasks).
    const stAfter = JSON.parse(readFileSync(join(dir, ".pipeline-state.json"), "utf8"));
    expect(stAfter.image_preferences).toEqual({ reuse_source_images: false, source: "explicit-user" });
    const hSaved = JSON.parse(runBunScript("scripts/advance.mjs", [slug, "--handoff-after-freeze"], { PIPELINE_POSTS_ROOT: root }).stdout);
    expect(hSaved.status).toBe("HANDOFF_READY");
    expect(hSaved.explicit_user_preferences.reuse_source_images).toBe(false);
    expect(rOptOut.stdout.length).toBeGreaterThan(0);
  }, 20000);

  test("5053560299: planOwnedTaskReclamation keeps obsoleted:false and undeclared tasks at handoff boundary", async () => {
    const { planOwnedTaskReclamation } = await import("../scripts/native-command.mjs");
    const r = planOwnedTaskReclamation([
      { task_id: "reuse", owned_by_this_run: true, status: "running", obsoleted: false },
      { task_id: "undeclared", owned_by_this_run: true, status: "running" },
      { task_id: "obsolete", owned_by_this_run: true, status: "running", obsoleted: true },
    ], { boundary: "context-handoff" });
    expect(r.cancel.map(c => c.task_id)).toEqual(["obsolete"]);
    expect(r.keep.map(k => k.task_id)).toEqual(["reuse", "undeclared"]);
  });

  test("5053560305 & 5053560309: input token semantics declared explicitly; phase and kind preserved end-to-end", () => {
    const dir = tempDir("in-mode-");
    const f = join(dir, "in.jsonl");
    // Case A: cached_tokens included in input_tokens -> must NOT add 90 -> input 100, cached 90, uncached 10.
    writeFileSync(f, JSON.stringify({ id: "a", usage: { input_tokens: 100, cached_tokens: 90, output_tokens: 5 }, phase: "draft" }) + "\n");
    const rA = runNode("evals/normalize-host-jsonl.mjs", [f]);
    expect(rA.status).toBe(0);
    const nA = JSON.parse(rA.stdout.trim());
    expect(nA.input).toBe(100);
    expect(nA.cached).toBe(90);
    // Case B: Anthropic cache_read_input_tokens -> uncached 100 + cached 90 = input 190; explicit --input-mode overrides.
    writeFileSync(f, [
      JSON.stringify({ id: "b1", usage: { input_tokens: 100, cache_read_input_tokens: 90, output_tokens: 5 }, phase: "draft" }),
      JSON.stringify({ id: "b2", usage: { input_tokens: 200, cache_read_input_tokens: 150, output_tokens: 20 }, kind: "retrospective", phase: "draft" }),
    ].join("\n"));
    const rB = runNode("evals/normalize-host-jsonl.mjs", [f, "--input-mode", "excludes-cached"]);
    const normFile = join(dir, "norm.jsonl");
    writeFileSync(normFile, rB.stdout);
    const aB = JSON.parse(runNode("evals/analyze-run.mjs", [normFile]).stdout);
    expect(aB.total.requests).toBe(1);
    expect(aB.total.input).toBe(190);
    expect(aB.total.uncached).toBe(100);
    expect(aB.phases.draft).toBeDefined();
    expect(aB.retrospective.requests).toBe(1);

    // Unspecified cached field name ambiguity -> exits non-zero demanding --input-mode.
    writeFileSync(f, JSON.stringify({ id: "c", usage: { input_tokens: 100, cached: 90, output_tokens: 5 } }) + "\n");
    const rC = runNode("evals/normalize-host-jsonl.mjs", [f]);
    expect(rC.status).not.toBe(0);
  });

  test("5053560313: missing cached field never upgrades to independently_verified; explicit cached:0 does", () => {
    const dir = tempDir("cache-miss-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, JSON.stringify({ id: "a", input: 100, output: 10 }) + "\n");
    const flags = ["--expected-requests", "1", "--expected-input", "100", "--expected-cached", "0", "--expected-output", "10"];
    const r1 = JSON.parse(runNode("evals/analyze-run.mjs", [f, ...flags]).stdout);
    expect(r1.total.sums_complete).toBe(false);
    expect(r1.alignment.independently_verified).toBe(false);

    writeFileSync(f, JSON.stringify({ id: "a", input: 100, cached: 0, output: 10 }) + "\n");
    const r2 = JSON.parse(runNode("evals/analyze-run.mjs", [f, ...flags]).stdout);
    expect(r2.alignment.independently_verified).toBe(true);
  });

  test("5053560316: cumulative mode differences cache_write per session (4 and 5 per phase, 9 overall)", () => {
    const dir = tempDir("cw-cum-");
    const f = join(dir, "u.jsonl");
    writeFileSync(f, [
      { id: "a", session_id: "s1", phase: "draft", input: 100, cached: 0, cache_write: 4, output: 1 },
      { id: "b", session_id: "s1", phase: "build", input: 200, cached: 0, cache_write: 9, output: 2 },
    ].map(JSON.stringify).join("\n"));
    const out = JSON.parse(runNode("evals/analyze-run.mjs", [f, "--cumulative", "--has-cache-write"]).stdout);
    expect(out.total.cache_write).toBe(9);
    expect(out.phases.draft.cache_write).toBe(4);
    expect(out.phases.build.cache_write).toBe(5);
  });

  test("5053560321: empty or invalid viewport width lists are rejected before browser launch; defaults work", async () => {
    expect(validatePreviewWidths([375, 390])).toEqual([375, 390]);
    for (const bad of [[], [300], [375, 9999], [NaN], null]) {
      expect(() => validatePreviewWidths(bad)).toThrow();
      await expect(checkMobilePreview("/tmp/nonexistent-preview.html", { widths: bad })).rejects.toThrow();
    }
    const dir = tempDir("vp-cli-");
    const html = join(dir, "ok.html");
    writeFileSync(html, '<!doctype html><meta name="viewport" content="width=device-width"><p>ok</p>');
    const cliBad = runNode("scripts/wechat-mobile-preview.mjs", [html, "--widths", "300"]);
    expect(cliBad.status).toBe(1);
    const cliGood = JSON.parse(runNode("scripts/wechat-mobile-preview.mjs", [html]).stdout);
    if (cliGood.mode !== "structural-only") {
      expect(cliGood.ok).toBe(true);
      expect(cliGood.measurements.map(m => m.viewport_css_px)).toEqual([375, 390]);
      expect(cliGood.screenshots.length).toBe(2);
    }
  }, 60000);
});
