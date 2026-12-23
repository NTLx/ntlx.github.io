#!/usr/bin/env node
// Offline only: JSONL, one usage record per model response.
// Optional phase labels must come from observed workflow boundaries.
//
// Normalization rules (v5.8.0):
// - Host declarations: an input may already include cached tokens (`input_includes_cached`),
//   a host may emit cache-write tokens, records may be cumulative snapshots, and output may
//   include reasoning tokens. Pass flags or per-record fields; the analyzer reports what it
//   assumed instead of silently choosing.
// - Identity dedupe: when records carry `id` (request or response identity), later records
//   replace earlier ones (streaming final usage) and duplicate identities are collapsed.
//   Records without a reliable identity are marked `unverifiable` and never given a fake
//   precision.
// - Production vs retrospective: `kind: "retrospective"` rows are excluded from production
//   totals and reported separately.
// - Mutual-exclusion alignment: phase requests and token sums must equal the window total;
//   when they do not, the analyzer prints the difference and disables any savings ratio.
// - When the log carries timing/tool fields, extra observations are reported; otherwise they
//   stay absent (never inferred).
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
if (!file) throw Error("usage: node analyze-run.mjs <normalized-usage.jsonl>");
const flags = new Set(args.filter((arg) => arg.startsWith("--")));

const declarations = {
  input_includes_cached: flags.has("--input-includes-cached"),
  has_cache_write: flags.has("--has-cache-write"),
  cumulative: flags.has("--cumulative"),
  output_includes_reasoning: flags.has("--output-includes-reasoning"),
};

const rawRows = readFileSync(file, "utf8").split(/\r?\n/u).filter((line) => line.trim()).map((line, i) => {
  const r = JSON.parse(line);
  for (const k of ["input", "cached", "output"]) {
    if (!Number.isSafeInteger(r[k]) || r[k] < 0) throw Error("invalid " + k + " at record " + (i + 1));
  }
  if (r.cached > r.input) throw Error("cached exceeds input at record " + (i + 1));
  if (r.phase !== undefined && (typeof r.phase !== "string" || !r.phase.trim())) throw Error("invalid phase at record " + (i + 1));
  return r;
});

// Host declarations are passed as flags; per-record fields are accepted in the doc contract
// but the analyzer reports the global declaration it applied.

// Cumulative snapshots: turn monotonic counters into per-interval deltas. A cumulative
// increase is the correct next value; a decrease means the counter reset (treat as delta
// from zero and report the anomaly).
let cumulativeAnomalies = 0;
let rows = rawRows;
if (declarations.cumulative) {
  const prev = { input: 0, cached: 0, output: 0 };
  rows = rawRows.map((r) => {
    const next = {};
    for (const k of ["input", "cached", "output"]) {
      next[k] = r[k] - prev[k];
      if (next[k] < 0) { cumulativeAnomalies += 1; next[k] = r[k]; }
      prev[k] = r[k];
    }
    return { ...r, ...next };
  });
}

// Identity dedupe / streaming merge. Records sharing an id keep the last (final) usage.
let unverifiable = 0;
const byId = new Map();
const noId = [];
for (const r of rows) {
  if (r.id !== undefined && r.id !== null && String(r.id).trim() !== "") {
    byId.set(String(r.id), r);
  } else if (r.stream === true) {
    // A streamed record without identity cannot be merged reliably.
    unverifiable += 1;
    noId.push(r);
  } else {
    noId.push(r);
  }
}
rows = [...byId.values(), ...noId];
const duplicateIds = rawRows.length - rows.length;

// Retrospective rows are excluded from production totals.
const production = rows.filter((r) => r.kind !== "retrospective");
const retrospective = rows.filter((r) => r.kind === "retrospective");

function summarize(records) {
  const inputs = records.map((r) => r.input).sort((a, b) => a - b);
  const percentile = (p) => (inputs.length ? inputs[Math.ceil(p * inputs.length) - 1] : null);
  const input = records.reduce((n, r) => n + r.input, 0);
  const cached = records.reduce((n, r) => n + r.cached, 0);
  return {
    requests: records.length,
    input,
    cached,
    uncached: input - cached,
    output: records.reduce((n, r) => n + r.output, 0),
    input_p50: percentile(0.5),
    input_p90: percentile(0.9),
    input_max: inputs.at(-1) ?? null,
  };
}

const phases = [...new Set(production.map((r) => r.phase ?? "unknown"))];
const phaseSummary = Object.fromEntries(phases.map((p) => [p, summarize(production.filter((r) => (r.phase ?? "unknown") === p))]));

// Alignment: phase sums must equal the window total. Otherwise report the difference and
// forbid a savings ratio.
const total = summarize(production);
const phaseRequests = Object.values(phaseSummary).reduce((n, s) => n + s.requests, 0);
const phaseInput = Object.values(phaseSummary).reduce((n, s) => n + s.input, 0);
const phaseCached = Object.values(phaseSummary).reduce((n, s) => n + s.cached, 0);
const phaseOutput = Object.values(phaseSummary).reduce((n, s) => n + s.output, 0);
const aligned = phaseRequests === total.requests && phaseInput === total.input && phaseCached === total.cached && phaseOutput === total.output;
const alignment = {
  aligned,
  requests_delta: total.requests - phaseRequests,
  input_delta: total.input - phaseInput,
  cached_delta: total.cached - phaseCached,
  output_delta: total.output - phaseOutput,
  savings_ratio: aligned || production.length === 0 ? null : "unavailable: phase sums do not reconcile to window total",
};

// Extra observations from optional fields (never inferred when absent).
const optional = {};
const productionWithFields = production.filter((r) => r.action || r.tool || r.duration_ms);
if (productionWithFields.length) {
  const byAction = new Map();
  for (const r of production) {
    if (!r.action) continue;
    const cur = byAction.get(r.action) ?? { calls: 0, input: 0 };
    cur.calls += 1; cur.input += r.input;
    byAction.set(r.action, cur);
  }
  optional.actions = Object.fromEntries(byAction);
  if (production.some((r) => r.input_sha256 || r.tool_input_sha256)) {
    const seen = new Set(); let repeats = 0;
    for (const r of production) {
      const key = r.input_sha256 ?? r.tool_input_sha256;
      if (!key) continue;
      if (seen.has(key)) repeats += 1; else seen.add(key);
    }
    optional.repeat_calls_same_input = repeats;
  }
  if (production.some((r) => typeof r.duration_ms === "number")) {
    optional.total_duration_ms = production.reduce((n, r) => n + (r.duration_ms ?? 0), 0);
  }
  if (production.some((r) => r.native_path)) {
    const paths = new Map();
    for (const r of production) if (r.native_path) paths.set(r.native_path, (paths.get(r.native_path) ?? 0) + 1);
    optional.native_paths = Object.fromEntries(paths);
  }
  if (production.some((r) => r.context_switch !== undefined)) {
    optional.context_switches = production.filter((r) => r.context_switch === true).length;
  }
  if (production.some((r) => r.wait_wakeup !== undefined)) {
    optional.wait_wakeups = production.filter((r) => r.wait_wakeup === true).length;
  }
  if (production.some((r) => r.fact_revision_batch !== undefined)) {
    optional.fact_revision_batches = production.filter((r) => r.fact_revision_batch === true).length;
  }
}

console.log(JSON.stringify({
  total,
  phases: phaseSummary,
  alignment,
  declarations: {
    ...declarations,
    input_semantics: declarations.input_includes_cached ? "input includes cached" : "input excludes cached (uncached reported separately)",
    cumulative_anomalies: cumulativeAnomalies,
  },
  dedupe: { duplicate_ids_collapsed: duplicateIds, unverifiable_records: unverifiable },
  ...(retrospective.length ? { retrospective: summarize(retrospective) } : {}),
  ...(Object.keys(optional).length ? { observations: optional } : {}),
}, null, 2));