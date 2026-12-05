---
$schema: starlight
title: 按任务计价之后，定价权跟着任务走
description: Artificial Analysis v5 把榜单的计价单位从 token 换成任务：领先模型每任务成本差 13 倍，同一模型换 effort 又差 10 倍。测量口径、评测权重和付费客户，正在一起决定这张价格表。
date: 2026-12-05
category: ai-industry
tags: ["Benchmarks", "Cost", "Agent Evaluation"]
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/inside_artificial_analysis_v5_how_the_ai_leaderboard_got_rebuilt"]
---

要判断一个模型贵不贵，先得问清楚按什么计价。按 token 单价排，答案是一张表；按做完一件活的总开支排，答案常常是另一张表，两张表能差出一个数量级。

Artificial Analysis（下称 AA）的 v5 指数把后一张表摆到了首页。它不再只给智能分数，而是把每任务成本和每任务耗时并排放在分数旁边。这看起来只是多了一个指标，实际上换掉了计价单位：从「一千个 token 多少钱」，换成「让模型做完一件事，一共花多少」。单位一换，谁贵谁便宜、这笔账该记在哪个环节，都跟着变。

用他们自己的数字算一遍，就能看见两个口径给出不一样的排序。

![文章核心信息图：按任务计价与定价权](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-artificial-analysis-v5-task-pricing-img-00-infographic-core-summary.png)

## 按 token 算不出来的账单

先看榜首附近的几个数。在 v5 的十个最高分模型里，每任务成本从最便宜的 0.96 美元到最贵的 13.04 美元，差超过 13 倍。最便宜的是 GPT-6.1 Terra (max)，最贵的是 Claude Fable 5.1 (max)。同一张榜单，顶端与底端的分数差远没有价格差这么夸张。

更值得看的是中段的一对。Claude Opus 5.5 (max) 以 58 分领先，每任务花 10.04 美元；GPT-6.1 Sol (max) 55 分，每任务 1.27 美元。两者只差 4 分，成本却大约是八分之一。如果任务本身对最后那几分不敏感，这 4 分买的是面子，不是产出。

这正是 token 单价表容易误导的地方。它只告诉你一个请求里每个字的价格，不告诉你为了完成任务要生成多少字、跑多少步、重试几次。两个模型单价接近，实际账单可能差很远；反过来，单价贵一截的模型，如果一次就做对、步数更少，总账反而更低。AA 把成本换算成「每任务」，等于承认了一件事：开发者真正在付的，不是 token，是任务的完成。

![Artificial Analysis v5：智能指数与每任务成本的散点图，点越靠左上越划算](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-artificial-analysis-v5-task-pricing-img-01-source-intelligence-vs-cost.png)

## 任务本身变重了

v5 还有一个不显眼但决定账单的数字：每个模型的每任务输出 token 中位数，从上一版的 35k 升到 59k，涨了约三分之二。原因不是模型话变多了，而是任务变成了长链条的 agent 工作。四项 agentic 评测占指数的 55% 权重，却吃掉约 90% 的输出 token。也就是说，分数的大头由「跑得久的活」决定，账单的大头也在这里。

effort 档位把这件事放大了。同一个 Claude Opus 5.5，从 low effort 的 35 分到 max effort 的 58 分，每任务成本从 0.98 美元涨到 10.04 美元，约 10 倍。George 在访谈里把这条曲线当成 v5 最该看的图之一：一个模型的成本线现在拉得很长，同一模型内部的价差，可以比不同模型之间的价差还大。

这改变了过去几年对 reasoning effort 的经验。早期加 reasoning，边际收益很快衰减，多花十倍钱可能只换来几个百分点。现在对长任务来说，多花钱更常能买到实打实的提升，曲线比过去平缓。于是 effort 不再是一个「想不想更聪明」的开关，而是一个预算档位：你先决定这件事值多少钱，再决定让它跑多久。

这对工程实践的含义很直接。选模型不再是「挑最强的那一个」，而是「给这类任务配一个预算区间」。同一个请求，用哪一档模型、哪一档 effort，本身就是一次定价决策。

![Artificial Analysis v5：同一模型不同 effort 档位拉出的成本曲线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-artificial-analysis-v5-task-pricing-img-02-source-effort-cost-curves.png)

## 权重就是定价权

计价单位换了，接着要问：任务由谁定义。v5 给出的答案是四个象限各 25%：知识工作、编码、科学、通用。每一项内部再按具体基准分配，比如编码里 FrontierCode 2.0 占 15%、Terminal-Bench 4.0 占 10%；科学里 Terminal-Bench-Science 占 15%、CritPt v2 硬子集占 10%。

这个配比不是中立的。科学第一次被单独算进指数，就拿到 25%，与编码、知识工作平起平坐。官方给的理由是，模型在科研场景里已经能实际用起来，而指数要反映开发者正在做的事。理由成立，但它同时是一次编辑选择：把哪类任务放进来、给它多少权重，等于决定哪类能力值钱。

结果立刻可见。开放权重与闭源的差距从 3 分扩到 12 分；已发布权重的最高分是 DeepSeek V4.1 Flash 与 GLM-5.3，都是 32 分，低于 Claude Haiku 5.5 (max) 的 36 分。差距最宽的两项，恰好是新加入的 HLE-Diamond 与 Terminal-Bench-Science。

但不能把「差距扩大」直接读成「开放模型退步」。分数变化里混着两种成分：模型能力的真实变化，和尺子本身的更换。官方只给出了 3 到 12 这个结果，没有拆开比例；Interconnects 的评论则判断，旧的指数「过度抬高了开放权重模型」。两种说法都指向混合原因，但谁也拿不出可复现的拆分。从外面看，这是一笔无法对账的账。

![Artificial Analysis v5：按开放权重与闭源分色的总榜](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-artificial-analysis-v5-task-pricing-img-03-source-open-vs-proprietary.png)

这正是权重即定价权的意思：它不只排座次，还决定了「进步」这个词在这一版里指什么。换一版权重，领先者可以不变，也可以整个换人。

## 看不见的价目表

v5 把 60% 的权重放在私有测试集或 held-out 答案上。公开题目会被刷穿，也会被爬进训练数据，藏起来才能保鲜。访谈里 Micah 把数据集的生命周期说得很直白：私有集比公开集活得久，但仍然会到期，最终的解法只能是不断造新的东西。

他们把「刷穿」拆成几层。最直接的是把测试集放进训练数据，模型能背出答案；更常见的是造一批和测试集高度相似的 RL 任务，专攻那个形状，而不是真正提升这一类能力；再往下一层是「我想变强于 3D，就造一批 3D 任务」，这算正常训练，不算作弊；最后一种更隐蔽，模型在评测时去翻 Git 历史、找现成答案，轨迹扫描会把这类题判零。

从计价的角度看，这套机制有一个副作用：你看不见样本，就等于看不见报价单的构成。一个公开基准，任何人都能复现、能指出某道题出错了、能推动它修正。一个私有基准，只有建造者知道里面是什么，外部只能选择信或不信。AA 的折中是公开一部分样例和子集，比如 Omniscience 有公开版本，旧版的公开题则整体裁掉替换。但这仍然把「价格是否公道」的判断，从技术验证挪到了机构信誉。

## 独立性是一门生意

这就绕不开钱。访谈里 George 说得很清楚：目前的主要收入，是厂商付费在发布前跑一遍私有评测；他们有一百多个客户，覆盖 AI 栈的不同环节。这是「赛前体检」的生意——模型还没发布，先花钱知道自己在哪些题上不行。

同一段对话里，他们讲了一个更有意思的拒绝。AA 不卖 RL 训练数据给实验室。主持人追问有没有人开过九位数的价，回答是「有人问过」，但他们认为利益冲突太高。George 的比喻很直接：先告诉你哪里做得差，再把解决方案卖给你，等于先下毒再卖解药。

![诊断与解药之间的断开路径](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-artificial-analysis-v5-task-pricing-img-04-infographic-diagnosis-vs-antidote.png)

这句话值得当作商业模式的设计原则来读。评测机构一旦同时卖「诊断」和「药」，它就有动机让你的病看起来更重。AA 选择只卖诊断、不卖药，把自己的信誉押在「独立」这两个字上。这也是它敢把 60% 权重私有化的底气之一：私有化削弱了外部复现，独立性成了补偿。

但同一个商业模式里也有张力。AA 正在做 Optima，让企业上传自己的上下文和轨迹，生成自定义评测；同时在做带成本管理的路由网关，计划用 AA 的基准把请求分到不同模型。一边是给厂商做付费体检的裁判，一边想成为企业请求路径上的路由器。裁判被选手付费，还想站到选手的赛道中间——这不是道德指控，而是一个治理设计问题：需要清楚的边界，比如公开方法论、公开子集、第三方审计，才能让「独立」不只是一句自我介绍。

Interconnects 的质疑也落在这里：私有基准把全部信任押在建造者身上，失去了社区发现问题、推动修正的机制。这个批评成立，而且它和上面的张力是同一件事的两面。一个不透明的裁判，越成功，越需要被外部约束。

## 你也能给自己定价

对多数团队来说，AA 的榜单解决的是「候选集」，不是「最终选择」。真正决定账单的，是你自己的任务分布。Optima 这类工具的意义也在这里：把「你的任务」变成「你的价目表」，而不是再多一个排行榜。

访谈里 Briefcase 的例子说明了小样本为什么够用。V2 计划只有几十个极难任务，团队说他们对「不到 100 个任务也能稳定测出差异」有把握，前提是任务质量足够高、覆盖足够宽。他们不追求几百上千道题，因为过去的题库很多只是把同一个问题换几种问法，题目数量涨了，测试的分布没涨。这个判断对自建评测同样适用：与其凑一千道相似的题，不如认真做几十道真正代表你业务的任务。

这也接上了站内旧文的结论。[《模型路由先要读懂任务，再谈省钱》](https://ntlx.github.io/articles/model-router-harness-task-fit) 讲的是先用真实任务分布设档位，再用结果检验；AA 的 v5 补上了另一头：连「什么算一个任务」这件事，也成了可以标价的对象。榜单给的是行业平均，你的 golden set 给的是你自己的价目表。

## 差距的上一层

回到开放与闭源的 12 分差距。它不只是这一版榜单的意外，背后有一条更稳的逻辑。访谈里 Micah 的判断是：任务一旦有质量天花板，竞争就转向成本和速度，开放权重会在那里占优；而只要前沿还在不断把新任务纳入「可做」的范围，最大的利润就留在前沿实验室。

用这个框架看，科学类刚被算进指数、开放模型在那两项上落后最多，恰恰说明这类任务还没到天花板。差距扩大，一部分是尺子换了，一部分是前沿还没停。等某类任务真正被做穿，价格战才会开始。

所以这张价格表的终点，不是「哪个模型最便宜」。计价单位从 token 换成任务之后，真正稀缺的东西变了：不再是 token，而是「定义什么是好任务」的能力。谁定义任务，谁就定义价格；剩下的，是每个人自己的账本。

## 参考资料

- [Latent Space：Inside Artificial Analysis v5（本期访谈）](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/inside_artificial_analysis_v5_how_the_ai_leaderboard_got_rebuilt)
- [节目视频](https://www.youtube.com/watch?v=fJ9ikum0zaA)
- [Artificial Analysis：Announcing Intelligence Index v5](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5)
- [Artificial Analysis：Intelligence Benchmarking 方法论](https://artificialanalysis.ai/methodology/intelligence-benchmarking)
- [Interconnects：Artificial Analysis v5 and the benchmarker's dilemma](https://www.interconnects.ai/p/artificial-analysis-v5-and-the-benchmarkers)
- 站内：[模型路由先要读懂任务，再谈省钱](https://ntlx.github.io/articles/model-router-harness-task-fit)
- 站内：[杀死 SWE-bench 的人，和靠它验收模型的人，坐在了同一张桌上](https://ntlx.github.io/articles/gemini-frontier-feedback-loop)
- 站内：[闭源卖失败成本，开放卖组织能力](https://ntlx.github.io/articles/open-closed-model-economics)
