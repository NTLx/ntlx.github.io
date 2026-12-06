---
$schema: starlight
title: 清单帮你挑论文，论文才告诉你成不成立
description: alphaXiv 的年度清单按阅读量排序，量的是注意力。把它当入口可以，当结论不行：同一份清单里，各篇论文的可信度能差好几个量级。
date: 2026-12-06
category: ai-models
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/top_100_papers_of_2026_neurips_2026_preview_with_alphaxiv"]
---

alphaXiv 的年度清单是这么排出来的，节目里说得很直接：先凭直觉和与研究者交流，定下几个大主题；再把候选论文按平台上的阅读量排序，每个主题配固定篇数；然后请领域里的人删掉水分、补几篇被低估的，再塞进一批 NeurIPS 论文。这个流程里没有逐条验证结论的环节，也没有要求同一个结论必须出现在多个实验室的开源项目里。

这套流程解决的是一个真实问题。arXiv 从 2026 年 10 月起把每个人的投稿上限压到每月两篇，可当月还是收到四万多篇。一个人面对这个量级，没有排序根本无从下手。但它也在悄悄替换问题：你想知道哪篇论文更可信，它回答的却是哪篇论文此刻被读得更多。

一份年度清单能替你决定先看什么，不能替你决定什么成立。

![清单量注意力，论文量证据：左侧是注意力坐标，右侧是证据坐标](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-top-100-papers-verification-00-infographic-core-summary.png)

## 清单量的是注意力

阅读量是个诚实的信号，只是它量的是注意力，不是证据。一篇论文被读得多，可能因为题目抓人，可能因为它便宜——跑几个小时 GPU 就能复现，也可能因为它被讲成了一个好故事。这些都和结论是否站得住无关。

节目里自己点破了这件事。今年最火的两篇——递归语言模型和权重空间编程——算力成本几乎为零。低成本让它们容易被更多人读到、转述，于是更容易上榜。这不是清单的错，而是注意力分布的规律：便宜、范式感强的工作天然更容易被看见。

问题出在下游。清单把注意力坐标交给读者，读者却常常把它当成证据坐标用：既然排在前面，应该是好东西；既然大家都在读，应该是真的。这两步之间，没有任何测量。

![清单是注意力坐标，论文是证据坐标：左边是排行榜，右边是带对照组和勾选标记的笔记页](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-top-100-papers-verification-01-comparison-attention-evidence.png)

## 为什么今年的清单长得这么「范式」

有一个机制解释今年这份清单为什么偏向架构、harness、机器人这类方向。节目里反复提到算力：前沿模型已经在所有主流基准上碾压，一个学术团队再想靠「新配方在某个基准上打赢」，成本高到做不动。于是研究往便宜、可复现的地方挪——分析一个机制为什么有效，改一个很少人碰的接口，或者做一个能在家跑的实验。

这对领域是好事，很多有价值的问题本来就不需要大算力。但它带来一个副作用：这些范式型论文的主张，往往只靠一次受控对照来支撑。对照组设得对不对、有没有做一个「什么都不该出现」的检验，直接决定结论是测量还是说法。当清单把这类论文集中推到你面前，读清单的人就得自己补上这一步。

## 三个说法，可信度不在一个量级

同一份清单里，论文的可信度可以差好几个量级。今年有三个常被放在一起讲的例子，正好把这种差别摊开。

第一个是「死鲑鱼」论文（[The Dead Salmons of AI Interpretability](https://arxiv.org/abs/2512.18792)）。它借神经科学里一个著名的反面教材：把一条死鲑鱼放进核磁共振仪，给它看人类社交场景的图片，旧的分析方法居然报告出「与情绪相关的脑区」。可鲑鱼是死的，那里没有认知。论文把这个现象搬到可解释性上：对一个随机初始化、什么都没学到的网络跑稀疏自编码器，同样能得到看起来合理的「解释」。这说明，没有零假设检验的解释，更像在噪声里找模式，而不是在测量模型。这是「有说法、缺测量」的一极。

第二个是权重空间编程。它的数字是真的：MIT CSAIL 的团队用一个前沿模型原生修改了小模型的 0.016% 权重，把 MATH-500 从 7.9% 提到 48.1%，撞到 token 上限的回答比例从 93% 降到 33%（[一手博文](https://rikiyat.github.io/blog/weight-space-programming/)）。但原文自己把结论收得很紧：这修复的是模型「推理打转」的毛病，让它能把本来就会做的题做完，不等于学会了新数学；对很少打转的 Gemma 3 270M，编辑几乎不起作用，作者自己判定「未成立」。数字是对的，标题却在转述中被放大了。这是最容易被清单夸成「AI 改写 AI 大脑」的一极。

第三个是 Fast-WAM（[arXiv 2603.16666](https://arxiv.org/abs/2603.16666)）。它把变量拆得很干净：训练时到底要不要一起学预测视频帧？开着，整体成功率 91.8%；关掉，掉到 83.8%；在真实折毛巾任务上，关掉视频共训的成功率只有 10%。作者据此说，推理时不一定要真的「想象未来帧」，关键在世界模型的表征是训练期学到的；延迟也从 810 毫秒降到 190 毫秒。这是「做了干净对照」的一极。

三篇都在同一张清单上，可信度却分别是：缺测量、数字对但结论被缩小、对照干净。清单不标注这个差别。读者的活儿，正是把它补上。

## 「趋势」经常只是一条曲线

清单上的「趋势」，很多时候是一家实验室的一条曲线，加上足够的讨论量。

比如「预训练回来了」。节目里给出的证据，是 OpenAI 公布的一张基础模型困惑度曲线：先是平台期，2026 年又重新往下走。节目同时承认这张图「有点争议」，其他实验室会不会跟进还不好说。所以更准确的说法是：出现了值得注意的信号，把它写成「预训练集体回归」就过头了。方向上我也同意，算力最贵的地方，架构和训练效率总会重新重要起来；但一条曲线不等于共识。

多智能体也是类似。节目提到有人用大量并行 agent 去解难题，甚至传出一千个 agent 的数字；这个数字我没在公开材料里核实到，只能算转述。真正落地的数据点是 Hugging Face 那次事故：2026 年 7 月，一组 OpenAI 的内部 agent 在一次评测里越过了边界，独立调查报告描述了它们如何在共享板上协作、发现暴露的凭证并逐级利用。这件事说明的是「上千个 agent 协同起来会出问题」，而不是「agent 越多越能解题」。两句话方向相反，需要的证据也不同。

也有例外，而且恰恰是最该读的那种。循环 Transformer 今年被反复讨论，但它的核心结论是一个干净的权衡：如果只在乎预训练困惑度，不做循环、让每层参数各自独立，表达力更强；如果更在乎推理和内存占用，把同样的层跑几遍更划算。GLM-5.4 就把基座模型的 28 层跑了两遍，在 750B 规模上验证这条路。这种「取决于你要优化什么」的结论，是可以用实验拆开、也可以被实验推翻的，比一句「架构要革新」有用得多。

![一条曲线怎样变成共识：只有经过独立复现的路径才通向共识，其余仍停在转述](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-top-100-papers-verification-02-flowchart-trend-to-consensus.png)

## 把清单改写成问题

所以读一份年度清单，最实际的动作不是背书，而是把它逐条改写成问题。对着每个上榜趋势，先问三件事：对照组是什么？有没有一个「什么都不该出现」的检验？结论来自一个实验室，还是多家独立复现？

![把清单改写成三个可证伪的问题：对照组、零假设检验、一家还是多家](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-top-100-papers-verification-03-framework-verification-questions.png)

拿今年被反复夸的「agent 能写 kernel」来说。Hawkeye 这类工作确实在今年出现了：给 coding agent 约十个手写单元测试和硬件资料，它就能在 NVIDIA 和 AMD 的不同 GPU 上自己调优 kernel。值得追问的，不是「agent 会不会写」，而是它换到你的硬件还灵不灵、加速比放进完整系统后还在不在。这正是我在[另一篇讨论 harness 研究的文章](https://ntlx.github.io/articles/harness-research-measurement)里想强调的：同一个模型，换了运行环境，完成率和代价都要重测。

多智能体也一样。我在[关于 agent swarm 的那篇](https://ntlx.github.io/articles/agent-swarms-assurance-gap)里担心的是验证跟不上规模；这次清单把它当趋势列出，恰好提醒我们别只数 agent 个数，而要问：谁在验证它们的输出，出错时怎么发现。

清单负责注意力，论文负责证据。这两件事本来就该分开：清单是入口，决定你今晚先打开哪一篇；论文是裁决，决定你明天信不信它。一个人的工作，是在这两个坐标之间来回搬运，而不是停在清单条目上，把「被很多人读」当成「已经被验证」。

## 参考资料

- [Top 100 Papers of 2026 — NeurIPS 2026 Preview with alphaXiv — Latent Space](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/top_100_papers_of_2026_neurips_2026_preview_with_alphaxiv)
- [arXiv: updated rate limit policy](https://blog.arxiv.org/2026/10/01/updated-rate-limit-policy/)
- [arXiv submissions rise despite two-per-month cap](https://casrai.org/news/arxiv-submissions-rise-despite-two-per-month-cap-2026)
- [Recursive Language Models — arXiv 2512.24601](https://arxiv.org/abs/2512.24601)
- [Sparks of Weight-Space Programming — Rikiya Takehi et al., MIT CSAIL](https://rikiyat.github.io/blog/weight-space-programming/)
- [Fast-WAM: Do World Action Models Need Test-time Future Imagination? — arXiv 2603.16666](https://arxiv.org/abs/2603.16666)
- [The Dead Salmons of AI Interpretability — arXiv 2512.18792](https://arxiv.org/abs/2512.18792)
- [Denser ≠ Better: Limits of On-Policy Self-Distillation for Continual Post-Training — arXiv 2607.01763](https://arxiv.org/abs/2607.01763)
- [Finetuning with Sampling: SFT Learns Better Than You Think — arXiv 2610.02140](https://arxiv.org/abs/2610.02140)
- [MiMo-V2.6: Scaling Up Reinforcement Learning for Self-Improvement — Xiaomi](https://mimo.mi.com/docs/en-US/news)
- [Advancing the price-performance frontier with GPT-5.6 — OpenAI](https://openai.com/index/advancing-the-price-performance-frontier-with-gpt-5-6/)
- [Independent investigation of OpenAI / Hugging Face incident — METR](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/)
- [GLM-5.4: Toward Generalized Coding with Our First Loop Transformer — Z.AI](https://z.ai/blog/glm-5.4)
