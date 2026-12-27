import {test,expect} from "bun:test";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {registeredGzhThemes} from "../scripts/gzh-fidelity-lib.mjs";
test("registered theme names derive canonical IDs from native index",()=>{
  const theme=registeredGzhThemes().find(t=>t.id==="graphite-minimal");
  expect(theme?.clean).toBe("article-wechat-source_排版_石墨极简风(graphite-minimal).html");
  expect(theme?.preview).toBe("article-wechat-source_排版_石墨极简风(graphite-minimal)_预览.html");
});
test("offline usage totals and unknown phase remain explicit",()=>{
  const dir=mkdtempSync(resolve(tmpdir(),"usage-analysis-"));
  try{
    const file=resolve(dir,"usage.jsonl");
    writeFileSync(file,[{input:100,cached:90,output:3,phase:"draft"},{input:200,cached:150,output:7}].map(r=>JSON.stringify(r)).join("\n"));
    const run=spawnSync(process.execPath,[resolve(import.meta.dir,"../evals/analyze-run.mjs"),file,"--input-includes-cached"],{encoding:"utf8"});
    expect(run.status).toBe(0);
    const result=JSON.parse(run.stdout);
    expect(result.total).toEqual({requests:2,input:300,cached:240,uncached:60,output:10,input_p50:100,input_p90:200,input_max:200});
    expect(result.phases.unknown.requests).toBe(1);
    // Under includes-cached (default), cached may not exceed input.
    writeFileSync(file,JSON.stringify({input:1,cached:2,output:0}));
    expect(spawnSync(process.execPath,[resolve(import.meta.dir,"../evals/analyze-run.mjs"),file,"--input-includes-cached"]).status).not.toBe(0);
    // With --input-excludes-cached the independent cached count is accepted.
    expect(spawnSync(process.execPath,[resolve(import.meta.dir,"../evals/analyze-run.mjs"),file,"--input-excludes-cached"],{encoding:"utf8"}).status).toBe(0);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

function runAnalyzer(rows, flags = []) {
  const dir = mkdtempSync(resolve(tmpdir(), "usage-analysis-p2-"));
  const file = resolve(dir, "usage.jsonl");
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n"));
  const run = spawnSync(process.execPath, [resolve(import.meta.dir, "../evals/analyze-run.mjs"), file, ...flags], { encoding: "utf8" });
  rmSync(dir, { recursive: true, force: true });
  if (run.status !== 0) throw new Error(run.stderr);
  return JSON.parse(run.stdout);
}

test("P2 identity dedupe collapses streaming/duplicate responses and flags unverifiable records", () => {
  const result = runAnalyzer([
    { id: "resp-1", input: 100, cached: 50, output: 10, phase: "draft", stream: true },
    { id: "resp-1", input: 120, cached: 60, output: 30, phase: "draft" },
    { input: 200, cached: 100, output: 5, phase: "visuals", stream: true },
  ]);
  expect(result.total.requests).toBe(2);
  expect(result.dedupe.duplicate_ids_collapsed).toBe(1);
  expect(result.dedupe.unverifiable_records).toBe(1);
});

test("P2 cumulative snapshots are converted to per-interval deltas", () => {
  const result = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 250, cached: 120, output: 30, phase: "draft" },
  ], ["--cumulative"]);
  // Deltas: (100,50,10) and (150,70,20)
  expect(result.total.input).toBe(250);
  expect(result.total.cached).toBe(120);
  expect(result.total.output).toBe(30);
  expect(result.declarations.cumulative_anomalies).toBe(0);
});

test("P2 retrospective rows are excluded from production but reported separately", () => {
  const result = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 1000, cached: 900, output: 100, kind: "retrospective", phase: "draft" },
  ]);
  expect(result.total.requests).toBe(1);
  expect(result.retrospective.requests).toBe(1);
});

test("P2 alignment reports internal consistency and needs an external total to be verified", () => {
  const consistent = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 200, cached: 100, output: 20, phase: "visuals" },
  ]);
  expect(consistent.alignment.internal_consistent).toBe(true);
  expect(consistent.alignment.independently_verified).toBe(false);
  expect(consistent.alignment.savings_ratio).toBeNull();
  // Independent window total from the retrospective summary: matches -> verified.
  const matched = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 200, cached: 100, output: 20, phase: "visuals" },
  ], ["--expected-requests", "2", "--expected-input", "300", "--expected-cached", "150", "--expected-output", "30"]);
  expect(matched.alignment.independently_verified).toBe(true);
  // Omitting cached now yields partially_verified, not independently_verified.
  const partial = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 200, cached: 100, output: 20, phase: "visuals" },
  ], ["--expected-requests", "2", "--expected-input", "300", "--expected-output", "30"]);
  expect(partial.alignment.independently_verified).toBe(false);
  expect(partial.alignment.verification_status).toBe("partially_verified");
  expect(matched.alignment.requests_delta).toBe(0);
  expect(matched.alignment.savings_ratio).toBeNull();
  // Independent total disagrees (e.g. 343 summary vs 338 rows) -> delta shown, ratio disabled.
  const mismatched = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 200, cached: 100, output: 20, phase: "visuals" },
  ], ["--expected-requests", "5"]);
  expect(mismatched.alignment.requests_delta).toBe(-3);
  expect(mismatched.alignment.savings_ratio).toContain("unavailable");
});

test("P2 cumulative snapshots are differenced after identity merge (reviewer repro)", () => {
  const result = runAnalyzer([
    { id: "a", input: 100, cached: 90, output: 1 },
    { id: "a", input: 100, cached: 90, output: 1 },
    { id: "b", input: 160, cached: 140, output: 2 },
  ], ["--input-includes-cached", "--cumulative"]);
  expect(result.total.requests).toBe(2);
  expect(result.total.input).toBe(160);
  expect(result.total.cached).toBe(140);
  expect(result.total.output).toBe(2);
});

test("P2 --input-excludes-cached accepts an independent cached count larger than input", () => {
  const result = runAnalyzer([
    { input: 500, cached: 2000, output: 10, phase: "draft" },
  ], ["--input-excludes-cached"]);
  expect(result.total.uncached).toBe(500);
  expect(result.total.cached).toBe(2000);
  expect(result.total.input).toBe(2500);
  expect(result.declarations.input_includes_cached).toBe(false);
});

test("P2 optional observations are reported only when logs carry those fields", () => {
  const withFields = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft", action: "draft.write", input_sha256: "a", tool: "bun", duration_ms: 120, context_switch: true, wait_wakeup: true, fact_revision_batch: true, native_path: "gzh-design" },
    { input: 100, cached: 50, output: 10, phase: "draft", action: "draft.write", input_sha256: "a", duration_ms: 80 },
  ]);
  expect(withFields.observations.repeat_calls_same_input).toBe(1);
  expect(withFields.observations.actions["draft.write"].calls).toBe(2);
  expect(withFields.observations.total_duration_ms).toBe(200);
  expect(withFields.observations.context_switches).toBe(1);
  expect(withFields.observations.native_paths["gzh-design"]).toBe(1);
  expect(withFields.observations.wait_wakeups).toBe(1);
  expect(withFields.observations.fact_revision_batches).toBe(1);
  const without = runAnalyzer([{ input: 100, cached: 50, output: 10, phase: "draft" }]);
  expect(without.observations).toBeUndefined();
});

test("P2 round-2: interleaved cumulative snapshots with missing ids total the final snapshot", () => {
  const r1 = runAnalyzer([
    { id: "a", input: 100, cached: 0, output: 0 },
    { input: 150, cached: 0, output: 0 },
    { id: "b", input: 200, cached: 0, output: 0 },
  ], ["--cumulative"]);
  expect(r1.total.input).toBe(200);
  expect(r1.declarations.cumulative_anomalies).toBe(0);
  expect(r1.dedupe.unverifiable_records).toBe(1);
  const r2 = runAnalyzer([
    { id: "a", input: 100, cached: 0, output: 0 },
    { id: "b", input: 150, cached: 0, output: 0 },
    { id: "a", input: 200, cached: 0, output: 0 },
  ], ["--cumulative"]);
  expect(r2.total.input).toBe(200);
  expect(r2.declarations.cumulative_anomalies).toBe(0);
});

test("P2 round-2: external total provided but mismatched is not independently verified", () => {
  const r = runAnalyzer([
    { input: 100, cached: 50, output: 10, phase: "draft" },
    { input: 200, cached: 100, output: 20, phase: "visuals" },
  ], ["--expected-input", "350"]);
  expect(r.alignment.external_total_provided).toBe(true);
  expect(r.alignment.external_matched).toBe(false);
  expect(r.alignment.independently_verified).toBe(false);
  expect(r.alignment.input_delta).toBe(-50);
  expect(r.alignment.savings_ratio).toContain("unavailable");
});

test("P2 round-2: excludes-cached percentile uses total input per record", () => {
  const r = runAnalyzer([
    { input: 500, cached: 2000, output: 10, phase: "draft" },
  ], ["--input-excludes-cached"]);
  expect(r.total.uncached).toBe(500);
  expect(r.total.cached).toBe(2000);
  expect(r.total.input).toBe(2500);
  expect(r.total.input_max).toBe(2500);
  expect(r.total.input_p50).toBe(2500);
});

test("M1 action sums and phase sums use the exact same usage formula as window total", () => {
  const r = runAnalyzer([
    { input: 10, cached: 90, output: 5, phase: "draft", action: "draft.write" },
    { input: 20, cached: 180, output: 7, phase: "draft", action: "draft.write" },
    { input: 30, cached: 270, output: 9, phase: "build", action: "build.layout" },
  ], ["--input-excludes-cached"]);
  expect(r.total).toMatchObject({ input: 600, uncached: 60, cached: 540, output: 21 });
  expect(r.phases.draft).toMatchObject({ input: 300, uncached: 30, cached: 270 });
  expect(r.observations.actions["draft.write"]).toMatchObject({ calls: 2, input: 300, uncached: 30, cached: 270 });
  expect(r.alignment.internal_consistent).toBe(true);
});

test("M1 partial external match (requests only) is partially_verified, never independently verified", () => {
  const r = runAnalyzer([
    { input: 100, cached: 50, output: 10 },
    { input: 200, cached: 100, output: 20 },
  ], ["--expected-requests", "2"]);
  expect(r.alignment.external_matched).toBe(true);
  expect(r.alignment.verification_status).toBe("partially_verified");
  expect(r.alignment.independently_verified).toBe(false);
});

test("M1 optional observations are independent of action/duration and missing fields are explicit", () => {
  const r = runAnalyzer([
    { input: 100, cached: 50, output: 10, context_switch: true },
    { input: 200, cached: 100, output: 20, wait_wakeup: true },
    { input: 300, cached: 150, output: 30 },
  ]);
  expect(r.observations.context_switches).toBe(1);
  expect(r.observations.wait_wakeups).toBe(1);
  expect(r.observations.actions).toBeUndefined();
  expect(r.observations.field_coverage.context_switch).toEqual({ known: 1, unknown: 2, total: 3 });
});

test("M1 separates post-terminal wakeups and retrospective from production; waits during production stay in production", () => {
  const r = runAnalyzer([
    { id: "a", session_id: "s1", input: 100, cached: 50, output: 10, phase: "build" },
    { input: 20, cached: 10, output: 2, phase: "build", wait_wakeup: true },
    { event: "terminal", session_id: "s1" },
    { id: "w1", session_id: "s1", input: 502336, cached: 2048, output: 134 },
    { id: "r1", session_id: "s1", input: 900, cached: 800, output: 40, kind: "retrospective" },
  ]);
  expect(r.total.requests).toBe(2);
  expect(r.total.input).toBe(120);
  expect(r.total.uncached).toBe(60);
  expect(r.post_completion_wakeup).toMatchObject({ requests: 1, input: 502336, uncached: 500288 });
  expect(r.retrospective).toMatchObject({ requests: 1, input: 900 });
});

test("M1 dedupe is scoped by session and cumulative resets are isolated per session", () => {
  const mergedSessions = runAnalyzer([
    { id: "same", session_id: "s1", input: 100, cached: 50, output: 10 },
    { id: "same", session_id: "s2", input: 200, cached: 100, output: 20 },
    { id: "same", session_id: "s1", input: 150, cached: 80, output: 15 },
  ]);
  expect(mergedSessions.total.requests).toBe(2);
  expect(mergedSessions.total.input).toBe(350);

  const reset = runAnalyzer([
    { id: "a", session_id: "s1", input: 500, cached: 400, output: 10 },
    { id: "b", session_id: "s1", input: 600, cached: 500, output: 20 },
    { id: "c", session_id: "s1", input: 120, cached: 100, output: 5 },
  ], ["--cumulative"]);
  expect(reset.declarations.cumulative_anomalies).toBe(3);
  expect(reset.total.input).toBe(720);
  expect(reset.total.output).toBe(25);

  const perSessionCum = runAnalyzer([
    { id: "a1", session_id: "s1", input: 500, cached: 0, output: 10 },
    { id: "b1", session_id: "s2", input: 100, cached: 0, output: 2 },
    { id: "a2", session_id: "s1", input: 700, cached: 0, output: 15 },
    { id: "b2", session_id: "s2", input: 150, cached: 0, output: 3 },
  ], ["--cumulative"]);
  expect(perSessionCum.total.input).toBe(850);
  expect(perSessionCum.declarations.cumulative_anomalies).toBe(0);
});

test("M1 cache_write is reported only when declared or present; attachment back-table arithmetic reconciles", () => {
  const plain = runAnalyzer([{ input: 100, cached: 90, output: 10 }]);
  expect("cache_write" in plain.total).toBe(false);
  const cw = runAnalyzer([{ input: 100, cached: 90, cache_write: 5, output: 10 }], ["--has-cache-write"]);
  expect(cw.total.cache_write).toBe(5);

  // Arithmetic check from the retrospective back-table (synthetic aggregate rows, NOT 165 fabricated requests).
  const table = [
    { phase: "research", uncached: 268797, cached: 7396352, output: 55853, count: 38 },
    { phase: "draft", uncached: 82420, cached: 9157632, output: 59867, count: 30 },
    { phase: "visuals", uncached: 78903, cached: 16317696, output: 26096, count: 42 },
    { phase: "build-publish", uncached: 529735, cached: 25199616, output: 29026, count: 55 },
  ];
  const agg = table.map((t) => JSON.stringify({ input: t.uncached + t.cached, cached: t.cached, output: t.output, phase: t.phase, requests_in_group: t.count }));
  const dir = mkdtempSync(resolve(tmpdir(), "usage-agg-"));
  try {
    const file = resolve(dir, "agg.jsonl");
    writeFileSync(file, agg.join("\n"));
    const out = JSON.parse(spawnSync(process.execPath, [resolve(import.meta.dir, "../evals/analyze-run.mjs"), file], { encoding: "utf8" }).stdout);
    expect(out.total.input).toBe(59031151);
    expect(out.total.uncached).toBe(959855);
    expect(out.total.cached).toBe(58071296);
    expect(out.total.output).toBe(170842);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("M1 optional host normalizer never emits message text and normalizes Anthropic usage fields", () => {
  const dir = mkdtempSync(resolve(tmpdir(), "usage-normalize-"));
  try {
    const src = resolve(dir, "host.jsonl");
    writeFileSync(src, [
      JSON.stringify({ type: "assistant", sessionId: "s1", timestamp: "2026-12-25T00:00:01Z", message: { id: "msg_1", content: [{ type: "text", text: "SECRET_BODY" }], usage: { input_tokens: 100, cache_read_input_tokens: 900, cache_creation_input_tokens: 10, output_tokens: 20 } } }),
      JSON.stringify({ event: "terminal", sessionId: "s1", timestamp: "2026-12-25T00:00:02Z" }),
      JSON.stringify({ type: "assistant", sessionId: "s1", timestamp: "2026-12-25T00:00:03Z", message: { id: "msg_2", usage: { input_tokens: 5, cache_read_input_tokens: 10, output_tokens: 2 } } }),
    ].join("\n"));
    const helper = resolve(import.meta.dir, "../evals/normalize-host-jsonl.mjs");
    const norm = spawnSync(process.execPath, [helper, src], { encoding: "utf8" });
    expect(norm.status).toBe(0);
    expect(norm.stdout).not.toContain("SECRET_BODY");
    const file = resolve(dir, "norm.jsonl");
    writeFileSync(file, norm.stdout);
    const analyzed = JSON.parse(spawnSync(process.execPath, [resolve(import.meta.dir, "../evals/analyze-run.mjs"), file], { encoding: "utf8" }).stdout);
    expect(analyzed.total.input).toBe(1000);
    expect(analyzed.total.uncached).toBe(100);
    expect(analyzed.post_completion_wakeup.input).toBe(15);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
