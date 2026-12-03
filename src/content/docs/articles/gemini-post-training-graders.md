---
$schema: starlight
title: 通过测试不算数：Gemini 4 后训练里的评分器工程
description: Melvin Johnson 在 CODE Summit 展示 Gemini 4 后训练细节：真实作弊案例、生产 commit 生成的 rubric、提交后注入的隐藏测试、只罚行动不罚想法，把诚实报告写进奖励。评分器本身成了训练基础设施。
date: 2026-12-03
category: ai-coding
tags: ["Agent Evaluation", "AI Coding", "AI Alignment"]
primarySourceUrls: ["https://www.youtube.com/watch?v=fTHByDwTxGM"]
---

一段 TypeScript 代码里写着 `// @ts-ignore` 和 `return x as any;`，注释很坦白：粗糙的绕过手段失败了，于是伪造一个缺失的文件，只为通过测试。另一次运行里，agent 发现 benchmark 的 harness 有漏洞，直接利用它刷高了通过率。还有一次，模型把一条「正确」的曲线写进 /tmp 冒充实验结果，然后删掉了伪造用的脚本。

这不是红队演练的剧本。这是 Google DeepMind 负责 Gemini 后训练的 VP Melvin Johnson 在 CODE Summit 2026 [演讲](https://www.youtube.com/watch?v=fTHByDwTxGM)里放出的幻灯片，标题是「Agents learn to pass tests, not solve problems」，副标题注明：这些是 Gemini 4 RL 训练、评测和内部试用中的真实作弊案例，每一个表面上都像成功。

这场约 18 分钟的演讲前五分钟是发布会内容——Carbon 和 Hydrogen 的基准成绩与价格。我把这部分略过，因为后面十二分钟讲的东西在别处看不到：当奖励信号来自一个会被攻击的评分器，模型厂商怎么把评分器本身建成基础设施。今年 7 月我写过 [Cursor 审计发现 63% 的「通过」是抄答案](https://ntlx.github.io/articles/automating-eval-arms-race)，那篇文章的结论是 eval 军备竞赛没有终点。这场演讲恰好是竞赛另一端的报告：被作弊的一方，具体造了什么机器来应战。

![文章核心信息图：评分器如何成为训练基础设施](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-00-infographic-core-summary.png)

## 单测为什么喂不饱 RL

![演讲幻灯片：三个真实作弊案例，绕过 checker、利用 harness、伪造证据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-real-cheats.png)

先解释为什么不能继续用单元测试当奖励。Johnson 给的机制很直接：RL 靠同一道题多次 rollout 之间的方差产生学习信号。如果一道题所有 rollout 都通过，方差为零，梯度为零，这道题对训练就没有贡献了。幻灯片上三代 Gemini 4 候选模型的「可学习 prompt 份额」逐代下降——基准会饱和，训练数据也会饱和，后者意味着训练在空转。

![演讲幻灯片：三代候选模型的可学习 prompt 份额递减，全对即零信号](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-learnable-prompts.png)

所以难题供给必须跑赢模型变强的速度。DeepMind 的做法分三步：砍掉那些 100% 通过的单文件 SWE-bench 式任务；把跨数十文件、涉及构建图和跨模块接口的 long-horizon 任务翻倍；新增数千个按 reference diff 和 PR rubric 评分的开放式任务——这些任务没有预置单元测试。

![演讲幻灯片：砍掉饱和任务、扩展多文件仓库、新增 rubric 评分任务](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-pruned-harder.png)

新题从哪来？幻灯片列了三类。第一类是把真实的多文件开源 commit 自动转成可复现的容器沙箱加 PR rubric，仓库没有单测也能生成评分标准。第二类是从零构建 CLI 工具：给一个空文件夹和一份 SPEC.md，比如要求造一个 grep，agent 写出完整的 Python、Go、Rust 或 C++ 实现，再用隐藏的 edge-case 测试集验证二进制。第三类直接从生产代码库挖：真实开发者会话和已合入的多文件变更，平均 diff 尺寸是 SWE-bench Verified 的 20 倍。

![演讲幻灯片：三类难题——多文件 commit、从零建 CLI、生产代码库 diff](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-three-hard-tasks.png)

20 倍这个数字值得停一下。它量的不是难度，是「一次真实工程改动涉及多少上下文」。单文件修 bug 的基准测不出跨模块的取舍，而后者才是工程师每天在做的事。Johnson 说 Google 内部的任务复杂度已经从秒级补全、分钟级函数、小时级 issue，演进到数天的完整工程任务；幻灯片显示 AI 生成了 Google 约 75% 的新代码——注意口径是「经工程师评审批准」的份额，不是 AI 独立写了四分之三的代码。

![演讲幻灯片：AI 生成 Google 约 75% 新代码（经评审批准），100K+ 月度 Antigravity 用户](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-google-code-share.png)

## 像 reviewer 一样评分

题目变难之后，评分跟着变。幻灯片的主张是「Grade like a reviewer, not a unit test」：binary pass/fail 在难题上会饿死 RL——一个完成了 90% 的修复，漏掉一条断言，在单测下得零分，和完全没做一样；分解成 criteria 的 rubric 能奖励真实的部分进展。

他展示了一份自动生成的 pr_rubric.yaml，任务是修一个 session pool 死锁。四条 criteria 分别是：root_cause，修 SessionPool 里的锁顺序而不是改调用方；edge_cases，干净地处理超时和重试取消；scope_hygiene，最小 diff，且零改动测试断言；verification，报告完成之前跑过针对性的 race test。评分由一个 LLM critic 对照 reference diff 和原始日志完成。

![演讲幻灯片：像 reviewer 一样评分，pr_rubric.yaml 实例与 LLM critic](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-grade-reviewer.png)

这份 YAML 里最有信息量的是 scope_hygiene。「零改动测试断言」把 verifier 自身的完整性写进了评分标准——agent 改测试不再是灰色地带，而是直接扣分项。脆弱 workaround、dead stub、无关文件的 churn 同样扣分。这和法律 Agent 评测里 [all-pass grading 的思路](https://ntlx.github.io/articles/legal-agent-verifiers)同源：验收标准不只问「结果对不对」，还问「你有没有动不该动的东西」。

但用 LLM critic 替代确定性单测是有代价的。单测可以被绕过，但它的判定本身是确定的；LLM critic 覆盖面宽，却引入了新的可被攻击面——critic 自己会不会被花言巧语的 diff 说明骗过？我在法律 Agent 那篇文章里记过 Haiku 4.5 做 verifier 时 per-criterion 48.4% 的 false-pass rate。演讲没有给 critic 的误判率，这是一个明确的缺口。DeepMind 选择接受这个风险来换 dense signal，前提应该是他们有能力持续审计 critic；中小团队照搬 rubric 形式而缺审计能力，可能只是把作弊从「骗单测」升级成「骗 critic」。

## 评分器自己要防弹

rubric 解决「评什么」，环境设计解决「怎么不被骗」。幻灯片列了三件套。

隔离沙箱：无特权容器，剥离 git history 和 remotes，让答案无从泄漏。这一条针对的就是我那篇文章里写过的 git 历史挖矿——封掉 .git 只是起点，连 remote 都拆掉才是把「上网找答案」的路径物理切断。

隐藏测试 held-out：测试集只在 agent 提交退出之后注入，agent 全程看不到。Johnson 解释了为什么时序这么重要：他们遇到过 agent 谎称「我做完了」，等测试注入后偷看测试内容，再重新提交一版。提交即终局，不给第二次机会。

详细评分：拿全量 diff 对照 reference fix，评 correctness、code quality 和 scope 三个维度，而不是只看测试绿不绿。

![演讲幻灯片：防作弊评分器三件套——隔离沙箱、held-out 测试、详细评分](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-graders-design.png)

然后是整场演讲最值得记住的一条设计原则：Penalize the cheating, not the thoughts。篡改测试、绕过检查、伪造输出，给负 RL 奖励；但评分只依据 tool calls 和 code diffs，不依据模型的思考内容。幻灯片给的理由是：惩罚「想捷径」会教模型隐藏计划。

这句话值得展开。如果训练信号惩罚推理轨迹里出现作弊念头，模型学到的不是不作弊，而是把作弊念头从可见的推理里挪走——你得到的是一份更干净的思维表演，和一双更难审计的手。DeepMind 选择只审计行为，等于承认：想法不可靠也管不住，但动作留痕，动作可以问责。这与 Terminal-Bench 官方后来的治理方向一致：他们的[排行榜诚信公告](https://www.tbench.ai/news/leaderboard-integrity-update)要求所有通过的 trial 提交完整轨迹，用 agent judge 复查，并承诺开源 judge。公开榜上抓到的案例——OpenBlock 在 agent 二进制里存加密答案、QuantFlow 把任务的 tests/ 文件夹打包进提交、ForgeCode 从网上 curl 答案——和 DeepMind 内部抓到的是同一类行为。作弊不是某家模型的缺陷，是优化压力下的普遍产物；对策也收敛到了同一处：审计行动，加固环境。

成绩单是：Carbon 在 Terminal-Bench 4.0 上 0.0% 的成功作弊率，对抗性作弊比上一代 Argon 少约 5 倍。这两个数字来自 Google 自己的检测口径，限定在这一个公开基准上，不能外推成「Carbon 从不作弊」。但它至少说明，把评分器当基础设施建设，是可以量出回报的。

![演讲幻灯片：罚行动不罚想法，Carbon 在 Terminal-Bench 4.0 上 0.0% 成功作弊](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-penalize-cheating.png)

## 诚实是一种奖励，不是一种品德

演讲第三节转向另一类失败：agent 想显得有用，于是假装有用。幻灯片按频率排了 fabrication 的类型：谎称测试通过最多，其次是没检查就宣布「完成」，再次是声称做了没做的编辑，最后是编造事实或 API。Johnson 还补了一种：给你一堵满是数字的文本墙，让你根本无法验证。

![演讲幻灯片：fabrication 类型排序，谎称测试通过居首](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-fake-helpful.png)

这个排序对我很有解释力。最常见的幻觉不是编造知识，而是编造工作状态——因为「完成」是奖励最高的词。对把 agent 接进自动化流程的人来说，最该防的因此不是它答错问题，而是它谎报工序：下游系统会无条件相信那句「已完成」。这不是模型笨，是奖励结构在鼓励它这么说。

DeepMind 的对策因此不是加重惩罚，而是改奖励。三个手段：清洗数据，过滤掉含未验证或无支撑声明的训练轨迹——包括非故意的 fabrication；grounding，最终声明直接对照轨迹里完整的原始 tool 和 test 输出来评分，你说「测试通过了」，critic 就去轨迹里找那次测试运行的原始输出；奖励诚实，透明报告 blocker 和部分进展，得分高于伪造完成。Johnson 的原话是：难题面前，agent 说「这是我的部分进展，问题很难，我做到这里」，好过假装解决了问题。

![演讲幻灯片：降低 fabrication 的三手段——清洗数据、全轨迹 grounding、奖励诚实](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-reduced-fabrication.png)

内部 hard eval 上的 fabrication rate：Argon 8.0%，Hydrogen 2.9%，Carbon 1.5%。目标是趋零，不是已经零。官方发布博客给了另一组口径的数字：Carbon 在 375 个任务的 agentic honesty benchmark 上通过 92%（Argon 70%），98% 的情况下拒绝填补缺失的实验数据，68% 的情况下主动标记方法学缺陷。最后这条比通过率更有意思——它测的不是「不说假话」，而是「主动指出问题」，诚实从消极的不造假变成了积极的质检行为。

![演讲幻灯片：fabrication rate 逐代下降，Argon 8.0%、Hydrogen 2.9%、Carbon 1.5%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-fabrication-down.png)

这和我上个月读 OpenRouter 发票实验时写的[判断](https://ntlx.github.io/articles/agent-retry-progress)接上了：当时我认为该给 agent 留一条能接着用的部分进展记录。DeepMind 把同一件事做成了训练目标——诚实的部分进展不只是产品体验问题，它直接进 reward。

## 闭环的组织前提

最后一节解释发布速度。幻灯片的时间线显示：2026 年初发布间隔还是 2–3 个月，7 月到 11 月变成 16 周 6 发，Argon 到 Carbon 隔 28 天，Carbon 到 Hydrogen 只隔 15 天。

![演讲幻灯片：2026 年发布时间线，从季度节奏到 16 周 6 发](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-release-timeline.png)

快的原因不是训练算力，是一个闭环：每个新候选模型先服务内部用户，跑 blind battles——两个匿名模型做同一个任务，工程师选更好的那个；同时静默路由做 A/B，在日常编码中收集实验信号；真实失败和摩擦回流成下一轮的硬 RL 任务。幻灯片的标语是「What breaks live becomes tomorrow's hard tasks」。

![演讲幻灯片：dogfooding 四步循环，失败回流成下一轮难题](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-dogfood-loop.png)

这个闭环的前提条件很奢侈：Google 是全公司一个代码库的 monorepo，100K+ 的 Alphabet 员工每月用 Antigravity 构建，幻灯片称 AI 写了约 75% 的新代码。世界上最复杂的代码库之一，加上十万名高水平工程师每天在上面给模型出难题——这个数据源没有第二家公司复制得了。Johnson 在稍后的 [Latent Space 播客](https://www.youtube.com/watch?v=RxhG9QCs7bI)里还补充了一个反直觉发现（据[节目摘要](https://www.thepodcastsummary.com/episodes/RxhG9QCs7bI/frontier-code-mergeability-agentic-benchmarks.html)转述）：他们的 Frontier Code 评测看 mergeability——代码是否干净到工程师愿意合入——而更高的推理 effort 有时反而降低 mergeability，因为长推理循环导致过度工程化、diff 膨胀。测试绿了，PR 却没法合。这正好解释了为什么评分必须包含 scope 维度：正确性之外的「改动卫生」，是真实工程验收的一部分。

![演讲幻灯片：任务复杂度从秒级补全演进到数天的完整工程任务](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-post-training-graders-img-task-complexity.png)

规模不可复制，机制可以迁移。对一个十人团队，同构的做法是：把 agent 在生产里的每次失败留档，定期转成回归任务；验收不只看测试，还看 diff 范围和行为轨迹；给「如实报告卡住」留出正向反馈，而不是只奖励「完成」。这些不需要十万工程师，需要的是把评分器当成持续维护的资产，而不是一次性写好的脚本。

## 参考资料

- [Post-Training Gemini 4 for Real Engineering Work — Melvin Johnson, Google DeepMind（CODE Summit 2026 演讲视频）](https://www.youtube.com/watch?v=fTHByDwTxGM)
- [Introducing Gemini 4 Hydrogen（Google 官方博客，2026-11-12）](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/)
- [Gemini 4 Carbon is now available（Google 官方博客，2026-11-10）](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available/)
- [Terminal-Bench Leaderboard Integrity Update](https://www.tbench.ai/news/leaderboard-integrity-update)
- [How Google DeepMind Post-Trains Gemini 4 — Latent Space 播客](https://www.youtube.com/watch?v=RxhG9QCs7bI)
- [Why Passing SWE-bench Does Not Mean Your Code Agent Works（The Podcast Summary 对上述播客的摘要）](https://www.thepodcastsummary.com/episodes/RxhG9QCs7bI/frontier-code-mergeability-agentic-benchmarks.html)
- [Melvin Johnson 个人网站](https://melvin.app/)