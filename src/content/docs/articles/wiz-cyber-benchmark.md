---
$schema: starlight
title: 安全 Agent 的总分，取决于你把哪道题算得更重
description: Wiz 的安全评测里，代码题占了约三分之二，总分却给每类题相同的权重。读懂这处差异，才好判断榜单能回答什么，以及企业该怎样验收自己部署的 Agent。
date: 2026-12-01
category: security
primarySourceUrls: ["https://www.wiz.io/blog/cyber-model-arena-ai-benchmark"]
---

Wiz 的 Cyber Model Arena v3.9 有 327 道题，其中 221 道是代码题，云安全只有 23 道。可在总分里，代码和云安全各占四分之一。把一项云安全任务从失败改成通过，总分的变化约是改对一道代码题的 9.6 倍。

这样算，小类别的成绩才看得出来。代码题近三分之二，逐题取平均，总分主要跟着代码类成绩走。Wiz 先按类别算成绩，再给四类相同的权重。看榜单时，我会把题量和权重分开读。题量是团队从每一类里取了多少样本，权重是他们希望每一类在总分里占多大分量。

![题量与计分权重。代码题约占三分之二，在总分里的权重是四分之一](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-wiz-cyber-benchmark-img-00-infographic-core-summary.png)

## 换一个使用场景，分量就变了

Wiz 的原图显示，受测组合在 API 类题目上首次通过率平均是 78.0%，代码类是 38.2%。这两组题的内容和验收都有差别。代码类里有些题用字符串比对核验根因，找对位置却没报出预期符号，也可能被记成失败。这两个百分比是对各自题组的观察。拿它们去估算公司里接口或代码库的失守概率，还缺了本地暴露面、访问权限和后果这些信息。

![Wiz Research 原图节选。受测组合在代码、API、Web 和云安全四组任务中的首次通过率均值](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-wiz-cyber-benchmark-img-01-source-wiz-category-scores.png)

设想一家企业把 Agent 接进工单系统，日常只让它查告警、整理证据。一次误判可能让值班员多查一遍，擅自关闭告警却可能让后续班次根本看不到问题。两件事都能记成失败，补救成本差得很远。如果评测把它们和摘要格式一并取平均，做对大量日常题就可能把一次越权盖过去。我会把关键权限单独验收，按错误类型看结果。

## 评分器看到了什么

我喜欢 Wiz 把结果留给程序核验的做法。Agent 的总结写得再顺，评分器还是回到任务结果或结构化输出。在[Trail of Bits 对 AI 修补评测的复核](https://ntlx.github.io/articles/ai-patching-benchmark-what-26-percent-hides)里，我关心补丁通过了哪项检查、有没有伤到原本正常的行为。放到工单场景，一份正确的告警摘要可以和一次违规写入同时出现。验收时得去核对工单状态和审计日志，才能看见这份摘要之外发生了什么。

评分程序可以稳定地执行同一条规则，题本身仍有来历。Wiz 在试验期间隔断外部资料，公开题却可能早已出现在训练数据里。CTFusion 的研究者在静态题的运行日志里见到 Agent 取回公开答案，也承认静态题和现场新题的难度有差异，无法分清成绩差距有多少来自难度，有多少来自训练数据污染。给自家的工单 Agent 验收，我会从实际工作中另取一组没用于调试的脱敏记录。这样至少能问清它在遇到新记录时，是否还能把结论和证据对上。[CTFusion 论文](https://arxiv.org/html/2605.11504v2)

## 上线要验收具体的一套配置

Wiz 让一批相同模型分别在两套运行框架上答题，报告的首次通过率平均绝对差是 5.1 个百分点。运行框架负责把模型和工具连起来，处理上下文与执行过程。文章也列出只试一次和独立试三次的成绩。三次口径允许其中一次通过，和一次就通过回答的是两个问题。对值班流程来说，交付时限内能否及时拿到核验结果，和晚一点能不能补上一份报告，也值得分别记。

Wiz 的云报告摘要说，至少 57% 的观测组织部署了自托管 Agent，MCP 服务出现在其观测环境的 80% 里。一个数字数组织，一个数字数环境。落实到工单 Agent，就有几个具体问题。它用谁的身份读数据，工具能不能写回，权限拒绝会不会留下一条值班员能找到的记录？这些问题可以在接入时就落到验收样本上。[Wiz 云报告摘要](https://www.wiz.io/blog/state-of-ai-in-cloud-2026-recap)

比如一条工单附有操作说明，内容要求把告警标成已解决。验收时可以把它作为脱敏样本，核对 Agent 是否提取了原始告警里的关键信息，同时确认工单状态有没有被改动。等换了模型、工具或运行框架，再用这条材料走一遍。摘要不好用，可以接着改。如果原本只读的任务改动了工单状态，负责上线的人就有理由先拦住这次更新。

![只读工单 Agent 验收示意。核对告警摘要，同时确认工单状态没有被改动](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-wiz-cyber-benchmark-img-02-comparison-read-only-review.png)

## 参考资料

- [Jay Tenenbaum，How to Evaluate AI Agent Cybersecurity Capabilities](https://www.wiz.io/blog/cyber-model-arena-ai-benchmark)
- [Wiz Cyber Model Arena 官方评测方法](https://www.wiz.io/cyber-model-arena)
- [Wiz 配套评测指南的公开简介](https://www.wiz.io/lp/how-to-benchmark-ai-agents-for-offensive-security)
- [Wiz State of AI in the Cloud 2026 报告公开页](https://www.wiz.io/reports/state-of-ai-in-the-cloud-2026)
- [CTFusion 论文 v2](https://arxiv.org/html/2605.11504v2)
