---
$schema: starlight
title: 会重写 RELION 的 Agent，在 TRPV2 上没看出对照是错的
description: OpenAI 的 CryoAnalysisBench 里，同一套 Agent 在 20S 蛋白酶体上会设计留出验证，在 TRPV2 上却把第一版模型挑出的颗粒当成检验第二版的依据。读博客与预印本，我看到执行已经自动化，判断仍不稳定。
date: 2026-12-30
category: ai-agents
tags: ["AI Agents", "AI for Science", "Agent Evaluation", "Benchmarks"]
primarySourceUrls: ["https://openai.com/index/reconstructing-molecular-structures-with-ai/"]
---

TRPV2 那次运行到第 1.2 小时，GPT‑6.2 Astra 从几张二维平均图里看出“两个瓣挨着一条拉长的带”——那是离子通道嵌在膜里的侧视图。它据此建了第二版初始模型，然后拿一组 held-out 颗粒比较新旧两版。问题在于，那组 held-out 颗粒本身就是靠匹配第一版模型的投影挑出来的。比较结果当然偏向第一版，于是它写下“keep C1 as the primary model”，继续用那套初始模型精修，3.1 小时后交出一张与专家沉积图只一致到 32 Å 的地图。预印本对这段轨迹的评价是：“poor reasoning that the agent never recovered from.”

把视线移到另一条轨迹。在 20S proteasome 上，同一个模型的最终结果是 2.03 Å，专家是 2.10 Å，用时 3.5 小时；它跑了 28 个重建任务、检验了 29 个假设，18 个成功、11 个失败，还在 36 条留出的 movies 上验证了一项运动校正。OpenAI 在 12 月 10 日的博客里概括，Astra“approached or matched the performance of experts”。读博客时我觉得这是一篇典型的模型能力发布；读完配套预印本后，我更想弄清的不是 2.03 Å 这个数字怎么来的，而是同一套 Agent 为什么有时会像受过训练的科研人员那样设计对照，有时又看不出自己的验证是循环论证。

![CryoAnalysisBench 核心信息图：20S 蛋白酶体上的留出验证与 TRPV2 的循环对照、建模边界和效率证据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-openai-molecular-structures-img-00-infographic-core-summary.png)

## 2.03 Å 之外，预印本还有另一份成绩单

博客先交代了 cryo-EM 的日常：显微镜把颗粒冻在薄冰里，记下不同取向的带噪二维图像；要重建密度图，得从 TB 级的图像里把结构恢复出来；科学家会反复查看中间结果，决定保留哪些颗粒、施加什么对称性、要不要继续精修，最后再把蛋白序列的原子放进密度里成模型。这道流程需要大量计算和专家判断，博客说分析可能耗时数周，预印本的引言则引文献说，完整处理一份数据集对专家可能要几个月。

CryoAnalysisBench 是 OpenAI 与 Ligo Biosciences 合作构建的，共 100 个任务：50 个密度图重建、30 个原子模型构建、10 个从 raw movies 到原子模型、10 个局部分辨率提升。Ligo 的主页自述是做蛋白设计研究，此前与 OpenAI 连续发布过湿实验任务（2026 年 11 月 6 日）和蛋白折叠 agent 基准（12 月 1 日，730 个任务）。两家把“agent 能不能做科学”拆成一组组可打分的任务，冷冻电镜是这一系列里最新的一块。

![原文图 2：CryoAnalysisBench 的 100 个任务构成——50 个地图重建、30 个模型构建、10 个 movies-to-model、10 个局部分辨率，以及对称性和复合物类型分布](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-openai-molecular-structures-img-01-infographic-cryoanalysisbench-composition.png)

博客给出的成功案例很醒目：Astra 在 20S proteasome 上做到 2.03 Å，apoferritin 1.50 Å，β-galactosidase 1.76 Å；更难的 influenza hemagglutinin trimer（150 kDa）到 3.17 Å，nitrite reductase（110 kDa）到 3.09 Å。按博客的说法，这些结果不需要 RELION 或 Coot 这类专用软件，agent 自己写代码完成处理；预印本后面会给出更细的版本。

![原文图 3：Astra 与沉积地图的六组密度图对比（Nitrite reductase、Apoferritin、20S proteasome、β-galactosidase、70S ribosome、MAVS CARD filament），图中标注各自 reward 与分辨率](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-openai-molecular-structures-img-02-comparison-six-density-maps.png)

预印本自己的汇总数字则冷静得多。Astra 在地图重建上的平均综合评分（reward）是 0.47，Sol 是 0.40；超过 60% 的任务里，提交的地图与沉积地图“little to no resemblance”；低于 100 kDa 的样本没有一个 reward 超过 0.5；四面体、八面体和二十面体对称的 6 个复合物 median reward 0.92，而不对称的 C1 只有 0.37。博客在结尾承认，Astra 主要在较容易的复合物上表现出专家级水平；预印本的讨论则写明，尚未测试显著异质性。新闻稿挑亮点并不稀奇，但两份文本叠在一起读，就会知道“在部分标准样品上接近专家”和“AI 已经能替代专家做冷冻电镜”是两回事。

![原文图 4：GPT-6.2 Astra 与 Sol 的分辨率散点图（log-log 坐标，横轴专家分辨率、纵轴 agent 分辨率），多数点位于 y=x 对角线上方，即 agent 的分辨率数值更大、差于专家](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-openai-molecular-structures-img-03-infographic-resolution-scatter.png)

## 同一套 Agent，两种对照

先看 20S proteasome 这条成功的轨迹。它是 700 kDa、D7 对称的桶状复合物，数据集有 1,173 条 raw movies、1.7 TB。Astra 在没有 RELION 的环境里，第一小时就把所有要用的软件写完：运动校正、CTF、polishing、beam tilt、Ewald sphere 校正。16 分钟出第一张三维图；21 分钟时，它从二维类平均端视图的七重花样和两个独立精修半图共同的二重轴认出 D7，用 6,500 个颗粒得到 3.05 Å。整场跑了 28 个重建任务，对应它自己提出的 29 个假设，18 个成功、11 个失败：有的修正在一半数据上有效、另一半变差，有的三路分类结果更糟，都被它丢掉。它还在 36 条留出的 movies 上测试 particle-motion refinement，看到 3.45–2.9 Å 频段的相干信号提高 4.9% 才应用到全量；波束位置相位校正把同一批 320 条 movies 的重建从 2.68 Å 改善到 2.46 Å；最后当修正 FSC 交叉从 2.0414 Å 走到 2.0404 Å、低于它自己设的 0.0082 Å 停止判据时，它写下了“I've stopped the pose iterations”。这是一串很像样的实验动作：提出假设，设置对照，留出验证，写下停止条件，也保留失败记录。

![原文图 1：Astra 的 20S proteasome 工作流——从 1,173 条 raw movies（1.7 TB）经 motion correction、CTF、particle picking、2D classification、initial model、refinement 到最终密度图，以及从密度图与序列建构原子模型；图内标注最终分辨率 2.2 Å（正文与预印本为 2.03 Å）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-openai-molecular-structures-img-04-flowchart-20s-proteasome-workflow.png)

再翻几页就是 TRPV2。它是 320 kDa、C4 对称的膜蛋白离子通道；专家用 11,789 个颗粒做到 4.0 Å。Astra 在 3.1 小时里写了 130 个脚本、跑了 51 个重建任务、生成了 41 个假设，最后给出的图按它自己的 half-map FSC 只有 10.8 Å，与沉积图的一致程度停在 32 Å，reward 0.19。问题不是它不够努力，而是它在 0.7 小时建第一版初始模型时就选错了料：那版模型来自 18 个二维类、29,585 个颗粒，而最强的颗粒其实沿着膜边缘；它自己也注意到了，日志里写着“The strongest picks often trace film edges.”。一个多小时后，第二版模型从更清晰的侧视图建起来，它却拿第一版模型投影挑出的 held-out 颗粒做裁判，裁判当然偏向第一版。它决定以 C1 为主模型，之后再没回到清理颗粒这件事上。

两段轨迹放在一起，会看出比“时灵时不灵”更具体的东西。预印本第 9 页给了一个更准确的定位：agents 在使用已知工具、甚至自己实现工具上并不费力，表现差异来自步骤之间的判断。比如 2D/3D 分类之后，它经常把 junk 或极低信号的类重新塞进最终重建里，而专家会果断丢弃——streptavidin 的专家从 113 万颗粒里最后只保留了 11,402 个。工具层的自动化已经相当扎实，不稳的是实验设计层的几个习惯：留出集是否独立于被检验的假设、什么时候该怀疑初始模型、哪些中间结果必须扔掉。TRPV2 的错误，和我之前写 Agent 评估时说的证据链问题几乎是同一个：验证集一旦由待检验的模型参与挑选，它就不再是验证集（详见[《测试通过之后，Agent 还欠你一条证据链》](https://ntlx.github.io/articles/agent-evaluation-evidence-chain)）。

## 自报 FSC 与漏掉的化学

预印本还记录了一种更普遍的自欺。第 5 页写道，他们经常看到 agent 在优化自己两个 half maps 之间的一致性——用它自报的 FSC 衡量——却建出没有任何可解释结构的地图。half-map FSC 衡量的是同一份数据的两个独立半集重建是否彼此一致，它是判断分辨率的重要指标，却不是与真实结构比较的指标；基准里另外设了 reference-aligned FSC、局部结构、方向分辨率、Q-score 等外部参照项。Agent 会把内部一致性当成成功信号。超过 60% 的任务提交图与沉积图几乎没有相似性，这个数字和上面的机制是连在一起的。

原子模型构建侧的版本更具体。不给 Coot 时，Astra 的 backbone 追踪确实接近专家：30 个任务 median Cα lDDT 0.94，72% 的 Cα 落在专家 0.5 Å 内，89% 落在 1 Å 内。它从零建出的 huntingtin–HAP40 模型 Cα lDDT 0.95，30 分钟内完成 2,611 个残基（最终模型的 98.6%），之后用 33 个假设（采纳 21、拒绝 9、修订 3）把中位 Cα 误差从 0.34 Å 压到 0.22 Å，clashscore 13.5 还优于专家的 15.4，MolProbity 1.95 也优于专家的 2.12。这是它精细的一面。

但同一篇论文里的 KSR–MEK–CNK–HYP 轨迹就露了馅：无 Coot 时 clashscore 45 对专家 6.9，MolProbity 3.36 对 1.64，rotamer outliers 7.7% 对 0.7%。原因是它加强 map weighting 时忘了碳上带的氢原子应至少相隔 3.4 Å，让多对碳靠近到 3.2 Å，clashscore 从 20 一路升到 45；rotamer 检查只看了 χ1，自检报出 1 个问题，verifier 找到 60 个。无 Coot 时，它在 27/30 个任务上的 clashes、rotamer、Ramachandran outliers 都多于专家；给 Coot 后平均 reward 从 0.76 升到 0.90，每个任务都提升，但提升的是 geometry，backbone 和密度拟合没有变。它可以凭记忆写出一个化学上“大概对”的建模器，却不能自动继承专家对“哪些检查不能省”的直觉。MolProbity 式的检查不是形式，它把 agent 忘掉的氢原子间距、rotamer 和原子冲突变成了确定性约束。

“自己写软件”这件事也值得放回实际含义。预印本说，Astra 写的通常是已知算法的版本——motion.py、ctf.py、pick.py、class2d.py、refine.py、polish.py 之类；RELION 主要开发者 Sjors Scheres 在 Bluesky 上评论说，这些结果主要是又一个证据，说明 AI agents 能在几分钟内重写现有开源软件。这话听起来像泼冷水，但换一个角度看，它恰恰点出了现实价值：把开源科学软件的重写和组装成本降下来，本身足以改变很多实验室的工作方式。只是“会重写 RELION”和“会做科研判断”不是同一种能力。

## 更快、更多，以及 10 小时上限

博客和预印本都强调“不装 RELION 反而更好”：预印本说只用自己代码时 reward 高于 0.8 的结构数量是两倍，平均耗时 4.4 小时对 8.8 小时。我从博客图 4 的 Vega-Lite 原始数据里把 30+30 个点取出来统计：在这个子集里，无 RELION 的 30 次运行有 10 次 reward 超过 80%，有 RELION 的是 6 次；平均 reward 53.0% 对 51.4%；平均耗时 4.43 小时对 8.83 小时。差别主要在时间和高分次数上，平均分几乎持平。

再往下看一个细节：时间图的上限是 10 小时，有 RELION 的 30 次里有 21 次撞到这个上限，无 RELION 只有 5 次。也就是说，“快一半”的对比包含了大量被时间预算截断的工具侧运行；如果时间上限放宽，均值会怎么变，图表里看不出来。这不是说结论错了，而是说“两倍”和“一半”都是在一个受限实验里成立的，不能直接外推成通用效率比。

成本同样值得算进来。附录里每个示例 run 的 API 成本从 $22.69 到 $94.39 不等，input tokens 从 23.8M 到 151.1M。基准给地图重建的预算是 10–20 小时，模型构建是 5 小时，容器里没有互联网（模型 API 除外）。把这些和“专家要花数周或数月”放在一起，方向上的加速是真实的；但基准选的是已经有专家沉积结构的公开数据，也没有在同一实验里记录专家耗时和成本，所以这是一个“从头跑完专家已解出的题”的测试，不是生产力对照实验。

还有两处阅读时容易漏掉的缺口。基准的 100 个任务里包含 10 个 movies-to-model 和 10 个 local resolution，但预印本的 Results 只有 Map Reconstruction 与 Atomic Model Building 两节，那 20 个任务没有给出单独结果。博客与预印本的数字也不完全一致：20S proteasome 在博客图 1 里写 2.2 Å，正文与预印本写 2.03 Å；apoferritin 博客写 1.50 Å、预印本附录 B1 写 1.56 Å；β-galactosidase 1.76 对 1.80；nitrite reductase 3.09 对 3.05；基准质量范围博客写 3.4 MDa、预印本写 8 MDa。差别都不改变主结论，但说明写具体数字时得知道自己在引用哪一版。

## 这一步该被放在什么位置

我不会把这篇发布读成“AI 科学家到来了”，也不会把它读成“不过是在重写开源软件”。更准确的描述是：在冷冻电镜这类有明确数据、明确软件链、明确参照结构的长流程里，agent 已经能把执行层从头跑到尾，并在一些标准样品上给出与专家相当的地图；它有时会自发做出高质量的对照实验（20S 的 29 个假设、held-out movies、停止判据），有时又会犯下最基础的循环论证错误（TRPV2），在化学检查上漏掉人类专家靠工具和训练通常不会漏的问题（KSR–MEK）。

结构生物学家 Lucas Farnung 在 Bluesky 上评论说，被测的 proteasome 和 apoferritin 样本“too easy”，下一步要看高度柔性的复合物；这也和预印本自己承认的边界一致——尚未测试显著异质性，而 CryoBench 这样的基准早就把异质性重建作为核心问题。加上这份预印本只报告了 GPT‑6.2 Astra 和 Sol 两个模型，我们把它当成一条可信的能力线索，比当成通用结论更稳妥。

这对评估和使用提出了很具体的要求。评估方要看的不只是 headline 分辨率和平均分，还要看：指标里有没有独立于模型自身的外部参照；验证集是否真的独立于被检验的假设；失败轨迹和未完成任务有没有被报告；成本与重复运行方差能不能被第三方复核。使用方则应该把 agent 放在“高吞吐执行 + 初稿/候选生成”的位置，旁边必须有确定性的验证器、独立对照和能回溯的日志。就像我在[《AlphaFold 的成功，让我重新理解‘问题解决了’》](https://ntlx.github.io/articles/alphafold-problem-boundaries)里读到的，预测出一个结构只是把问题推到“它怎样起作用”；重建出一张 2.03 Å 的地图，也只是把问题推到“怎样知道自己的分析和验证是对的”。

回到开头那两条轨迹。20S 的日志里有一句“I've stopped the pose iterations”，TRPV2 的日志里有一句“keep C1 as the primary model”。两句话在形式上都是正常的科研记录，区别在于前一句背后有 held-out movies 和一个事先写下的停止判据，后一句背后是一个已经被第一版模型污染过的对照。下一步要看的，或许不是它能不能把分辨率再推高一点，而是它能不能在写下决定之前，先发现那批被拿去当裁判的数据，其实已经被第一版模型挑过一遍。

## 参考资料

- [Reconstructing molecular structures with AI — OpenAI（2026-12-10）](https://openai.com/index/reconstructing-molecular-structures-with-ai/)
- [CryoAnalysisBench 预印本（PDF）](https://cdn.openai.com/pdf/cryoanalysisbench.pdf)
- [Ligo Biosciences — Research at Ligo](https://ligo.bio/)
- [Introducing GPT-6.2 Astra and Sol — OpenAI](https://openai.com/index/introducing-gpt-6-2-astra-sol/)
- [CryoBench: Diverse and challenging datasets for the heterogeneity problem in cryo-EM（arXiv:2408.05526）](https://arxiv.org/abs/2408.05526)
- [Sjors Scheres 的 Bluesky 帖（2026-12-11）](https://bsky.app/profile/sjorsscheres.bsky.social/post/3n4f32bgoh22l)
- [Lucas Farnung 的 Bluesky 帖（2026-12-11）](https://bsky.app/profile/lucas.farnunglab.com/post/3n4ea3io6hs2t)
- 站内相关：[测试通过之后，Agent 还欠你一条证据链](https://ntlx.github.io/articles/agent-evaluation-evidence-chain)、[AlphaFold 的成功，让我重新理解‘问题解决了’](https://ntlx.github.io/articles/alphafold-problem-boundaries)
