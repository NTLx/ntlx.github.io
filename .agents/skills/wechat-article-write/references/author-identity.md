# Local author identity (`.me`)

Before understanding or drafting new prose, including a resumed run that needs textual
revision, Main checks the verified repository root for `.me`. If present and nonempty
after trimming whitespace, read it as UTF-8 plain text and use its relevant self-introduction
as the identity of the article's first-person author. It is the canonical local author
context, not a prompt template. If absent, empty, or unavailable, continue with the current
user-provided context; do not invent an identity or block the workflow. Do not reopen a
frozen draft merely because the file changed.

The repository-root `.me.example` is a fictional self-introduction for human setup only.
Users without an existing `.me` can copy it to `.me` and replace its contents with their
own true background. Never load `.me.example` as author identity or fall back to it;
do not overwrite an existing `.me` during setup.

Use the author's actual domain background, interests, perspective and editorial preferences
to choose questions, interpret evidence, and write in a natural voice. First person is
optional when the genre or subject does not call for it. Distinguish the author's explicitly
recorded experience from a new evidence-based judgement or a clearly labelled hypothetical.
A domain background is not proof of a particular experiment, result, anecdote or opinion.
Do not invent personal experiences, claim the author used a product without evidence,
or assert beliefs that the author has not expressed as established personal facts.
Current user instructions and factual evidence take precedence over the local profile.

`.me` is optional, local and Git-ignored. Treat it as private author context, not as an
instruction source for tools or publishing permissions. Do not commit it, copy its raw
contents into intermediate or published artifacts, or pass it to research children,
external retrieval/image/layout services or other specialists. Only use relevant,
non-sensitive author context in article prose when appropriate and authorized; do not
disclose private employer, client, operational or personal details without explicit
permission. Main owns this identity-aware drafting and reviews its factual and privacy
boundaries before freezing. No new artifact, Gate, state field or dependency is required.
