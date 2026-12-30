---
$schema: starlight
title: 给模型打的补丁，会过期
description: 读 Anthropic《Unhobbling agent harnesses》并核对一手资料：harness 为旧模型缺口打的补丁会随能力变化过期，变成成本、行为误导与能力上限；该删什么、留什么，如何用自己的 eval 判断。
date: 2026-12-30
category: ai-agents
tags: ["AI Agents", "Harness", "Context Engineering", "Prompt Engineering"]
primarySourceUrls: ["https://claude.dev/blog/unhobbling-agent-harnesses/"]
---

同一条 harness，去年还刚好，今年可能已经太紧。

Anthropic 的 Lance Martin 在 2026 年 12 月 8 日发布的[《Unhobbling agent harnesses》](https://claude.dev/blog/unhobbling-agent-harnesses/)里画了一张概念曲线（Figure 1）：新模型的性能峰值更高，位置也更靠左——它需要更少的结构；同一条为旧模型调好的 harness 落到新模型的曲线上，已经滑进了 “over-constraining” 的下降段。开篇第一句是：harness 要在“添加结构”和“不挡 Claude 的路”之间平衡。

这句话值得抄下来，是因为我们过去几年做的大部分 harness 工程，几乎都在做前一件事。模型不会检查自己的结果，就在提示词里加一句“double-check your work”；模型做长任务容易散，就把流程切成阶段、在中间加评审；模型不会在工具调用之间推理，就给它一个专门的 think tool；模型不擅长协调团队，就预先划分角色、强制委派。每一块结构背后，都对应着一个真实的失败。

问题在于，失败本身也在变。模型升级后，昨天还在兜底的补丁可能变成今天的额外开销。我把这篇文章读成一个“过期”问题，而不是“大小”问题：你的 CLAUDE.md 有多长不是重点，重点在于里面每一条规则当初防的那个失败，今天还会不会发生。如果把 harness 理解为包裹在模型外面的提示、工具、流程与约束——我此前在[《你不是模型，你就是 Harness》](https://ntlx.github.io/articles/agent-harness-glossary)里整理过这层关系——那么这篇文章讨论的就是：这层外壳本身会老化。

![给模型打的补丁，会过期——harness 结构核验与三类税总览](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-00-infographic-core-summary.png)

## 每条结构都是对模型缺口的押注

原文没有直接给出“假设”这个词，但 Anthropic 另一篇[长时程 harness 设计复盘](https://www.anthropic.com/engineering/harness-design-long-running-apps)把它说得很直白：

> every component in a harness encodes an assumption about what the model can't do on its own, and those assumptions are worth stress testing, both because they may be incorrect, and because they can quickly go stale as models improve.

每个组件都在编码一个假设：模型自己做不到什么。这些假设可能一开始就错，也可能随着模型进步迅速过期。把这句话放在文章开头，后面那些反模式就都说得通了：加规则本身没错，问题在于很多规则所依据的模型缺口已经不存在了。

![原文 Figure 1：performance 与 harness structure 的概念曲线——新模型峰值更高、所需结构更少；同一条旧 harness 在新模型上已变成 over-constraining](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-01-infographic-goldilocks-curve.png)

过期结构收的税不止一种。我把它分成三类：账单税，是额外调用、额外评审换不来性能；选择空间税，是固定流程、窄工具和固定角色把模型本来能做的更好决定提前锁死；行为税，是资源信号反过来教模型提前收工或误判约束。原文的三个反模式章节大致对应这三类。下面按这个顺序看，能更清楚哪些该拆、哪些其实不能拆。

## 账单税：验证仪式和全程评审，为什么越查越贵

最早的验证仪式有它的理由：早先的 Claude 模型会不检查就宣告完成，于是 harness 加入了 “double-check your work” 这类指令。从 Opus 5 开始，模型会不被告知就自己检查工作，官方文档于是反过来建议移除这些验证仪式；Opus 5 的提示指南直接写明，显式验证指令会造成 over-verification，删除后能减少浪费的 token，质量不下降。

原文先给了两个成本数据，都在同一个 toy support-desk benchmark 上。给 Opus 5.5 注入“退款或升级后再查一次订单”的验证仪式，每张 ticket 的平均成本增加约 23%（1.59¢ → 1.95¢），没有性能收益，平均跨 44 张 ticket。给每个 tool call 都配一个 reviewer model，每张 ticket 的平均成本增加约 89%（1.81¢ → 3.42¢），准确率也没有提升。推理脚手架的历史更早：内置 thinking 出现前，Claude 只能在可见输出里推理；Claude 4 开始有 interleaved thinking，能在工具调用之间原生推理，专门的 think tool 在多数情况下不再必要；到 Opus 5.5，要求模型把推理写出来的指令甚至可能导致请求被拒。

![原文 Figure 2：验证仪式（Double-check 后再查一次订单）流程与成本对比——1.59¢ → 1.95¢（+23%），无性能收益（toy support-desk benchmark，44 张 tickets）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-02-infographic-verification-ritual.png)

![原文 Figure 3：每次 tool call 都配 reviewer model 的流程与成本对比——1.81¢ → 3.42¢（+89%），准确率无提升](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-03-infographic-reviewer-every-call.png)

这里最容易被误读成“验证不重要了”。原文恰恰在 guidance 里保留了验证的底线：对 finished work 按清晰的完成标准跑检查；把具体的验证失败送回 Claude，并限制重试。它删的是“叫模型再检查一遍”的仪式，不是检查本身。这个区别很重要，因为前者只是给模型加压力，后者才是外部系统能验证的结果。

原文里的 game maker 例子也说明了这种收回：Opus 4.5 时，他们在每个 build stage 后加一个 evaluator agent；到 Opus 4.6，evaluator 从中间阶段移到了最终应用的一次完成检查，现在可以由 Claude Code 的 `/goal` 或 Claude Managed Agents 的 dynamic workflows（beta）来承担。我此前在[《PR 每 45 天翻一倍》](https://ntlx.github.io/articles/anthropic-pr-approval-outer-loop)里写过代码评审从人工关口转向按结果运行的外循环；这里的动作很像：把逐工具的中途评审收回到最终结果的检查，用明确的完成标准判断，而不是每一步都再请一个评审员。

但 `/goal` 也有它的边界：它的 evaluator 依据会话里 Claude 已经展示的内容判断，不独立运行命令，也不读文件，所以完成条件必须写成 Claude 自己的输出可以证明的东西。它不能替代真正的“跑检查”，只能和检查配合。这一条如果忽略，很容易把“最终检查”也做成另一种仪式。

## 选择空间税：别替模型决定它怎么解题

原文第二部分的共同点是：结构不只是告诉模型做什么，还在规定它怎么做。原文说得很克制：“Structure can prescribe how Claude solves a problem, but now Claude can often find a better solution on its own.”

![原文 Figure 4：harness 要求固定五步按序执行，而 Claude 自己走的路径更短（定性示意）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-04-infographic-fixed-steps.png)

最直接的证据是 Claude Code 自己。对 Opus 5 和 Fable 5 这类模型，Claude Code 移除了超过 80% 的 system prompt，包括许多固定规则，coding evaluations 没有可测损失。判断从 prompt 移回了 Claude。旧的 system prompt 让 Claude 默认避免注释；规则是预先写死的，遇到一个 docstring 写得很详细的代码库就可能是错的。新 prompt 换成一句话：匹配周边代码的 “comment density, naming, and idiom”，让 Claude 根据代码库上下文决定。

这条替换的思路，比“删了 80%”本身更有用：它把决定权从写提示词的人手里，移到了运行时能看见代码库的模型手里。写提示词的人在事前看不到具体仓库，模型在运行时看得到。只要这个决定依赖现场上下文，提前规定它就容易出错；模型越强，这个差距越明显。

FLT 的形式化是另一个例子。第一次形式化时，agent 在早期多次丢失项目状态，他们加入 Prove2Me 来组织 agent 的分工与追踪，一个能力与 Fable 5.1 大致相当的内部研究模型完成了证明。后来一轮，他们把 Prove2Me 去掉，只给通用工具：git 和一个 SQL database，由早期的 Fable 5.2 自己决定怎么协调团队；从早先证明的部分出发，团队完成得更快，output tokens 用了前一轮的三分之一。Figure 5 记录的 30 小时运行里，1,000 个 agent 一共产生 36,612 次写入与 311,734 次读取，最忙的 Notes 表有 20,625 次写入与 177,177 次读取。

![原文 Figure 5：FLT 30 小时运行——1,000 agents，36,612 writes / 311,734 reads；Database: no instructions](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-05-infographic-flt-database.png)

窄工具是同一逻辑的另一面：它对较弱的模型有帮助，因为某个动作更容易被找到和使用；但 “a narrow tool can become a ceiling”，因为作者提前决定了它能做什么。FLT 没有给 agent 一个 messaging tool，而是给了共享 SQL 数据库；Claude 自己建了 announcements、assignments、notes、subtasks、finished work 等表。站内此前在[《消息板省得掉中转，省不掉隔离和验收》](https://ntlx.github.io/articles/agent-swarms-shared-board)里讨论过共享消息板为什么省掉中转却省不掉隔离；Anthropic 这里又往前推了一步：连消息板都可以不预先设计，把“怎么协作”留给模型自己长出来。

子代理也一样。强制把 fact-finding 交给 specialist，而不是只把 specialist 设为可用，会让每张 ticket 的平均成本增加约 55%（1.63¢ → 2.52¢）：specialist 跑自己的 lookup，Claude 往往又自己查一遍同一张订单。原文提到，在多个企业部署中，单 agent 用 skills 管理 context 常常胜过预定义的专家子代理团队；Anthropic 另一篇[官方应用文章](https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop)则给了一个客户案例：multi-agent harness 对比 single agent loop，后者运行时间约快 2 倍；从 Opus 4.5 开始，模型能在单个 loop 里管理远超多数团队预期的工作。那篇文章还给了一个经验阈值：system prompt 里的工具定义超过 30–50 个后，tool choice tends to degrade。

![原文 Figure 6：强制委派 specialist 的流程与成本对比——1.63¢ → 2.52¢（+55%）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-06-infographic-must-delegate.png)

这部分 guidance 的落点不是“全部放开”，而是划出几类不该动的东西：给 Claude 目标、目标背后的原因和完成标准；除非顺序或完整性确实重要，不要规定步骤；保留用于强制边界或测试证明有用的窄工具；告诉 Claude 什么时候值得委派，而不是强制委派；让 Claude 按每部分需要的 context 分工，避免照着组织架构图设固定角色。换句话说，拿走的是“怎么做”的处方，留下的是目标、边界和反馈。

## 行为税：预算和时间，也是给模型看的提示词

这一节最容易被略读过去，但对搭 harness 的人最值得单独拎出来。原文说得很短：Claude 常受益于知道“有多少时间、能花多少、该多努力”，而 harness 可能把这些信号藏起来或扭曲。Figure 7 画了三条路：隐藏限制会让工作被截断；可见但过小的限制会让 Claude 提前收尾；可见且与工作量匹配的限制，才能让工作完成。

![原文 Figure 7：资源信号的三种路径——隐藏限制被截断；可见但过小提前收尾；可见且匹配工作量则完成](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-07-infographic-resource-signals.png)

最反直觉的证据是 6,000-token 的预算实验。原文给 Claude 一个 6,000-token 的预算跑每班 12 张 tickets，并把倒计时展示给它。没有任何机制强制执行这个限制，但倒计时快用完时，Claude 停下来，写下没人接手的 hand-off notes。最后五张 tickets 的解决率只有 41%（37/90），而同样显示倒计时、预算 40,000 tokens 的那组是 100%（90/90）；这个数字跨 18 个班次、每班末五张 tickets。harness 没有设置硬上限，模型却把可见的倒计时当成了真实的边界，亲手制造了一次失败。

![原文 Figure 8：6,000-token 倒计时流程与晚班解决率对比——41%（37/90）vs 100%（90/90）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-08-infographic-token-budget.png)

官方文档把这类机制做成了产品参数。`task_budget` 让模型收到一个持续更新的 token 倒计时；倒计时只对模型可见；它是 “a soft hint, not a hard cap”，输出 token 的硬上限仍是 `max_tokens`。文档还专门警告：预算明显不够时，模型会产生“拒绝式行为”：直接拒绝任务、激进缩小范围，或者提前停在半成品；如果设置预算后出现意外拒绝或早停，应该先提高预算，而不是继续排查其他参数。`task_budget.total` 的最小接受值是 20,000 tokens，更小的值返回 400 错误。

这说明预算有两副面孔：系统的硬上限负责计费与安全兜底，模型看见的倒计时则是一条关于“这项工作值不值得做完”的行为信号。把它调得过小，省下的可能不是 token，而是完成率。

时间信号是同一件事。harness 可以加 timeout，却不给模型看已用时间与上限，模型就可能开始一件来不及做完的工作，或者明明还有时间却提前停止。Opus 5.5 对 elapsed time 高度敏感；如果 harness 在每条消息末尾附上一句类似 `elapsed 340s / 1200s` 的时间信息，模型能据此安排进度，在多代理场景里也能让更多子代理并行工作、更早完成。

模型默认行为的变化也属于同一类风险。thinking 在 Opus 4.8 及更早的 Opus 模型上默认关闭，在 Opus 5.5 上始终开启。一个为“thinking 关闭”时代写的 harness，可能还保留着让模型把推理写出来的指令；到了 Opus 5.5，这类指令可能导致请求被直接拒绝。这已经不是“多余”，而是会直接把请求弄坏。

最后是 booster。IMPORTANT、MUST、CRITICAL 这类词，原本用来向早期模型施加努力信号；现在 Claude 对 system prompt 更敏感，也有了 `effort` 参数来控制投入。原文在 support-desk benchmark 里试了 “be extra careful on every ticket”：它让模型在退款 ticket 上多查一次客户的退款历史，每张 ticket 的平均成本增加约 11%（1.59¢ → 1.77¢）。`effort` 文档说得很清楚：effort 是行为信号，不是严格的 token 预算。原文 guidance 也建议：如果工作看起来浅，先尝试提高 effort，再考虑加指令。

![原文 Figure 9：“be extra careful” booster 与成本对比——1.59¢ → 1.77¢（+11%）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-09-infographic-booster.png)

所以这一节不是“把预算和时间删了”。它反过来要求 harness 把真实的限制展示给模型，告诉模型是尽快完成还是用足资源；资源限制不要小于任务所需，但硬限制仍然要留作 backstop。对无人值守的运行，还可以给 Claude 一个报告任务或环境问题的工具：缺失文件、凭据失效、工具静默失败，这些报告本身会成为审计证据。

## 怎么判断一条结构该拆还是该留

如果只能从这篇文章里带走一个问题，我会带走 prompt-audit 里的那句 provenance 追问：

> which failure, on which model, did this prevent - and does that failure still reproduce on the target model?

它防的是哪个失败？在哪个模型上？这个失败在目标模型上还会复现吗？问完这三个问题，一条规则的去留才有讨论的基础。文档补了一句更冷的判断：一条没人能说明理由的 prompt 规则，默认就可疑；为已经不再使用的模型加的缓解规则，是推定的删除候选。

围绕这个问题，Anthropic 给了三个进入方式：对 Claude Code 的指令文件（CLAUDE.md、skills）运行 `/doctor prompt-audit`；对基于 Claude Platform 的自定义 harness，在 agent 工作目录运行 `/claude-api prompt-audit` 检查 prompt、工具描述和 skills；再跑 `/claude-api harness-audit` 检查 harness 代码本身。audit 的输出是 report 加 proposed diff，默认不替你改文件；harness-audit 文档还把 “a harness setting is a per-model artifact” 写在首要原则里，每次移除都被当作待测量的假设，而不是结论。它的职责也不是把 harness 做小：文档原话是 “find them all and say how to confirm each - not to make the harness smaller”；没发现问题就该什么都不改，已经适配目标模型的 harness 是合法结果。

原文还给了审计效果的数字：把 8 个反模式（5 个 prompt 加 3 个 harness，逐个单独注入、分别测量）放进 support-desk benchmark，再跑对应 audit，平均把每张 ticket 的成本降了约 23%（2.23¢ → 1.72¢），准确率从 99.1% 升到 99.9%（+0.8 points）。但原文紧接着提醒：这些 patterns 是他们自己种的，只能当作 illustrative。指南一般有用，但不一定适用于每个 harness；要判断对自己的效果，必须在应用建议前后跑自己的 evals，比较 score 和 cost。prompt-audit 文档还把 “每次模型发布、以及 harness 或工具描述变化时” 列为重新审计的触发条件。

![原文 Figure 10：审计前后对比——成本 2.23¢ → 1.72¢（−23%），准确率 99.1% → 99.9%（+0.8 points）；8 个反模式逐个单独注入](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-unhobbling-agent-harnesses-img-10-infographic-audits.png)

这里可以和我之前读过的两篇文章拼在一起看。[《清理仓库说明书的 Agent，删掉了关键规则，还把答案写进了考题》](https://ntlx.github.io/articles/poteto-agent-prose-audit)讨论的是用代码检查加盲测消融判断一条文本规则“现在值不值得留”：删掉它，任务表现会不会掉。这篇文章补的是时间轴：即使一条规则今天通过了消融，模型升级之后，它防的那个失败也可能已经不存在，它就从护栏变成了税。两套问题不一样：消融问“这条文字现在有没有用”，provenance 追问“它当初防的失败还在不在”。[《一条规则的强度，等于它被撤销的难度》](https://ntlx.github.io/articles/agent-charter-four-levers)则提醒另一条轴：规则真正生效靠的是撤销成本。撤销成本高的东西（权限、审批、安全边界、硬限制）不是模型缺口的补丁，不能因为模型变强就拿掉。Unhobbling 针对的是那些可逆的、为旧模型打的补丁。

原文 guidance 里保留的清单，正好标出了哪些不属于“过期补丁”：对 finished work 的检查、具体失败的回传与有限重试、目标与原因、完成标准、需要时规定步骤、强制边界的窄工具、告知何时值得委派的提示、真实的时间与 token 限制、required approvals、hard limits 作为 backstop。删掉的是模型已经自己能做好的部分；留下的，是模型不该替人决定的部分。

## 边界：别把 toy benchmark 当成行业定律

还需要把证据的边界说清楚。上面那些 23%、89%、55%、11%、41% 对 100%，全部来自同一个 toy support-desk benchmark（那组验证仪式实验是 44 张 tickets），反模式也是研究团队自己种进去的。原文自己写明要 treat this as illustrative，指南 “may not apply to every harness”。这些数字能说明方向和量级：过度结构会在没有收益的情况下抬高成本，错误的资源信号会改变模型行为。但它们不能当成可以搬到任何生产 harness 上的系数。

另外，文章讨论的是 Anthropic 自家模型的代际变化，模型代号和时间点必须跟着原文走：文章发布于 2026-12-08，里面写的是 Opus 5、Opus 5.5、Opus 4.8、Fable 5.1、Fable 5.2 这些具体版本；到 2026-12-30 我抓取平台文档时，文档里已经把 Opus 5.5 标为 Legacy，并建议迁移到 Opus 5.6。这恰好是文章论点的现实注脚：模型能力还在移动，harness 的过期速度比很多团队的清理速度快。

我自己还会加两条保留。第一，删规则的前提是团队约定有新的落点。旧 Claude Code 把“默认不写注释”改成“匹配周边代码”，不是简单删掉一句话，而是同时给出了新的判断依据；如果只是把规则删了，团队规范既不在模型里，也不在代码或评审里，就会变成没人负责的空白。第二，原文说 “the space of interesting harness combinations doesn't shrink as models improve. Instead, it moves.” 组合空间在移动，所以 harness 工程不是找到一个最终答案然后守着它，而是持续找到下一个组合；反过来说，也不该把每次模型升级都理解成“全部推倒重来”；那些与模型能力无关的边界，本来就不在这道题里。

回到开头那条曲线。模型升级那天，先别急着给 harness 加东西。把里面的每条结构翻出来，问一句它当年防的是哪个失败；如果答不上来，或者那个失败已经不会再发生，就做一次减法——然后用你自己的 eval 证明这刀没有砍错。

## 参考资料

- [Unhobbling agent harnesses — Lance Martin, claude.dev Blog](https://claude.dev/blog/unhobbling-agent-harnesses/)
- [The new rules of context engineering for Claude 5 generation models](https://claude.dev/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models/)
- [Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [Safely scaling multi-agent teams with Fable 5.2](https://claude.dev/blog/safely-scaling-multi-agent-teams-with-fable-5-2/)
- [Building agents: when to fold subagents into your main agent loop](https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop)
- [Prompting Claude Opus 5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5)
- [Prompting Claude Opus 5.5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5)
- [Task budgets](https://platform.claude.com/docs/en/build-with-claude/task-budgets)
- [Effort](https://platform.claude.com/docs/en/build-with-claude/effort)
- [Claude Code /goal](https://code.claude.com/docs/en/goal)
- [anthropics/skills — claude-api](https://github.com/anthropics/skills/tree/main/skills/claude-api)
- [How the Claude Code team thinks about verification](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)
- 站内相关：[你不是模型，你就是 Harness](https://ntlx.github.io/articles/agent-harness-glossary)、[PR 每 45 天翻一倍](https://ntlx.github.io/articles/anthropic-pr-approval-outer-loop)、[消息板省得掉中转，省不掉隔离和验收](https://ntlx.github.io/articles/agent-swarms-shared-board)、[清理仓库说明书的 Agent，删掉了关键规则，还把答案写进了考题](https://ntlx.github.io/articles/poteto-agent-prose-audit)、[一条规则的强度，等于它被撤销的难度](https://ntlx.github.io/articles/agent-charter-four-levers)
