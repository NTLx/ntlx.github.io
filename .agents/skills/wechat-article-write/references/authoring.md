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
Do not add a checklist artifact, another blocking Gate, or an editor Agent.

The Humanizer invocation follows the mandatory route in workflow.json. Main
passes the current `draft.md` to `humanizer-zh`, reviews the result, and checks semantic drift,
facts, numbers, URLs, names, quotations, code, key judgements, and H2 order. Main may invoke the same Skill
again for a targeted correction.

Drift review compares the humanized draft with the editorially reviewed pre-humanization draft, so it cannot detect a
claim that was already unsupported when the draft was written. Before freezing the text, reconcile
every falsifiable claim in `draft.md` — including the frontmatter `summary`, which becomes the
published `description` — against the source-derived fact ledger in `understanding-brief.md`.

Only claims registered with an exact source span, an explicit `derived` derivation, or an explicit
`rhetoric` marker may carry a dimensioned fact, a state commitment, a counterfactual baseline, or a
cross-source identity claim. An uncovered claim is repaired by rewriting it, or by registering its
source span in the ledger. The check proves coverage, not truth, and Main still owns the
reconciliation. After a ledger edit resume the controller at the failed Step 3 Gate. Freeze itself validates claim coverage and final Step 2 invariants. Do not rerun the Step 1.8 validator, which would move `last_complete_step` back to 1.

After the freeze Gate succeeds, use content-invariants.md for downstream text immutability. On Step 3 recovery, reuse the current draft; regenerate only if the diagnostic requires returning to the draft owner.

For Humanizer review, retain a private pre-edit copy; compare actual diff first. Zero changes need no second full read. Inspect changed spans and their factual qualifiers; expand review for broad rewriting. Do not alter frozen draft merely to synchronize cover filenames.
