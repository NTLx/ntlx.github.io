#!/usr/bin/env node
// Offline only: JSONL usage records. Optional phase labels must come from observed workflow
// boundaries.
//
// Normalization rules (v5.8.0):
// - Identity merge happens BEFORE any counter differencing: records sharing an `id`
//   (streaming snapshots / duplicate responses) collapse to the final record, so a
//   cumulative series is differenced over a single identity per request.
// - Host declarations: `--input-includes-cached` treats `input` as containing cached tokens
//   (uncached = input - cached, and cached must not exceed input); the default treats
//   `input` and `cached` as separate counts (uncached = input, total = input + cached).
//   `--cumulative` converts monotonic snapshot counters to per-interval deltas.
//   `--has-cache-write` and `--output-includes-reasoning` are declared and echoed.
// - Production vs retrospective: `kind: "retrospective"` rows are excluded from production
//   totals and reported separately.
// - Alignment: phase sums are checked against the window total. An INDEPENDENT external
//   window total can be supplied with `--expected-requests/--expected-input/--expected-cached/
//   --expected-output`; without it the analyzer only reports internal sum consistency and
//   marks the total as not independently verified, and never fabricates a savings ratio.
// - Optional observations from timing/tool fields are reported only when present.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
if (!file) throw Error("usage: node analyze-run.mjs <normalized-usage.jsonl>");
const flags = new Set();
const values = {};
for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (!a.startsWith("--")) continue;
  const eq = a.indexOf("=");
  if (eq > 0) { flags.add(a.slice(0, eq)); values[a.slice(0, eq)] = a.slice(eq + 1); continue; }
  if (["--expected-requests", "--expected-input", "--expected-cached", "--expected-output"].includes(a) && args[i + 1] !== undefined) {
    flags.add(a); values[a] = args[++i]; continue;
  }
  flags.add(a);
}

const inputExcludesCached = flags.has("--input-excludes-cached");
const declarations = {
  input_includes_cached: !inputExcludesCached,
  has_cache_write: flags.has("--has-cache-write"),
  cumulative: flags.has("--cumulative"),
  output_includes_reasoning: flags.has("--output-includes-reasoning"),
};

let rawRows = readFileSync(file, "utf8").split(/\r?\n/u).filter((line) => line.trim()).map((line, i) => {
  const r = JSON.parse(line);
  for (const k of ["input", "cached", "output"]) {
    if (!Number.isSafeInteger(r[k]) || r[k] < 0) throw Error("invalid " + k + " at record " + (i + 1));
  }
  if (declarations.input_includes_cached && r.cached > r.input) throw Error("cached exceeds input at record " + (i + 1));
  if (r.phase !== undefined && (typeof r.phase !== "string" || !r.phase.trim())) throw Error("invalid phase at record " + (i + 1));
  return r;
});

// 1) Identity merge / streaming snapshots: same id keeps the FINAL record, positioned at
// the index of that final record. Records without an id keep their position and are
// marked unverifiable. The merged sequence is then ordered by final record index so
// cumulative differencing follows the actual snapshot order.
let unverifiable = 0;
const indexed = rawRows.map((r, index) => ({ r, index }));
const finalByKey = new Map();
const noId = [];
for (const { r, index } of indexed) {
  const hasId = r.id !== undefined && r.id !== null && String(r.id).trim() !== "";
  if (hasId) {
    finalByKey.set(String(r.id), { r, index });
  } else {
    unverifiable += 1;
    noId.push({ r, index });
  }
}
let merged = [...finalByKey.values(), ...noId].sort((a, b) => a.index - b.index).map((x) => x.r);
let rows = merged;
const duplicateIds = rawRows.length - rows.length;

// 2) Cumulative snapshots: differencing AFTER identity merge, over the final-record order.
let cumulativeAnomalies = 0;
if (declarations.cumulative) {
  const prev = { input: 0, cached: 0, output: 0 };
  rows = rows.map((r) => {
    const next = {};
    for (const k of ["input", "cached", "output"]) {
      next[k] = r[k] - prev[k];
      if (next[k] < 0) { cumulativeAnomalies += 1; next[k] = r[k]; }
      prev[k] = r[k];
    }
    return { ...r, ...next };
  });
}

// Retrospective rows are excluded from production totals.
const production = rows.filter((r) => r.kind !== "retrospective");
const retrospective = rows.filter((r) => r.kind === "retrospective");

function summarize(records) {
  // Per-record total input, consistent with the `.input` total below: under the
  // excludes-cached declaration, a record's total input is input + cached.
  const inputs = records.map((r) => (inputExcludesCached ? r.input + r.cached : r.input)).sort((a, b) => a - b);
  const percentile = (p) => (inputs.length ? inputs[Math.ceil(p * inputs.length) - 1] : null);
  const input = records.reduce((n, r) => n + r.input, 0);
  const cached = records.reduce((n, r) => n + r.cached, 0);
  const uncached = inputExcludesCached ? input : input - cached;
  return {
    requests: records.length,
    input: inputExcludesCached ? input + cached : input,
    uncached,
    cached,
    output: records.reduce((n, r) => n + r.output, 0),
    input_p50: percentile(0.5),
    input_p90: percentile(0.9),
    input_max: inputs.at(-1) ?? null,
  };
}

const phases = [...new Set(production.map((r) => r.phase ?? "unknown"))];
const phaseSummary = Object.fromEntries(phases.map((p) => [p, summarize(production.filter((r) => (r.phase ?? "unknown") === p))]));
const total = summarize(production);

const phaseRequests = Object.values(phaseSummary).reduce((n, s) => n + s.requests, 0);
const phaseInput = Object.values(phaseSummary).reduce((n, s) => n + s.input, 0);
const phaseCached = Object.values(phaseSummary).reduce((n, s) => n + s.cached, 0);
const phaseOutput = Object.values(phaseSummary).reduce((n, s) => n + s.output, 0);
const internalConsistent = phaseRequests === total.requests && phaseInput === total.input && phaseCached === total.cached && phaseOutput === total.output;

const expected = {
  requests: values["--expected-requests"] !== undefined ? Number(values["--expected-requests"]) : null,
  input: values["--expected-input"] !== undefined ? Number(values["--expected-input"]) : null,
  cached: values["--expected-cached"] !== undefined ? Number(values["--expected-cached"]) : null,
  output: values["--expected-output"] !== undefined ? Number(values["--expected-output"]) : null,
};
const hasExternal = Object.values(expected).some((v) => v !== null);
const coveredFields = Object.entries(expected).filter(([, v]) => v !== null).map(([k]) => k);
const externalMatches = hasExternal && coveredFields.every((k) => expected[k] === total[k]);
const alignment = {
  internal_consistent: internalConsistent,
  external_total_provided: hasExternal,
  external_covered_fields: coveredFields,
  external_matched: hasExternal ? externalMatches : null,
  independently_verified: hasExternal && externalMatches,
  ...(hasExternal ? { source: "external-window-total" } : { source: "internal-sums-only", note: "no independent window total supplied; total is only internally summed" }),
  ...(hasExternal ? {
    requests_delta: expected.requests === null ? null : total.requests - expected.requests,
    input_delta: expected.input === null ? null : total.input - expected.input,
    cached_delta: expected.cached === null ? null : total.cached - expected.cached,
    output_delta: expected.output === null ? null : total.output - expected.output,
  } : {}),
  savings_ratio: null,
};
if (!internalConsistent) {
  // Phase sums cannot be produced from the same records and disagree; treat as unaligned.
  alignment.internal_consistent = false;
  alignment.savings_ratio = "unavailable: phase sums do not reconcile to window total";
} else if (hasExternal && !externalMatches) {
  alignment.savings_ratio = "unavailable: window total does not match external expected total";
}

const optional = {};
if (production.some((r) => r.action || r.tool || r.duration_ms)) {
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