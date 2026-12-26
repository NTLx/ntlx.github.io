#!/usr/bin/env node
// Offline only: JSONL usage records. Never writes pipeline state or persists telemetry.
//
// Normalization and accounting rules (v5.9.0 / M1):
// - Every summary (window total, phase, action) uses the SAME recordUsage() function:
//   `input` (total input), `uncached`, `cached`, `output` are separate explicit columns.
//   `--input-excludes-cached` declares `input` is uncached-only (total = input + cached);
//   default `--input-includes-cached` declares `input` contains `cached` (uncached = input - cached).
// - Identity merge key is (session_id, id): same response ID in DIFFERENT sessions is not merged.
//   Exact duplicates and progressive snapshots of the same identity collapse to the final record
//   at its final position. Conflicting non-null phase/kind labels on one identity are flagged.
// - Cumulative snapshots (`--cumulative`) are differenced AFTER identity merge, per session, in
//   final-record position order. A decrease marks a counter reset and is counted, never negative.
// - Windows: production is separated from post-completion wakeups, retrospective analysis and
//   unattributed records. Terminal markers (`event:"terminal"`, `terminal:true`, or
//   `kind:"terminal"`) close the production window for their session (or globally without session).
//   Rows after terminal (by sequence or `ts`) that are not explicitly `kind:"retrospective"` are
//   `post_completion_wakeup`. Waits DURING production stay in production. Explicit
//   `window:"unattributed"` / `kind:"unattributed"` rows go to `unattributed`.
// - Optional observations are tracked independently per field; missing fields are reported in
//   `observations.field_coverage` rather than silently treated as zero.
// - External reconciliation is per-field: only matching ALL four core fields (requests, input,
//   cached, output) against an external window total is `verified` (`independently_verified`).
//   Partial field matches are `partially_verified` and never claim whole-usage verification.
//   When totals do not reconcile or scopes differ, deltas are printed and savings_ratio is unavailable.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--"));
if (!file) throw Error("usage: node analyze-run.mjs <normalized-usage.jsonl> [--input-excludes-cached] [--has-cache-write] [--cumulative] [--output-includes-reasoning] [--expected-requests N --expected-input N --expected-cached N --expected-output N]");
const flags = new Set();
const values = {};
const EXPECTED_FLAGS = ["--expected-requests", "--expected-input", "--expected-cached", "--expected-output"];
for (let i = 0; i < args.length; i += 1) {
  const a = args[i];
  if (!a.startsWith("--")) continue;
  const eq = a.indexOf("=");
  if (eq > 0) { flags.add(a.slice(0, eq)); values[a.slice(0, eq)] = a.slice(eq + 1); continue; }
  if (EXPECTED_FLAGS.includes(a) && args[i + 1] !== undefined && !args[i + 1].startsWith("--")) {
    flags.add(a); values[a] = args[++i]; continue;
  }
  flags.add(a);
}

const inputExcludesCached = flags.has("--input-excludes-cached");
const hasCacheWrite = flags.has("--has-cache-write");
const declarations = {
  input_includes_cached: !inputExcludesCached,
  has_cache_write: hasCacheWrite,
  cumulative: flags.has("--cumulative"),
  output_includes_reasoning: flags.has("--output-includes-reasoning"),
};

const USAGE_FIELDS = ["input", "cached", "output"];
function hasNum(r, k) { return r[k] !== undefined && r[k] !== null; }
function checkNum(r, k, lineNo) {
  if (!hasNum(r, k)) return;
  if (!Number.isSafeInteger(r[k]) || r[k] < 0) throw Error("invalid " + k + " at record " + lineNo);
}

const rawRows = readFileSync(file, "utf8").split(/\r?\n/u).filter((line) => line.trim()).map((line, i) => {
  const r = JSON.parse(line);
  for (const k of [...USAGE_FIELDS, "cache_write"]) checkNum(r, k, i + 1);
  if (!inputExcludesCached && hasNum(r, "input") && hasNum(r, "cached") && r.cached > r.input) {
    throw Error("cached exceeds input at record " + (i + 1));
  }
  if (r.phase !== undefined && (typeof r.phase !== "string" || !r.phase.trim())) throw Error("invalid phase at record " + (i + 1));
  if (r.kind !== undefined && r.kind !== null && typeof r.kind !== "string") throw Error("invalid kind at record " + (i + 1));
  return { ...r, _index: i };
});

const sessionKey = (r) => r.session_id === undefined || r.session_id === null ? "" : String(r.session_id);

// Separate non-usage lifecycle markers from usage-bearing records before window assignment.
const isTerminalMarker = (r) => r.event === "terminal" || r.terminal === true || r.kind === "terminal";
const terminalSeqBySession = new Map();
let globalTerminalSeq = null;
for (const r of rawRows) {
  if (!isTerminalMarker(r)) continue;
  if (r.session_id === undefined || r.session_id === null) globalTerminalSeq = globalTerminalSeq === null ? r._index : Math.min(globalTerminalSeq, r._index);
  else {
    const sk = sessionKey(r);
    terminalSeqBySession.set(sk, Math.min(terminalSeqBySession.get(sk) ?? Infinity, r._index));
  }
}
const tsEpoch = (r) => typeof r.ts === "string" && r.ts ? Date.parse(r.ts) : NaN;
const terminalTsBySession = new Map();
let globalTerminalTs = null;
for (const r of rawRows) {
  if (!isTerminalMarker(r)) continue;
  const epoch = tsEpoch(r);
  if (!Number.isFinite(epoch)) continue;
  if (r.session_id === undefined || r.session_id === null) globalTerminalTs = globalTerminalTs === null ? epoch : Math.min(globalTerminalTs, epoch);
  else {
    const sk = sessionKey(r);
    const prev = terminalTsBySession.get(sk);
    terminalTsBySession.set(sk, prev === undefined ? epoch : Math.min(prev, epoch));
  }
}

function classifyWindow(r) {
  const explicitKind = r.kind ?? r.window;
  if (explicitKind === "retrospective") return "retrospective";
  if (explicitKind === "post_completion_wakeup" || explicitKind === "post-completion-wakeup" || r.post_completion === true || r.after_completion === true) return "post_completion_wakeup";
  if (explicitKind === "unattributed" || r.window === "unknown") return "unattributed";
  const sk = sessionKey(r);
  const sLimit = r.session_id !== undefined && r.session_id !== null ? terminalSeqBySession.get(sk) : undefined;
  const limit = sLimit === undefined ? globalTerminalSeq : (globalTerminalSeq === undefined || globalTerminalSeq === null ? sLimit : Math.min(sLimit, globalTerminalSeq));
  const sTs = r.session_id !== undefined && r.session_id !== null ? terminalTsBySession.get(sk) : undefined;
  const tLimit = sTs === undefined ? globalTerminalTs : (globalTerminalTs ? Math.min(sTs, globalTerminalTs) : sTs);
  const rEpoch = tsEpoch(r);
  // Epoch timestamp takes precedence when BOTH the row and the cutoff have valid timestamps (handles timezone offsets
  // and out-of-order log delivery). Otherwise fall back to file sequence position.
  // Evaluate EVERY applicable boundary independently: a later session timestamped terminal can NEVER reopen production
  // after an earlier global sequence boundary already closed it.
  const afterByTime = Number.isFinite(rEpoch) && typeof tLimit === "number" && Number.isFinite(tLimit) && rEpoch > tLimit;
  const afterBySeq = limit !== undefined && limit !== null && r._index > limit;
  if (afterByTime || afterBySeq) return "post_completion_wakeup";
  return "production";
}
const nonTerminal = rawRows.filter((r) => !isTerminalMarker(r));
for (const r of nonTerminal) r._window = classifyWindow(r);

// 1) Identity merge within (session_id, id). Missing IDs are never merged with each other.
const finalByKey = new Map();
const noId = [];
let exactDuplicates = 0, replacedSnapshots = 0;
const conflictingIds = new Set();
const seenMeta = new Map();
for (const r of nonTerminal) {
  const hasId = r.id !== undefined && r.id !== null && String(r.id).trim() !== "";
  if (!hasId) { noId.push(r); continue; }
  const key = JSON.stringify([sessionKey(r), String(r.id)]);
  const prev = finalByKey.get(key);
  if (prev) {
    const sameUsage = [...USAGE_FIELDS, "cache_write"].every((k) => (prev[k] ?? null) === (r[k] ?? null));
    if (sameUsage) exactDuplicates += 1; else replacedSnapshots += 1;
    const metaKey = JSON.stringify([prev.phase ?? null, prev._window]);
    const curMetaKey = JSON.stringify([r.phase ?? null, r._window]);
    if ((seenMeta.get(key) ?? metaKey) !== curMetaKey) conflictingIds.add(key);
  }
  if (!seenMeta.has(key)) seenMeta.set(key, JSON.stringify([r.phase ?? null, r._window]));
  finalByKey.set(key, r);
}
const merged = [...finalByKey.values(), ...noId].sort((a, b) => a._index - b._index);

// 2) Cumulative snapshots differenced per session after identity merge.
let cumulativeAnomalies = 0;
let rows = merged;
if (declarations.cumulative) {
  const prevBySession = new Map();
  rows = merged.map((r) => {
    const sk = sessionKey(r);
    const prev = prevBySession.get(sk) ?? { input: 0, cached: 0, output: 0, cache_write: 0 };
    const nextVal = {};
    const nextPrev = { ...prev };
    for (const k of (hasCacheWrite || hasNum(r, "cache_write") ? [...USAGE_FIELDS, "cache_write"] : USAGE_FIELDS)) {
      if (!hasNum(r, k)) { nextVal[k] = r[k]; nextPrev[k] = prev[k]; continue; }
      let delta = r[k] - prev[k];
      if (delta < 0) { cumulativeAnomalies += 1; delta = r[k]; }
      nextVal[k] = delta;
      nextPrev[k] = r[k];
    }
    prevBySession.set(sk, nextPrev);
    // Post-differencing consistency: under includes-cached, cached delta cannot exceed total input delta
    // (partial counter reset). Mark uncached as null / omit input from verifiable sums by flagging inconsistency.
    let partialReset = false;
    if (!inputExcludesCached && Number.isFinite(nextVal.cached) && Number.isFinite(nextVal.input) && nextVal.cached > nextVal.input) {
      partialReset = true; cumulativeAnomalies += 1;
    }
    if (partialReset) {
      // Unknown uncached input: remove cached and input from clean totals by marking them incomplete.
      return { ...r, input: undefined, cached: undefined, output: nextVal.output, _partial_reset: true, cache_write: nextVal.cache_write };
    }
    return { ...r, ...nextVal };
  });
}

const production = rows.filter((r) => r._window === "production");
const postCompletion = rows.filter((r) => r._window === "post_completion_wakeup");
const retrospective = rows.filter((r) => r._window === "retrospective");
const unattributed = rows.filter((r) => r._window === "unattributed");

function recordUsage(r) {
  const rawInput = hasNum(r, "input") ? r.input : 0;
  const cached = hasNum(r, "cached") ? r.cached : 0;
  const uncached = inputExcludesCached ? rawInput : Math.max(0, rawInput - cached);
  const totalInput = inputExcludesCached ? rawInput + cached : rawInput;
  return { totalInput, uncached, cached, output: hasNum(r, "output") ? r.output : 0 };
}

function summarize(records) {
  const usage = records.map(recordUsage);
  const inputs = usage.map((u) => u.totalInput).sort((a, b) => a - b);
  const percentile = (p) => (inputs.length ? inputs[Math.ceil(p * inputs.length) - 1] : null);
  const sum = (fn) => usage.reduce((n, u) => n + fn(u), 0);
  const missing = { input: 0, cached: 0, output: 0 };
  let incompleteRows = 0;
  for (const r of records) {
    let rowMissing = false;
    for (const k of USAGE_FIELDS) if (!hasNum(r, k)) { missing[k] += 1; rowMissing = true; }
    if (rowMissing) incompleteRows += 1;
  }
  const out = {
    requests: records.length,
    input: sum((u) => u.totalInput),
    uncached: sum((u) => u.uncached),
    cached: sum((u) => u.cached),
    output: sum((u) => u.output),
    input_p50: percentile(0.5),
    input_p90: percentile(0.9),
    input_max: inputs.at(-1) ?? null,
  };
  if (hasCacheWrite || records.some((r) => hasNum(r, "cache_write"))) {
    out.cache_write = records.reduce((n, r) => n + (hasNum(r, "cache_write") ? r.cache_write : 0), 0);
  }
  if (Object.values(missing).some((n) => n > 0)) {
    out.incomplete_usage_records = incompleteRows;
    out.missing_fields = missing;
    out.sums_complete = false;
  }
  return out;
}

const phases = [...new Set(production.map((r) => r.phase ?? "unknown"))];
const phaseSummary = Object.fromEntries(phases.map((p) => [p, summarize(production.filter((r) => (r.phase ?? "unknown") === p))]));
const total = summarize(production);

const internalConsistent = ["requests", "input", "cached", "output", ...(hasCacheWrite || total.cache_write !== undefined ? ["cache_write"] : [])]
  .every((k) => Object.values(phaseSummary).reduce((n, s) => n + (s[k] ?? 0), 0) === (total[k] ?? 0));

// Per-field completeness in production window: a field with missing values is UNKNOWN, not 0.
const windowFieldComplete = {
  requests: true,
  // Under input-excludes-cached, total input = uncached input + cached; if cached is missing in any row,
  // total input is ALSO unknown (cannot assume 0 cache reads).
  input: total.missing_fields ? (total.missing_fields.input === 0 && (!inputExcludesCached || total.missing_fields.cached === 0)) : true,
  cached: total.missing_fields ? total.missing_fields.cached === 0 : true,
  output: total.missing_fields ? total.missing_fields.output === 0 : true,
};
const expected = {
  requests: values["--expected-requests"] !== undefined ? Number(values["--expected-requests"]) : null,
  input: values["--expected-input"] !== undefined ? Number(values["--expected-input"]) : null,
  cached: values["--expected-cached"] !== undefined ? Number(values["--expected-cached"]) : null,
  output: values["--expected-output"] !== undefined ? Number(values["--expected-output"]) : null,
};
const hasExternal = Object.values(expected).some((v) => v !== null);
const coveredFields = Object.entries(expected).filter(([, v]) => v !== null).map(([k]) => k);
const fieldMatches = Object.fromEntries(Object.keys(expected).map((k) => [k, expected[k] === null ? null : (windowFieldComplete[k] ? expected[k] === total[k] : false)]));
const fieldComparable = Object.fromEntries(Object.keys(expected).map((k) => [k, expected[k] === null ? null : Boolean(windowFieldComplete[k])]));
const externalMatches = hasExternal && coveredFields.every((k) => fieldMatches[k]);
const allFourProvided = coveredFields.length === 4;
const verificationStatus = !hasExternal ? "unverified"
  : !externalMatches ? "mismatch"
  : allFourProvided ? "verified" : "partially_verified";
const alignment = {
  internal_consistent: internalConsistent,
  external_total_provided: hasExternal,
  external_covered_fields: coveredFields,
  external_field_matches: fieldMatches,
  external_field_complete_in_window: fieldComparable,
  external_matched: hasExternal ? externalMatches : null,
  independently_verified: verificationStatus === "verified",
  verification_status: verificationStatus,
  source: hasExternal ? "external-window-total" : "internal-sums-only",
  note: !hasExternal ? "no independent window total supplied; total is only internally summed"
    : verificationStatus === "partially_verified" ? `only [${coveredFields.join(", ")}] matched externally; unprovided usage fields remain unverified`
    : verificationStatus === "mismatch" && Object.entries(fieldComparable).some(([k, v]) => v === false && expected[k] !== null) ? "one or more fields missing in window records; treated as unknown, cannot verify"
    : undefined,
  ...(hasExternal ? {
    requests_delta: expected.requests === null ? null : total.requests - expected.requests,
    input_delta: expected.input === null ? null : total.input - expected.input,
    cached_delta: expected.cached === null ? null : total.cached - expected.cached,
    output_delta: expected.output === null ? null : total.output - expected.output,
  } : {}),
  savings_ratio: null,
};
if (!alignment.note) delete alignment.note;
if (!internalConsistent) {
  alignment.internal_consistent = false;
  alignment.savings_ratio = "unavailable: phase sums do not reconcile to window total";
} else if (hasExternal && !externalMatches) {
  alignment.savings_ratio = "unavailable: window total does not match external expected total";
}

const OPTIONAL_FIELDS = ["action", "tool", "duration_ms", "context_switch", "wait_wakeup", "fact_revision_batch"];
const optional = {};
if (production.some((r) => typeof r.action === "string" && r.action)) {
  const byAction = new Map();
  for (const r of production) {
    if (!r.action) continue;
    const u = recordUsage(r);
    const cur = byAction.get(r.action) ?? { calls: 0, input: 0, uncached: 0, cached: 0, output: 0 };
    cur.calls += 1; cur.input += u.totalInput; cur.uncached += u.uncached; cur.cached += u.cached; cur.output += u.output;
    byAction.set(r.action, cur);
  }
  optional.actions = Object.fromEntries(byAction);
}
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
if (production.some((r) => r.tool)) {
  const tools = new Map();
  for (const r of production) if (r.tool) tools.set(r.tool, (tools.get(r.tool) ?? 0) + 1);
  optional.tool_calls = Object.fromEntries(tools);
}
if (production.some((r) => r.context_switch !== undefined)) optional.context_switches = production.filter((r) => r.context_switch === true).length;
if (production.some((r) => r.wait_wakeup !== undefined)) optional.wait_wakeups = production.filter((r) => r.wait_wakeup === true).length;
if (production.some((r) => r.fact_revision_batch !== undefined)) optional.fact_revision_batches = production.filter((r) => r.fact_revision_batch === true).length;

const fieldCoverage = {};
for (const field of OPTIONAL_FIELDS) {
  const known = production.filter((r) => r[field] !== undefined && r[field] !== null).length;
  if (known > 0 && known < production.length) fieldCoverage[field] = { known, unknown: production.length - known, total: production.length };
}
if (Object.keys(fieldCoverage).length) optional.field_coverage = fieldCoverage;

// Cross-session context: all distinct session contexts touching production or post-completion wakeups.
const contextSessions = new Set(rows.filter((r) => r._window === "production" || r._window === "post_completion_wakeup").map(sessionKey));
const tsValues = production.map((r) => typeof r.ts === "string" ? Date.parse(r.ts) : NaN).filter((t) => Number.isFinite(t)).sort((a, b) => a - b);
const wallClockMs = tsValues.length >= 2 ? tsValues.at(-1) - tsValues[0] : null;

console.log(JSON.stringify({
  total,
  phases: phaseSummary,
  alignment,
  declarations: {
    ...declarations,
    input_semantics: declarations.input_includes_cached ? "input includes cached" : "input excludes cached (uncached reported separately)",
    cumulative_anomalies: cumulativeAnomalies,
  },
  dedupe: {
    duplicate_ids_collapsed: nonTerminal.length - rows.length,
    exact_duplicates_collapsed: exactDuplicates,
    replaced_snapshots: replacedSnapshots,
    conflicting_ids: conflictingIds.size,
    unverifiable_records: noId.length,
  },
  windows: {
    terminal_markers: rawRows.length - nonTerminal.length,
    contexts: contextSessions.size,
    ...(wallClockMs !== null ? { production_wall_clock_ms: wallClockMs } : {}),
    post_completion_wakeup: summarize(postCompletion),
    retrospective: summarize(retrospective),
    ...(unattributed.length ? { unattributed: summarize(unattributed) } : {}),
  },
  ...(postCompletion.length ? { post_completion_wakeup: summarize(postCompletion) } : {}),
  ...(retrospective.length ? { retrospective: summarize(retrospective) } : {}),
  ...(unattributed.length ? { unattributed: summarize(unattributed) } : {}),
  ...(Object.keys(optional).length ? { observations: optional } : {}),
}, null, 2));
