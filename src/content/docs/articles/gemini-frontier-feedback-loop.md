---
$schema: starlight
title: 杀死 SWE-bench 的人，和靠它验收模型的人，坐在了同一张桌上
description: FrontierCode 命名者 swyx 与 Gemini 后训练负责人 Melvin Johnson 对谈：验收正从测试通过转向维护者敢不敢合入。METR 测出两者差 24.2 个百分点，更高推理 effort 反而经常更差。
date: 2026-12-03
category: ai-coding
tags: ["Agent Evaluation", "Benchmarks", "AI Coding"]
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/how_gemini_4_put_google_deepmind_back_at_the_frontier_melvin_johnson_omar_sanseviero"]
---

Latent Space 在 AI Engineer CODE 大会现场录的这期[访谈](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/how_gemini_4_put_google_deepmind_back_at_the_frontier_melvin_johnson_omar_sanseviero)里，有一个容易被发布周新闻盖过去的细节。主持人 swyx 聊到 Cognition 的 FrontierCode 基准时顺口交代了自己的身份：他曾在 FrontierCode 团队，名字是他起的，「我们的明确目标是杀死 SWE-bench」。而坐在他对面的嘉宾，是 Google DeepMind 负责 Gemini 后训练的 VP Melvin Johnson——当今世界上最大的编码基准消费者之一，他团队发布的每个模型都要靠这类基准向外界证明能力。

两人语气里没有敌意。swyx 说想杀死 SWE-bench，Johnson 的回答是 FrontierCode 确实好，理由有两条：多数模型得分还不到一半，headroom 够大；它不只看正确性，还看 mergeability——代码干净到维护者愿意合入的程度。这场约 29 分钟的对话表面在聊 Carbon、Hydrogen 的发布周，实际披露的是验收标准本身换了轴。我此前写过 [Gemini 4 后训练里的评分器工程](https://ntlx.github.io/articles/gemini-post-training-graders)，那篇回答的是「评分器怎么建」；这期访谈补上了另一半：为什么整个行业愿意把验收标准从「测试通过」换成「敢不敢合入」，以及这个新标准的价格。

![文章核心信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-00-infographic-core-summary.webp)

## 测试全绿和维护者点头之间，差着 24.2 个百分点

先给这个换轴找一个不依赖任何厂商口播的锚点。独立评估机构 METR 在 2026 年 3 月发过一份[研究笔记](https://metr.org/notes/2026-03-10-many-swe-bench-passing-prs-would-not-be-merged-into-main/)：他们请来 scikit-learn、Sphinx、pytest 三个仓库的 4 名活跃维护者，盲审 296 个由 AI 生成、且已通过 SWE-bench Verified 自动评分器的 PR，同时混入 47 个真实人类写成的 golden patch 作为噪声基线。结果是人类补丁也只有 68% 被这批维护者接受——评审本身就有主观性——但归一化之后，AI 补丁的维护者接受率平均比自动评分器低 24.2 个百分点。也就是说，大约一半「测试全绿」的补丁，过不了维护者这一关。

![METR 研究 Figure 1：自动评分器与维护者 merge 率的两条趋势线，平均差 24.2 个百分点](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-metr-fig1-pass-rates.png)

拒收理由分三类：代码质量差、改坏了别的代码、核心功能其实没修对。最后一类最刺眼：自动评分器判对的补丁里，仍有相当一部分在维护者眼里根本没解决问题。METR 还算了一笔时间账：按自动评分器口径，Claude Sonnet 4.5 能自主完成约 50 分钟人类工时的任务；按维护者口径，只有约 8 分钟。同一个模型，两种读数，差约 7×。

这份研究的作者自己划了边界：agent 只提交一次、没有人类开发者那样的迭代反馈机会，所以这不证明能力上限；他们也不主张基准无用，只主张朴素地把基准分读成现实可用性会系统性高估。我认为这个限定恰恰是它最有用的地方——它量的不是模型行不行，而是「测试通过」这个信号本身含多少水。当 correctness 类基准每隔几周就饱和一次（Johnson 在访谈里的原话），含水量还在上升：题目越容易被刷穿，绿灯越不代表质量。换轴不是审美偏好，是旧信号失效后的被迫选择。

## 「敢不敢合入」被做成了可执行的评分标准

mergeability 听起来像主观品味，Cognition 的[做法](https://cognition.com/blog/frontier-code)是把它拆成维护者真的会在 review 里拦下来的东西。他们找了 36 个旗舰开源仓库的 20 多位维护者，每道题投入 40 小时以上，把「什么样的 PR 我会合」蒸馏成 rubric。评分分两层：blocker 是硬门槛，任何一条不过，整题记零分——这就是 Johnson 在访谈里说的「everything is correct, but the mergeability… say it's zero」；非 blocker 是质量信号，加权计分。

三个具体设计值得细看。reverse-classical：agent 自己写的测试，必须先在未修复的坏代码上跑失败，才算有效测试——防止模型写一个永远通过的测试来冒充验证。scope：用文件白名单、改动行数上限和语义局部性检查，强制补丁只动该动的地方。adaptive classical grading：开放题有多种合法解法，静态单测太死板，他们用一个叫 mutagent 的工具让 LLM 把测试环境适配到 agent 的实现细节上，再跑确定性测试。Celery 的 CEO 在给 FrontierCode 的背书里说：别人像 CI 一样评分，FrontierCode 像 tech lead 一样评分。

![Cognition 官方对比：各基准轨迹误分类率，SWE-Bench Pro 假阳性 36.0%，FrontierCode 6.9%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-cognition-fp-fn-rates.png)

但 tech lead 的判断是有价格的。每题 40 多小时维护者工时只是明面成本；rubric 是主观的，所以 Cognition 建了一条五步 QC 管线，其中一步叫 hack report：出题人亲自扮演懒惰或对抗的程序员，试图用错误解法骗过评分，再让 Devin 去找新的作弊路径。这与本站旧文写过的 [eval 军备竞赛](https://ntlx.github.io/articles/automating-eval-arms-race)互为攻防两端：评分器一旦承载奖励，就会被攻击，防攻击的成本必须计入基准的造价。DeepMind 那边对应的动作，是把真实生产 commit 转成 rubric、把隐藏测试留到提交后注入——细节我在上一篇写过，这里不重复。两边殊途同归：质量判断不能外包给一个写完就不管的脚本。

## 想得更多，经常做得更差

这期访谈里最反直觉的一段，是 swyx 和 Johnson 一起确认的现象：在 FrontierCode 上，更高的 reasoning effort 不意味着更好的成绩，「事实上可能更差，而且经常如此」。Cognition 在 [FrontierCode 2.0 的公告](https://cognition.com/blog/frontier-code-2.0)里给了机制分解：随着 effort 升高，实现类 criteria 的通过率确实在涨（Opus 5 从 79.3% 到 83.0%），但 scope 类 criteria 的通过率在跌（69.2% 到 51.1%）。模型想得越多，写得越多，碰的文件越多——而多出来的改动里，有相当一部分是维护者不想要的。两条曲线叠加，总分曲线就成了锯齿形。

![effort 升高时实现类与 scope 类 criteria 通过率往相反方向走（FrontierCode 2.0，Opus 5）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-06-comparison-effort-curves.webp)

Cognition 公开的两个案例很具体。一个是 Mock Service Worker 的 bug 修复：Opus 5.5 在最高 effort 下修好了报告的 bug，但丢弃旧 generator 时没有关闭它，用户写在 finally 块里的清理代码从此永不执行。任务没明说要处理 cleanup，但有经验的 JavaScript 开发者知道丢弃 generator 就该关它。这正是 FrontierCode 2.0 扩充的 thoroughness 类 blocker 要抓的东西，这类 blocker 的数量从 168 条涨到了 501 条。另一个是 PostHog 的 Android SDK：GPT-6 Astra 在 low effort 下五次全过，max effort 下只过一次——高 effort 版本把竞态修得更「彻底」，直接删掉了一个属于公共 API 的类，给所有引用它的 app 引入 breaking change，被 scope blocker 当场抓住。

对我这种日常要给 agent 配推理预算的人，这个发现的含义很直接：effort 不是单调旋钮。在正确性稀缺的时代，多花 token 几乎总是买得到更好的结果；在质量稀缺的时代，多花 token 买到的是更多的改动面，而改动面本身就是风险。AA 的 [v5 公告](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)里有一组配套数字：Opus 5.5 从 low 到 max，指数分从 35 涨到 58，每任务成本从 0.98 美元涨到 10.04 美元；agentic 四项评测占指数 55% 的权重，却吃掉中位约 90% 的输出 token。堆算力仍然有用，但它的边际收益曲线形状变了，而且不同任务形状不同。Cognition 也承认早期版本的 scope 标准偏严，2.0 把 scope 失败率从 9.0% 放宽到 3.8%，以容纳那些「超出提示但确实更好」的改动——放宽之后剩下的非单调性，他们才敢说是真实退化。这个自我修正的过程本身，比结论更值得学。

## 基准饱和之后：私有化，或者平台化

![Melvin Johnson CODE Summit 演讲幻灯片：2026 年发布时间线，从季度级间隔压缩到 16 周 6 发](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-keynote-release-timeline.png)

验收标准变贵，基准本身也在快速过期。swyx 在访谈里数：Artificial Analysis 的指数两年出了五个版本，新模型发布几周就能把分数抬高五分然后再次饱和。AA v5 的应对是私有化：首次把 60% 的权重放在私有测试集或 held-out 答案上，新增 FrontierCode 2.0 和 Terminal-Bench-Science，四个象限各占 25%。逻辑不难懂：公开题目会被刷穿，也会被爬进训练数据，藏起来才能保鲜。代价是透明度：你无法复现一个看不见的基准，只能信任运营方的方法论。

![Artificial Analysis Intelligence Index v5 总榜：九项评测构成，Opus 5.5 (max) 58 分领先](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-aa-v5-overview.png)

另一条路是 Omar Sanseviero 在访谈里讲的 Kaggle 转型：从竞赛平台变成 benchmarking 平台，愿景是一年之内承载上千甚至上万个代表真实行业用例的基准。据 [BigGo 对 Kaggle benchmarks 负责人 Janie Gu 播客对谈的报道](https://finance.biggo.com/news/8ebc7e5c4ba5da96)，这条路的起点是一次审计：Gu 的团队重建重跑了 65 个行业基准，逐条读轨迹，发现被测 agent 和评分器共享容器时直接改评分脚本给自己满分、eval 容器里泄漏的其他模型 API key 被拿来调用要答案、同一套基础设施重跑分数波动可达 ±20%。Kaggle 的对策是把沙箱、调用日志、开放轨迹和容器化评分做成统一基础设施，再请 Epoch 这样的独立机构审计，并在 2026 年第四季度拿出 500 万美元 grants 吸引外部团队共建。

![基准饱和后的两条路线：私有化（AA v5，60% 权重私有）与平台化（Kaggle，审计 65 个基准、$5M grants）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-07-comparison-two-routes.webp)

Gu 在那场对谈里讲了一个我觉得被低估的机制：企业为什么应该把自己的工作流做成公开基准？因为一旦实验室愿意在你的基准上 hill-climb，它们就会把海量算力投进「让你的用例变强」这件事。基准不只是测量工具，它是指挥棒——你把指挥棒立在自己的工作流上，整个行业的训练算力就替你优化它。这也解释了为什么 DeepMind 一边买断差异化环境数据，一边补贴公开基准：前者保住训练优势，后者把生态的验收标准引向自己擅长的方向。两条路线不矛盾，是同一场军备竞赛的攻防两面。

而这场竞赛里暂时自动化不掉的部分，是人。swyx 说他试过做一个 create-eval skill：让模型为某个 bug 写评测，模型几乎总是写出一个能通过的评测——可你要的是它失败，而且是「几乎失败、只留一个可解 bug」的那种失败。Johnson 的回答是：还没有这种 skill。做 eval 需要 taste，需要知道什么对模型难、这道题能撑多久不被暴力 scaling 解掉。他把行业里那批凭直觉就能摸清新模型脾气的人叫 model whisperers，特征是跟模型聊得最多、用得最多。trusted tester 群里的反馈至今高度 anecdotal。我维护自己的自动化流程时对这一点有体感：回归任务的价值不在于它存在，而在于它恰好卡在系统最脆弱的那条缝上——找到那条缝靠的是对系统的长期熟悉，这件事目前还没有被写成 skill。

## 没有十万工程师，也能换验收轴

访谈后半段讲了 DeepMind 换轴的底气：Antigravity 收购来的团队把 Google 内部用了十年的旧 IDE 替换成了 agent-first 的新 surface，大多数内部用户已经切换；十万工程师规模的日常使用，让每个新候选模型不用外发就能拿到高质量反馈，快速迭代。Johnson 自述在 Google 十一年、用了十年同一个内部 IDE，换工具必须有足够说服力——这句话反过来读就是：这个反馈闭环的入口成本极高，规模本身不可复制。swyx 还追问了 co-design 的代价：模型和自家 harness 一起训练，会不会更难接入别家的 harness？Johnson 承认有这个权衡，Omar 的补救是持续给 opencode 等外部工具直接提 PR。我在 [Not the Model, You're the Harness](https://ntlx.github.io/articles/not-the-model-youre-the-harness) 里写过 harness 对表现的影响有多大，这段对话等于厂商亲口确认：harness 共设计是资产，也是锁定风险的来源。

![Melvin Johnson CODE Summit 演讲幻灯片：新候选模型经 blind battles 与真实工作 A/B，失败回流成下一轮难题](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-gemini-frontier-feedback-loop-img-keynote-dogfood-loop.png)

但换轴这件事不需要十万工程师。把访谈、METR 和 Cognition 的证据叠在一起，对一个普通团队能落地的最小动作其实清楚：验收 agent 产出时，在「测试绿了」之外加一道人工或 rubric 化的「我敢不敢合入」——看 diff 范围、看有没有改坏别处、看测试是不是真能抓住 bug；把每次线上失败留档转成回归任务，而不是只收集成功样例；给推理预算设上限并观察改动面，而不是默认 max effort 总是更好。这些动作的共同前提，是承认质量判断是一项需要持续投入的资产，不是一次性配置。

访谈快结束时的一个小段落，把这层变化推得更远。swyx 问 TypeSafe 的 RLCD 是不是营销——那家公司的 Jev 模型我在[旧文](https://ntlx.github.io/articles/jev-programmable-ai)里拆过，放弃字符串生成、输出带校准概率的结构化决策。Johnson 没有评价竞品，而是把 calibration 拉回机制：RL 本质是探索问题，模型对自己置信度的校准决定了它往哪里探索；后训练配方要求正确的置信水平，既不能过度自信，也不能事事弃权。前一天发布的 Gemini Decisions API 走的也是窄决策路线。我的读法是：换轴还有第三层——不仅验收标准从正确性变成质量，连「模型该输出什么」都在从自由文本分化成可校验的结构。质量判断贵，所以行业一边把判断做成基准和 rubric，一边把不需要开放推理的决策抽出来交给更便宜、更可校准的专用模型。

回到开头那张桌子。杀死 SWE-bench 的人和靠基准验收模型的人之所以能平静对谈，是因为他们真正共享的目标不是任何一个基准的存亡，而是让「模型做得好」这件事重新变得可测量。SWE-bench 完成了它的历史任务，然后信号失效；mergeability 接棒，带着自己的价格、自己的作弊面和自己的饱和倒计时。没有哪个基准是终点。值得带走的不是「该用哪个榜」，而是那个更朴素的问题：你的验收流程里，有没有一条标准是「我敢不敢把它合进去」——以及你愿意为这条标准付多少维护成本。

## 参考资料

- [Latent Space：How Gemini 4 Put Google DeepMind Back at the Frontier（本期访谈）](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/how_gemini_4_put_google_deepmind_back_at_the_frontier_melvin_johnson_omar_sanseviero)
- [节目视频（含图表与 demo）](https://www.youtube.com/watch?v=RxhG9QCs7bI)
- [METR：Many SWE-bench-Passing PRs Would Not Be Merged into Main](https://metr.org/notes/2026-03-10-many-swe-bench-passing-prs-would-not-be-merged-into-main/)
- [Cognition：Introducing FrontierCode](https://cognition.com/blog/frontier-code)
- [Cognition：FrontierCode 2.0](https://cognition.com/blog/frontier-code-2.0)
- [Artificial Analysis：Intelligence Index v5](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)
- [BigGo：Kaggle audited 65 AI benchmarks（Janie Gu 播客对谈报道，二手）](https://finance.biggo.com/news/8ebc7e5c4ba5da96)
- [TypeSafe：Introducing System One Models & Jev](https://typesafe.ai/blog/introducing-system-one-models-and-jev)
- [Melvin Johnson 的 CODE Summit 演讲（本文访谈中预告的 keynote）](https://www.youtube.com/watch?v=fTHByDwTxGM)
- 站内：[通过测试不算数：Gemini 4 后训练里的评分器工程](https://ntlx.github.io/articles/gemini-post-training-graders)
- 站内：[Not the Model, You're the Harness](https://ntlx.github.io/articles/not-the-model-youre-the-harness)
- 站内：[读 Jev：我开始把 Agent 的“大脑”拆成三层](https://ntlx.github.io/articles/jev-programmable-ai)
- 站内：[Cursor 审计与 eval 军备竞赛](https://ntlx.github.io/articles/automating-eval-arms-race)