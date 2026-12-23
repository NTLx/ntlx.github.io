# Offline usage analysis

Run `node evals/analyze-run.mjs normalized-usage.jsonl [flags]` from the Skill directory.

Each line represents one actual model response, with integer token counts:
`{"input":120000,"cached":118000,"output":800,"phase":"visuals"}`.

Normalize the original Harness transcript separately. The analyzer does not infer phase
boundaries from token counts. Keep retrospective records separate from production and compare
equivalent scopes.

## Host declarations (flags)

Different hosts count tokens differently, so declare it instead of guessing:

- `--input-includes-cached` — `input` already contains `cached` (uncached is derived, and
  `cached` may not exceed `input`). This is the default; `--input-excludes-cached` treats
  `input` and `cached` as separate counts (uncached = `input`, total input = `input + cached`;
  an independent cached count larger than input is accepted).
- `--has-cache-write` — the host emits cache-write tokens in addition to cached reads.
- `--cumulative` — records are cumulative snapshots; the analyzer first merges identities,
  then converts monotonic counters to per-interval deltas over each merged counter series
  (a decrease marks a counter reset and is reported).
- `--output-includes-reasoning` — `output` includes reasoning tokens.

The analyzer echoes the declarations it applied in `declarations`.

## Identity dedupe and streaming

When a record carries `id` (request or response identity), later records replace earlier ones
and duplicate identities are collapsed (`dedupe.duplicate_ids_collapsed`). Identity merge
happens BEFORE differencing cumulative counters, so duplicate snapshots of the same response
do not zero out their usage. A streamed record (`stream: true`) without a reliable identity
is counted as `unverifiable_records`; the analyzer never invents precision for it.

## Reconciliation

Phase sums are always internally summed from the same records: `alignment.internal_consistent`
tells only that. Independent verification requires an EXTERNAL window total passed with
`--expected-requests/--expected-input/--expected-cached/--expected-output`; without it
`alignment.independently_verified` is false and the total is marked "internal-sums-only".
When an external total disagrees, the analyzer prints the delta and sets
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