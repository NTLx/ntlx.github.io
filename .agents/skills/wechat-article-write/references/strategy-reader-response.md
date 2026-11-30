---
name: reader-response
description: 深度读后感，以原始材料为起点形成作者自己的判断和延展思考
applies_when: 用户提供一篇或多篇原始材料，要求写读后感、深度分析或观点文章
---

# reader-response 策略

## Objective Function

从材料出发形成真正属于作者的判断、认知增量和延伸思考。文章不是材料
摘要，也不是把外部分析报告拼接起来；读者应能看见材料如何改变、支持
或限制作者的判断。

本策略只定义编辑目标。Main 直接承担理解、写作和编辑判断；可按主 SKILL.md 调用确有需要的专项能力。

## Step 1：研究材料

读取 URL、文件或用户粘贴的原文，辨认输入范围和来源。必要的背景、人物、
概念、事件、争议和近期信号要通过可验证来源补齐；所有进入正文的事实
保留 URL，无法核实的内容明确标记。输入是视频、论文或其它特殊格式时，
由 Agent 依据当前任务可用能力选择合适的提取/阅读能力，不能假设某个工具永远
可用。

将原始材料、背景核验、观点区分和可复用图片信息写入：

```text
posts/{date-slug}/materials.md
```

必须在材料中单独识别直接定义本文写作对象的 primary source，并写入：

```text
## 原始来源

- url: https://primary.example.com/article
```

`## 背景调研` 只放 supporting evidence。进入 Step 1.5 后，必须先通过 Primary Source
Uniqueness；同一 normalized primary source 已有已发布文章时 STOP，不进入 Understanding，
不因换标题、opening、thesis 或 visual 而创建第二篇文章。

通常应在 `## 背景调研` 补充可追溯证据；缺少背景证据时 Gate 给出 warning，
Main 判断已有材料是否足够，事实缺口仍须补齐。然后运行：

```bash
bun run .agents/skills/wechat-article-write/scripts/step1-collect.mjs <date-slug>
bun run .agents/skills/wechat-article-write/scripts/select-related-articles.mjs <date-slug>
```

若需要近期社区反馈，记录实际覆盖范围、来源和不确定性；不要把调研工具
的报告格式直接变成文章结构。

## Step 1.8：理解与契约

读取 `materials.md`、`blog-memory.md`、用户意图及可用的本地作者背景（`.me`）。
先定义缺口，再选择能补齐缺口的方法；按 material-understanding.md 判断何种写作角度真正值得展开。
生成 `understanding-brief.md`，并运行：

```bash
bun run .agents/skills/wechat-article-write/scripts/validate-understanding.mjs <date-slug>
```

brief 要说明证据、中心判断、边界和写作应用；需要时展开机制与反方。
具体质量要求见 material-understanding.md 和 originality-policy.md，不强制视觉节点或增量条数。

## Step 2：写作

从 brief 的契约出发，而不是从任何 Skill 的默认模板出发。Main 直接写作；按文章所需决定叙述人称与形式。
作者背景应体现在选择的问题、观察细节、解释尺度和判断依据上，不是反复加上“我更关心”。
有用的第一人称应保留，但没有信息的“我读完后”“我认为”不承担原创价值。
正文应：

- 围绕清楚的问题或判断展开，允许材料改变原先的判断，也允许有依据的开放式收束；
- 让事实、事件、动作、数据、真实案例或明确标注的假设承担论证；没有材料支撑的篇幅宁可不写；
- 吸收背景核验与站内记忆，而非堆砌原文摘要；
- 逐条落实原创增量承诺，并明确重要边界；
- 每段提供新的事实、区别、理由、反例或可追溯的后果，沿着读者自然会追问的问题推进；
- 按论证所需设置 H2，不为章节数量、固定起承转合或近期文章的相似骨架强行拆分；
- 写出准确、具体、忠于正文判断的 `summary`（不超过 120 字）和 `## 参考资料`；摘要不必写成金句或反常识口号，结尾按论证需要选择，互动问题可选。

可从一次事件或项目过程写起，也可围绕一笔可复算的账、一个难懂机制、两个相互竞争的解释、
真实实践或未解决的问题组织全文。以上是可能的表达形态，不是策略枚举、模板或轮换任务。
不要把理解简报的小标题直接搬成正文；让材料决定篇幅、段落节奏和结束位置。
不强求金句、行动清单、反转或回扣开头。技术词汇有实际含义就保留。

保存 `draft.md` 并运行 Step 2 Gate：

```bash
bun run .agents/skills/wechat-article-write/scripts/step2-write.mjs <date-slug>
```

Step 4 由视觉 Specialist 分析并将图片集成到 `visual-draft.md`，再运行图片校验；
具体职责见 [image-policy.md](image-policy.md)。

站内相关文章是否适合联动属于 editorial judgement：高相关候选未被引用时 Step 2 只给 warning，
由 Main 在 Understanding 阶段判断是否纳入；不要为了满足数量强行联动。

## Step 3：按实际问题 refine

按主 SKILL.md 先做文章整体编辑，再必须读取并应用 `humanizer-zh`。humanizer 可以零改动，
不得抹掉已有第一人称判断、编造作者经历或把全文套成“去 AI”模板。
完成后运行：

```bash
bun run .agents/skills/wechat-article-write/scripts/step3-polish.mjs <date-slug>
```

## 后续工程阶段

Step 4-6 遵循主 `SKILL.md` 与 `image-policy.md`：由专业视觉 Skills 分析并集成图片，
再构建双轨产物并按博客、微信顺序发布。任何 Gate 失败都回到编排闭环改道，
不跳过验证。
