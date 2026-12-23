# Offline usage analysis

Run `node evals/analyze-run.mjs normalized-usage.jsonl [flags]` from the Skill directory.

Each line represents one actual model response, with integer token counts:
`{"input":120000,"cached":118000,"output":800,"phase":"visuals"}`.

Normalize the original Harness transcript separately. The analyzer does not infer phase
boundaries from token counts. Keep retrospective records separate from production and compare
equivalent scopes.

## Host declarations (flags)

Different hosts count tokens differently, so declare it instead of guessing:

- `--input-includes-cached` — `input` already contains `cached` (uncached is derived).
- `--has-cache-write` — the host emits cache-write tokens in addition to cached reads.
- `--cumulative` — records are cumulative snapshots; the analyzer converts monotonic counters
  to per-interval deltas (a decrease marks a counter reset and is reported).
- `--output-includes-reasoning` — `output` includes reasoning tokens.

The analyzer echoes the declarations it applied in `declarations`.

## Identity dedupe and streaming

When a record carries `id` (request or response identity), later records replace earlier ones
and duplicate identities are collapsed (`dedupe.duplicate_ids_collapsed`). A streamed record
(`stream: true`) without a reliable identity is counted as `unverifiable_records`; the
analyzer never invents precision for it.

## Reconciliation

Phase requests and token sums must equal the window total (`alignment.aligned`). When they do
not, the analyzer prints `requests_delta`/`input_delta`/`cached_delta`/`output_delta` and sets
`alignment.savings_ratio` to unavailable — a savings ratio is forbidden until the sums
reconcile.

## Optional observations (only when the log carries them)

When records include `action`, `tool`, `duration_ms`, `input_sha256`, `native_path`,
`context_switch`, `wait_wakeup`, or `fact_revision_batch`, the analyzer reports
`observations`: repeat calls with the same input, per-action calls, total duration, native
execution path, context switches, wait wakeups, and fact-revision batches. Tool calls, model
requests, wall time, cached reads and cost are each reported separately. When no raw log
exists the fields stay absent rather than being estimated.

No runtime dependency, state field, or mandatory per-article report is introduced.