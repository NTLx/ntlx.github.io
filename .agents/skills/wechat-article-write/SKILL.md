---
name: wechat-article-write
description: >
  Use when creating or resuming a blog and WeChat article, preparing its
  visuals and platform editions, or publishing the finished article.
license: MIT
metadata:
  author: NTLx
  version: "4.16.0"
---

# 微信公众号文章写作

Goal: reliable facts, defensible original judgement, natural authorial voice, useful visuals, and
faithful dual-platform delivery. Passing Gates does not prove editorial quality.

## Execution contract

Main is the default executor and owns reading, reasoning, writing, editing, native Skill invocation,
artifact review, deterministic Gates, recovery and authorized publishing.
Main reads and understands the primary source directly; research must not replace Main's primary-source understanding.
Background research may be delegated only when external retrieval or large material warrants it;
see references/research-delegation.md. Skill invocation does not imply an Agent context.
Use installed native Skills and their project configuration, not substitute workflows or generic imitations.

## Start / resume

From the verified repository root, identify the existing post or choose an ASCII date-slug
and strategy (reader-response, tutorial, news-digest). Initialize a new post using:

```bash
bun run .agents/skills/wechat-article-write/scripts/state.mjs init <date-slug> <strategy>
```

Use the existing strategy on resume; inspect or set it with state.mjs strategy if needed.
Run this read-only router before work and after each successful stage (at publication pass `--channels blog,wechat`, `--channels blog`, or `--channels wechat` according to actual user authorization):

```bash
bun run .agents/skills/wechat-article-write/scripts/pipeline.mjs <date-slug>
```

workflow.json is the single source of stage order, references, commands and Specialist routes.
The router selects the current stage, checks required dependencies and returns ordered actions. It resolves hosting, frozen preparation, and existing publication checkpoints itself; only execute emitted actions. A BLOCKED route has no executable actions.
Read only the listed stage references, selected strategy and relevant existing inputs; reuse already-loaded guidance in the current context. Resolve paths from the verified repository root and pass absolute paths across Specialist boundaries.
Follow each action in order; invoke the installed Skill natively (or load its current SKILL.md
and execute it in Main when the runtime has no Skill tool). Complete its actual output and review,
not just the load. A backend action is owned by its calling Specialist, not a separate generation.
For a conditional Skill, evaluate any remaining stated condition and run check-deps.mjs --skill <name> before invoking. Do not repeat a completed owner merely because a stage was resumed; verify its current output first. Do not treat a missing unused conditional Skill as blocking production.
A missing needed Skill or failed Gate is BLOCKED until repaired. Never mark a Gate done manually.
Execute only the channels authorized by the user; existing authorization persists on resume.
For a partial-channel task, stop once the authorized output is confirmed; do not chase DONE by
publishing an unauthorized channel. WeChat retains its blog-first Gate: if blog is not authorized and remains pending, report the blocker rather than publish or invent a blocked state.

State remains v2; last_complete_step and independent publish.blog / publish.wechat are business
checkpoints, not execution receipts. Preserve corrupt state and artifacts; never initialize over
them. Reuse valid artifacts and check freshness; do not replay completed work.
Do not add model, agent, thread, token or invocation telemetry to business state.
Before writing or revising text, load the private .me only under references/author-identity.md.

## Contract precedence

User authorization, source truth, privacy, and deterministic project invariants are non-negotiable.
A Specialist owns its native professional workflow within the supplied input/output contract.
Project adapters narrow conflicting defaults explicitly; aesthetic guidance is advisory.
Do not satisfy stylistic instructions by changing frozen source. In particular, pass the gzh-design
adapter's content-preserving invocation capsule (emitted by the router) verbatim before layout or local repair.
Native platform errors remain blocking. Do not bypass or weaken Gates.

## Recovery and quality

Use references/troubleshooting.md only on failure. Retry the owning unit locally before changing
context; never replay successful upstream work just to repair a downstream artifact.
For layout, follow the adapter's bounded owner-local repair and stop condition.
Main evaluates actual article and final visuals before freezing or publishing.
For changes to this Skill, use references/editorial-evaluation.md and evals/golden-set.json;
compare finished outputs, not procedural compliance. No additional production review artifact.
