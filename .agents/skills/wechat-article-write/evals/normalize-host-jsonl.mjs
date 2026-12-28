#!/usr/bin/env node
// Offline optional adapter: convert a Harness JSONL transcript into analyze-run.mjs records.
// Emits ONLY non-content fields: session_id, id, ts, token counts, event/terminal/kind/window/phase
// markers. Message text, tool outputs, credentials and media IDs are NEVER copied or printed.
//
// CLI flags accept BOTH `--flag value` and `--flag=value` forms:
//   --dedupe-by message-id (identical nested usage and attribution only)
//   --input-mode includes-cached|excludes-cached
//   --cache-write-in-input true|false      (include cache_write in total input when excludes-cached)
//   --emit-cache-write true|false          (emit separate cache_write field)
//   --terminal-pattern REGEX               (regex matched against text/content fields to emit terminal marker)
//
// Token semantics:
// - Flat records with top-level `input` pass through unchanged (analyze-run default treats input as
//   including cached; pass --input-excludes-cached to analyze-run if host's flat input excludes cached).
// - Nested `usage` with explicit --input-mode:
//     includes-cached: total input = input_tokens (cached already inside); cached = cached_tokens (if present)
//     excludes-cached: total input = input_tokens + cached. If cached is MISSING, we CANNOT compute total
//       input without inventing 0 — such records omit `input` (and are reported in missing_token_fields)
//       unless --unknown-cached-as-uncached is explicitly declared (then cache unknown remains in missing_fields).
//   Without --input-mode: auto-detect only unambiguous single field (`cache_read_input_tokens` = excludes-cached;
//   `cached_tokens` = includes-cached). Both keys present (or generic `cached`) without --input-mode -> throw.

import { readFileSync } from "node:fs";

const argv = process.argv.slice(2);
const values = {};
const positional = [];
const VALUE_FLAGS = new Set(["terminal-message-id", "dedupe-by", "input-mode", "cache-write-in-input", "emit-cache-write", "terminal-pattern"]);
for (let i = 0; i < argv.length; i += 1) {
  const a = argv[i];
  if (!a.startsWith("--")) { positional.push(a); continue; }
  const body = a.slice(2);
  const eq = body.indexOf("=");
  if (eq >= 0) {
    values[body.slice(0, eq)] = body.slice(eq + 1);
  } else if (VALUE_FLAGS.has(body)) {
    if (argv[i + 1] === undefined || argv[i + 1].startsWith("--")) throw new Error(`missing value for --${body}`);
    values[body] = argv[++i];
  } else {
    values[body] = "true";
  }
}
const file = positional[0];
if (!file) throw Error("usage: node normalize-host-jsonl.mjs <host.jsonl> [--input-mode includes-cached|excludes-cached] [--terminal-pattern REGEX]");

const inputModeFlag = values["input-mode"] ?? null;
if (inputModeFlag !== null && !["includes-cached", "excludes-cached"].includes(inputModeFlag)) {
  throw Error("--input-mode must be includes-cached or excludes-cached");
}
const boolOpt = (name) => values[name] === "true" || values[name] === "1";
const cacheWriteInInput = boolOpt("cache-write-in-input");
const emitCacheWrite = boolOpt("emit-cache-write");
const terminalId=values["terminal-message-id"];
if(terminalId && values["terminal-pattern"]!==undefined) throw Error("use only one terminal selector");
let terminalFound=false;
let terminalRe = null;
if (values["terminal-pattern"] !== undefined) {
  try { terminalRe = new RegExp(values["terminal-pattern"], "u"); }
  catch (e) { throw new Error(`invalid --terminal-pattern regex: ${e.message}`); }
}

const ALLOWED_KINDS = new Set(["retrospective", "post_completion_wakeup", "post-completion-wakeup", "unattributed", "terminal"]);
function copyAttribution(src, dst) {
  if (typeof src.phase === "string" && src.phase.trim()) dst.phase = src.phase.trim().slice(0, 80);
  if (typeof src.kind === "string" && ALLOWED_KINDS.has(src.kind) && src.kind !== "terminal") dst.kind = src.kind === "post-completion-wakeup" ? "post_completion_wakeup" : src.kind;
  if (typeof src.window === "string" && ["production", "retrospective", "post_completion_wakeup", "unattributed", "unknown"].includes(src.window)) dst.window = src.window;
  if (src.post_completion === true) dst.post_completion = true;
  if (src.after_completion === true) dst.after_completion = true;
  if (typeof src.action === "string" && src.action.trim()) dst.action = src.action.trim().slice(0, 120);
  if (typeof src.context_switch === "boolean") dst.context_switch = src.context_switch;
  if (typeof src.wait_wakeup === "boolean") dst.wait_wakeup = src.wait_wakeup;
  if (typeof src.fact_revision_batch === "boolean") dst.fact_revision_batch = src.fact_revision_batch;
  return dst;
}
function textStringsOf(row) {
  const texts = [];
  for (const v of [row.text, typeof row.content === "string" ? row.content : undefined, row.message?.content]) {
    if (typeof v === "string") texts.push(v);
  }
  for (const c of [row.content, row.message?.content]) {
    if (Array.isArray(c)) for (const b of c) if (typeof b?.text === "string") texts.push(b.text);
  }
  return texts;
}
function matchesTerminal(row) {
  if (!terminalRe) return false;
  return textStringsOf(row).some(t => terminalRe.test(t));
}

const out = [];
let skippedNonUsage = 0, incompleteCount = 0, flatCount = 0;
const notes = new Set();
const dedupe = values["dedupe-by"];
if (dedupe !== undefined && dedupe !== "message-id") throw Error("--dedupe-by expects message-id");
const snapshots = new Map();
let duplicates = 0;

for (const line of readFileSync(file, "utf8").split(/\r?\n/u)) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  const sessionId = r.session_id ?? r.sessionId ?? r.session?.id;
  const ts = typeof r.ts === "string" ? r.ts : typeof r.timestamp === "string" ? r.timestamp : undefined;
  const baseFields = {
    ...(sessionId !== undefined ? { session_id: String(sessionId) } : {}),
    ...(r.message?.id || r.id || r.uuid ? { id: String(r.message?.id ?? r.id ?? r.uuid) } : {}),
    ...(ts ? { ts } : {}),
  };
  const isExplicitTerminal = r.event === "terminal" || r.terminal === true || r.kind === "terminal";
  const exact=terminalId && r.message?.id===terminalId && (r.message?.usage || r.usage);
  const isRegexTerminal = (exact && !terminalFound) || matchesTerminal(r);
  if(exact)terminalFound=true;

  // Pure marker with no usage FIELDS -> emit one terminal marker.
  // Presence of any usage field (including cache_write-only or explicit 0) makes it a usage-bearing request.
  const FLAT_USAGE_KEYS = ["input", "cached", "output", "cache_write"];
  const hasFlatUsage = r.type !== "call-started" &&
    FLAT_USAGE_KEYS.some(k => Number.isSafeInteger(r[k]) && r[k] >= 0) &&
    FLAT_USAGE_KEYS.every(k => r[k] == null || (Number.isSafeInteger(r[k]) && r[k] >= 0));
  const usage = r.usage ?? r.message?.usage ?? null;
  if (isExplicitTerminal && !usage && !hasFlatUsage) {
    out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
    continue;
  }

  // Terminal WITH usage (or regex terminal on a row with usage): emit the last usage row FIRST, then the terminal
  // marker AFTER it for the same session. Keep `id` on the marker so analyze-run's same-request replay exemption
  // recognizes it as the boundary of THIS request rather than an anonymous post-completion boundary.
  const emitTerminalAfter = !isExplicitTerminal && isRegexTerminal;
  const emitPureTerminalAfterUsage = isExplicitTerminal;

  if (!usage && !hasFlatUsage) {
    if (isRegexTerminal) {
      out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
    } else {
      skippedNonUsage += 1;
    }
    continue;
  }

  if (!usage && hasFlatUsage) {
    const rec = copyAttribution(r, { ...baseFields });
    for (const k of FLAT_USAGE_KEYS) {
      if (r[k] !== undefined && r[k] !== null) rec[k] = r[k];
    }
    if (rec.cached === undefined || rec.output === undefined || rec.input === undefined) incompleteCount += 1;
    out.push(rec);
    flatCount += 1;
    if (emitTerminalAfter || emitPureTerminalAfterUsage) out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
    continue;
  }

  const intOf = (obj, keys) => {
    for (const k of keys) if (Number.isSafeInteger(obj[k]) && obj[k] >= 0) return obj[k];
    return null;
  };
  const inTokens = intOf(usage, ["input_tokens", "input"]);
  const anthCached = intOf(usage, ["cache_read_input_tokens"]);
  const openCached = intOf(usage, ["cached_tokens"]);
  const cacheWrite = intOf(usage, ["cache_creation_input_tokens", "cache_write"]);
  const outTokens = intOf(usage, ["output_tokens", "output"]);

  const hasAnth = "cache_read_input_tokens" in usage;
  const hasOpen = "cached_tokens" in usage;
  const hasGenericCached = "cached" in usage;
  const genericCached = intOf(usage, ["cached"]);

  if (hasAnth && hasOpen && anthCached !== openCached) {
    throw new Error(`conflicting cached token counts (${anthCached} vs ${openCached}); provide a single source of truth`);
  }
  if ((hasAnth || hasOpen) && hasGenericCached) {
    const known = hasAnth ? anthCached : openCached;
    if (known !== genericCached) throw new Error(`conflicting cached token counts between cached and explicit cache counter`);
  }
  if (hasAnth && hasOpen && anthCached === openCached && !inputModeFlag) {
    throw new Error("both cache_read_input_tokens and cached_tokens present with equal values; pass --input-mode explicitly");
  }

  let mode = inputModeFlag;
  if (!mode) {
    if (hasAnth) mode = "excludes-cached";
    else if (hasOpen) mode = "includes-cached";
    else {
      // Generic `cached` field OR NO cache field at all without explicit mode: require explicit --input-mode
      // (per usage-analysis.md contract, never silently guess includes-cached).
      throw new Error("ambiguous or missing cache semantics: pass --input-mode includes-cached or excludes-cached explicitly");
    }
  }
  const effectiveCached = hasAnth ? anthCached : hasOpen ? openCached : genericCached;

  // If cache_write is declared to participate in total input, its value MUST be present (never `cacheWrite ?? 0` when missing).
  if (cacheWriteInInput && cacheWrite === null) {
    // Cannot compute input when cache_write required but absent -> omit input, and if emitCacheWrite also omit cache_write (unknown).
  }

  const rec = { ...baseFields };
  if (inTokens !== null) {
    if (mode === "excludes-cached") {
      const cwOk = !cacheWriteInInput || cacheWrite !== null;
      if (effectiveCached !== null && cwOk) rec.input = inTokens + effectiveCached + (cacheWriteInInput ? cacheWrite : 0);
      // else: total input unknown -> omit `input` so analyzer marks incomplete.
    } else {
      rec.input = inTokens;
    }
  }
  if (effectiveCached !== null) rec.cached = effectiveCached;
  if (outTokens !== null) rec.output = outTokens;
  if (emitCacheWrite && cacheWrite !== null) rec.cache_write = cacheWrite;
  copyAttribution(r, rec);
  // Collapse identical streaming snapshots only. Always preserve terminal markers.
  if (dedupe && r.message?.id) {
    const key = JSON.stringify([baseFields.session_id, baseFields.id]);
    const snapshot = JSON.stringify([inTokens, effectiveCached, outTokens, cacheWrite, mode, copyAttribution(r, {})]);
    if (snapshots.has(key)) {
      if (snapshots.get(key) !== snapshot) throw Error("Conflicting usage snapshots for " + key);
      duplicates += 1;
      if (emitTerminalAfter || emitPureTerminalAfterUsage) out.push({ ...copyAttribution(r,baseFields), event:"terminal" });
      continue;
    }
    snapshots.set(key, snapshot);
  }
  if (rec.input === undefined || rec.cached === undefined || rec.output === undefined) incompleteCount += 1;
  out.push(rec);
  if (emitTerminalAfter || emitPureTerminalAfterUsage) out.push({ ...(sessionId !== undefined ? { session_id: String(sessionId) } : {}), ...(baseFields.id !== undefined ? { id: baseFields.id } : {}), ...(ts ? { ts } : {}), event: "terminal" });
}

if(terminalId && !terminalFound)throw Error("terminal message id not found with usage");
process.stdout.write(out.map((r) => JSON.stringify(r)).join("\n") + (out.length ? "\n" : ""));
process.stderr.write(JSON.stringify({
  duplicate_snapshots: duplicates, normalized_records: out.length, flat_records: flatCount, skipped_non_usage_lines: skippedNonUsage,
  records_with_missing_token_fields: incompleteCount, notes: [...notes],
  normalization_contract: "Output `input` is total input including cached (analyze-run default). Never pass --input-excludes-cached on normalized data. Use --emit-cache-write true to retain cache_write. When excludes-cached lacks cached, `input` is omitted (never assumed 0 cache) so analyze-run treats it as incomplete.",
}) + "\n");
