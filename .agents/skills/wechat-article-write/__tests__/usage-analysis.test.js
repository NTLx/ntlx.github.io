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
  ], ["--expected-requests", "2", "--expected-input", "300", "--expected-output", "30"]);
  expect(matched.alignment.independently_verified).toBe(true);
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
