# 2026-11-30 Editorial quality pilot

## Change hypothesis (before implementation)

Problem observed: recent five-article context is required by policy but absent from the generated memory; URL/file tokens dominate some related-article results. In sampled posts, distinct sources frequently converge on familiar verification/ownership theses, and whole-article editorial review is less explicit than sentence-level polish.

Affected editorial dimensions: reader value, structure, language and authorial perspective; fidelity must not regress.

Expected improvement: supply actual recent editorial context, surface more meaningful related knowledge, select source-specific angles and use relevant private author context; edit argument and prose before humanization.

Likely tradeoff / regression risk: lexical retrieval may miss technical synonyms; recent context may encourage forced novelty; author context may bias conclusions or leak private information; editorial revision can remove useful qualifications. Keep exact source uniqueness, factual ledger, optional .me privacy, and frozen-draft rules unchanged.

Scope: no new runtime dependency, gate, state field, author profile in Git, or visual/publishing change. Compare representative cases and distinguish local rewrite pilots from full independent baseline/candidate runs.


## Memory retrieval replay

Read the same local `materials.md` for each case and restricted both retrieval versions to the same articles dated before the case. Baseline reproduces the previous lexical ranking; candidate uses cleaned topic prose, segmented terms, corpus-frequency filtering and normalized TF-IDF cosine similarity across title/description/tags and full prose. Local reproducible replay: `scratch/editorial-quality-memory-pilot-20261130.mjs`. The first trial of unnormalized overlap regressed on real articles and was rejected despite passing unit tests. Final trial results:

| Case | Corpus size | Observed ranking change |
| --- | ---: | --- |
| Clay GTM (11-27) | 510 | Jev article 3 → 1; Agent workflow operating capability and LangChain platform discussions enter top eight. Some loose matches remain, including Jeff Dean via a shared first name. |
| G2i training data (11-28) | 511 | Handshake expert judgement absent → 1, with purchasing, supplier and market articles also retrieved; old incidental podcast/filename terms no longer dominate. |
| Simon Willison (11-30) | 513 | Willison and browser/programming articles become visible; Claude Code expertise was rank 1 in baseline and is absent in final top eight. This is a real loss for the intended author angle, not evidence of semantic retrieval success. |

All three candidates supply five dated editorial-context entries with headings/opening/ending. Dates are article metadata, not exact publication timestamps; ties use a deterministic slug order. This is lexical discovery, not semantic understanding or a probability of relevance. Main must confirm the intellectual relation and search the corpus using the central question when needed. Do not tune repeatedly to these three cases. The published source identities and blocking same-source check are unchanged.

Raw local outputs: `scratch/editorial-quality-memory-pilot-20261130.jsonl` (rejected first trial) and `scratch/editorial-quality-memory-pilot-20261130-v2.jsonl` (final trial). These are ignored research outputs, not publication artifacts.

## Five full-text editorial revision pilots

ChatGPT directly read the existing reader-facing article and produced a complete candidate copy for each case in `scratch/editorial-quality-20261130-<article-slug>.md`. Production articles and historical post directories were not changed. These are targeted editorial comparisons using prior material and article evidence, not independent matched from-source pipeline executions. For the older Cognitive Commons case, the local paper text was additionally checked at the abstract, evidential-status and governance sections; the candidate was substantially rewritten. The other cases retain most of the strong baseline prose.

| Stable case | Reader value / structure / language | Fidelity and tradeoff |
| --- | --- | --- |
| WorldPrompt (long interview) | Improved: the hypothetical cup in a drawer gives a concrete state-retention question. Distinguishing model memory from externally supplied state adds an experimental distinction. | Same within checked claims; scenario explicitly hypothetical; creative use versus simulation remains differentiated. |
| AlphaFold (scientific) | Improved author perspective: connects model outputs to downstream biological questions; removes a redundant map metaphor. | Same on retained claims; no new personal experiment or outcome claimed. The original closing has a more reflective tone. |
| DevDay (product event) | Improved structure and language: direct contrast of decision-interface implementations, fewer fragments, concrete application boundary. | Same within checked claims; product-stage qualifiers and source links retained; no new claims about model results. |
| LLMentalist (argumentative) | Same to slightly improved: removes repeated framing and closes with a concrete script-review example. | Same within checked claims; baseline already strong, no reason for broad rewrite. |
| Cognitive Commons (older production) | Improved: replaces rhetorical inevitability with the real question of professional learning; uses a clearly hypothetical bioinformatics example and separates firm-level measures from industry governance. | Improved against the local paper: profession-level depletion is a prediction, policy options are hypotheses, not established necessities. Removed the unverified personal deadlock anecdote and unsupported numerical productivity framing. |

Full Markdown copies were read back. All five preserve their original reference sections and image references byte-for-byte. Visual explanation and platform delivery: uncertain; no new raster generation, HTML rendering or publication was performed, and existing visuals may not fit revised prose. No reader blind review or independent cross-runtime A/B was performed. This supports the editing approach as a diagnostic pilot, not a claim of statistically proven improvement or successful full-pipeline editorial acceptance.

Three recent stable production cases added to the regression corpus (Clay, training data market, Beep Locator); historical cases retained. The `.me` file is not included in any tracked evaluation artifact.

## Deterministic verification

- Before this change: 14 github-image-hosting + 241 wechat-article-write tests passed.
- Final implementation: `npm run test:agent` exited 0; raw log confirms 14 + 245 = 259 passed, 0 failed. Four new tests cover recent context, noise removal, exact matching/common terms, and topic-oriented ranking.
- `npm run check:agent`: exit 0, 0 warnings.
- `git diff --check`: exit 0.
- `git check-ignore -v -- .me`: root ignore matched; `git ls-files -- .me`: empty.
- Tests and retrieval replay were executed by the host runtime with commands supplied by ChatGPT; no code or writing was delegated to it.

Decision: retain the small retrieval/context fix and editorial changes for review, with the retrieval limitation and remaining independent, paired full-text/cross-runtime acceptance explicit. Do not claim editorial success from the passing deterministic tests. No commit/push or production article overwrite.
