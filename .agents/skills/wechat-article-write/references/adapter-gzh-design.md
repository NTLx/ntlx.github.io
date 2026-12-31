# 微信排版：gzh-design

主题选择、文章类型、组件配方、模板骨架、关键词标记、validator、preview 和输出命名以
当前安装的 `gzh-design` Skill 为权威。Main 不替代它排版。Router 从下方唯一 capsule 读取
调用约束并输出；初次调用与每次修复都必须传入完整 capsule。若原地加载 Skill，则先明确采用这些约束。

```text
Mode:
- 直接排版 / 全自动模式，不再提问
- 完整执行当前 gzh-design/SKILL.md，不得简化为普通 Markdown→HTML 转换
- Complete the native validator and matching preview before returning. Native gzh-design ERROR count must be 0. Native WARNING is advisory unless it indicates actual platform breakage.

Input:
- article-wechat-source.md (frozen)
- local imgs/
- Read canonical author name and bio from Parent EXTEND.md; never infer or invent them.

Native output:
- article-wechat-source_排版_<主题中文名>(<theme-id>).html
- matching _预览.html

Project constraints:
- This is presentation-only layout of a frozen source. Override native Chinese punctuation normalization and WARNING-zero requirements for source-derived text.
- Preserve every source-visible literal character: ASCII quotes and apostrophes, full-width and half-width punctuation, proper names, identifiers, URLs, numbers and code.
- Do not convert straight quotes to curly quotes or normalize punctuation in source text. Do not mutate source-visible article text solely to eliminate a WARNING. Content preservation takes precedence over cosmetic warning cleanup. Repair actual platform breakage in markup without rewriting source.
- Preserve substantive H2 order, paragraph/list/code semantics, and every source-visible claim, attribution and introduction; wrappers, split blocks and callouts must not omit or replace source content.
- Preserve image order, section placement and local basenames; img src must use imgs/<basename>, not CDN. 00-infographic-core-summary remains the first body visual. Root cover is for the thumbnail, not body.
- No ordinary <a href>; external links appear as visible plain-text URLs.
- presentation metadata required by the selected gzh theme is allowed and expected (chapter numbers, source-derived English labels and guide/TOC, component labels, END, author signature and fixed CTA). It must introduce no factual body text or placeholders and must never substitute for the article.
- Opening quote card: prefer an existing source introduction; otherwise use an exact, clearly presentation-only pull quote from the frozen source if it improves reading. Do not invent or paraphrase new claims or remove the original passage. If no useful quote exists, omit this decorative card even when the theme skeleton normally requires it. Preserve substantive introduction and all source blocks; native platform ERRORs remain blocking.
```

Parent finalize 发现唯一一对原生 clean/preview，运行 repository-specific structural/integrity
及 design-fidelity Gates；通过后才复制为稳定名 `article-wechat.html` / `article-wechat_预览.html`。
父管线不调用第三方内部脚本，不修饰、不重排、不重写 gzh HTML。原生 validator/preview 仍由
Specialist 实际执行；不能只加载 Skill，不能把父 Gate 当作原生 validator 的替代。

## Owner-local repair

首次 native-validator 或 parent structural/integrity failure：保留当前产物，把完整 capsule 和以下信息
交回同一 `gzh-design`：

- frozen `article-wechat-source.md`；
- current `article-wechat-source_排版_<主题中文名>(<theme-id>).html`；
- matching preview；
- bounded diagnostic（failure class、counts、samples）；必要时按 section 查看原文。

执行最小 content-preserving repair，重跑 native validator、preview、parent finalize。不得轮换 theme、
重做无关 section，或修改 source、draft、visual-draft、image-map、Step 3/4 artifact。上游缺陷返回真正 owner。

修复按**实际进展**放行，而不是按 failure class 次数：parent Gate 会回传当前缺陷集合（`issues`）。至少
解决一个缺陷时（`progress: improved`），即使同一 failure class 再次出现，也允许下一次局部修复，
总修复次数有上限（`MAX_LAYOUT_REPAIRS`）；缺陷集合与上次完全相同（`progress: none`）或一个新缺陷
都没解决却引入回归（`progress: regressed`）时立即 `BLOCKED`。不同 failure class 必须有独立缺陷证据；
不得重命名同一问题以绕过预算。禁止自动整页重建。报告 owner、剩余缺陷集合和已尝试的修复。
这是同一 Skill 重试，不创建新的 Agent context；禁止脚本或手工编辑代替 Skill。

Native validator 失败时，向 controller 报告 `--fail <token> --failure-class native-validator/<content|structure|format|platform|other> --diagnostic <summary>`；不要 complete。仅在 `repair_allowed: true` 时使用 `--repair build.layout`。原生 validator ERROR 为零且 matching preview 已生成后，使用 `--complete <token> --validator-passed`。这是原生结果的显式报告，不是独立调用证明；parent Gate 仍独立验证产物。

Repair priority: source text → missing content → section/image topology → code literals →
platform ERROR → presentation polish → advisory WARNING。例：缺 block 恢复该 block；
image 跨 section 只移动 wrapper；字符或 indentation 漂移只恢复 source literal。

## Read-only content blocks

Build section by section from the frozen blocks below. Reuse native paragraph output where supported.
Apply emphasis around exact source spans, then check that joining the spans preserves every word.
Keep full HTML and validation logs on disk. For corrections return the failing block index or source
lines, the precise difference and artifact path. Revalidate the complete article after local repair.

When a per-article assembly script would otherwise be hand-written, the project adapter can
emit theme-less read-only content blocks for the frozen source:

```bash
bun run .agents/skills/wechat-article-write/scripts/wechat-content-blocks.mjs <date-slug> --json
```

Each block carries a stable `index`, owning `section` (and `substantive_section_index` + `section_role`
aligned with the parity Gate: lead = 0, substantive H2 = 1..N, non-substantive tail such as
参考资料 mapped explicitly), `type` (`heading`/`paragraph`/`list`/`code`/`table`/`quote`/`image`),
legacy `text` (= `markdown_text`), visible `display_text` (syntax-only `> ` blockquote prefixes removed, literal `>` inside prose/code kept),
`rows` for tables (2D array), `urls` (visible URLs), `hard_breaks`, and `lines` (absolute source line
range); code and image blocks also carry `code`/`image`. A standalone list link keeps its title and
visible URL in the same list item with a hard break — do not read that as two lines of prose.
These blocks are content only: the native gzh-design Skill still chooses theme, components, chapters
and visual hierarchy, runs its own validator and preview, and returns the native HTML. The parent
adapter never rewrites the finished output.

## Native paragraph expansion

After choosing the theme, use native_paragraphs_argv with the actual theme id and redirect JSON to the private working directory. Each supported paragraph has native_html from the installed basic component. Join adjacent ordinary paragraphs in source order, keeping all intervening blocks. Use the theme's marked variant only for specific local emphasis. No global keyword list or per-article renderer. Missing native_html means use the native component manually. Apply overflow-wrap:anywhere and word-break:break-word to URL containers including list items. Inspect 375px preview. If native quote warnings conflict with literal fidelity, retain source punctuation and report the warning.

## Up-front theme requirements and mobile preview

The controller emits `parent_theme_requirements` on `build.layout` at initial dispatch AND on repair.
These are derived from the same rules `gzh-fidelity-lib.mjs` uses at finalize: numbered chapter markers
(`01`, `02`) only when the selected theme's mapping requires them, `END` when its skeleton has it,
`本文看点` guide only for themes defining it at `h2_count >= 3`, exact author signature and CTA from
Parent `EXTEND.md`, and keyword underline CSS tokens + minimum count for that theme only. You do not
need to read parent source code to discover these. Prefer the emitted `derive_argv` array after switching
themes (switching is only allowed before a failed repair locks you to one theme) so paths with spaces never
split; if using `derive_command` as a shell string, keep its single-quoted paths intact.

HTML attributes must use ASCII quotes (`style="..."`), while visible text keeps its original punctuation
and straight quotes. `<blockquote>` renders naturally without literal `>` prefixes; tables must preserve
each row's label-to-value correspondence (native table or cards). Main compares all source rows,
including period words and punctuation, against rendered labels, values, ordering and section placement.
REVIEW_REQUIRED lists table locations even if all values appear. Matching values cannot prove correct
binding. Fix swaps or omissions before acknowledging. Verify mobile readability separately.

**WeChat list DOM compatibility**: avoid native `<ul>`/`<ol>`/`<li>` tags in WeChat HTML entirely.
The WeChat rich-text editor rewrites list markup: whitespace between `<li>` tags becomes stray empty
bullet/number items, and block content inside `<li>` (including `<section>` and `<p>`) splits each
item across extra lines. Render list items as `section/flex` paragraph blocks — a marker span (dot or
numbered pill) plus a `<p>` content paragraph — the pattern already verified across previously
published articles. `preflight-layout.mjs` enforces this via `findWechatListIssues` inside
`assertPublishableHtml`.

Before --complete run the native validator, generate its preview and run
`bun run .agents/skills/wechat-article-write/scripts/preflight-layout.mjs <date-slug>`.
Fix reported layout problems together. This parent preflight cannot spend a repair or authorize
delivery. Use the emitted canonical_signature verbatim, including terminal punctuation.
For paragraphs and list items use display_html directly inside native text components. It is escaped once for text nodes and uses <br> for line breaks. Never insert it into attributes. For emphasis select meaningful claims or terms manually in display_text before escaping, never mechanically underline transitions to hit a quota. Check the entire opening quote including its first clause against one contiguous source passage. Preserve literal punctuation and reference URLs. markdown_text retains inline delimiters.
Preserve actual backticks inside literal code. Never print Markdown delimiters as HTML text.

For long links and references use left alignment and allow long inline tokens to wrap. Check quote-card whitespace.
Inspect the 375px overview for distribution and the measured clipping/overflow list first. Inspect affected
areas and detailed figures at readable resolution. Avoid stepping through every viewport by default.

Optional read-only mobile viewport check on the generated native preview (uses Chrome DevTools
`Emulation.setDeviceMetricsOverride` for a true 375/390 CSS px viewport, not the outer window size):

```bash
bun run .agents/skills/wechat-article-write/scripts/wechat-mobile-preview.mjs <preview.html> --out <post-dir>/.review-previews
```

It reports actual content root width, document scrollWidth, non-scrolling overflowing elements (local
scrollable code containers excluded), unloaded images and screenshot paths; open the screenshots to
confirm visual layout. When no Chrome/Chromium is available it returns `mode: "structural-only"` —
report visual page review as NOT performed, never claim a screenshot review happened. Do not rewrite
frozen source to eliminate native WARNINGs.
