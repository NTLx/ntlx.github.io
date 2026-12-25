#!/usr/bin/env node
// Offline optional adapter: convert a Harness JSONL transcript into analyze-run.mjs records.
// Emits ONLY non-content fields: session_id, id, ts, token counts, event/terminal/kind/window/phase
// attribution markers and explicit boolean observation flags. Message text, tool outputs,
// credentials and media IDs are NEVER copied or printed.
//
// Input shapes:
//   1. Flat: {"id":"msg_1","session_id":"s1","input":100,"cached":90,"output":5,"phase":"draft"}
//      -> passed through with declared semantics (default: `input` includes `cached`; pass
//         --input-excludes-cached to analyze-run.mjs if `input` is uncached-only).
//   2. Nested Anthropic/OpenAI usage: {"message":{"id":"m1","usage":{...}}, ...}
//      --input-mode <includes-cached|excludes-cached> EXPLICITLY declares whether usage.input_tokens
//      already contains cached reads:
//        - includes-cached: total input = input_tokens (never add cached on top -> no double count)
//        - excludes-cached: total input = input_tokens + cache_read_input_tokens (+ cache_write only if
//          --cache-write-in-input=true), matching analyze-run's default input-includes-cached output.
//      If --input-mode is NOT supplied:
//        - cache_read_input_tokens present -> Anthropic convention (input_tokens excludes cache read) + stderr note.
//        - cached_tokens present (no cache_read_input_tokens) -> OpenAI convention (input_tokens includes cache) + stderr note.
//        - otherwise AMBIGUOUS: throws and exits non-zero, requiring explicit --input-mode (never guesses).
//   3. Lifecycle markers: {"event":"terminal","session_id":"s1","ts":"..."} or {"terminal":true,...}
//
// Usage:
//   node normalize-host-jsonl.mjs <host-transcript.jsonl> [--input-mode includes-cached|excludes-cached]
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) throw Error("usage: node normalize-host-jsonl.mjs <host.jsonl> [--input-mode includes-cached|excludes-cached]");
const values = {};
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith("--") && args[i + 1] !== undefined && !args[i + 1].startsWith("--")) values[args[i].slice(2)] = args[++i];
}
const inputModeFlag = values["input-mode"] ?? null;
const terminalPatternArg = values["terminal-pattern"] ?? null;
let terminalRe = null;
if (terminalPatternArg !== null) {
  try { terminalRe = new RegExp(terminalPatternArg, "u"); }
  catch (e) { throw new Error(`invalid --terminal-pattern regex: ${e.message}`); }
}
if (inputModeFlag !== null && !["includes-cached", "excludes-cached"].includes(inputModeFlag)) {
  throw Error("--input-mode must be includes-cached or excludes-cached");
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

const out = [];
let skippedNonUsage = 0, missingUsage = 0, flatCount = 0;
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

  if (r.event === "terminal" || r.terminal === true || r.kind === "terminal") {
    out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
    continue;
  }

  // Shape 1: already-flat token record with `input` at top level.
  if (Number.isSafeInteger(r.input) && r.input >= 0) {
    const rec = copyAttribution(r, { ...baseFields, input: r.input });
    if (Number.isSafeInteger(r.cached) && r.cached >= 0) rec.cached = r.cached;
    if (Number.isSafeInteger(r.output) && r.output >= 0) rec.output = r.output;
    if (Number.isSafeInteger(r.cache_write) && r.cache_write >= 0) rec.cache_write = r.cache_write;
    if (rec.cached === undefined || rec.output === undefined) missingUsage += 1;
    out.push(rec);
    flatCount += 1;
    continue;
  }

  const usage = r.usage ?? r.message?.usage ?? null;
  if (!usage) {
    // Legacy --terminal-pattern support: match explicit text-like fields without copying their text.
    if (terminalRe) {
      const candidateText = [r.text, r.content, r.message?.content].find(v => typeof v === "string");
      if (candidateText !== undefined && terminalRe.test(candidateText)) {
        out.push({ ...copyAttribution(r, baseFields), event: "terminal" });
        continue;
      }
    }
    skippedNonUsage += 1;
    continue;
  }
  // Shape 2: nested usage object.
  const intOf = (obj, keys) => {
    for (const k of keys) if (Number.isSafeInteger(obj[k]) && obj[k] >= 0) return obj[k];
    return null;
  };
  const inTokens = intOf(usage, ["input_tokens", "input"]);
  const cacheRead = intOf(usage, ["cache_read_input_tokens", "cached_tokens", "cached"]);
  const cacheWrite = intOf(usage, ["cache_creation_input_tokens", "cache_write"]);
  const outTokens = intOf(usage, ["output_tokens", "output"]);

  const hasAnthropicKey = "cache_read_input_tokens" in usage;
  const hasOpenAIKey = "cached_tokens" in usage;
  if (hasAnthropicKey && hasOpenAIKey && !inputModeFlag) {
    throw new Error("ambiguous input token semantics: both cache_read_input_tokens and cached_tokens are present; pass --input-mode explicitly");
  }
  if (hasAnthropicKey && hasOpenAIKey && cacheRead !== null && "cached_tokens" in usage && usage.cached_tokens !== usage.cache_read_input_tokens && !inputModeFlag) {
    throw new Error("conflicting cached counts in cache_read_input_tokens vs cached_tokens; pass --input-mode explicitly");
  }
  let mode = inputModeFlag;
  if (!mode) {
    if (hasAnthropicKey) {
      mode = "excludes-cached";
      notes.add("Auto-detected cache_read_input_tokens (Anthropic convention): input_tokens treated as excluding cached reads (converted to total input including cached). Pass --input-mode explicitly to silence detection.");
    } else if (hasOpenAIKey) {
      mode = "includes-cached";
      notes.add("Auto-detected cached_tokens (OpenAI convention): input_tokens treated as INCLUDING cached reads (cached is NOT added again). Pass --input-mode explicitly to override.");
    } else if (cacheRead !== null) {
      throw new Error("ambiguous input token semantics: pass --input-mode includes-cached or excludes-cached");
    } else {
      // No cached count at all: input_tokens is both total and uncached.
      mode = "includes-cached";
    }
  }

  const rec = { ...baseFields };
  const effectiveCached = hasAnthropicKey ? usage.cache_read_input_tokens : hasOpenAIKey ? usage.cached_tokens : cacheRead;
  if (Number.isSafeInteger(effectiveCached) && effectiveCached >= 0) rec.cached = effectiveCached;
  else if (cacheRead !== null) rec.cached = cacheRead;
  if (inTokens !== null) rec.input = mode === "excludes-cached" ? inTokens + (Number.isSafeInteger(effectiveCached) ? effectiveCached : (cacheRead ?? 0)) + (values["cache-write-in-input"] === "true" ? (cacheWrite ?? 0) : 0) : inTokens;
  if (outTokens !== null) rec.output = outTokens;
  if (cacheWrite !== null && values["emit-cache-write"] === "true") rec.cache_write = cacheWrite;
  copyAttribution(r, rec);
  if (rec.input === undefined || rec.cached === undefined || rec.output === undefined) missingUsage += 1;
  out.push(rec);
}

process.stdout.write(out.map((r) => JSON.stringify(r)).join("\n") + (out.length ? "\n" : ""));
process.stderr.write(JSON.stringify({
  normalized_records: out.length,
  flat_records: flatCount,
  skipped_non_usage_lines: skippedNonUsage,
  records_with_missing_token_fields: missingUsage,
  notes: [...notes],
  normalization_contract: "Output `input` is always total input including cached (compatible with analyze-run.mjs default). Flat `input` records pass their input unchanged (use --input-excludes-cached on analyze-run.mjs if host declared input excludes cached).",
}) + "\n");
