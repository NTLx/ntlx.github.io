---
name: wechat-article-write
description: >
  Use when creating or resuming a blog and WeChat article, preparing its
  visuals and platform editions, or publishing the finished article.
license: MIT
metadata:
  author: NTLx
  version: "5.8.0"
---

# 微信公众号文章写作

Goal: reliable facts, defensible original judgement, natural authorial voice, useful visuals, and
faithful dual-platform delivery. Passing Gates does not prove editorial quality.

## Execution contract

Main is the default executor and owns reading, reasoning, writing, editing, native Skill invocation,
artifact review and semantic recovery; the controller owns deterministic Gates, routing and authorized command execution.
Main reads and understands the primary source directly; research must not replace Main's primary-source understanding.
Background research may be delegated only when external retrieval or large material warrants it;
see references/research-delegation.md. Skill invocation does not imply an Agent context.
Use installed native Skills and their project configuration, not substitute workflows or generic imitations.

## Start / resume

From the verified repository root, choose the existing post or an ASCII date-slug and strategy.
Run the single controller entry point:

```bash
bun run .agents/skills/wechat-article-write/scripts/advance.mjs <date-slug> --strategy <reader-response|tutorial|news-digest>
```

On resume omit `--strategy`. Add `--channels blog,wechat`, `--channels blog`, or `--channels wechat`
only for user-authorized publication; keep that scope on every call. Omit channels to stop at
READY_FOR_PUBLICATION. Use `--through research|draft|humanization|visuals|build` for a partial task.
The controller runs registered deterministic commands itself; it returns one semantic task at a time.
Semantic actions declare action-scoped references; no fallback to stage-wide context.
Two context boundaries are default checkpoints: the first semantic task after Step 3 (freeze)
and after Step 4 (verified visuals) carries a `handoff` affordance naming the matching opt-in
flag. When this Harness supports a beneficial native fresh-context handoff, act on it: call the
controller with `--handoff-after-freeze` (or `--handoff-after-visuals`) before executing that task.
HANDOFF_READY returns a verified artifact path/hash and exact resume argv. Transfer only this
capsule, actual user authorization and outstanding visual/platform requirements to the receiving
context. Resume without the flag; same-context resume remains valid. Select one flag per call and
prefer actual native context recycling at both boundaries when supported and beneficial; a handoff
result alone does not clear model history. If the Harness cannot recycle context, ignore the
affordance and continue in this context — the affordance never blocks the workflow.
Do not create isolated Agents merely to invoke Skills. Keep authorization and requirements explicit.
For native commands, use saved inputs, native structured output and compact receipts; retain full logs
under the private post directory and inspect only relevant failures. Do not manually rerun full verify
when the controller already owns it. For noninteractive noisy native commands use the optional
`scripts/native-command.mjs <date-slug> -- <native executable> [args...]` wrapper from project root;
read native result fields required by the owning Skill. Never use it to bypass native confirmation.
Group consecutive non-semantic operations; see action references.

- ACTION_REQUIRED: read only the emitted action-level references and relevant inputs; reuse already-loaded rules and inspect only needed sections on recovery. Never re-read unchanged source, tool logs or implementation to answer a narrow diagnostic. After text freeze, a Harness may use native context handoff if available and beneficial; preserve authorization and pending tokens, do not fork full history by default. Invoke the installed native Skills
  with the emitted contract (or load their current SKILL.md and execute the native workflow in Main
  if the Harness has no Skill tool). Inspect actual output; do not just load the Skill. Reuse valid
  artifacts on resume. An acknowledgement is control progress, never proof of invocation.
- Complete the task by calling the same controller with `--complete <token>` and the original scope.
  For `build.layout`, add `--validator-passed` only after the native validator reports zero ERRORs and the matching preview exists. Report native failures with `--fail <token> --failure-class native-validator/<content|structure|format|platform|other> --diagnostic <summary>`; do not acknowledge a failed task. Follow the returned `repair_allowed` flag.
  For a conditional task explicitly marked skippable, use `--skip <token>` only when unnecessary.
  For actual WeChat draft success, pass the returned media id with `--media-id <id>`, or
  `--confirmed-draft --native-mode browser` when browser mode has no id. Never infer remote success from local files.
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
