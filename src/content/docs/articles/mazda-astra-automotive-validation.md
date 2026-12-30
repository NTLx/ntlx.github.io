---
$schema: starlight
title: 车头省下的风，在车尾还了回去：Mazda 与 OpenAI 的 Agent 仿真闭环
description: OpenAI 与 Mazda 的 Agent 设计实验里，车头局部指标降了 12.8%，整车阻力反而上升。读完全文与引用论文，我关心的是：生成变便宜之后，验证怎样变成瓶颈。
date: 2026-12-30
category: ai-agents
tags: ["AI Agents", "Multi-Agent", "Agent Evaluation", "Agent Skills"]
primarySourceUrls: ["https://openai.com/index/mazda-openai-automotive-design-astra/"]
---

2026 年 12 月 9 日，OpenAI 发布了与 Mazda 合作的一篇工程案例。里面有一处很值得停下来看的结果：一个重新设计的车头面板，在 OpenFOAM 仿真里把局部总压亏（local total-pressure deficit）降低了 12.8%，比量产面板更“顺”；Mazda 随后用 STAR-CCM+ 做整车的高保真时变仿真，得到的却是整车总阻力上升。原文给出的解释很具体：车头省下的那部分能量没有消失，它被导向车身两侧，绕过车身之后在车尾卷起，搅乱了尾流，尾部多出来的阻力盖过了车头的收益。

这个结果之所以值得写，是因为它出现在 2026 年最受关注的一类叙事里：让 Agent 进入真实的工程与物理仿真流程。OpenAI 在 11 月 3 日的[《Accelerating engineering for the physical world》](https://openai.com/index/accelerating-engineering-for-the-physical-world/)里预告了与 Mazda 的研究合作，说会在“coming months”分享更多进展；12 月这篇就是后续报告。我读完正文、脚注和它引用的公开论文后，最想讨论的是这则案例自己暴露出来的线索：当生成设计变得越来越便宜，系统的瓶颈会一路转移到验证那一侧，而验证偏偏是最难自动化、也最容易被当成形式的那一环。

![文章核心信息图：局部优化与整车验证、多 Agent 协作、代理模型误差与证据边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-mazda-astra-automotive-design-img-00-infographic-core-summary.png)

## 局部赢了的车头，整车为什么更费油

先把原文里两条线放在一起看。碰撞安全团队那条线相对顺利：起点是一个矩形毛坯，要做的是碰撞时吸收尽可能多能量的吸能盒（crash can），约束是把传递给车身其余部分的峰值力压在指定上限以下。OpenAI 把 Mazda 的设计与仿真规范写成了 Codex skills，Astra 用这些 skills 在 Siemens NX 里探索不同的三维形状，用 HyperMesh 把模型剖分成网格，再跑碰撞仿真，通过分析零件在仿真中怎样折叠，决定下一轮往哪里改。数十轮迭代后，它找到一个设计：仿真中吸能接近矩形毛坯的两倍、重量更轻、传递的峰值力相同。注意原文的限定：这些结果都在仿真里。

![crash can 闭环：在 Mazda 既有工具链与约束里迭代，结果为仿真结果](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-mazda-astra-automotive-design-img-01-flowchart-crash-can-toolchain.png)

空气动力学那条线则拐了一个弯。优化对象是连接格栅和引擎盖的前脸上部面板（face upper）。约束很具体：安装点不能动，面板向外延伸的范围也有限制；目标是让气流更久地贴着表面走，衡量指标是局部总压亏，也就是车头损失了多少能量。Astra 在约 24 小时里测了几十个设计，找到一个局部压力亏比量产面板低 12.8% 的版本，还生成了可视化和报告，解释哪些形状为什么更好。到这里，这是一次标准的“Agent 加速迭代”的胜利叙事。

转折来自 Mazda 的整车仿真。用 STAR-CCM+ 跑完整个车身随时间变化的气流之后，车头那点改进还在，整车总阻力却上升了。物理原因并不复杂：气流越过车头时保留下来的能量更多，它顺着车身两侧往后走，在车尾卷成一个更乱的尾流；尾部新增的阻力比车头省下的更多。局部指标只量了车头那一段能量损失，量不到下游的后果。原文没有把这个结果藏起来，反而把它写成了整件事转折的起点：既然单点最优会把问题推到别处，那就得把整车当成目标，让多个 Agent 一起改。

## 16 个 Agent 和一块共享留言板，工具链没有换

随后的做法是：针对一辆 2017 款 Mazda CX-5，组建 4 支团队、每队 4 个 Agent（1 个 lead 带 3 个分别负责车身不同区域的 Agent），每个 Agent 由一个内部 OpenAI 模型驱动，共同目标是降低整车总阻力。团队之间通过共享留言板交换设计、结果和观察，也可以基于自己或其他团队有希望的设计继续改。原文举了一个具体例子：一队分享了“加长后扰流板、重塑后角”的方案，另一队把它复现出来，叠加上自己正在做的车头与车轮改动，再测试一种替代的扰流板形状，比较之后把更有希望的设计送进更长时间的 OpenFOAM 仿真，估计比基线 CX-5 的阻力低 9.3%。

这里有两件事让我在意。

第一，Agent 并没有绕开工业工具链，反而被约束在里面：Mazda 的规范和流程成了 Codex skills，改形、网格、求解分别落在 Siemens NX、HyperMesh、OpenFOAM、STAR-CCM+ 这些既有工具上。它做的是在这些工具之间反复试、根据仿真结果改，并没有发明一套新物理。

第二，9.3% 这个数字前面的动词是 estimated，它来自更长一次的 OpenFOAM 仿真，仍然不是风洞或道路实测。这个案例里每次“看起来更快”的环节，后面都紧跟着一个“还不够快”或“还不够真”的环节：单点优化被整车仿真推翻，并行设计被仿真时长拖住，于是才有了后面的代理模型。

共享留言板让我想起自己此前读 Agent swarm 时写下的判断：[《消息板省得掉中转，省不掉隔离和验收》](https://ntlx.github.io/articles/agent-swarms-shared-board)。Mazda 这个案例给出了一个正面的样本：跨团队的设计组合确实靠共享板发生了；但它同时说明，共享板上的东西只是候选，谁说了算仍然要由更高保真的那一层来裁决。原文没有讲这些 Agent 之间如何互相验证估算、有没有隔离与回滚，这部分在案例里是空白。

![共享留言板上的跨队组合与更高保真仿真裁决](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-mazda-astra-automotive-design-img-02-flowchart-shared-board-combination.png)

## 0.95% 的平均误差，和 8% 的预测收益

随着并行探索的设计变多，仿真时间成了瓶颈。原文写得很直白：高保真物理仿真每个设计可能要跑数天到数周。于是他们转向代理模型（surrogate）：用一个便宜的近似模型去预测高保真仿真的结果，再用它来筛选设计。测试用的是开源的 DrivAerML 数据集：Ashton 等人 2024 年发布，基于 500 个参数化变形的 DrivAer notchback 通用车，由高保真 CFD 生成，采用 CC-BY-SA 许可（[arXiv:2408.11969](https://arxiv.org/abs/2408.11969)）。Astra 在两种设置下被评估：不提供训练样本、直接预测测试车表面压力和壁面剪应力的 zero-shot；以及先用一部分训练车的仿真数据建成代理模型，再预测测试车。

结果按原文：预测整车阻力的平均误差，从 zero-shot 的 5.7% 降到用 67 辆车训练的 1.14%，再用 400 辆车训练降到 0.95%。原文还说这个结果超过了在该数据集上专门训练的 NVIDIA DoMINO 代理模型（[arXiv:2501.13350](https://arxiv.org/abs/2501.13350)），不过没给出对方的具体误差数字，这个对比我只能记下结论，没法在这里复算。接着，Astra 用自己建好的预测模型，在 4 小时的主动搜索里试了 1,200 多个设计（按平均算约每小时 300 个），找到一个预测整车阻力比基线低 8% 的设计。

把这两组数放在一起，才能看出这一步把问题挪到了哪里。0.95% 是平均误差，8% 是模型预测出来的收益，后者大约是前者的 8 倍多，看着似乎“信得过”。但优化器做的事，恰恰是在 1,200 多次尝试里挑出模型最喜欢的那个设计：平均误差小，不等于每个方向上的误差都小；它可能系统性偏高，也可能在某些形状附近突然变大。原文自己点破了这个风险：“agents may find designs that exploit the surrogate’s errors rather than improve real aerodynamic performance”。代理模型越便宜、被优化的次数越多，它自身的误差就越容易变成搜索的目标。

这也让我重新看待[《物理世界不能靠堆 Token》](https://ntlx.github.io/articles/physics-foundation-models-neural-operators)里讨论过的神经算子与物理基础模型。那篇文章关心的是如何让模型学会连续物理世界的规律、绕开网格离散化带来的维数灾难；Mazda 这个案例补上了落地的一端：就算近似模型足够准，工程流程里仍然要回答“什么时候信它、什么时候必须回去跑高保真”。原文把这点写成了研究方向：教 Agent 判断何时依赖近似预测、何时投入高保真仿真。我的理解是，这其实是一道评估设计题：代理模型准不准只是其中一半，另一半是你能不能发现它在哪些设计上不准。原文也说，随着代理模型接管搜索，它的精度和有效域（domain of validity）会成为新的瓶颈。

![代理模型的信任边界：平均误差、有效域与高保真验证的决策路径](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-mazda-astra-automotive-design-img-03-flowchart-surrogate-trust-boundary.png)

## 从车头面板到下一批训练题

原文有一节标题叫 Turning workflows into training tasks。OpenAI 把在 Mazda 项目里遇到的仿真优化问题——流体动力学、结构力学、机器人学——做成了内部模型的训练任务；然后在模型训练时没见过的任务上评测：降低汽车阻力、设计承受不同载荷的自行车架、构建能操作物体的机械手，模型输出由仿真工具按功能目标打分。结果是：给定更多推理时间时，内部模型的平均表现从 0.26 升到 0.52，而 Astra 保持在 0.21 到 0.25 之间。

这组数字很粗略：原文没说任务有多少道、分数怎么算、那个内部模型是什么，也只给了一个平均值区间。但它指向的方向很清楚：这场合作留下的不只是某个车头面板或吸能盒的“设计答案”，还有把真实工程流程转成训练任务的路径。这和 OpenAI 对 FDE 的公开说法能对上：[《What FDE means at OpenAI》](https://openai.com/index/forward-deployed-engineering-means/)把 deployment gap 定义为“模型看起来能做”与“人们能可靠用它工作”之间的距离，并说如果每隔几个月就把自己变得不必要，FDE 团队就尽到了职责（2026-10-22）。从外部看，Mazda 项目同时在做两件事：用今天的模型解决客户的具体工程问题；把客户现场暴露出的边界变成下一代模型要学的题。我此前在[《Agent 上线，谁替它签字？》](https://ntlx.github.io/articles/anthropic-fde-agent-signoff)里写过，FDE 的产出往往是一套验收与责任链，而不只是一个能跑的 demo。这里的 Codex skills、仿真工具链和留下的训练任务，是同一件事的另一种形式。

还有一处边界值得单独说：原文里的模型名字并不统一。正文一会儿写 Astra，一会儿写“an internal OpenAI model”；11 月 3 日的预文提到的是 GPT-6 Astra；而 OpenAI 在另一篇[发布文](https://openai.com/index/introducing-gpt-6-3-astra/)里介绍了 GPT-6.3 Astra。把它们直接当作同一个模型，是读者很容易顺手做出的推断，但原文没有这么写。我在材料里只按原文分别记录，不替它补上版本号。

![从 Mazda 工程现场到下一批训练题的 FDE 能力反馈环路](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-mazda-astra-automotive-design-img-04-framework-fde-training-loop.png)

## 如果要搬进自己的流程

我没有在 Mazda 或 OpenAI 工作，也拿不到他们的仿真数据，所以这篇文章不能证明 Agent 比传统流程更快或更好：原文没有人类工程师或传统优化方法的对照，也没有任何风洞、实撞或道路实测结果，所有数字都停在仿真或预测层。能确定的是这套闭环长什么样，以及它在哪些环节把验证摆在了生成前面。

**先定“终局裁判”，再选“便宜代理”。** 原文最有价值的数字未必是 12.8%；更值得看的是整车仿真把 12.8% 否掉的那一下。如果在流程里只挂一个局部指标，Agent 会非常忠实地把它优化到极致，然后问题被搬到别处。把高保真仿真或真实实验设为不可跳过的关卡，比换更强的模型更早决定结果。

**给每个近似模型配一张“误差地图”。** 平均误差 0.95% 不能回答“在这个设计附近它错多少”。代理模型需要独立的验证集、对探索区域的误差监控，以及对“被优化器利用”的预设防线；原文自己都把这列为研究问题，说明它还没被解决。

**共享板产出候选，不产出结论。** 跨团队共享确实促成了设计组合（后扰流板、车头与车轮），但共享的中间结果需要有人或某个更高保真的步骤负责验收。否则消息板只是把错误传得更快。

**把验证成本算进预算。** 设计生成变便宜之后，账单会转移到仿真、评估和人工判断上。原文选择用代理模型把 4 小时塞进 1,200 次尝试，但省下的仿真时间最终要在“信任度”上付回来。

另外，原文的 7 个媒体项（6 段循环播放的视频和 1 张示意图）我逐个查看过，其中图 6 的替代文本写的是 5.69%，正文写 5.7%，是同一个数的舍入。原文脚注写明这些 Mazda 素材经 Mazda 公司同意使用、禁止在其他地方再发布，所以我没有复用原图，文中的图和视频只看作核对证据。

回到最开始那个车头。局部总压亏降了 12.8%，整车仿真把它退了回来；代理模型把 4 小时变成 1,200 次尝试，又把“该不该信它”留成了下一个问题。生成越来越便宜的时候，愿意为“判得准”付出多少时间和算力、把哪一道验证设为不可跳过，恐怕才是这套系统里更值得提前想清楚的部分。

## 参考资料

- [How Mazda and OpenAI are rethinking automotive design with Astra — OpenAI（2026-12-09）](https://openai.com/index/mazda-openai-automotive-design-astra/)
- [Accelerating engineering for the physical world — OpenAI（2026-11-03）](https://openai.com/index/accelerating-engineering-for-the-physical-world/)
- [Introducing GPT-6.3 Astra — OpenAI](https://openai.com/index/introducing-gpt-6-3-astra/)
- [What FDE means at OpenAI — OpenAI（2026-10-22）](https://openai.com/index/forward-deployed-engineering-means/)
- [Forward Deployed Engineering — OpenAI](https://openai.com/business/forward-deployed-engineering/)
- [DrivAerML: High-Fidelity Computational Fluid Dynamics Dataset for Road-Car External Aerodynamics — Ashton et al., 2024（arXiv:2408.11969）](https://arxiv.org/abs/2408.11969)
- [DoMINO: A Decomposable Multi-scale Iterative Neural Operator for Modeling Large Scale Engineering Simulations（arXiv:2501.13350）](https://arxiv.org/abs/2501.13350)
- 站内相关：[物理世界不能靠堆 Token](https://ntlx.github.io/articles/physics-foundation-models-neural-operators)、[消息板省得掉中转，省不掉隔离和验收](https://ntlx.github.io/articles/agent-swarms-shared-board)、[Agent 上线，谁替它签字？](https://ntlx.github.io/articles/anthropic-fde-agent-signoff)
