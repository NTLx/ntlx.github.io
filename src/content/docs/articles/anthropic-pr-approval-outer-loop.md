---
$schema: starlight
title: PR 每 45 天翻一倍：Anthropic 把代码审批改成了一套控制回路
description: Anthropic 把代码审批从固定人工关口改成按改动类型与风险生效的策略，再用事故、回滚和 canary 结果构成每天运行的外循环。对照 10 月前作与哈佛研究：这套回路为何有效，又有哪些边界。
date: 2026-12-30
category: ai-coding
tags: ["Code Review", "AI Coding", "AI Agents", "Agent Evaluation"]
primarySourceUrls: ["https://claude.dev/blog/our-prs-doubled-every-45-days/"]
---

Anthropic 在 2026 年 12 月 8 日发布了[《Our PRs doubled every 45 days. Here's how code review kept up.》](https://claude.dev/blog/our-prs-doubled-every-45-days/)。标题里的数字很直接：Claude Code 与 Claude 应用的 PR 大约每 45 天翻一倍。Mohamed Hegazy 给出的数据是：2026 年 6 月到 10 月，Claude Code CLI 与 Claude web、桌面、移动端应用合入的变更量增至 7 倍以上，每千个已合并变更的 revert 数从 4.9 降到 1.6；到 11 月初，96% 的变更以至多一人参与的方式合入，约三分之一在策略允许下完全没有人工评审。

如果只看这组数字，很容易读成“AI 代码评审已经足够可靠，人可以从合并闸门退场了”。同一篇文章里，作者自己的总结却是：只加一个 AI reviewer 并不够——“If a person still has to approve every change, people are still the limit.”

把原文与它引用的[哈佛研究](https://fion.ac/jellyfish.pdf)并排看，矛盾更明显。哈佛大学 Fiona Chen 与 James Stratton 的论文覆盖 655 家公司、720,542 名员工和 4.45 亿条工作事件。论文发现，引入 AI coding agents 的公司，PR 从提交到合并的时间平均延长 1.99 天，相当于基线均值 3.56 天的 56.1%；截至 2026 年 7 月，79.1% 的公司在代码评审流程中使用过 AI 工具，但 AI 生成的评论只占全部 review comments 的 23.3%，只有 10.8% 的 PR 收到过至少一条 AI 生成评论。

同样的 AI，为什么在哈佛的样本里评审被拉长，在 Anthropic 这里合入量却涨到 7 倍？这篇续作给出的答案不在“评审模型更准”上。Anthropic 做了两件事，方向更接近控制工程：把“谁必须批准这个变更”从一条固定规则改成可调的风险策略；再在合入之后搭一个每天运行的外循环，用事故、回滚、fix-forward 和 canary 阻塞等结果校准下一轮策略。让这套系统敢放宽的，是持续测量后果的能力。

我此前在[《PR 的最后一次推送，谁来复核？》](https://ntlx.github.io/articles/claude-ship-pr-steward)里写过 Claude Ship 的审批交接：评审者看过的是上一版代码，最后一次 Agent 推送凭什么也能合并。那篇讨论的是一次批准覆盖到哪个版本；这篇续作把镜头拉远，讨论审批规则本身怎样设定、怎样随结果更新。另一篇写 [Greptile 访谈与自动合并信任](https://ntlx.github.io/articles/greptile-code-review-validation-trust) 时，重点放在第三方 validator 的可信度和按爆炸半径分层授权；Anthropic 的新文章补上的，是分层之后“凭什么相信可以继续放宽”的运行样本。

![文章核心信息图：Anthropic 代码审批的内外循环与边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-prs-doubled-every-45-days-img-00-infographic-core-summary.png)

## 瓶颈在审批关口，不在审查环节

哈佛论文最有意思的地方，是把“AI 写得多”和“最终产出多”拆开了。AI assistants 带来 20.9% 的 PR 增幅，AI agents 则为 35.7%；但 AI agents 同时把评审流程拉长 56.1%，其中等待进入评审的 backlog 时间增加 59.9%（1.67 天），主动评审时间增加 58.5%（2.33 天）。AI assistants 对评审时长则没有显著影响。

另一半数据更值得产品负责人注意：AI agents 带来的新增 PR 中，只有约 62.7% 最终被合并，低于基线的 86.1%。PR 开得更多，不等于更多改动进入主干；论文还显示，AI agents 对 Jira issues 与 epics 的解决量分别提高 13.7% 与 18.0%（issues 一项处于边界显著），AI assistants 则为 −1.5% 与 +3.4%，都远小于代码产出的增幅。代码写作之后的评审与交付环节，仍在限制这些代码产出转化为最终产出。

Anthropic 把这层关系说得很直白：只加 AI reviewer 不够；只要每个变更还需要人批准，人就是瓶颈。哈佛的数据从另一侧印证了这一点：公司层面的“采用率”已经很高，落到每个 PR 上的自动化程度却低得多。占着关键路径的并不是 AI 有没有发现 bug；卡住吞吐的是审批表上“必须有几个人签字”那一栏。

![原文图 A：每周已合并变更数从 3,099 增至 38,876（23 周增长超过 12 倍）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-prs-doubled-every-45-days-img-01-infographic-weekly-merged.png)

## 从“敏感文件”到“改动类型和意图”

Anthropic 在 10 月的前作里已经给出一套按风险分层的审批表：低风险变更在自动评审与安全检查全绿后无需人工，中等风险一人，高风险两人；只有可信名单上的作者能走轻量路径，其他人的变更需要第二个人批准，agent 的批准也不能充当人的批准。但前作同时规定，一个批准只覆盖一个具体 commit；任何系统无法担保的新 commit 都要重新批准。

到了 12 月这篇，审批已经被产品化为 Claude Approvals：一个确定性系统，对每次变更运行一组检查，并决定谁应当批准——批准者可以是人、code review，或者其他信号。关键变化有两处。

一处是审批粒度。它不再停留在“这个文件敏感”这种整文件规则，而是描述“允许对这个文件做哪类改动”；classifiers 检测具体改动，审批策略叠加在上面。另一处是重新批准的条件。早期常见的问题是同一个 PR 要走多轮评审，一个人得反复批准同一个 PR；Claude Approvals 现在判断 PR 的 intent 或 shape 是否变化到需要重新批准，而不是每次 push 都要求人再点一次。配合“批准 + 留评论”的用法，审批者可以批准一次并说明要改什么，只要后续改动停留在评论范围内、不扩大风险或范围，就可以相信它会安全合入，不必再回来看一次。

这和前作形成了一次明确的演化。10 月时，一个批准只覆盖一个具体 commit；新的做法并没有放弃安全，只是把“是否需要重批”的判断从“有 push 就重批”改成“看意图和形状有没有变”。代价是，这个判断本身交给了 classifier；它比人工逐行看 diff 更省注意力，但也把信任从“人看过这一版”转移到了“系统能判断这一版是否还是同一件事”。原文没有给出这个 classifier 的误判率，这是后文要谈的边界。

风险分层也保留了下来。低风险变更在信号全绿时由一位人类在环批准——通常就是最开始让 Claude 做这个改动的人；其余部分仍要求两人在环。计费、用户数据处理、安全、登录、凭证管理，以及某些合规路径，仍然需要人。Anthropic 说，绝大多数变更并不触及这些部分，因此他们把精力放在其余部分，试图在不提高 incident rate 的前提下压低人工评审时间。

这里有一个比审批策略本身更有意思的副产品：当他们无法判断一个改动是否安全时，会回去检查系统设计。原文举了 Claude Code CLI 启动路径的例子：启动阶段在 auto-update 生效前崩溃，恢复成本远高于运行中出 bug；但把大多数组件放进启动路径，任何异常都可能演变成启动崩溃。于是他们收窄启动路径，只保留启动应用所必需的最小部件，把异常处理放回常规路径。审批分类器暴露出的“这个改动为什么风险更高”，最后变成了架构问题。

政策也不是一刀切。跨产品通用的风险分类方式行不通——CLI、桌面应用、API、后端服务的风险结构不同，统一规则要么太严要么太松。Claude Approvals 现在是默认策略加上项目与团队覆盖，支持按 folder、product、整个组织定义策略，也支持嵌套 policy 文件；团队还写过 Risk、Architecture、Decisions、Break glass 等自定义 classifiers，安全团队则用策略变体把大量漏洞修复更快地合入。审批系统因此不只是“放行开关”，也成了团队表达自身风险模型的接口。

审批通过也不等于能合入。PR Steward 目前是 beta，负责处理 merge conflict 与失败测试，设计上不自行批准或合并任何变更。它和 Code Review、Claude Approvals 一起构成 Claude Ship。

## 先让 green 有意义：用结果定义评测

要放宽审批，先得回答“green 到底意味着什么”。Anthropic 最初也试过用 code review comments 做评估数据，但很快放弃了：评论主观、前后不一致，也不穷尽，很难在其上建立可靠的 eval。他们改看 outcomes——有用户影响的结果，因为这类结果通常有单一的事实来源。

他们回溯了过去 12 个月的全部活动，收集五类数据：

- **Incidents**：所有影响用户的事故，并追溯到引发它的变更；
- **Public issues**：GitHub 上 trending 或收到多人反应的 issue；
- **Reverts**：全部回滚；
- **Fix-forwards**：修复自己引入的回归的变更；
- **App-specific signals**：Claude Code CLI 的 canary release，每次未能 promote 到 stable 都记一个数据点，并追踪阻塞它的变更。

这五类数据其实是在给“坏结果”下定义。它们不是评审者的主观判断，而是生产中已经发生、可以归因到具体变更的事件。有了这组 eval，他们用它优化 Code Review，并同时用其他公开数据集与行业 benchmark 测试。到 9 月底，Code Review 在他们自己的 eval 中捕获了接近 80% 的真实 incidents。这个数字需要带着边界读：它是内部 eval 中“真实 incidents”的召回率，不是对所有 bug 的召回率，也不是精确率；原文没有给出误报率或按风险等级的分层表现。

评审模型和流程也做了双向调整。一方面，他们把编码标准写得更清楚，让 Claude 第一次就做对；另一方面，让 reviewer 少说、说得更有用：默认跳过 drafts，按模式而不是每个实例给反馈，聚焦重要问题而不是 nits 或 pre-existing issues，后续轮次只关注新变更，不重开已关闭的 findings。结果反映在两条曲线上：每个 merged PR 的评审轮次 95 分位从 11 升到 8 月 24 日当周的 16，9 月下旬起回落到 6 到 8，最后为 7；从开 PR 到 merge 的中位时长在 8 月约为 9 到 14 小时，9 月下旬起约为 5 到 7 小时，最后为 5.7 小时。

![原文图 B：合并 PR 的评审轮次 95 分位与中位落地时长](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-prs-doubled-every-45-days-img-02-infographic-review-rounds.png)

这些数字说明评审的摩擦确实下降了，但不能归因于“模型变强”这一个变量：编码标准的改写、reviewer 行为的产品化调整、draft 跳过、模式级反馈同时发生。原文把 reviewer 的改动称为 part of the product，这个说法很准确——降低轮次既靠模型，也靠产品设计。

## 外循环：每天回答一次“还能不能继续放宽”

如果只有一次性的历史数据调参，这套系统仍然只是一次风险决策：用过去的 PR 训练分类器，在留出集上验证，然后上线。Anthropic 多做的，是在合入之后加了一个每天运行的外循环。

原文的流程图把两件事分得很清楚。内环针对每一次变更：Claude 写出变更（由人提出需求）→ 经过 signals and policy（code review、security scan、risk classifiers）→ 以两人、一人或零人合入。外环每天运行：先看 outcomes（incidents、bugs、reverts、reliability、blocked canaries），再对照 eval baselines 跑评测；基线没达标就说明有问题要查，然后更新 classifiers，让下一个类似的变更得到更合适的评审要求。两条环连起来，才构成一个会从结果里学习的审批系统。

![原文图 D：内环（每次变更）与外环（每天运行）的审批流程](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-prs-doubled-every-45-days-img-03-framework-outer-loop.png)

结果确实在改善。每 1,000 个已合并变更的 revert 数从 6 月的 4.9 降到 10 月的 1.6；同一时期每月合并数从 13,362 涨到 100,788。原文用一句加粗的总结说：6 月到 10 月，revert 率下降约三分之二，同时合入的变更量增长 7 倍以上。过去三个月，Claude chat API 的可用性从 99.76% 升到 99.988%，Claude Code API 从 99.82% 升到 99.985%；原文说这背后有很多团队的工作，但强调 landing more changes did not get in the way of that work。开发者体验也有变化：claude.ai web 的中位等待批准时间从约三个月前的 5 小时降到 11 月初的 2 小时，合入到生产从 11 小时降到 4 小时，首次推送到生产从 21 小时降到 8 小时。原文随即补充，Approvals 只是其中一部分，持续部署与更快、更可靠的评审也在起作用。

这里需要把“率”和“量”分开看。按图 E 的月合并数与每千变更 revert 率粗算，6 月约 65 次 revert，10 月约 161 次，绝对次数约为 2.5 倍。这是我从原文数据推导出来的估算，不是 Anthropic 报告的指标；它不推翻“单位变更更安全”的结论，但提醒我们：按 6 月与 10 月的月合并数计算，合入总量涨到约 7.5 倍；即使返工率降了三分之二，落到生产里的返工事件总数仍可能更多。对用户来说，感受到的是总次数还是单位风险，取决于规模；原文没有报告绝对 revert 数，也没有报告 fix-forwards 的趋势。而 fix-forwards 本身被收进 eval 数据，却没有计入图 E 的 revert 率——它定义为“修复自己引入的回归的变更”，按理也属于用户可见的坏结果。这个缺口让“回滚率下降”比“回归总数下降”更容易成立。

![原文图 E：每 1,000 个已合并变更的 revert 数从 4.9 降至 1.6](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-prs-doubled-every-45-days-img-04-infographic-reverts.png)

外循环解决的核心问题，是让“放宽审批”持续可证伪。10 月的前作还写着，他们当时没有能在指标变化时收紧审批的 circuit breakers，工程师希望在更多零人工合入前具备；12 月这篇里，他们已经有了基于目标指标的 monitor，以及每天检查基线的外循环。不过从原文措辞看，它更像“指标失控时报警、然后人去查问题并更新分类器”，而不是一个自动收紧审批的断路器；原文没有说报警后策略会自动变严。这个差别很小，却区分了两种东西：自动化控制，还是把人放进回路里的学习机制。

外循环还有一个不那么技术的作用：建立信任。原文写道，即使已经允许零人工审批，仍有人主动请求 code review，甚至扣住自己的变更直到有人看过。工具只能打开政策开关，剩下的信任要靠团队和时间积累。一个每天展示结果、能被结果推翻的系统，解决的正是“为什么这次可以不用人看”这个信任问题。

## 数据之外的边界

这篇文章最有说服力的地方是它给出了具体数字；最需要小心的地方，也正好在这些数字的口径里。

最容易被误读的是 96% 这个数字，它不等于“96% 得到了独立评审”。图 C 的周度占比从 6 月 29 日当周的 61.9% 升到 11 月 2 日当周的 95.9%，但图注写明，“one human or fewer”统计的是人类作者加上批准最终 commit 的人；正文也说，这一位通常就是最初指示 Claude 做这个变动的人。这意味着多数变更仍然是“发起人看过一眼”，而不是“第二个人独立检查过”。完全零人工的比例是“约三分之一”，并且限定在 policy allows 的范围内；计费、用户数据、安全、登录、凭证、合规路径仍然要人。把它理解成“Anthropic 已经让多数代码无人评审”会读错。

![原文图 C：≤1 人参与的已合并 PR 占比升至 95.9%，以及每日合并 PR 数](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-prs-doubled-every-45-days-img-05-infographic-human-share.png)

数据和归因的范围也比标题看起来窄。来源是 Anthropic 内部的 web/desktop、mobile 与 CLI 仓库，时间是 2026 年 6 月到 11 月初；图 A 省略了数据不完整的 7 月 27 日当周，图 B、C 对该周做了插值；CLI 在 11 月 4 日才并入 web 与 desktop 仓；图 C 结束于变更开始迁往另一个代码托管平台之前，因为 Approvals 不在那里运行。这是一组自报的内部时间序列，没有对照组；同期还在推进持续部署、更快的评审、安全扫描、feature flags、canary、merge queue 和快速回滚。原文自己也说，Approvals 只是其中一部分，可用性提升有很多团队的贡献。把这些变化全部归因于“AI 审批”，会高估单点工具的作用。

质量的定义同样偏窄。文中提到 quality、reliability、user satisfaction，但展示的指标主要是 revert 率、incident、可用性、blocked canaries 与延迟；长期的可维护性、安全债、用户满意度和新人理解代码库的成本，没有对应的量化。10 月前作曾专门讨论过评审的第二个职能——共享上下文与学习代码库，提到可以让 Claude 为某一块代码写 explainer。本文没有回答：当人不再逐行读 diff，团队怎样保持对系统的共同理解？这可能比 revert 率更难测量，但不会因为没进图就不存在。

更隐蔽的一层是，分类器本身仍是判断。第一次多向量决策树实验在 recall 上没问题，却因为 precision 太差被搁置——太多安全变更被标成问题。后来换成更简单的“描述系统 + 让模型判断”；它在历史数据上调参并留出 held-out 集，上线前可以在过去一年的 PR 上回放。但“意图或形状是否变化到需要重批”“这个改动是否需要额外人工输入”都是模型判断，不是确定性检查。原文没有给出这些判断的误报或漏报率，也没有展示分布漂移或对抗性改动下的表现。外循环能弥补一部分，但前提是坏结果被测量到。

还有一层限制来自产品状态。截至 2026 年 12 月 30 日的官方文档，Claude Ship 以 beta 形式面向 Team 与 Enterprise 计划提供；Claude Approvals 与 PR Steward 都是 public beta；Approvals 与 PR Steward 在 Zero Data Retention、HIPAA 配置或客户管理密钥（CMEK）下不可用；它们建立在 GitHub 工作流之上。对很多组织来说，这不是今天就能打开的开关。即便在 Anthropic，高风险与合规路径也仍然保留人工。另外，Code Review 已在 Team 与 Enterprise 计划的 GitHub 仓库可用；前作发布时它已 generally available。

## 先建后果测量，再谈零人工

那么，这套做法对普通团队有什么用？我觉得最值得学的是顺序：先定义后果，再建立基线，然后才谈放宽审批。Anthropic 先有了 incidents、reverts、fix-forwards、blocked canaries 这些结果数据，才敢让 classifiers 判断“不需要额外人工”；先有了每天跑基线的外循环，才敢把低风险路径放到一人甚至零人。不少团队容易反着来：先引入 AI reviewer，发现评论很多、PR 还是堆着，再考虑要不要取消人工审批。顺序反了，AI reviewer 只是在原来的审批关口前又加了一层噪声。

如果要在自己的团队里试，我会把第一步放在“能不能说清楚什么算坏结果、在哪里被记录、谁每天看它的变化”。哪怕一开始只有 revert 率、线上事故和阻塞的发布，也比没有基线强；先让新策略在 observe 模式下跑一段时间，记录它和人工判断的分歧，再从小范围、低风险、可快速回滚的变更开始放宽。高风险路径、数据与凭证、计费与合规仍然留给人；审批策略的粒度最好能表达“这类改动”而不是“这个文件”，否则最后只能回到一刀切。Claude Approvals 文档里的 observe mode 也是同样的思路：先让检查报告“按策略会怎么判”，再决定是否把它设为合并条件。

Anthropic 自己的总结也接近这个意思：他们不指望系统里的任何单一部件包打一切，也不指望它“直接就能工作”；每个部件都用 evals 和历史数据建立信心，再加上 guard，确保整体朝正确方向移动。代码评审只是最先被改造的场景，外循环的思路可以迁移到任何“AI 做决定、人保留签字权”的流程。前提是，结果足够可见、足够可归因，而且组织愿意根据结果收紧自己刚放开的规则。

95.9% 的周度占比和约三分之一的零人工比例，读起来像是结果；但让这个结果站得住的是每天重跑一次的结果基线。前者说明现在走到了哪，后者才是它可被检验、也可被推翻的原因。

## 参考资料

- Mohamed Hegazy，[Our PRs doubled every 45 days. Here's how code review kept up.](https://claude.dev/blog/our-prs-doubled-every-45-days/)，claude.dev Blog，2026-12-08
- Addy Osmani、Morgan Westlee Lunt、Qing Wang，[How the Claude Code team does code review](https://claude.dev/blog/solving-code-review-at-anthropic/)，claude.dev Blog，2026-10-15
- Fiona Chen、James Stratton，[Artificial Intelligence in the Firm: Bottlenecks in Software Production](https://fion.ac/jellyfish.pdf)，Harvard University Job Market Paper（当前版本 2026-12-16）
- Anthropic，[Claude Ship 产品页](https://claude.com/product/claude-ship) · [Claude Ship 文档](https://code.claude.com/docs/en/claude-ship) · [Claude Approvals 文档](https://code.claude.com/docs/en/approvals) · [PR Steward 文档](https://code.claude.com/docs/en/pr-steward) · [Code Review 产品页](https://claude.com/product/code-review) · [Claude Security 文档](https://code.claude.com/docs/en/claude-security)
- 本站旧文：[PR 的最后一次推送，谁来复核？](https://ntlx.github.io/articles/claude-ship-pr-steward) · [客户敢让 AI 合并代码，造工具的人却不敢开按钮：Greptile 与自动合并的信任账本](https://ntlx.github.io/articles/greptile-code-review-validation-trust)
