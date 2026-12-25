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

When a per-article assembly script would otherwise be hand-written, the project adapter can
emit theme-less read-only content blocks for the frozen source:

```bash
bun run .agents/skills/wechat-article-write/scripts/wechat-content-blocks.mjs <date-slug> --json
```

Each block carries a stable `index`, owning `section`, `type` (`heading`/`paragraph`/`list`/
`code`/`table`/`quote`/`image`), literal `text`, `urls` (visible URLs), `hard_breaks`, and
`lines` (source line range); code and image blocks also carry `code`/`image`. A standalone
list link keeps its title and visible URL in the same list item with a hard break — do not
read that as two lines of prose. These blocks are content only: the native gzh-design
Skill still chooses theme, components, chapters and visual hierarchy, runs its own validator
and preview, and returns the native HTML. The parent adapter never rewrites the finished
output.
