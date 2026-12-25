#!/usr/bin/env node
// Offline optional adapter: convert a Harness JSONL transcript into analyze-run.mjs records.
// Emits ONLY non-content fields (session_id, id, ts, input/cached/cache_write/output tokens,
// event/terminal/kind markers, optional action/context_switch/wait_wakeup flags). Message text,
// tool outputs, tokens/credentials, media IDs and file paths are NEVER copied or printed.
//
// Supported input shapes (common Claude-Code-style or already-flat records):
//   1. Flat: {"id":"msg_1","session_id":"s1","input":100,"cached":90,"output":5,"ts":"..."}
//   2. Nested usage: {"type":"assistant","sessionId":"s1","uuid":"...","timestamp":"...",
//      "message":{"id":"msg_1","usage":{"input_tokens":10,"cache_read_input_tokens":90,
//      "cache_creation_input_tokens":4,"output_tokens":5}}}
//   3. Lifecycle markers: {"event":"terminal","session_id":"s1","ts":"..."}
//
// Usage:
//   node normalize-host-jsonl.mjs <host-transcript.jsonl> [--input-from input_tokens,cache_read_input_tokens,cache_creation_input_tokens]
//     [--cached-from cache_read_input_tokens] [--cache-write-from cache_creation_input_tokens]
//     [--output-from output_tokens] [--terminal-pattern REGEX]
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) throw Error("usage: node normalize-host-jsonl.mjs <host.jsonl> [--cached-from <field>] [--output-from <field>]");
const values = {};
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith("--") && args[i + 1] !== undefined) values[args[i].slice(2)] = args[++i];
}
const pickField = (obj, spec, defaults) => {
  for (const key of String(spec ?? defaults.join(",")).split(",").map((s) => s.trim()).filter(Boolean)) {
    if (obj && Number.isSafeInteger(obj[key]) && obj[key] >= 0) return obj[key];
  }
  return null;
};
const terminalRe = values["terminal-pattern"] ? new RegExp(values["terminal-pattern"], "iu") : null;

const out = [];
let skippedNonUsage = 0, missingUsage = 0;
for (const line of readFileSync(file, "utf8").split(/\r?\n/u)) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  const sessionId = r.session_id ?? r.sessionId ?? r.session?.id;
  const ts = typeof r.ts === "string" ? r.ts : typeof r.timestamp === "string" ? r.timestamp : undefined;
  if (r.event === "terminal" || r.terminal === true || r.kind === "terminal") {
    out.push({ ...(sessionId !== undefined ? { session_id: String(sessionId) } : {}), ...(ts ? { ts } : {}), event: "terminal" });
    continue;
  }
  const usage = r.usage ?? r.message?.usage ?? null;
  if (!usage) {
    if (terminalRe && typeof r.text === "string" && terminalRe.test(r.text)) {
      out.push({ ...(sessionId !== undefined ? { session_id: String(sessionId) } : {}), ...(ts ? { ts } : {}), event: "terminal" });
    } else skippedNonUsage += 1;
    continue;
  }
  const cached = pickField(usage, values["cached-from"], ["cache_read_input_tokens", "cached", "cached_tokens"]);
  const directInput = pickField(usage, values["input-from"], ["input_tokens", "input"]);
  const cacheWrite = pickField(usage, values["cache-write-from"], ["cache_creation_input_tokens", "cache_write"]);
  // Anthropic-style input_tokens EXCLUDES cache_read_input_tokens; OpenAI-style cached_tokens
  // is INCLUDED in prompt/input tokens. Detect by field name rather than guessing.
  const anthropicStyle = "input_tokens" in usage || "cache_read_input_tokens" in usage;
  const cacheWriteInTotal = values["cache-write-in-input"] === "true";
  const rec = {
    ...(sessionId !== undefined ? { session_id: String(sessionId) } : {}),
    ...(r.message?.id || r.id || r.uuid ? { id: String(r.message?.id ?? r.id ?? r.uuid) } : {}),
    ...(ts ? { ts } : {}),
  };
  if (cached !== null) rec.cached = cached;
  if (anthropicStyle) {
    if (directInput !== null) {
      // Normalize Anthropic uncached input_tokens into total input (includes cached + cache creation
      // when those are part of context). analyze-run.mjs default expects total input incl. cached.
      rec.input = directInput + (cached ?? 0) + (cacheWriteInTotal ? (cacheWrite ?? 0) : 0);
    }
  } else {
    if (directInput !== null) rec.input = directInput;
  }
  const output = pickField(usage, values["output-from"], ["output_tokens", "output"]);
  if (output !== null) rec.output = output;
  if (cacheWrite !== null && values["emit-cache-write"] === "true") rec.cache_write = cacheWrite;
  if (rec.input === undefined || rec.cached === undefined || rec.output === undefined) {
    missingUsage += 1;
  }
  if (typeof r.action === "string") rec.action = r.action;
  if (typeof r.context_switch === "boolean") rec.context_switch = r.context_switch;
  if (typeof r.wait_wakeup === "boolean") rec.wait_wakeup = r.wait_wakeup;
  out.push(rec);
}

process.stdout.write(out.map((r) => JSON.stringify(r)).join("\n") + (out.length ? "\n" : ""));
process.stderr.write(JSON.stringify({
  normalized_records: out.length,
  skipped_non_usage_lines: skippedNonUsage,
  records_with_missing_token_fields: missingUsage,
  note: "Anthropic-style input_tokens were normalized to total input (input_tokens + cache_read_input_tokens [+ cache_write if --cache-write-in-input=true]); pass --input-includes-cached to analyze-run.mjs. Use --has-cache-write when cache_write is present.",
}) + "\n");
