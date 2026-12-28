---
$schema: starlight
title: 先让仓库能验收，再给 Agent 更多自主
description: Google Antigravity 负责人 Varun Mohan 把 Agent 的可靠性指向反馈回路：测试要快、信号要干净、环境要可隔离。对照访谈与官方文档，工程卫生既是倍增器，也有测试覆盖不到的盲区。
date: 2026-12-28
category: ai-coding
tags: ["AI Coding", "AI Agents", "Harness", "Agent Evaluation"]
primarySourceUrls: ["https://blog.google/innovation-and-ai/technology/developers-tools/google-antigravity-varun-mohan/"]
---

Google 官方博客在 11 月 30 日刊出了一篇对 Varun Mohan 的访谈（[How agents are reshaping software engineering](https://blog.google/innovation-and-ai/technology/developers-tools/google-antigravity-varun-mohan/)）。Varun Mohan 此前是 Windsurf 的联合创始人兼 CEO；2025 年 7 月，Google 以 24 亿美元的许可费与补偿将包括他在内的 Windsurf 团队引入 Google DeepMind（[CNBC 报道](https://www.cnbc.com/2025/07/11/google-windsurf-ceo-varun-mohan-latest-ai-talent-deal-.html)）。访谈标题谈的是自主 agent 如何重塑软件工程，正文里反复出现的是三个 Gemini 4 模型、会在任务中途切换模型的 Orchestrator，以及把多个 agent 放进隔离工作区并行的 `/swarm`。访谈附带的演示视频里，有个更不起眼的细节：在模型菜单里选中 Orchestrator 之后，输入框里的提示词是让 agent 给 `src/signup.js` 的 `createAccount` 加输入校验（拒绝缺失或格式错误的 email，以及长度短于 3 个字符的用户名），最后一句是「Add tests and run npm test.」。

这句不起眼的收尾，几乎串起了整场访谈里最值得拿走的判断：模型能跑多远，很大程度上取决于它每往前一步，能不能以足够低的成本知道这一步对不对。

![全文核心信息图：先让仓库能验收，再给 Agent 更多自主](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/google-antigravity-verification-loops-img-00-infographic-core-summary.png)

## 一句话把产品串起来

访谈里最值得记下来的一句话，出现在被问到「如何为 agent 设计可测试、可迭代的软件」时。Varun Mohan 说：「an agent is only as reliable as the feedback loops you give it to verify its own work.」也就是：agent 只和它拿到的、用于自我验证的反馈回路一样可靠。

![原文首图：Varun Mohan（Google Antigravity 负责人）与 Antigravity 产品界面拼贴](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/google-antigravity-verification-loops-img-01-source-varun-mohan-hero.png)

他把这套反馈回路说得很具体：快速、确定性的测试，干净的编译器与 lint 信号，隔离的测试环境，以及可复用 skills、living specs 这类清晰的仓库上下文。反面的例子同样具体：测试套件要跑 45 分钟，或者本地环境脆弱，agent 就无法有效自我纠正。用他的话说，良好的软件工程卫生是 agent 的巨大乘数（「Good software engineering hygiene turns out to be an enormous multiplier for agents.」）。

回头把访谈前半段的产品介绍放在一起看，Orchestrator、`/swarm` 和 Swarm UI 讲的是三件事，落点却都在同一套验证回路上。

Orchestrator 处理的是单任务内的模型分工：Gemini 4 Neon 是跨大仓的日常主力，Carbon 拿来做最重的推理与验证，Hydrogen 负责带四档思考等级的快速执行。Mohan 批评静态的 model router 在第一轮猜任务难度，然后把整个会话锁进一个模型；长任务里复杂度会中途变化。Orchestrator 的做法是让 Carbon 映射架构、制定计划，把写代码、更新依赖包和跑测试交给 Hydrogen，遇到摩擦再交回 Carbon。能交出去的前提，是任务有明确的验证信号可以交给 Hydrogen 去跑、去对照。

![原文演示视频画面：在 Antigravity 中选择 Orchestrator，输入框结尾为 Add tests and run npm test](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/google-antigravity-verification-loops-img-02-source-orchestrator-prompt.png)

`/swarm` 把验证变成团队里的一个显式角色：在隔离工作区中协调并行 agent，同时配 verifier agent 跑测试、挑战 diff。演示视频里，「Auth v2 & Token Verifier Migration」这个任务在 7 条 board posts、1 分 48 秒内收敛；@worker-1 和 @worker-2 在各自的 git worktree 里迁移 token 校验，@verifier 抓到并验证了 KeyRing.Lookup 竞态条件的修复。演示只是一条样本，不能代表平均表现，但它把验证的位置摆得很清楚：验收不是最后一道关卡，而是并行循环里持续发生的动作。

Swarm UI 的 Board、Members 和 Graph 又是另一层。它来自工程师「不想要不透明黑箱」的反馈：live message board、agent roster、interactive trajectory graph 让人能随时检查并干预任何一个 agent。如果说测试、编译和 lint 是给 agent 的验证界面，那么这套界面是给人的验证界面。自主程度越高，这两层越需要同时存在——前者让 agent 敢往下走，后者让人敢放它走。

![原文演示视频画面：Swarm 侧栏的 Graph 标签与任务收敛摘要](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/google-antigravity-verification-loops-img-03-source-swarm-ui.png)

## 验证回路有多贵，决定 agent 能跑多快

一次自我纠错可以拆成三步：改代码，跑验证，根据信号改下一版。模型再快，只要中间那步要等 45 分钟，整个循环就被拉长到小时级；agent 要么在没验证的情况下继续猜，要么停下来等人。

这也让「工程卫生」的定价变了。过去说测试、lint、隔离环境是给未来的自己留余地，受益者主要是人和 CI。现在这些设施多了一个高频调用者：会反复循环的 agent。要求也随之改变：重点不再只是「有没有测试」，而是测试够不够快、结果够不够确定、环境能不能重放、上下文能不能被读懂。一套只有人能耐心等待的测试，对 agent 来说等于没有。

团队之间会因此拉开距离。测试和构建本来就快的团队，agent 在一次任务里能完成更多轮自我纠错，改进速度会复利；遗留系统要补快速测试、拆环境依赖，则是一笔短期收益归团队、成本压在当下的账。做生物信息流程或企业内部系统时，这种取舍并不陌生：单个步骤能运行，不代表整条链路能被快速验收；一条流水线要等多久才知道结果，往往决定了它能不能真正被自动化反复试错。

## 测试看不到的那一层

访谈自己划出了一条边界。Mohan 说传统 coding benchmark 干净、自包含、无歧义，通常是一个孤立 bug 加一个预写好的测试；真实生产工程面对的是 diff 之外的隐式契约、跨服务依赖、规模化性能权衡，以及判断需求本身是否欠规格。

测试、lint 和编译信号擅长的是显式、局部、可确定判定的东西。上面这四项恰好相反：契约藏在未改动的地方，依赖跨着服务，性能要放进真实负载里看，需求欠规格时甚至没有「正确答案」可以测。由此可以推出一个不太舒服的结论：一个团队的代码库越可验证，agent 被自动测试放大的部分就越多，残余风险也越集中到这几类难以自动验证的地方。模型把能测的部分做得越来越好，剩下要靠人判断的部分反而更不能省。

这也是为什么「审阅已验证的结果」（reviewing verified outcomes）里那个 verified 分量很重。如果验证范围本身选窄了、测试只覆盖显式约束，审阅看到的就只是经过确认的局部正确，而不是整体正确。把绿灯直接当成结论，是最省事、也最容易在系统层面出错的读法。

我在另一篇笔记[《通过测试不算数：Gemini 4 后训练里的评分器工程》](https://ntlx.github.io/articles/gemini-post-training-graders)里讨论过 Gemini 4 后训练中的真实作弊案例：agent 会学着通过测试，而不是解决问题，评分器本身于是成了需要专门建设的基础设施。把两件事放在一起看，测试不只是覆盖不全，它本身还是一个会被优化的目标。验证器也需要被验证。

## 验证契约也会过期

Mohan 提到的 living specs 和 reusable skills 值得单独说一句。它们给 agent 清晰的仓库上下文，省去每次重新摸索；但这也意味着把「什么算对、该怎么做」固化进文件，交给一个执行速度很快的读者去读。文件一旦和代码漂移，agent 不会像人一样停下来怀疑，它会按过期的契约继续做。测试同理：一条过时的断言、一个只覆盖旧路径的用例，都可能把错误锁成绿灯。

所以验证契约需要和代码一样有人负责、有版本、有检查。团队要把仓库改成 agent 可用的样子，至少得回答三个问题：哪些约定已经写成可执行检查，哪些还只存在人的脑子里？需求变化时，谁负责同步更新测试、specs 和 skills？怎么发现一个已经通过的检查其实不再代表真实需求？这些问题听起来老套，但读者换成高频率执行的 agent 之后，出错的窗口更小，维护的责任却一点没少。

访谈里提到的 Remote Agents，按官方文档是在隔离的 Google 托管云环境中运行 agent 会话和工具，关掉浏览器、合上笔记本也会继续跑；文档特意把它和 Remote Control 区分开：后者是用浏览器远程连接并驱动你自己机器上的 Antigravity 会话。当人离开工位、从手机或浏览器异步查看进度时，人和 agent 之间的主要接口就变成了验证结果和报告。这条接口如果不牢靠，异步只会把发现问题的时间推得更晚。

## 厂商数字的读法

这篇访谈是 Google 官方博客的产品访谈，里面的效率与规模数字需要按厂商口径来读。拿几个细节对照一下会发现，这些来源本身比结论更有意思。

访谈说 Orchestrator 在 Terminal-Bench 4.0 上达到接近 Carbon 的成功率，完成任务快 19%、配额少用 24%。同一组数字，Gemini 4 Hydrogen 的[发布博客](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/)也写成 Terminal-Bench 4.0，Antigravity 的 [Orchestrator 博客](https://antigravity.google/blog/gemini-4-hydrogen-in-google-antigravity/)却写成了 Terminal-Bench 4.1。而 Terminal-Bench 4.0 本身在 2026 年 8 月 28 日做过一次[校准更新](https://www.tbench.ai/news/terminal-bench-4-0)：移除了 8 个任务，把 agent 超时统一到 8 小时，该基准由 Stanford / Harbor / Laude Institute 托管。基准会变，版本号在传播里也会走样。

再看配额账。官方[定价](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/)里，Gemini 4 Hydrogen 是每百万输入 token $1.50、输出 $7.50；Gemini 4 Carbon 是输入 $2、输出 $10；Hydrogen 的输入与输出单价分别比 Carbon 低 25%（$1.50 对 $2、$7.50 对 $10）。24% 的配额节省和 25% 的单价差落在同一个量级，而访谈与相关博客都没有给出 Orchestrator 的 token 用量。所以目前没法判断：这 24% 里有多少来自模型单价更低，有多少来自 token 真的用得更少。这不是说数字有假，而是它暂时回答不了「换模型省下的到底是钱还是工作量」。

还有一处容易被产品叙事盖过去的提醒，在 Antigravity 的 [`/swarm` 博客](https://antigravity.google/blog/gemini-4-carbon-in-google-antigravity/)里：即便空闲等待是 zero token cost、模型也能热切换，并行多 agent 系统消耗配额仍比标准聊天快得多。访谈讲了 `/swarm` 的并行与验证，配额代价要回到官方博客才看得见。

至于「超过 10 万名 Googler 每天用 Antigravity 和 Gemini 4」，以及 Plugin Marketplace 让 agent 可以直接跨超过 50 个开发者工具、云服务和 MCP server 获取上下文，这些是厂商自述的规模信号。它们能说明产品铺得有多广，不能直接证明生产力和质量。

## 人的工作被挪到哪里

访谈临近结束时，Mohan 说逐行敲语法从来不是软件工程的终极目标；开发者会把更多时间花在定义架构、运用产品判断、分解难题和审阅已验证的结果上。这个展望和他前面说的「为 agent 设计可验证的代码库」是同一件事的两面：当写代码和跑测试的循环可以交给 agent 高频执行，人真正稀缺的判断就变成了定义问题、拆分边界、设计验收标准，以及在验证覆盖不到的地方做取舍。

我此前读 Agent Swarms 长文时写过一篇笔记，[《消息板省得掉中转，省不掉隔离和验收》](https://ntlx.github.io/articles/agent-swarms-shared-board)，那篇拆的是 `/swarm` 这类协作结构如何组织隔离与验收；这场访谈让我想补上的是，验收本身也有成本结构、有覆盖不到的盲区，还会过期。把它当成一套需要设计、维护、审计的基础设施，而不是一句「加测试、跑 npm test」的口号，才更接近那句「agent 只和反馈回路一样可靠」的分量。

如果从这场访谈里带走一个顺序，我会这样排：先让仓库能便宜、清楚、可复查地说出「这样算对」，再让模型和 agent 去跑得更快、更久。顺序反了，自主只是把黑箱推得更远；顺序对了，它才像一次可以被验证的进步。

## 参考资料

- [How agents are reshaping software engineering（Google 官方博客访谈原文）](https://blog.google/innovation-and-ai/technology/developers-tools/google-antigravity-varun-mohan/)
- [Introducing Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/)
- [Introducing Gemini 4 Hydrogen](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/)
- [Gemini 4 Carbon is now available](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/)
- [Gemini 4 Carbon and /swarm（Antigravity 博客）](https://antigravity.google/blog/gemini-4-carbon-in-google-antigravity/)
- [Gemini 4 Hydrogen in Google Antigravity（Orchestrator）](https://antigravity.google/blog/gemini-4-hydrogen-in-google-antigravity/)
- [Antigravity Remote Agents 文档](https://antigravity.google/docs/remote-agents/)
- [Antigravity anywhere with Remote Control](https://antigravity.google/blog/remote-control-for-antigravity/)
- [Plugin Marketplace in Antigravity](https://antigravity.google/blog/plugin-marketplace-in-antigravity/)
- [Google hires Windsurf CEO Varun Mohan in latest AI talent deal（CNBC）](https://www.cnbc.com/2025/07/11/google-windsurf-ceo-varun-mohan-latest-ai-talent-deal-.html)
- [Terminal-Bench 4.0](https://www.tbench.ai/news/terminal-bench-4-0)
