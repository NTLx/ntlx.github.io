# Optional isolated review and research

Main chooses a fresh context only for substantial independent work. Use the host's native task mechanism
or a new session with a shared directory. If neither exists, use scoped reads in Main. Do not require
a particular model, role name, message bus or additional files.

Use background work only with a reliable completion signal. For a blocking dependency,
wait in the foreground or handle it locally. A running task is not a completed handoff.
Return once the question is answered or evidence is exhausted. Leave edits to one writer.

Give one objective, absolute read paths, relevant source ranges, forbidden changes and a stop condition.
No inherited transcript, credentials, controller tokens, publication authority or nested delegation.
Parallelize independent reads only. Preserve native serial image generation and one writer per artifact.

| Context | Inputs | Question |
| --- | --- | --- |
| Evidence | draft, ledger and cited spans | Which statements change subject, timing, units, qualification or attribution? |
| Visual | frozen relevant section, image paths and captions | Does the figure support the passage and remain legible? |
| Layout | WeChat source, native HTML and preview | Are rows, code, links, sections and reading order faithful? |

Return only completion summary, artifact paths, key findings with locations, remaining risks and decisions
needed. Save large research extracts under the assigned private directory. Reviewers have read-only access.
Main verifies findings at source, resolves disagreements and owns all edits and state transitions.
If evidence is missing, report uncertainty. Never interpret silence as approval.

## Background research

Primary sources supplied by the user or selected as the article's writing object are read and understood
directly by Main. A research child supplements that understanding; it does not summarize the primary
source in place of Main and does not make the article's final judgement.

## Retrieval ownership

Before parallel research, assign a single retrieval owner for each canonical source; Main obtains the
primary text once and reads it directly. If a helper must retrieve difficult media/text, transfer the exact
saved source path to Main; do not launch a second retrieval of the same source. Distinguish media recovery
from external fact verification; assign disjoint questions/URLs where feasible and share known local paths.
A repeated fetch is justified only by a missing span, freshness requirement or independent verification need.
Keep original evidence in material/ and return concise source spans/links, differences and gaps.

## Research capsule

Keep the request small and runtime-neutral. Prefer Main for known URLs and narrow checks; group questions by source. A child receives only questions, known links, relevant evidence/conflicts and output contract. Do not pass full session history when the Harness supports a narrower input; otherwise prefer Main unless the extra retrieval clearly warrants the cost. Never forward private .me or the whole primary transcript by default:

```text
Goal:
补充本文写作所需背景事实，不负责最终文章判断。

Primary topic:
<主题>

Research questions:
- <问题 1>
- <问题 2>
- <问题 3>

Requirements:
- 优先官方/一手来源
- 保留 URL
- 区分事实、推断、社区观点
- 不写文章
- 不决定最终 thesis
- 不生成 draft

Output:
compact evidence summary
```

The child may access web pages, PDFs, GitHub, news, X, blogs, and other external sources. It must
not produce `materials.md`, `understanding-brief.md`, `draft.md`, a visual plan, HTML, or publish
artifacts.

## Evidence output

Return a compact evidence summary, not copied pages or a long report:

```text
FACTS
- <fact> — <URL>

CONTEXT
- <background point> — <URL>

CONFLICTS / UNCERTAINTY
- <issue>

USEFUL SIGNALS
- <optional community / secondary observation>

SOURCES
- <URL>
```

Evidence must preserve URLs and distinguish verified facts, inference, and community signals. Do not
return credentials, tool logs, full page text, or a proposed article. Main merges the result with its
own primary-source model, writes or updates `materials.md`, and runs the Step 1 Gate.

If the Gate later shows that a specific external fact is missing or conflicting, Main may ask the
same research child for a targeted supplement. Research remains transient runtime information and
does not add fields to `.pipeline-state.json` or create receipts, registries, or token telemetry.

## Long primary sources: PDFs and interviews

For a long PDF or recorded interview, keep the complete original on disk and build a navigable
index before reading: page numbers, paragraph indices, timestamps, figure/table captions and speaker
labels. Read it in bounded spans (page range, paragraph range, timestamp range), keeping the full
text on disk; never replace direct reading with a summary when the article depends on a full read.
Mark each span by state — acquired / directly read / skimmed / unverified — so later claims can
trace back to what was actually read. Reuse an already saved transcript and metadata instead of
re-fetching the same media. The transcript's speaker attribution remains uncertain unless the
source declares it.

## Materials vs brief

`materials.md` keeps the source, location and necessary excerpt; `understanding-brief.md` carries
judgement, evidence and reusable aliases. Back-reference the excerpt by location instead of copying
the same long quotation three times; no standing summary file is required. Main reads the primary
source directly; background research supplements it.

## Retrieval failures

Handle network timeout, empty shell response and access refusal separately. Once a fetch is
identifiably invalid, switch to another extraction method or an authoritative alternative source;
do not permanently blacklist a domain after a single failure.
