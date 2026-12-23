# Offline usage analysis

Run `node evals/analyze-run.mjs normalized-usage.jsonl` from the Skill directory.

Each line represents one actual model response, with non-cumulative integer token counts:
`{"input":120000,"cached":118000,"output":800,"phase":"visuals"}`.

Normalize the original Harness transcript separately; do not sum cumulative snapshots, double-count reasoning tokens, or infer phase boundaries from token counts. Omit phase when unknown. Keep retrospective records separate from production, and compare equivalent scopes. The analyzer reports total and phase usage, uncached input, request count and nearest-rank input percentiles. It does not claim to measure wall time, tool latency, context recycling or repair progress without corresponding evidence.

No runtime dependency, state field, or mandatory per-article report is introduced.
