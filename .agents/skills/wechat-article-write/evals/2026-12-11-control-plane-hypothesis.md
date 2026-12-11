# Control-plane refactor hypothesis

- Problem observed: native gzh-design punctuation normalization and parent parity conflict; repeated procedural rules and manual phase reconstruction increase context and retry cost.
- Affected editorial dimensions: fidelity, platform delivery, language (risk of unintended changes), reader value (attention diverted from writing).
- Expected improvement: fewer accidental source mutations and redundant calls; same native visual and publishing capabilities, shorter initial instruction load.
- Likely tradeoff / regression risk: omission of stage-specific instructions, runtime dependence on following emitted native actions, and conditional dependency handling.

Acceptance: run repository CI; compare complete baseline/candidate outputs using the full golden corpus and the six editorial dimensions in editorial-evaluation.md; report actual model/tool conditions, token consumption and retries where observable. A file-existence check or generated artifact is not proof of a native Skill invocation. Do not publish evaluation fixtures. No production trial or quality claim is implied by this commit.
