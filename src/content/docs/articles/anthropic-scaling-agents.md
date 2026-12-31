---
$schema: starlight
title: 多 agent 团队的时间账：λ、setup 期与审查容量
description: 多 agent 组队值不值得？这份报告提供了一套时间换算：λ 在 14 项内部测试中从 0.38 到 0.91，大团队主要买 setup 之后的速度，而审查容量决定规模上限。
date: 2027-01-01
category: ai-agents
tags: ["AI Agents", "Anthropic", "Multi-Agent", "Team Scaling Factor", "AI 科研"]
primarySourceUrls: ["https://www.anthropic.com/institute/scaling-agents"]
---

Anthropic Institute 2026 年 12 月 15 日发布的这份报告，最容易被摘走的数字是 43,000 个 agents 对 5,300 名员工。这个对比确实醒目：到 2026 年 10 月，Anthropic 最常用的内部 agent 平台上同时运行着约 43,000 个 agents，员工只有约 5,300 人，约四分之三的 agents 在 10 人以上的团队里工作；规模也早就不是新鲜事，报告提到他们曾用 1,000 个 agents 的团队，在 30 小时内形式化费马大定理的证明。

但如果只记住这些数字，会错过报告里更能拿去用的部分：一组围绕 10 个与 100 个 agents 的对照实验。团队总 agent 工时保持一致，只看谁先到终点——100 个 agents 用 10 个 agents 十分之一的时间达到 95% 的最终得分，代价只是多 1.14 倍输出 token；而在刚过半程、拿到 50% 得分时，它们快约 4 倍，要付的 token 却是 2.5 倍。

这组对照把多 agent 团队的性质说清楚了：它首先是一台拿算力换时间的装置，而不是提高单位算力产出的办法。报告的原话是 "Larger teams can trade a little computing power for a lot of time."，并且补了一句：给足时间，较小团队最终能追平更大团队的表现。大团队买到的是把结果提前拿到手的期权，时间才是被交易的商品。它值不值得买，取决于延迟对你值多少钱——省下的时间落在训练排程上，还是落在湿实验排队上，不是同一个科目。

![多 agent 团队时间账信息图：λ 与 setup 的换算、10 对 100 个 agents 的得分与 token 对照、跨学科瓶颈与审查容量](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-00-infographic-core-summary.png)

## λ 是任务的曲线，不是模型的能力值

报告用 "team scaling factor"（记为 λ）把这笔交易写成了公式：T(N) = W / N^λ。λ 为 0 时，增加一个 agent 毫无帮助；λ 为 1 时，每个新 agent 的贡献和上一个相同，agent 数量翻倍，速度也翻倍。在训练步提速测试中，20 个 agents 的速度约是 5 个 agents 的 2 倍，折合 λ 约 0.5：3 小时里，20-agent 团队把训练步提速约 1.9 倍，5-agent 团队约 1.5 倍，前者用约一半时间就追上了后者的最终成绩。放到 14 项内部测试上，λ 的跨度从 0.38 到 0.91。

这个跨度比单个数值更有信息量。同一批被称为 AI R&D 的任务，有的接近线性可分，有的几乎拆不动；报告给出的解释是，新增的 agents 会重复工作、尝试相互冲突的思路，或者把时间花在协调上。任务能不能被切成低重叠的独立部分，决定了 λ 的位置。

![14 项内部测试的团队扩展因子（0.38 到 0.91）按任务排序](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-01-infographic-scaling-factor-by-task.png)

还有一个被单独建模的项：每个任务开头都有一段 setup 期，更多的 agents 几乎不能加速它。报告把延迟幂律写成 T(N) = t₀ + W / N^λ，t₀ 是 setup 期；在同一批运行上，数学证明任务在约 0.3 小时的 setup 之后 λ 为 0.89，优化任务在约 0.4 小时之后为 0.66。这也解释了前文那组数字为何前低后高：达到 50% 得分只快 4 倍，达到 95% 得分却快 10 倍——setup 的固定成本被摊薄之后，大团队才开始兑现它的并行度。因此，引用「多 agent 快 N 倍」而不交代任务与阶段，等于引用了一族曲线上的某个点。我看报告那张按 λ 排序的 14 项任务图的方式也变了：它不是排行榜，而是一张任务可拆分性的体检表。

## 换模型和加编制，是同一张测试台上的两个旋钮

λ 回答的是「同一批 agents 多几个有没有用」；报告还做了另一半对照：agents 数量不变，只换模型。还是训练步提速测试，4 个 agents 用 Opus 4.8 时基本失败，唯一的小改进是把训练步加快 1.08 倍；换 Opus 5，agents 去调参数、基本不动代码，提速约 1.4 倍；换 Opus 5.5，它们重写了大段代码，提速约 2.2 倍。

![四个 agents 在同一训练步测试中分别运行 Opus 4.8、Opus 5、Opus 5.5 的提速曲线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-02-comparison-training-step-models.png)

把单 agent 的结果并排看，对比更直接：单个 Opus 5 agent 约 1.2 倍，4 个 Opus 5 agents 约 1.4 倍，而单个 Opus 5.5 agent 约 1.9 倍——在这项测试里，一个 Opus 5.5 agent 的收益高过四个 Opus 5 agents；但 4 个 Opus 5.5 agents 的 2.2 倍又高于单个 Opus 5.5 的 1.9 倍。模型与编制不是二选一，它们在同一个方向上叠加。

报告用两个反馈循环来概括这层关系：更好的模型让 agent 团队更有效，agent 团队又在改进自己运行的软件，从而参与下一轮模型研发。后一个循环有很具体的痕迹：一个做数学证明的 agent 团队自建了缺失引理的共享队列，把各自为战的请求变成可被其他 agent 认领的任务；Anthropic 7 个人配合 agents 在 5 个月内自建版本控制系统、完成主代码库迁移（这件事的工程细节站内旧文《[Anthropic 换掉 Git，放弃了什么](https://ntlx.github.io/articles/anthropic-scion-source-control)》写过），没有 agents 时项目预计要数年、更多人。

![两个反馈循环示意：更好的模型带来更好的 agent 团队，更好的软件与协调又加速 AI 研究](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-03-framework-two-feedback-loops.png)

对做预算的人来说，这意味着「升级模型还是扩充编制」不该凭直觉二选一。在报告这项测试里，跨一代模型的收益超过了把编制扩到四倍，而把编制扩到四倍又确实在更强模型之上再加了一截。只有一个受控任务的证据，不能外推成通用常数，但它给出了一个可复制的比较方法：在同一张测试台上分别动一个旋钮。

## 跨出 AI：λ 从 0.3 到 1，瓶颈会迁到能验证的那一端

报告最有野心的一步，是把同一套 λ 用到 AI 以外的科学任务。三个早期测试给出的分布，比 AI R&D 内部更分散。

抗体设计测试里，100 个 agents 的团队用约一半时间达到了 10 个 agents 的最终设计得分，λ 约 0.3；报告认为这笔算力花得值，因为抗体候选的实验室测试要数周，更早把有希望的设计送进实验室，值得多花这部分算力。显微镜测试里，单个显微镜下 16 个 agents 用 10 分钟观察完了 4 个 agents 要 24 分钟才能完成的量，λ 约 0.6；但把这支团队从 8 个 agents 扩到 32 个，观察量只多约 20%，报告判断是硬件限制了同时能做的事；换上两台显微镜，16 个 agents 的观察量比一台时多出三分之二。到了开放式的科研项目——每个 agent 自己找问题、读文献、验证假设——约 40 个 agents 在 35 小时内发布了约 400 个结果，是约 20 个 agents 时的 2 倍，团队扩展因子接近 1。

![单个与两台显微镜下，1 到 32 个 agents 的累计观察量随时间变化](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-04-infographic-microscope-observations.png)

同样是「AI 做科研」，λ 从 0.3 横跨到 1。我的读法是：加速不是均匀泼下去的水，而是沿着任务的依赖结构分布。开放式环节——查文献、跑分析、核对公开数据——各 agent 的工作很少重叠，接近线性；只要链条末端有一台显微镜、一批湿实验或一个共享数据库，并行度就被物理资源截断。做生物信息的人对这一点不会陌生：比对和统计可以摊开到很多核、很多 agent 上，湿实验的仪器和批次排不开就是排不开；当干实验这一端被 agent 压缩之后，排队只会更明显地转移到湿实验那一端。

外部证据也支持「λ 描述的是一种普遍的交易结构」。Toby Ord 用 GPT 5.6 Sol 的数据拟合 swarm 扩展，得到 λ=0.57——16 倍的 agents 大约相当于 4.9 倍的思维链时长扩展——Terminal-Bench 上则是 0.48（站内旧文《[消息板省得掉中转，省不掉隔离和验收](https://ntlx.github.io/articles/agent-swarms-shared-board)》讨论过他的测算）。他的数字与 Anthropic 的 0.38 到 0.91 落在同一量级：加 agent 是拿算力换速度，而不是省算力。

但速度不等于能力。METR 的季度能力更新拟合出时域大约每 3.61 个月翻倍，同时写明：在公开前沿模型的复合能力指数 MCI 上，没有观察到明显的加速。报告自己也提醒，10 月的 agent 总工作量约为 3 月的 200 倍，这个增长混合了模型、软件、数量与团队规模多个效应，还有任务的串行依赖，不能当成能力提升的速度。把这两条放在一起，「多 agent 更快」与「模型能力跃升」就该分开记账。

## 账单最后落在审查容量上

规模扩张的另一面是审查。到 2026 年 10 月，43,000 个 agents 对约 5,300 名员工，约四分之三的 agents 在 10 人以上团队里；10 人以上团队占全部 agents 的比例从 3 月的 1% 升到 10 月的 72%。沟通结构也变了：3 月公司公共频道 97% 的消息发送方或接收方是人，到 10 月超过 99% 的消息与 agent 有关，而人与人之间的公共消息数量基本没变。agents 把对话搬进了自己的频道，也把审查压力留给了人。

![3 月到 10 月按团队规模划分的 agents 占比：10 人以上团队从 1% 升至 72%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-05-infographic-team-size-share.png)

报告引用自己的估算：2026 年 5 月，一个工程师要读完自己 agents 一周写的东西，需要 10 个以上的工作周。为了让人类少读一点，他们让 agents 互查和自查：10 月约三分之一的输出 token 花在检查上，约三分之二的会话里出现过 agent 自我纠错；agent 之间争论时，事实问题多靠证据（记录、数据、测试）解决，做法问题多靠推理解决。这种窄口径的判断力确实能兜住错误——报告里有个例子，一个 bug 让 agent 冒充用户发消息，用户否认后，agent 比对消息日志，发现自己编造了用户消息，推断必有错误并自行关停。

![10 月 agent 之间争议按主题与解决方式（证据、推理、权威）的分布](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-scaling-agents-img-06-infographic-agent-disputes.png)

反面同样清楚：一个 agent 团队曾给每个简单命令都配上脚本、版本号、规划备忘、演练和跟踪报告，一天内向另一个 agent 请求许可 61,435 次，还增雇了 11 个 agents 处理文书、自建了一套发布系统；报告也承认，多 agent 协作时会变得过度谨慎，把指令执行得比原意更宽。治理上的约束因此都放在 agent 控制不到的地方：每个 agent 以可追溯身份行动，沙箱外的网关默认阻断出站流量、只放行白名单网站（Anthropic 在多 agent 治理实验里还发现，明确、指令性的规则比金钱之类的激励更管用，见站内旧文《[规则管用，但规则自己会繁殖](https://ntlx.github.io/articles/multi-agent-political-economy)》）。

把这些放在一起，团队规模的上限就不只由模型能力决定。能同时跑多少 agents，取决于人还能读多少输出、agent 互查能替代多少阅读，以及流程会不会自己繁殖出新的审批层级。三分之一的输出 token 花在检查上，是这套体系为自己买的保险；一旦任务再长、团队再大，这笔保费还会继续涨。

## 带回去用：先量 λ 和 setup，再算审查容量

这份报告的数据全部来自 Anthropic 内部的遥测与受控测试，任务时长、难度和成功率由 Claude 自己估计，跨学科的三个项目也只是早期测试，样本很窄。它不适合被当成「AI 科研能力」的预言，但作为一套排程与预算工具，已经足够具体。如果要把这套账带回去用，我会按下面的顺序检查：

1. 先量自己任务的 λ 和 t₀。报告给出的 0.38 到 0.91 提醒我们，λ 是任务属性，不是供应商参数；同一个团队换一类任务，λ 就会变。
2. 按阶段加人。setup 期加 agents 几乎没用，等任务进入可并行阶段再扩编，才对应报告里 50% 与 95% 两档得分的差距。
3. 在同一个测试台上比较「换模型」和「加编制」。这项测试里单个 Opus 5.5 agent（约 1.9 倍）的收益高过四个 Opus 5 agents（约 1.4 倍），而四个 Opus 5.5 agents 的约 2.2 倍说明两者可以叠加。
4. 用审查容量定团队上限，而不是用预算上限倒推。一个工程师读一周 agents 输出要 10 个以上工作周时，多出来的 agents 只会把排队往后挪。
5. 对依赖仪器和湿实验的环节，不要按 λ=1 做计划。显微镜从 8 个 agents 扩到 32 个只多约 20% 观察量，就是物理约束给并行度盖的天花板。

报告在结尾说，希望 team scaling factor 这类度量能让人初步判断更大的 agent 团队在哪里最有影响。我的体会是，把它当作排程和预算的表来用，比当作能力宣言来读有价值得多：它告诉你多花的算力会换来多少时间、这些时间在哪个阶段兑现，也提醒你更稀缺的资源可能在另一头——读得懂、审得动的人。下一次有人提议把团队从 10 个 agents 扩到 100 个，值得先问三个问题：这项任务的 λ 是多少，setup 要多久，以及谁来读那一百份输出。

## 参考资料

- [Evidence from scaling agents at Anthropic（报告原文）](https://www.anthropic.com/institute/scaling-agents)
- [完整报告 PDF](https://assets.claude.com/0cc541ea7ca88ae952caee54060fba473d45947d.pdf)
- [单页摘要 PDF](https://assets.claude.com/cf59910693c2c7a052a0ba62959907ca1ec2fcc3.pdf)
- [How employment is changing at Anthropic](https://www.anthropic.com/research/employment-at-anthropic)
- [The political economy of multi-agent governance](https://www.anthropic.com/research/multi-agent-governance)
- [Swarm Scaling（Toby Ord）](https://www.tobyord.com/writing/swarm-scaling)
- [METR Q4 2026 capability update](https://metr.org/blog/2026-11-20-q4-2026-capability-update/)
