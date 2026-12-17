---
$schema: starlight
title: Harbor Hub 把 Agent 评测变成实验工作台
description: Harbor Hub 把任务、运行、轨迹和结果组织进持续迭代的流程。它的价值，可能在于帮助团队选择下一次该花钱验证什么；共享格式仍不能替团队定义结果的意义。
date: 2026-12-16
category: ai-agents
primarySourceUrls: ["https://latent.space/p/harbor/"]
---

这期访谈开场就报了一个很大的数字：Manifest 称 Harbor 每周处理超过 600 万亿 token、流经的 token spend 超过 4 亿美元。节目网页又补了一句，录制时 Alex Shaw 的口径约为 500 万亿，发布时已经超过 600 万亿。它说明 Harbor 已进入大规模使用，但不能直接读成 Manifest 的营收，也不能证明评测结果本身有多可靠。[节目页面](https://latent.space/p/harbor/)同时披露，主持人 swyx 是 Manifest 的天使投资人；这些规模数字应按公司与投资方发布口径理解。

比数字更能说明产品方向的，是 Harbor Hub 页面上的五个动作：Publish、Run、Inspect、Compare、Rank，也就是发布、运行、检查、比较、排序。它们拼起来像一张实验台：准备可复用的任务，运行 Agent，查看过程与结果，再比较不同方案，把结果带进下一轮。

我读这段时，注意力从“哪个 Agent 分数更高”转到了一个更实际的问题：评测系统怎样帮团队决定，下一次实验该花在哪里？

![Harbor Hub 的评测循环：发布任务、运行 Agent、检查轨迹、比较候选，再排序并选择下一轮实验。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-manifest-harbor-img-00-infographic-core-summary.jpg)

![Latent Space 节目封面：Alex Shaw 介绍 Harbor 与 Agent 评测](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-manifest-harbor-img-01-source-latent-space-episode.jpg)

## 评测开始管理下一轮实验

公开 benchmark 常被用来横向比较模型。公司内部的 eval 则要回答另一类问题：这个模型配上这套 harness、工具和上下文，能不能在我们的任务里产生更好的结果？同一模型换一种工具组合，表现也可能变化；要是把所有组合都完整跑一遍，成本很快会变成研发计划的一部分。

Shaw 讲到的做法，是先用一组较小、较有代表性的任务筛选候选方案，发现明显落后的分支就提前停下，把更完整的运行留给值得继续投入的候选。另一种选择方法会看每个候选在哪些任务维度上占优，而不是只按一个平均分排出榜首。这样做保留了一个现实：模型可能在任务甲上领先，在任务乙上落后；团队真正需要的是挑出适合目标的组合。

这让 eval 同时进入研发节奏。一个有用的结果会影响下一轮：留下哪种模型、调整哪段 harness、补哪种失败任务，或在哪个节点停止继续花钱。如果跑完之后没有任何决定会改变，评测更像账面数字；如果它能让团队更快排除错误方向，昂贵的 rollout 才开始有实验价值。

## 共享格式减少重复劳动

Harbor 官方文档把一个 task 拆成 instruction、environment 和 verifier：Agent 收到指令，在隔离环境里完成工作，之后由 verifier 检查结果。这个结构看似朴素，却让任务能和具体运行平台分开维护。Manifest 的投资方也把它描述为一个 M×N 问题：过去每个 task 都可能要为每个 harness 重建一遍；共同格式有机会把这些重复实现压下来。

![Harbor task 由任务指令、隔离环境与验证器组成，统一格式可以适配不同 Harness。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-manifest-harbor-img-02-framework-task-contract.jpg)

这类基础设施把一部分经验从个人脚本搬进共享工作流。任务可以发布、版本化、分给同事运行；结果和轨迹会留下来供团队检查；不同候选配置可以放在一起比较。Harbor 的 multi-step task 还能在长任务中插入阶段验证，模拟用户模式则让另一个 Agent 多轮扮演用户，再检查目标 Agent 是否完成任务。

任务格式统一后，分数仍要结合任务版本、环境、模型、harness 和配置来读。Terminal-Bench 4.1 发布说明说，这次没有增删任务，却修改了 66 个任务，并更新 verifier、复现性和 reward-hacking 防护。公开 benchmark 也需要不断修订；版本化为读分数提供必要上下文。

我之前在[一篇关于 Gemini 后训练评分器的文章](https://ntlx.github.io/articles/gemini-post-training-graders)里讨论过 verifier 怎样把任务结果写成训练信号。这期访谈让我更想追问上游：团队拿到这些结果以后，是否真的改变了实验选择？评测标准、比较方式和下一轮投入连在一起，才构成一个能工作的循环。

## 评测预算的回报，要看它改变了什么

“每周 4 亿美元 token spend”容易让人把 Harbor 想成一条庞大的算力管道。它的业务含义更接近：有很多组织在模型训练、评估和 Agent 开发中，持续跑着大量 token 密集型任务。这个数字不是 Harbor 的收入，也没有单独说明其中多少消耗直接带来更好的模型或产品决策。

所以我更愿意看一笔 eval 投入有没有改变决策。一个任务如果只跑一次、无人复查、也不进入后续实验，成本很难摊薄；如果它能在不同版本、模型与工具组合上反复运行，帮助团队更快发现回归和定位失败，固定的任务建设与维护成本才有机会被多轮试验分担。平台把运行做快、把轨迹留下，让这笔账更容易核对；投入是否值得，仍要由真实产出验证。

Satya Nadella 在《The Two Frontiers of Intelligence》中把 AI 的发展分成“建造智能”和“用智能创造结果”两条前沿，并提出应围绕结果价值选择投入的智能与成本。这个判断和 Harbor Hub 的产品方向相接：当模型能力提升变快，团队还要测清某种能力在自己的工作里值不值得继续加码。公共 benchmark 仍能提供共同参照，内部 eval 则要贴近具体流程；两者的分工，恰好解释了为什么公开榜单和私有任务会同时存在。

## 分数要回到工作本身

任务格式、实验记录和比较工具让 Agent 研发更接近一门可重复的经验科学。但在生物信息学里，代码能运行、测试通过和科学结论成立是不同层次。一个分析流程通过工程测试，说明它按约定执行；结果是否有生物学意义，还要看问题定义、数据质量、统计假设和领域解释。企业产品也有类似差别：完成了一个可测试动作，不必然说明它改善了用户真正关心的结果。

![测试通过不等于科学或业务目标成立，还需要结合问题定义、数据质量、统计假设与领域解释。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-manifest-harbor-img-03-comparison-score-vs-outcome.jpg)

这也是 Harbor 规模数字需要谨慎解读的原因。更多 rollout 能让团队看见更多行为，但采样范围仍由任务设计决定；更快得到一串分数，也不自动说明值得追求的结果已被测到。好的评测工作台应当帮组织更快提出问题、比较方案、留下证据，并愿意根据证据修订任务本身。

Agent 写代码的成本正在下降，选择和验证它们的成本却变得更显眼。Harbor Hub 把评测放进持续研发流程，价值最终要由两件事说明：团队是否少走了昂贵的错误分支，以及每一轮实验是否更接近真实的业务或科学目标。

## 参考资料

- [How Harbor Became the Standard for AI Agent Evals — Alex Shaw, Manifest（Latent Space）](https://latent.space/p/harbor/)
- [Harbor Core Concepts 与 Task Verifier 文档](https://docs.harborframework.com/core-concepts) · [Task Overview](https://docs.harborframework.com/tasks/overview) · [Verifier](https://docs.harborframework.com/tasks/verifier)
- [Harbor Hub](https://hub.harborframework.com/)
- [Terminal-Bench GitHub 仓库](https://github.com/harbor-framework/terminal-bench) · [v4.1.0 发布说明](https://github.com/harbor-framework/terminal-bench/releases/tag/v4.1.0)
- [Investing in Manifest（a16z，2026-12-15）](https://www.a16z.news/p/investing-in-manifest)
- [The Two Frontiers of Intelligence（Satya Nadella）](https://snscratchpad.com/posts/two-frontiers-of-intelligence/) · [The Economics of Information（George Stigler，1961）](https://home.uchicago.edu/~vlima/courses/econ200/spring01/stigler.pdf)

