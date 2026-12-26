#!/usr/bin/env node
// Offline optional adapter: convert a Harness JSONL transcript into analyze-run.mjs records.
// Emits ONLY non-content fields: session_id, id, ts, token counts, event/terminal/kind/window/phase
// markers. Message text, tool outputs, credentials and media IDs are NEVER copied or printed.
//
// CLI flags accept BOTH `--flag value` and `--flag=value` forms:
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
const VALUE_FLAGS = new Set(["input-mode", "cache-write-in-input", "emit-cache-write", "terminal-pattern"]);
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
let terminalRe = null;
if (values["terminal-pattern"] !== undefined) {
  try { terminalRe = new RegExp(values["terminal-pattern"], "u"); }
  catch (e) { throw new Error(`invalid --terminal-pattern regex: ${e.message}`); }
}

const ALLOWED_KINDS = new Set(["retrospective", "post_completion_wakeup", "post-completion-wakeup", "unattributed", "terminal"]);
function copyAttribution(src, dst) {
  if (typeof src.phase === "string" && src.phase.trim()) dst.phase = src.phase.trim().slice(0, 80);
  if (typeof src.kind === "string" && ALLOWED_KINDS.has(src.kind)) dst.kind = src.kind === "post-completion-wakeup" ? "post_completion_wakeup" : src.kind;
  if (typeof src.window === "string" && ["production", "retrospective", "post_completion_wakeup", "unattributed", "unknown"].includes(src.window)) dst.window = src.window;
  if (src.post_completion === true) dst.post_completion = true;
  if (src.after_completion === true) dst.after_completion = true;
  if (typeof src.action === "string" && src.action.trim()) dst.action = src.action.trim().slice(0, 120);
  if (typeof src.context_switch === "boolean") dst.context_switch = src.context_switch;
  if (typeof src.wait_wakeup === "boolean") dst.wait_wakeup = src.wait_wakeup;
  if (typeof src.fact_revision_batch === "boolean") dst.fact_revision_batch = src.fact_revision_batch;
  return dst;
}
function matchesTerminal(row) {
  if (!terminalRe) return false;
  const candidates = [row.text, row.content, row.message?.content].filter(v => typeof v === "string");
  // Also support array-of-blocks content with type:"text"
  if (Array.isArray(row.content)) for (const b of row.content) if (typeof b?.text === "string") candidates.push(b.text);
  return candidates.some(t => terminalRe.test(t));
}

const out = [];
let skippedNonUsage = 0, incompleteCount = 0, flatCount = 0;
const notes = new Set();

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
  const isRegexTerminal = matchesTerminal(r);

  // Pure marker with no usage -> emit one terminal marker.
  const usage = r.usage ?? r.message?.usage ?? null;
  if (isExplicitTerminal && !usage && !Number.isSafeInteger(r.input)) {
    out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
    continue;
  }

  // Terminal WITH usage (or regex terminal on a row with usage): emit the last usage row FIRST, then the terminal
  // marker AFTER it for the same session, so this request stays in production and subsequent requests wake up.
  const emitTerminalAfter = !isExplicitTerminal && isRegexTerminal;
  const emitPureTerminalAfterUsage = isExplicitTerminal;

  if (!usage && !Number.isSafeInteger(r.input)) {
    if (isRegexTerminal) {
      out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
    } else {
      skippedNonUsage += 1;
    }
    continue;
  }

  if (!usage && Number.isSafeInteger(r.input)) {
    const rec = copyAttribution(r, { ...baseFields, input: r.input });
    if (Number.isSafeInteger(r.cached) && r.cached >= 0) rec.cached = r.cached;
    if (Number.isSafeInteger(r.output) && r.output >= 0) rec.output = r.output;
    if (Number.isSafeInteger(r.cache_write) && r.cache_write >= 0) rec.cache_write = r.cache_write;
    if (rec.cached === undefined || rec.output === undefined) incompleteCount += 1;
    out.push(rec);
    flatCount += 1;
    if (emitTerminalAfter || emitPureTerminalAfterUsage) out.push({ ...copyAttribution(r, baseFields), id: undefined, event: "terminal" });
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

  // Conflicting numeric values between the two cached fields are NEVER silently resolved by --input-mode
  // (input-mode only declares whether input includes cache; it does not pick which numeric counter is right).
  if (hasAnth && hasOpen && anthCached !== openCached) {
    throw new Error(`conflicting cached token counts (${anthCached} vs ${openCached}); provide a single source of truth`);
  }
  if (hasAnth && hasOpen && anthCached === openCached && !inputModeFlag) {
    throw new Error("both cache_read_input_tokens and cached_tokens present with equal values; pass --input-mode explicitly");
  }

  let mode = inputModeFlag;
  if (!mode) {
    if (hasAnth) { mode = "excludes-cached"; notes.add("Auto-detected cache_read_input_tokens as excludes-cached"); }
    else if (hasOpen) { mode = "includes-cached"; notes.add("Auto-detected cached_tokens as includes-cached"); }
    else if ("cached" in usage) {
      throw new Error("ambiguous cached semantics: generic `cached` field needs explicit --input-mode");
    } else {
      mode = "includes-cached"; // no cache field present at all: input_tokens is total and cached=0 only if usage declares no cache?
      // Be conservative: no cached field present -> cached remains undefined (unknown, not 0).
    }
  }
  const effectiveCached = mode === "excludes-cached" ? anthCached : openCached ?? anthCached;
  const rec = { ...baseFields };
  if (inTokens !== null) {
    if (mode === "excludes-cached") {
      if (effectiveCached !== null) rec.input = inTokens + effectiveCached + (cacheWriteInInput ? (cacheWrite ?? 0) : 0);
      // else: cached unknown -> total input cannot be computed -> omit `input` so analyze-run marks input incomplete!
    } else {
      rec.input = inTokens;
    }
  }
  if (effectiveCached !== null) rec.cached = effectiveCached;
  if (outTokens !== null) rec.output = outTokens;
  if (emitCacheWrite && cacheWrite !== null) rec.cache_write = cacheWrite;
  copyAttribution(r, rec);
  if (rec.input === undefined || rec.cached === undefined || rec.output === undefined) incompleteCount += 1;
  out.push(rec);
  if (emitTerminalAfter || emitPureTerminalAfterUsage) out.push({ ...(sessionId !== undefined ? { session_id: String(sessionId) } : {}), ...(ts ? { ts } : {}), event: "terminal" });
}

process.stdout.write(out.map((r) => JSON.stringify(r)).join("\n") + (out.length ? "\n" : ""));
process.stderr.write(JSON.stringify({
  normalized_records: out.length, flat_records: flatCount, skipped_non_usage_lines: skippedNonUsage,
  records_with_missing_token_fields: incompleteCount, notes: [...notes],
  normalization_contract: "Output `input` is total input including cached (analyze-run default). When excludes-cached lacks cached, `input` is omitted (never assumed 0 cache) so analyze-run treats it as incomplete.",
}) + "\n");
