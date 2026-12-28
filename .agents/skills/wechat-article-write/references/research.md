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

**路径基准（每次 research.collect 载荷 `material_paths` 也会给出）**：仓库根目录（`project_root`）、文章目录（`post_dir`）、素材目录（`<post_dir>/material`）。
`source-cache.mjs` 收的路径相对 `material/`；`review-image.mjs` 收的路径相对文章目录（如 `material/fig1.png`）；跨工具或传给子进程的一律用绝对路径，不凭直觉猜 CWD。
重复记录相同 URL、文件、摘要、方法和覆盖说明时复用同一条索引。误登记时先 find 核对，再用 `source-cache.mjs <date-slug> forget <url> <id>` 仅移除错误索引。保留源文件和同一 URL 的其他版本。材料改变导致记忆过期时，用 `--repair research.understand` 重新校验和匹配，再核对来源。

**工具与环境**：先查已有素材和已安装工具（`uv run` 管仓库 Python 依赖，一次性工具可用隔离临时环境），不为一次性下载做长期全局安装或全盘文件搜索。批量下载限制并发、设置超时、检查非空文件，只补缺失项；遇到 403 或同类超时，换有依据的替代路线，不把部分成功说成全部完成。可用 `bun run .agents/skills/wechat-article-write/scripts/source-cache.mjs <slug> manifest <results.json>` 汇总 `{expected, succeeded, failed, missing, complete, failures, missing_ids, failed_ids}`：文件路径相对于当前 post 目录，必须实测为磁盘上的非空普通文件才算成功（不能仅凭自报 `bytes`）；`missing`（未下载或声称成功但磁盘不存在）与 `failed`（下载失败或空文件）分开计数。

### 后台任务与同步命令收尾

能在前台同步完成的命令不要转后台。非交互 noisy 命令用 `native-command.mjs [--timeout-ms N] <slug> -- <cmd> ...`（它会等子进程退出或超时终止后才返回，不遗留后台句柄）。
若确实用了宿主原生后台任务（图像生成、长下载）：优先用原生完成回执或控制器自带的有界 `wait-for-artifact.mjs` 等待，**不要**叠加 sleep/ps/ls 轮询，也不要重复派发同一任务。
在以下三个节点前，清点**本次运行创建且归属明确**的后台任务：① 改用替代方案使原任务废弃时；② 跨上下文交接前；③ 文章任务结束前。
只收回已废弃且可安全取消的自有任务（用宿主提供的任务句柄/取消机制，**禁止按进程名批量 kill**，绝不动不属于本次运行的任务）。涉及外部写入或结果未知的任务先核实结果，绝不主动打断后重发；若某宿主不支持取消或结果不可观测，明确记录剩余状态并如实报告「后台唤醒为未知」，不声称能拦截宿主全部通知。

对于已落盘的 URL 来源，可直接使用 `bun run .agents/skills/wechat-article-write/scripts/source-cache.mjs <date-slug> record <url> <material-relative-file> <method> <coverage>`，再次核验前使用同脚本 `find <url>`。索引是检索缓存，不替代 materials.md 的来源与证据记录；只在实际内容哈希、覆盖范围、时效均满足时复用。相同 URL 的不同获取版本用不同材料文件保留。不要记录含密钥的 URL。文件路径相对于 material/，不是仓库根目录。

If a retrieval endpoint times out, pause the batch for that endpoint and try a permitted alternate source before retrying. A single timeout does not establish permanent unavailability.

