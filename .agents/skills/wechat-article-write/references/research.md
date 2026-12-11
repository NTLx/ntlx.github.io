# Research and understanding

### Step 1 — Primary source and background research

Main reads and understands the primary source directly: its claims, evidence, facts, interpretations,
opinions, boundaries, and obvious problems. A research child may retrieve only supporting background
evidence and must not replace Main's primary-source understanding.

Main merges the evidence into `materials.md`, preserving Primary Source provenance and uniqueness.
For `reader-response` and `news-digest`, `## 原始来源` records the direct writing object and
`## 背景调研` records supporting evidence. `tutorial` records provenance when a clear external
primary source exists. Research follows evidence needs: reader-response normally supplements the
primary material (missing background is advisory); news-digest requires traceable external verification;
tutorial may use sufficient local/user evidence without online research. For factual gaps, version
claims, external technical assertions, or time-sensitive facts, retrieve authoritative evidence.

The collector checks strategy-appropriate evidence, source uniqueness, and provenance. A repeated primary
source blocks a new article; supporting references do not count as primary-source matches.

### Step 1.5 — Blog memory

Main reads `blog-memory.md` and handles duplicate primary sources, related historical articles,
internal-link opportunities, and the recent five-article editorial context (title, summary, opening,
H2 headings and ending). Related-article scores are lexical candidates; Main checks actual knowledge
relations and whether the new article adds something. Recent-site similarity is advisory;
primary-source duplication remains blocking.

### Step 1.8 — Understanding

Before writing, read [references/material-understanding.md](references/material-understanding.md)
and [references/originality-policy.md](references/originality-policy.md).
Main creates or updates `understanding-brief.md` using the primary-source model, background evidence,
blog memory, user intent, the selected strategy, and relevant local author identity when available. The brief covers evidence, a central judgement or engineering objective, boundaries, the source-derived fact ledger, and how those
findings guide the article. Match its depth and headings to the strategy. Main reviews actual
understanding and reader value; the Gate checks nonempty content domains without imposing visual
nodes, an originality count, or a fixed seven-section template.

Understanding stays Main's own work: Main reads and understands the primary source directly, and a
research child must not replace Main's primary-source understanding. When a specific cognitive gap
needs a structured method, the only on-demand understanding candidates are `ljg-structure` (supports
`read-only` and writes no file), `ljg-paper`, and `ljg-constraint`. Candidates are optional;
`no-skill` stays legal, every candidate output still passes Main's second judgement, and the closed
list governs new invocations rather than candidate credits already recorded in existing briefs. Do
not grow this into an open capability catalog: adding or removing a candidate means updating
[references/material-understanding.md](references/material-understanding.md) and the architecture
check together.

The brief must also carry `## 允许援引的事实`, the source-derived fact ledger defined in
[references/material-understanding.md](references/material-understanding.md). It is the only
allowlist for dimensioned facts, state commitments, counterfactual baselines, and cross-source
identity claims.

On failure Main repairs the brief and reruns the Gate. Only missing external evidence justifies
asking the research child for a targeted supplement.
