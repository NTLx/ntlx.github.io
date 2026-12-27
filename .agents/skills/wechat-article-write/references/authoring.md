# Editorial work

### Step 2 — Draft

Main writes a complete, readable article without Markdown image nodes or pipeline-specific visual planning markup in
`draft.md`, using `materials.md`, `understanding-brief.md`, `blog-memory.md`,
the selected strategy reference, relevant local author identity when available, and the content invariants. Preserve frontmatter, summary,
`blogSlug`, `sourceUrl`, H2 topology, visible URLs, quotations, related articles,
strategy constraints, and originality requirements. Let evidence and the reader's next question
shape the sequence of paragraphs and H2 sections; do not force a fixed number of headings, a
rhetorical reveal, or a quotable slogan in `summary`. Every paragraph should advance the case
rather than restate the previous point in different words.

The ending is an editorial decision: no question mark or interaction formula is required.
Gate failure means Main inspects the diagnostic, repairs the draft, and reruns the same Gate.

While drafting, keep every falsifiable claim inside its registered ledger scope:
- Give each fact a subject and metric (`甲增长29%` not bare `29%`); two subjects with the same number need two locations or a full-sentence entry.
- Keep local negation, approximation, sign and full ranges (`未`, `约`, `-29%`, `15 到 20 美元`).
- Amounts (`$50M`, `10k MRR`, `一万美元`) and counts with context (`PR`, `仓库`, `bug`, `10,000 多名开发者`) require review in title, summary and body — register them before writing them.
- Timing and attribution belong to the fact: a Demo Day revenue figure cannot be moved to YC admission; multi-speaker statements keep their speaker.
- Check link labels before freeze: prefer meaningful labels (`YouTube 原片`, `评测方法`) over generic `[链接](URL)` or adjacent duplicate `链接` words, so WeChat normalization never produces `链接（链接：URL）`.

Optional read-only self-check (never writes state and never reruns Step 1.8):
`bun run .agents/skills/wechat-article-write/scripts/validate-claims.mjs <date-slug> --json --suggest --draft <draft-path>`.
For non-Markdown or ad-hoc text snippets, import `checkClaimCoverage` from `claim-ledger-lib.mjs` in a one-off `bun -e` call instead of writing throwaway alignment scripts.

### Step 3 — Humanization

Before language polish, Main reads the complete draft as an editor. Check whether the chosen angle
earns the reader's attention, the article delivers the understanding brief, important evidence is
explained, and the sequence advances the argument instead of repeating a familiar conclusion.
Compare recent editorial context for repeated thesis, opening, transitions and ending; a shared
theme is welcome when the new article genuinely adds evidence or insight. Remove redundant
paragraphs, tighten scope, or restructure when a concrete problem warrants it. Respect factual
qualifications, relevant author perspective and privacy; a good draft can stay unchanged.
If the thesis or evidence needs revision, return to its owning step and rerun affected existing
Gates; if title, summary, or structure changes, rerun Step 2 before language polish.
Do not add a checklist artifact, another blocking Gate, or a mandatory editor Agent.

The Humanizer invocation follows the mandatory route in workflow.json. Main
passes the current `draft.md` to `humanizer-zh`, reviews the result, and checks semantic drift,
facts, numbers, URLs, names, quotations, code, key judgements, and H2 order. Main may invoke the same Skill
again for a targeted correction.

During `humanization.editorial-review`, explicitly compare **timing (何时)、actor (谁)、metric (什么指标)、comparison target (与谁比较)、estimation vs derivation (估算还是推导)** and speaker attribution between the draft and primary evidence for every major number, including title and summary. Also check enumeration promises (e.g. 「三次转向」 vs how many distinct events the text actually defines) and reference link labels; fix vague labels in the pre-humanization draft before freeze rather than leaving WeChat-only patches.

Drift review compares the humanized draft with the editorially reviewed pre-humanization draft, so it cannot detect a
claim that was already unsupported when the draft was written. Before freezing the text, reconcile
every falsifiable claim in `draft.md` — including the frontmatter `summary`, which becomes the
published `description` — against the source-derived fact ledger in `understanding-brief.md`.

Only claims registered with an exact source span, an explicit `derived` derivation, or an explicit
`rhetoric` marker may carry a dimensioned fact, a state commitment, a counterfactual baseline, or a
cross-source identity claim. An uncovered claim is repaired by rewriting it, or by registering its
source span in the ledger. The optional v5 check suggests candidate evidence only, and Main still owns the
reconciliation. After a ledger edit resume the controller at the failed Step 3 Gate. Freeze checks ledger structure and final Step 2 invariants. Main verifies all claims before completion. Do not rerun the Step 1.8 validator, which would move `last_complete_step` back to 1.

After the freeze Gate succeeds, use content-invariants.md for downstream text immutability. On Step 3 recovery, reuse the current draft; regenerate only if the diagnostic requires returning to the draft owner.

For Humanizer review, retain a private pre-edit copy; compare actual diff first. Zero changes need no second full read. Inspect changed spans and their factual qualifiers; expand review for broad rewriting. Do not alter frozen draft merely to synchronize cover filenames.
