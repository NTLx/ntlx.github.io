# Control-plane refactor hypothesis

- Problem observed: native gzh-design punctuation normalization and parent parity conflict; repeated procedural rules and manual phase reconstruction increase context and retry cost.
- Affected editorial dimensions: fidelity, platform delivery, language (risk of unintended changes), reader value (attention diverted from writing).
- Expected improvement: fewer accidental source mutations and redundant calls; same native visual and publishing capabilities, shorter initial instruction load.
- Likely tradeoff / regression risk: omission of stage-specific instructions, runtime dependence on following emitted native actions, and conditional dependency handling.

Acceptance: run repository CI; compare complete baseline/candidate outputs using the full golden corpus and the six editorial dimensions in editorial-evaluation.md; report actual model/tool conditions, token consumption and retries where observable. A file-existence check or generated artifact is not proof of a native Skill invocation. Do not publish evaluation fixtures. No production trial or quality claim is implied by this commit.


## Verified intermediate evidence (fdb1ff9)

- PR CI run 48701621614: 247 wechat tests + 14 other tests passed, zero failures; architecture zero warnings; full site verify passed.
- Git blob comparison against main: 15/15 tracked golden reader-facing Markdown files unchanged. This proves no modification of historical articles, not new candidate quality.
- Entry file measured via Git tree blob sizes: 29091 → 4739 bytes. Not token usage, total prompt footprint, or wall-clock speed.
- Production workspace posts/, original retrieval artifacts, native invocation traces, live image services, and WeChat publishing credentials are not available through repository GitHub-only interfaces. Full matched reruns and six-dimensional paired output judgments remain pending. Do not mislabel Git blob equality or synthetic parity fixtures as editorial evidence.

## Regression discovered by CI run 48702142885

The new mixed-punctuation regression failed against the unchanged legacy parity validator: its fallback split discarded clause-ending punctuation (and short clauses). Fix the partition to preserve literal separators and every nonempty fragment; keep the existing same-section callout allowance. This is an observed correctness defect, not a new style preference. Run the full CI again before claiming the fix verified.
