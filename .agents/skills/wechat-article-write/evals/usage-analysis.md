# Offline usage analysis

For a single session with repeated usage snapshots, pass `--dedupe-by message-id --terminal-message-id LAST_PRODUCTION_ID --emit-cache-write true` to normalize-host-jsonl.mjs. Choose the actual last production response, not a later retrospective mentioning DONE. Do not combine with a terminal regex. Analyze normalized output with `--has-cache-write` and NEVER `--input-excludes-cached`. Normalization already includes cached input. Declare cache-write inclusion separately only when the host semantics require it. Missing counters are not evidence of zero usage.

Run `node evals/analyze-run.mjs normalized-usage.jsonl [flags]` from the Skill directory.
The tool is offline-only and never writes `.pipeline-state.json` or any telemetry table.

Each line represents one actual model response with integer token counts:
`{"session_id":"s1","id":"msg-1","input":120000,"cached":118000,"output":800,"phase":"visuals"}`.

Normalize the original Harness transcript separately (or run the optional
`node evals/normalize-host-jsonl.mjs <host.jsonl>` helper, which extracts ONLY session/id/
timestamp/token fields and never emits message text, tool results, credentials or media IDs).
The analyzer does not infer phase boundaries from token counts.

## Host declarations (flags)

Different hosts count tokens differently, so declare it instead of guessing:

- `--input-includes-cached` (default) — `input` already contains `cached` (total input = `input`,
  uncached = `input - cached`, and `cached` may not exceed `input`).
- `--input-excludes-cached` — `input` is uncached-only; total input = `input + cached`. Both
  `uncached` and `input` are reported separately and consistently at every level.
- `--has-cache-write` — the host emits `cache_write` tokens; they are summed separately and never
  added to cached reads implicitly. Under `--cumulative`, `cache_write` is ALSO differenced per
  session (so 4 then 9 sums to 9, never 13), with resets handled like other counters.

### `normalize-host-jsonl.mjs` input semantics and attribution

- Flat records (`{"input":100,"cached":90,"output":5,"phase":"draft"}`) pass through unchanged
  (`phase`, `kind` (`retrospective` etc.), `window`, `context_switch`, `wait_wakeup` preserved).
- Nested usage objects: pass `--input-mode includes-cached` (e.g. OpenAI `cached_tokens` inside
  `input_tokens`) or `--input-mode excludes-cached` (e.g. Anthropic `input_tokens` + `cache_read_input_tokens`).
  Auto-detection is used ONLY when `cache_read_input_tokens` or `cached_tokens` disambiguates the
  schema; otherwise conversion fails non-zero asking for `--input-mode` rather than double-counting cached tokens.
- `--output-includes-reasoning` — `output` includes reasoning tokens.

The analyzer echoes every applied declaration under `declarations`.

## Identity dedupe, sessions and cumulative resets

Merge key is `(session_id, id)`: identical response IDs from two different sessions are NEVER
merged. Within one session, later records replace earlier ones (`exact_duplicates_collapsed` vs
`replaced_snapshots`), and `duplicate_ids_collapsed` counts the number of collapsed rows.
Records without an `id` are never merged with each other and are counted in `dedupe.unverifiable_records`.
Identities whose `phase` or window kind changes across snapshots are counted in `dedupe.conflicting_ids`.

If `input`, `cached` or `output` is missing on a record (e.g. an event marker row), the analyzer
does not invent a value: `incomplete_usage_records` and `missing_fields` appear on that summary.

## Production, post-completion wakeups, retrospective and unattributed windows

Windows are separated before aggregation and reported both under `windows` and as top-level
`post_completion_wakeup` / `retrospective` / `unattributed` keys when non-empty:

- `kind: "retrospective"` (or `window: "retrospective"`) -> `retrospective`.
- A terminal marker (`event: "terminal"`, `terminal: true` or `kind: "terminal"`) closes the
  production window for its session (or globally when it has no `session_id`). Usage rows recorded
  after that terminal event are `post_completion_wakeup` unless explicitly `kind: "retrospective"`.
- Waits and tool polls that occur BEFORE the terminal marker remain in `production`.
- Explicit `kind: "unattributed"` / `window: "unknown"` rows are isolated in `unattributed` rather
  than silently inflating production.

`windows.contexts` counts distinct participating session contexts across production and
post-completion wakeups; `windows.production_wall_clock_ms` (when `ts` timestamps exist) measures
wall-clock span rather than summing parallel task durations.

## Reconciliation

Phase sums use the exact same `recordUsage()` / `summarize()` logic as the window total and actions,
so `alignment.internal_consistent` is true by construction when phases partition production.

External verification is per-field using `--expected-requests / --expected-input / --expected-cached
/ --expected-output`:

- `verification_status: "verified"` and `independently_verified: true` ONLY when all four core
  fields (requests, input, cached, output) are supplied externally AND all match.
- `verification_status: "partially_verified"` when the supplied subset (e.g. requests only) matches
  but other core fields were not supplied; `independently_verified` stays `false`.
- `verification_status: "mismatch"` when any supplied field disagrees OR when a field supplied
  externally is missing in the window records (missing values are treated as unknown, never as 0;
  `alignment.external_field_complete_in_window` shows per-field completeness). `*_delta` fields show
  the discrepancy and `alignment.savings_ratio` becomes `"unavailable: ..."`. Explicit `cached: 0`
  is distinguished from a missing `cached` key and verifies normally.
- Never compute or print a savings percentage from unreconciled or differently-scoped windows.

## Optional observations

Each optional field is tracked independently (`observations` is present whenever at least one
observation exists, even on rows with only `context_switch` or `wait_wakeup` and no `action`):

- `actions`: calls and full input/uncached/cached/output sums per action label.
- `context_switches`, `wait_wakeups`, `fact_revision_batches`, `tool_calls`, `native_paths`,
  `repeat_calls_same_input`, `total_duration_ms` (sum of task durations, not wall-clock time).
- `field_coverage`: when only some production records carry an optional field, reports
  `{known, unknown, total}` so partial coverage is explicit instead of looking complete.
