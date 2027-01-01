#!/usr/bin/env bun
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {nativeFixture} from "./visual-native-fixture.mjs";
import sharp from "sharp";
import { decideCompressionForFile, assessCompressionCandidates } from "../scripts/visual-asset-sync.mjs";
import { summarizeAcquisitionResults } from "../scripts/source-cache.mjs";
import { planOwnedTaskReclamation } from "../scripts/native-command.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SCRIPT_DIR = join(PROJECT, ".agents/skills/wechat-article-write/scripts");
const roots = [];
afterEach(() => { for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true, maxRetries: 4 }); });

describe("V1/V2 visual and compression decision guidance", () => {
  test("decideCompressionForFile skips compact modern formats, flags alpha, and only recommends PNG with size room", () => {
    expect(decideCompressionForFile({ path: "a.png", size_bytes: 180 * 1024, format: "png" }).compress_recommended).toBe(false);
    expect(decideCompressionForFile({ path: "b.webp", size_bytes: 900 * 1024, format: "webp" }).compress_recommended).toBe(false);
    const transparent = decideCompressionForFile({ path: "c.png", size_bytes: 900 * 1024, format: "png", has_alpha: true });
    expect(transparent.reasons.join(" ")).toContain("alpha");
  });

  test("assessCompressionCandidates on real post files yields skip_all_suggested and skip token guidance", async () => {
    const base = mkdtempSync(join(tmpdir(), "v59-compress-")); roots.push(base);
    mkdirSync(join(base, "imgs"), { recursive: true });
    await sharp({ create: { width: 200, height: 100, channels: 3, background: "red" } }).webp({ quality: 80 }).toFile(join(base, "imgs/01-a.webp"));
    await sharp({ create: { width: 235, height: 100, channels: 3, background: "blue" } }).png().toFile(join(base, "cover.png"));
    writeFileSync(join(base, "visual-draft.md"), "![a](imgs/01-a.webp)\n");
    const r = await assessCompressionCandidates(base);
    expect(r.skip_all_suggested).toBe(true);
    expect(r.skip_argv[0]).toBe("--skip");
  });

  test("visuals.illustrate payload carries original source assets and reuse preference without selecting density", async () => {
    const root = mkdtempSync(join(tmpdir(), "v59-illu-")); roots.push(root);
    const slug = "2026-12-25-v59-illu";
    const dir = join(root, slug); mkdirSync(join(dir, "material"), { recursive: true });
    await sharp({ create: { width: 400, height: 300, channels: 3, background: "green" } }).png().toFile(join(dir, "material/fig-1.png"));
    const state = { slug, strategy: "tutorial", last_complete_step: 3, publish: { blog: "pending", wechat: "pending" }, failed_step: null, step3_draft_sha256: createHash("sha256").update("d").digest("hex") };
    writeFileSync(join(dir, "draft.md"), "d");
    writeFileSync(join(dir, "understanding-brief.md"), "## 允许援引的事实\n- 无关 ← s\n");
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify(state));
    const run = (...args) => JSON.parse(spawnSync("bun", ["run", join(SCRIPT_DIR, "advance.mjs"), slug, ...args], { cwd: PROJECT, env: { ...process.env, PIPELINE_POSTS_ROOT: root }, encoding: "utf8" }).stdout);
    const cover = run("--through", "visuals");
    writeFileSync(join(dir, "visual-draft.md"), "d");
    await sharp({ create: { width: 235, height: 100, channels: 3, background: "white" } }).png().toFile(join(dir, "cover.png"));
    nativeFixture(dir,"cover","cover.png");
    const lead = run("--complete", cover.action.token);
    mkdirSync(join(dir, "imgs"), { recursive: true });
    await sharp({ create: { width: 200, height: 100, channels: 3, background: "red" } }).png().toFile(join(dir, "imgs/00-infographic-core-summary.png"));
    // Ensure lead placement file exists before re-acking lead token.
    writeFileSync(join(dir, "visual-draft.md"), "![lead](imgs/00-infographic-core-summary.png)\n\n" + "d");
    nativeFixture(dir,"infographic","imgs/00-infographic-core-summary.png");
    const illu = run("--complete", lead.action.token);
    if (illu.status === "BLOCKED" && illu.action === undefined) {
      // lead outputs check passed? If failed on missing token, ack from fresh state via re-query.
    }
    expect(illu.action.id).toBe("visuals.illustrate");
    expect(illu.action.original_source_assets.some(a => a.post_relative_path === "material/fig-1.png")).toBe(true);
    expect(illu.action.reuse_guidance).toContain("Never select density yourself");
  }, 30000);
});

describe("R1 material acquisition and background task lifecycle", () => {
  test("16 downloads with only 1 success are reported as 1/16 complete, never full", () => {
    const dir = mkdtempSync(join(tmpdir(), "r1-manifest-")); roots.push(dir);
    const oneFile = join(dir, "one.txt"); writeFileSync(oneFile, "ok content");
    const rows = [{ id: "u1", status: "ok", path: oneFile, method: "curl" }];
    for (let i = 2; i <= 16; i++) rows.push({ id: `u${i}`, status: i % 2 ? "failed" : "missing", reason: i % 3 === 0 ? "403" : "timeout", http_status: i % 3 === 0 ? 403 : null });
    const r = summarizeAcquisitionResults(rows, { baseDir: dir });
    expect(r.expected).toBe(16);
    expect(r.succeeded).toBe(1);
    expect(r.failed + r.missing).toBe(15);
    expect(r.complete).toBe(false);
    expect(r.instruction).toContain("1/16");
    // Empty downloaded files are not counted as success.
    const emptyFile = join(dir, "empty.txt"); writeFileSync(emptyFile, "");
    const r2 = summarizeAcquisitionResults([{ id: "a", status: "ok", path: emptyFile }]);
    expect(r2.succeeded).toBe(0);
    expect(r2.complete).toBe(false);
  });

  test("task reclamation never touches foreign tasks or external-write/unknown-outcome tasks, respects no-cancel capability", () => {
    const tasks = [
      { task_id: "foreign", owned_by_this_run: false, status: "running" },
      { task_id: "wechat-post", owned_by_this_run: true, external_write: true, status: "running" },
      { task_id: "unknown-gen", owned_by_this_run: true, outcome_unknown: true, status: "running" },
      { task_id: "obsolete-dl", owned_by_this_run: true, obsoleted: true, status: "running" },
      { task_id: "no-cancel", owned_by_this_run: true, obsoleted: true, can_cancel: false, status: "running" },
      { task_id: "done-dl", owned_by_this_run: true, obsoleted: true, status: "completed" },
    ];
    const plan = planOwnedTaskReclamation(tasks, { boundary: "context-handoff" });
    const reusePlan = planOwnedTaskReclamation([
      { task_id: "reuse", owned_by_this_run: true, status: "running", obsoleted: false },
      { task_id: "undeclared", owned_by_this_run: true, status: "running" },
    ], { boundary: "context-handoff" });
    expect(reusePlan.cancel).toEqual([]);
    expect(reusePlan.keep.map(k => k.task_id)).toEqual(["reuse", "undeclared"]);
    const cancelIds = plan.cancel.map(c => c.task_id);
    expect(cancelIds).not.toContain("foreign");
    expect(cancelIds).not.toContain("wechat-post");
    expect(cancelIds).not.toContain("unknown-gen");
    expect(plan.reconcile_before_action.map(x => x.task_id).sort()).toEqual(["unknown-gen", "wechat-post"]);
    expect(cancelIds).toContain("obsolete-dl");
    expect(plan.cancel.find(c => c.task_id === "no-cancel").action).toContain("cannot-cancel");
  });

  test("native-command wrapper --timeout-ms terminates slow child and leaves no running process", () => {
    const root = mkdtempSync(join(tmpdir(), "r1-timeout-")); roots.push(root);
    const slug = "2026-12-25-r1-timeout";
    mkdirSync(join(root, slug), { recursive: true });
    const r = spawnSync(process.execPath, [join(SCRIPT_DIR, "native-command.mjs"), "--timeout-ms", "1000", slug, "--", process.execPath, "-e", "setTimeout(()=>{}, 30000)"], {
      cwd: PROJECT, env: { ...process.env, PIPELINE_POSTS_ROOT: root }, encoding: "utf8", timeout: 15000,
    });
    expect(r.status).not.toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.timed_out).toBe(true);
    expect(out.task_handle.process_group_exited).toBe(process.platform === "win32" ? null : true);
    expect(out.task_handle.all_descendants_verified_gone).toBeNull();
  }, 20000);
});

describe("C1 handoff observability and capsule contract", () => {
  test("handoff records capsule-issued (not context-cleared) privately, keeps workflow_revision and omits handoff flag in resume", async () => {
    const root = mkdtempSync(join(tmpdir(), "c1-handoff-")); roots.push(root);
    const slug = "2026-12-25-c1-handoff";
    const dir = join(root, slug); mkdirSync(dir, { recursive: true });
    const draft = "---\ntitle: t\n---\n\n正文\n";
    const sha = createHash("sha256").update(draft).digest("hex");
    writeFileSync(join(dir, "draft.md"), draft);
    writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({ slug, strategy: "tutorial", last_complete_step: 3, publish: { blog: "pending", wechat: "pending" }, failed_step: null, step3_draft_sha256: sha }));
    const run = (...args) => JSON.parse(spawnSync("bun", ["run", join(SCRIPT_DIR, "advance.mjs"), slug, ...args], { cwd: PROJECT, env: { ...process.env, PIPELINE_POSTS_ROOT: root }, encoding: "utf8" }).stdout);
    const h = run("--handoff-after-freeze", "--channels", "blog,wechat");
    expect(h.status).toBe("HANDOFF_READY");
    expect(h.workflow_revision).toBeTruthy();
    expect(h.draft_sha256).toBe(sha);
    expect(h.resume_argv.some(a => a.startsWith("--handoff"))).toBe(false);
    expect(h.resume_argv.slice(-2)).toEqual(["--channels", "blog,wechat"]);
    expect(h.observability.event_recorded).toContain("not proof");
    // Private log written; business state untouched.
    const logPath = join(dir, ".handoff-events.jsonl");
    expect(existsSync(logPath)).toBe(true);
    expect(readFileSync(logPath, "utf8")).toContain("capsule-issued");
    const st = JSON.parse(readFileSync(join(dir, ".pipeline-state.json"), "utf8"));
    expect(st.workflow_cursor).toBeUndefined();
    expect("handoff" in st).toBe(false);
  }, 20000);
});
