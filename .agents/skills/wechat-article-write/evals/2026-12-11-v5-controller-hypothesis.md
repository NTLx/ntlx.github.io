# v5 controller acceptance

Observation: three production articles were produced with different Harness/LLM combinations; the owner reported different pipeline adherence. The individual invocation traces are not available. Source review confirmed that the read-only v4 router could be ignored, claim coverage could be skipped before freeze, and state CLI could manually mark completion.

Goal: migrate deterministic control to a local article-specific CLI, not a generic Agent framework. Keep native Specialist ownership, editorial judgement and artifact contracts. v2 business state is retained; an optional cursor contains only pending/resumable work, not invocation receipts.

Acceptance: demonstrate controller routing, actual deterministic execution, blocked invalid outputs, acknowledgement token binding, conditional skip, interruption recovery, exact claim coverage before freeze, explicit publication scope and no duplicate uncertain external write. GitHub CI must exercise these with isolated fixtures and no real publication. Real multi-Harness conformance and paired editorial quality require production runtime observations; do not infer them from successful CI.

Risk: more rigid workflow can block legitimate recovery, especially older in-progress posts, external draft ambiguity and project-specific layouts. Prefer owner-local repair; do not fabricate confirmations or migrate invalid checkpoints. Test both existing v2 fixtures and the new cursor path.
