# Research and understanding

### Step 1 — Primary source and background research

Main reads and understands the primary source directly: its claims, evidence, facts, interpretations,
opinions, boundaries, and obvious problems. A research child may retrieve only supporting background
evidence and must not replace Main's primary-source understanding.

Main merges evidence into `materials.md` as a compact source index, exact evidence spans and verification results; keep complete raw material in `material/` and read the primary source directly. Use exact URL or targeted search for discovery, locally filter large indexes before reading hits, and select platform-specific extraction only when needed. Avoid repeated full fetches; switch method after equivalent failures. Do not transcribe full media again when supplied complete text suffices; spot-check disputed passages against the recording. Preserve provenance and uniqueness.
When inspecting source figures, start with `bun run .agents/skills/wechat-article-write/scripts/review-image.mjs <date-slug> <post-relative-image>` rather than a full-resolution image batch. Open the derived preview; use original-size `--crop left,top,width,height` or the native viewer whenever text or evidence is unresolved. Keep original bytes and provenance; never treat a thumbnail as proof of a numerical claim. See image-policy.md for the exact-byte review contract.
For `reader-response` and `news-digest`, `## 原始来源` records the direct writing object and
`## 背景调研` records supporting evidence. `tutorial` records provenance when a clear external
primary source exists. Research follows evidence needs: reader-response normally supplements the
primary material (missing background is advisory); news-digest requires traceable external verification;
tutorial may use sufficient local/user evidence without online research. For factual gaps, version
claims, external technical assertions, or time-sensitive facts, retrieve authoritative evidence.

The collector checks strategy-appropriate evidence, source uniqueness, and provenance. A repeated primary
source blocks a new article; supporting references do not count as primary-source matches.

### Step 1.5 — Blog memory

Main reads `blog-memory.md` and handles duplicate primary sources, related historical articles,
internal-link opportunities, and the recent five-article editorial context (title, summary, opening,
H2 headings and ending). Related-article scores are lexical candidates; Main checks actual knowledge
relations and whether the new article adds something. Recent-site similarity is advisory;
primary-source duplication remains blocking.

### Step 1.8 — Understanding

Follow [material-understanding.md](material-understanding.md) and [originality-policy.md](originality-policy.md).
Main creates or updates `understanding-brief.md` using the primary-source model, background evidence,
blog memory, user intent, the selected strategy, and relevant local author identity when available. The brief covers evidence, a central judgement or engineering objective, boundaries, the source-derived fact ledger, and how those
findings guide the article. Match its depth and headings to the strategy. Main reviews actual
understanding and reader value; the Gate checks nonempty content domains without imposing visual
nodes, an originality count, or a fixed seven-section template.

Understanding stays Main's own work. The optional closed list is defined in workflow.json; use material-understanding.md for methods and evaluation. No candidate is required.

The brief must also carry `## 允许援引的事实`, the source-derived fact ledger defined in
[material-understanding.md](material-understanding.md). It is the only
allowlist for dimensioned facts, state commitments, counterfactual baselines, and cross-source
identity claims.

On failure Main repairs the brief and reruns the Gate. Only missing external evidence justifies
asking the research child for a targeted supplement.

### 获取与复用

优先接收本地原始 transcript 文件；粘贴文本可落盘，但不能假定历史上下文已回收。已完整阅读的主来源不重复转录。将成功获取的 URL、实际文件路径、获取时间、获取方式、内容 SHA-256 及覆盖范围记在同一份 materials.md 来源索引；相同来源后续事实核验优先定位本地证据，缺失或过期时再获取。搜索摘要只用于发现，除非其本身是完整可核验证据。按失败类型选择当前 Harness 可用的抓取能力，避免固定品牌 fallback 链和同类失败重复。

对于已落盘的 URL 来源，可直接使用 `bun run .agents/skills/wechat-article-write/scripts/source-cache.mjs <date-slug> record <url> <material-relative-file> <method> <coverage>`，再次核验前使用同脚本 `find <url>`。索引是检索缓存，不替代 materials.md 的来源与证据记录；只在实际内容哈希、覆盖范围、时效均满足时复用。相同 URL 的不同获取版本用不同材料文件保留。不要记录含密钥的 URL。文件路径相对于 material/，不是仓库根目录。
