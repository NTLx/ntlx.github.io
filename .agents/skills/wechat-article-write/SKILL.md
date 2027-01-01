---
name: wechat-article-write
description: >
  Use when creating or resuming a blog and WeChat article, preparing its
  visuals and platform editions, or publishing the finished article.
license: MIT
metadata:
  author: NTLx
  version: "6.11.0"
---

# 微信公众号文章写作

Goal: reliable facts, defensible original judgement, natural authorial voice, useful visuals, and
faithful dual-platform delivery. Passing Gates does not prove editorial quality.

## Execution contract

Main is the default executor and owns reading, reasoning, writing, editing, native Skill invocation,
artifact review and semantic recovery; the controller owns deterministic Gates, routing and authorized command execution.
Main reads and understands the primary source directly; research must not replace Main's primary-source understanding.
Let the executing AI choose research scope and direction for the article. Consider which questions could change its conclusions. Keep complete source files on disk
when required, return only findings with locators and gaps, and stop expanding when evidence suffices.
Keep unused candidates in materials. Register every claim intended for use once with its qualifiers.
Background research may be delegated when context-heavy. Independent evidence, visual and layout
reviews may run concurrently in isolated contexts with shared paths and read-only inputs.
See references/research-delegation.md for scope and return format. Without isolation, Main does
the same work sequentially. Main alone advances state and owns publication.
Skill invocation does not imply an Agent context.
Use installed native Skills and their project configuration, not substitute workflows or generic imitations.

Facts are reviewed against evidence, never by chasing legacy phrase coverage or generating aliases.
The operator chooses how to handle both checkpoints for the current Harness. Never force a transfer.
Moving one task to a fresh context does not shrink Main's history. Return paths and exceptions,
not full HTML, galleries or build logs. Review the actual artifacts at the required checkpoints.
Every new image uses the installed baoyu-infographic hand-drawn-edu.md template via native_visual.
Provide only a short content description for covers and local illustrations. The lead uses draft.md
verbatim. Do not expand into art direction or write a second prompt. Baoyu and Codex own the design.
The first body image is a high-density whole-article infographic. Cover and local illustrations
have different jobs. For a verified lead error only, see references/image-policy.md for retry anchors. Main must inspect the actual image against the frozen article before acceptance.
Run the emitted read_only_checks.preflight_argv before acknowledging layout.

## Start / resume

From the verified repository root, choose the existing post or an ASCII date-slug and strategy.
Run the single controller entry point:

```bash
bun run .agents/skills/wechat-article-write/scripts/advance.mjs <date-slug> --strategy <reader-response|tutorial|news-digest>
```

On resume omit `--strategy`. Add `--channels blog,wechat`, `--channels blog`, or `--channels wechat`
only for user-authorized publication; keep that scope on every call. Omit channels to stop at
READY_FOR_PUBLICATION. Use `--through research|draft|humanization|visuals|build` for a partial task. Record an explicit user
choice on original-image reuse with `--reuse-source-images` or `--no-reuse-source-images` (persisted separately from
the project default and preserved across handoffs).
The controller runs registered deterministic commands itself; it returns one semantic task at a time.
Semantic actions declare action-scoped references; no fallback to stage-wide context.
Two context boundaries are default checkpoints: the first semantic task after Step 3 (freeze)
and after Step 4 (verified visuals) carries a `handoff` affordance naming the matching opt-in
flag. Choose the mode matching this Harness's real capability and the context already accumulated:
- Host supports a real fresh context (long interviews / heavy source logs): optionally use `--handoff-after-freeze`
  at Step 3 completion; after Step 4 visuals, optionally use `--handoff-after-visuals` before layout. Pick ONE boundary per call, never both.
- Host supports native history compaction but not a fresh context: compact at a verified checkpoint
  using controller state, artifact hashes and the original user authorization; record this as compaction,
  separate from fresh-session metrics.
- Same-session only: continue normally; read only action-scoped inputs, targeted error slices and needed
  evidence spans — never re-read full transcripts, command logs or theme galleries.
For a fresh-context handoff call `--handoff-after-freeze` (or `--handoff-after-visuals`) before executing
the boundary task. HANDOFF_READY returns verified artifact hashes, workflow_revision and exact
resume_argv (which never includes the handoff flag). Transfer only this capsule, actual user authorization
(including --channels / --update-existing scope and any explicit --reuse-source-images or --no-reuse-source-images
choice persisted in state.image_preferences), workdir and outstanding
requirements. Before switching, settle or cancel obsolete background tasks owned by this run (never ones
with external writes or unknown outcomes). The receiving context re-runs resume_argv from project_root.
HANDOFF_READY proves only that a capsule was issued (logged privately in `.handoff-events.jsonl`), never
that model history was cleared — count recycling only when the host actually starts a fresh context and
verify first-turn input size accordingly. If the Harness cannot recycle context, ignore the affordance
and continue; the affordance never blocks the workflow. Never replay completed upstream hosting, layout
or publishing steps to fix a downstream layout defect.
Do not create isolated Agents merely to invoke Skills. If the operator chooses isolation, transfer the image-heavy stage using the verified capsule. Keep one controller owner, serial image operations and native preferences. Return paths and findings, not image galleries or full logs. Main still reviews the final outputs. Keep authorization and requirements explicit.
For native commands, use saved inputs, native structured output and compact receipts; retain full logs
under the private post directory and inspect only relevant failures. Do not manually rerun full verify
when the controller already owns it. For noninteractive noisy native commands use the optional
`scripts/native-command.mjs <date-slug> -- <native executable> [args...]` wrapper from project root;
read native result fields required by the owning Skill. Never use it to bypass native confirmation.
Group consecutive non-semantic operations; see action references.

- Inspect with `--brief` alone (read-only PENDING or SNAPSHOT). For layout, use the returned paths and checks. For publication, repeat the original authorized channels on completion. Without prior instructions, resume normally. Never infer publication success from a token.
- On a blog worktree warning, surface the conflict early. Continue safe local work, leave unrelated
  changes in place and obtain authorization before moving or stashing them. Publication checks again.
- ACTION_REQUIRED: read only the emitted action-level references and relevant inputs; reuse already-loaded rules and inspect only needed sections on recovery. Never re-read unchanged source, tool logs or implementation to answer a narrow diagnostic. After text freeze, a Harness may use native context handoff if available and beneficial; preserve authorization and pending tokens, do not fork full history by default. Invoke the installed native Skills
  with the emitted contract (or load their current SKILL.md and execute the native workflow in Main
  if the Harness has no Skill tool). Inspect actual output; do not just load the Skill. Reuse valid
  artifacts on resume. An acknowledgement is control progress, never proof of invocation.
- Complete the task by calling the same controller with `--complete <token>` and the original scope.
  For `build.layout`, add `--validator-passed` only after the native validator reports zero ERRORs and the matching preview exists. Report native failures with `--fail <token> --failure-class native-validator/<content|structure|format|platform|other> --diagnostic <summary>`; do not acknowledge a failed task. Follow the returned `repair_allowed` flag.
  Pass `--review-compression` at startup or before completing illustration for an explicit compression
  request, channel rejection or known compatibility issue. This persists for the post. Otherwise the
  controller can skip routine compression after inspecting the complete set. Final image checks remain mandatory.
  For a conditional task explicitly marked skippable, use `--skip <token>` only when unnecessary.
  For illustrated WeChat API drafts capture the native command with the wrapper above. Add
  `--image-evidence <log_id>` to completion. A pending draft is never permission to send again.
  With a securely supplied WECHAT_ACCESS_TOKEN and media ID, `--image-evidence draft-get` checks the existing draft via API. Only after checking the actual existing draft may you instead report `--image-evidence readback-N`
  where N is the observed body image count. See references/publishing.md.
  For actual WeChat draft success, pass the returned media id with `--media-id <id>`, or
  `--confirmed-draft --native-mode browser` when browser mode has no id. Never infer remote success from local files.
- REVIEW_REQUIRED: the action remains pending. Check every flagged difference against the actual
  files and primary evidence. Read diagnostic.details_file when present. Review unflagged meaning too,
  especially sign, attribution, timing, table row/column bindings, missing or duplicated passages and links.
  Fix real errors at their owner and resubmit without a digest. For verified faithful output, repeat
  the same completion including --reviewed <review_digest> and original flags. Never auto-echo a
  digest. Stop on unresolved evidence. A digest binds bytes and task only, never authorization.
- BLOCKED: inspect the actual diagnostic and references/troubleshooting.md, repair the owning input
  and rerun the controller. Use `--repair <action-id>` for a failed Gate that needs its earlier
  semantic owner, or a reported `build.layout` failure when repair is allowed. Do not resubmit uncertain remote writes. Use `--retry <token>` only after
  verifying no external side effect occurred. For a native prerequisite failure before any draft creation attempt, report `--fail TOKEN --failure-class native-prerequisite --diagnostic EVIDENCE` before retrying. Stop on unresolved ambiguity.
- DONE / STOPPED / READY_FOR_PUBLICATION: report confirmed results and stop at the requested boundary.

`workflow.json` defines the actions; `pipeline.mjs <date-slug>` is read-only diagnostics, not the
production entry point. Do not manually run deterministic step scripts or mark business state done
in the normal controller path. Native Skills retain their own professional workflow and project configuration.
Resolve all paths from the verified repository root and pass absolute paths across Specialist boundaries.
A missing required Skill or failed Gate blocks the owning task; never substitute generic generation.

State remains v2; last_complete_step and independent publish.blog / publish.wechat are business
checkpoints. The optional workflow_cursor records only the current resumable action, not telemetry.
Preserve corrupt state and artifacts; never initialize over them. Do not add model, agent, thread,
token or invocation telemetry to business state. Before writing or revising text, load the private
.me only under references/author-identity.md.
WeChat retains the blog-first Gate. Never publish an unauthorized channel or fabricate blocked status.

## Contract precedence

User authorization, source truth, privacy, and deterministic project invariants are non-negotiable.
A Specialist owns its native professional workflow within the supplied input/output contract.
Project adapters narrow conflicting defaults explicitly within their stated scope; unoverridden native defaults remain authoritative. Aesthetic guidance is advisory.
If same-priority rules conflict, their owner is unclear, or no explicit override resolves the conflict, stop the affected action. Report the conflicting rules and their sources; preserve artifacts. Ask only when a genuine user decision or authorization is required. Do not continue on a best-effort basis or silently change the frozen source.
Do not satisfy stylistic instructions by changing frozen source. In particular, pass the gzh-design
adapter's content-preserving invocation capsule (emitted by the router) verbatim before layout or local repair.
Native platform errors remain blocking. Do not bypass or weaken Gates.

## Recovery and quality

Use references/troubleshooting.md only on failure. Retry the owning unit locally before changing
context; never replay successful upstream work just to repair a downstream artifact.
For layout, follow the adapter's bounded owner-local repair and stop condition.
Main evaluates actual article and final visuals before freezing or publishing. Distinguish source judgement from original analysis; check that each major section adds reader value. Verify figure relationships and overall generated visual coherence. Inspect final mobile preview when supported; otherwise report structural-only validation. Never imply audio/video consumption from transcript-only evidence. Report blog deployment, WeChat draft creation and visual review separately; draft creation is not distribution. No mandatory WeChat backend login for independent verification.
For changes to this Skill, use references/editorial-evaluation.md and evals/golden-set.json;
compare finished outputs, not procedural compliance. No additional production review artifact.
