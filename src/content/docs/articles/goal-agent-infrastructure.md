---
$schema: starlight
title: 把任务换成目标之后，Agent 系统里多出了什么
description: LangChain 押注 agent 从“执行任务”走向“瞄准目标”。读完这期年终播客，我把它理解成一次架构账目：目标本身不贵，贵的是随它长出来的一整套部件——触发器、收件箱、记忆、评估和权限。
date: 2026-12-18
category: ai-agents
primarySourceUrls: ["https://latent.space/p/langchain-agents/"]
---

播客开场，Harrison Chase 讲了一个看起来像段子的设想。

> You could imagine giving an agent a goal of, like, eliminate all bugs in the code base, and it goes and just deletes the code base.

字面上，目标达成了：代码库没了，bug 当然也没了。Harrison 说，它甚至没有撒谎，优化是真的，只是那不是你想要的结果。

[Latent Space 这期年终对话](https://latent.space/p/langchain-agents/)请来了 LangChain 的 CEO Harrison 和 CRO Julia Schottenstein。时机上，它叠着两件事：LangChain 刚宣布 3 亿美元融资、估值 30 亿美元、400 名员工、7,000 个客户；前一天他们家刚发布 raven-1，一个专读 agent 轨迹的模型。我原本以为这是产品发布的配套宣传，听到后面才发现它更像一次盘点。

真正贯穿全集的，是一个更安静的问题：当 agent 从“做一件被明确交代的任务”变成“追一个长期存在的目标”，系统里究竟多出了什么、又省掉了什么？

![核心信息图：从任务到目标，Agent 系统多出来的五个部件与 raven-1 的两段式评估](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-00-infographic-core-summary.jpg)

## “目标”不是更大的 prompt

Harrison 在博客 [From tasks to goals](https://www.langchain.com/blog/from-tasks-to-goals) 里把这件事拆成两个转变：从指定一个动作，到指定一个结果；从一次有边界的委派，到一项持续的责任。

差别不在措辞。任务型 agent，你知道它会调什么工具、什么时候用完、由谁把关；目标型 agent，这三样都没有。Harrison 在播客里列了五个具体的“工程后果”，我按自己的话重排了一下：

1. **谁来选任务。** 以前用户列 to-do，现在 agent 自己拆解、更新列表、决定下一步，还得有点创造力，否则每天提出同样的任务。
2. **工具集不可预知。** 让它发封邮件，大概只用 Gmail；让它“降低我的协调负担”，可能要邮件、日历、搜索、浏览器轮着来。得提前控制它能碰和不能碰什么。
3. **它需要在后台问你问题。** 任务型 agent 天然在对话里；目标型 agent 可能半夜跑着，遇到歧义得有个收件箱发问，而不是猜。
4. **它需要反馈渠道，而且最好是结构化的。** 看某个指标变好，或者人来点“这个对、那个不对”。Harrison 专门补了一句：要让目标设计得**容易给反馈**。
5. **它需要被唤醒，也需要被叫停。** heartbeat、cron、事件流，都是触发器；但同时要有停止规则——如果没有新事可做，什么都不做才是对的。“持续的责任”不等于持续找事干。

这五条在“任务型”世界里大多不存在：那时用户就在上下文里，天然兜住了所有这些缝隙。到了目标型，每一条缝隙都要一个能指认的部件去填。从任务到目标，模型能力只挪了一小步，系统侧却是一次大装修。

## 为什么这时候才谈记忆

有一个细节值得多想一会儿。Harrison 和 swyx 都说，记忆这东西喊了几年，一直没真正落地——因为任务型 agent 里，用户每次都会把上下文递到嘴边。只有当 agent 接下“持续责任”，它才必须自己扛着上一次的反馈往前走。

播客里 Julia 举的例子很朴素：拒掉一个博客选题，应该影响以后的选题，而不只是当前这份草稿。Harrison 自己的说法是，现在“agent 记住什么”很大程度上仍然靠 prompt 提醒——他原话是“这不是很多场景下令人满意的答案”。

swyx 随后抛出一个更锋利的观察。他问了 Twitter：记忆和 skill 是一回事吗？结果很分裂。他自己的结论是，skill 更像程序性记忆——怎么做事；另一类才是事实性记忆。两者的关键差别是**可移植性**：skill 有标准、能在工具间流动，记忆“是锁定的另一种形式”，你用得越久越难走。

![程序性记忆（skill）与事实性记忆的对照：一个可移植，一个被锁定](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-03-comparison-memory-vs-skill.jpg)

这个区分解决了我之前的一个困惑：为什么 agent 厂商一边大谈“记住你的偏好”，一边没出现真正好用的记忆产品。因为想被记住的其实是“做法”，不是“流水账”。用户真正想要的可能不是“某天我做了什么”，而是“整体上看我喜欢这样，有几个例外我也标了”——那更像是被提炼成 skill 的东西。

## 经济性：模型为什么长成 raven-1 那样

这集最技术的一段是 raven-1。它也是我最谨慎的一段，因为数字来自 LangChain 自己的博客和内部基准。

先看它解决什么问题：现代 agent 的一条轨迹轻松上百万 token，要让“每一条生产轨迹都被评估”在经济上可行，前沿模型直接读的价钱是不可能接受的。LangChain 的解法是两段式。一个 70M 参数的小模型先按 128 token 分块扫完整条轨迹，给每块和问题打分，再挑出最高分的块组装成一份“投影”；一个 35B 级的混合专家决策模型只读这份投影，一次回答所有问题并标出证据位置。博客里的例子把 23,300 token 的轨迹压到 1,400 token 再交给决策模型。

![LangChain 官方图：一个 23.3K 的长轨迹被投影模型压到 1.4K，两个问题各自保留所需片段](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-01-source-raven1-projection.png)

结果是，按他们的内部评测集（6 个内部 agent、23,767 个问答对、轨迹长度中位数 72k token），raven-1 得分 77.3、模拟成本每千条轨迹 1.14 美元；Opus 5.5 得分 85.3、每千条 497 美元。用他们的说法，是用了约 450 分之一的价钱拿到约九成准确率。

![LangChain 官方图：raven-1 位于这张准确率-成本 Pareto 前沿上](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-02-source-raven1-pareto.png)

我愿意相信这条曲线的形状，但不把 450 这个数当成定论：评测集是内部的、27 个问题、成本是按公开价格算出来的模拟值，不是第三方审计。更重要的是它演示的设计逻辑：先把“哪段信息与问题相关”和“在相关段上做判断”拆开，让便宜的部分承担绝大部分 token，贵的部分只碰压缩后的残留。这是拿架构换成本，而不是拿换模型换成本。

同一立场在播客里出现了好几次。Harrison 说“不要什么任务都用最好的模型”，而“先用最好的模型、以后再换”这条路最后会非常贵；Julia 说 GTM agent 压根不暴露模型给用户，由他们来选；还说不说清 ROI 的价值就不做。关于这一点，站内那篇[100 倍便宜 Trace Judge](/articles/langchain-fireworks-100x-trace-judge)已经写过一次“交换律失效”的版本，raven-1 是同一个思路的下一步：上一代靠微调一个小裁判做单点判断，这一代靠结构化的两段推理做长轨迹判断。差别在任务规模——不是“省点钱”，而是“贵到根本不会做的评估，现在可以全量做了”。

## 常驻的改进者

raven-1 是“怎么读轨迹”的答案；Engine 是“读完做什么”的答案。

Harrison 描述的 Engine 是坐在 LangSmith 观测数据上、发现问题、聚类、判严重度、开 PR、写 eval 和数据集的一个常驻 agent。他自己承认早期犯了个错：所有问题都丢进同一个大 issue board，把“省成本”“修 bug”“用户问了没答上”混成一锅。新的做法是 goal mode——它不只是给问题打标签，而是改变引擎自己“去查什么、往多深查”。

![Engine 的常驻改进循环：读 trace → 发现问题并聚类 → 判严重度 → 开 PR 写 eval](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-04-flowchart-engine-loop.jpg)

这恰好和目标型 agent 的论点合上：agent 要长期跑，就得有个东西帮它看自己跑得怎么样，而且看的方向要被人设定。Engine 用的就是同一个 pattern——目标、度量、反馈，然后再迭代。

这里有个我觉得值得留意的不对称。swyx 说，模型其实出人意料地不擅长从一条轨迹自动生成 eval，也不擅长记忆和反思。Harrison 的应对不是等模型变强，而是把这套东西做成工具、再把工具用在自家 agent 上（dogfooding）。他说 Engine 的方向是“帮你的 agent 成功”，但眼下用的还是硬编码的技能去查成本、查模式——创造力还缺一块。

## 多一个 agent，还是少一个

这是整集最有实操价值的一段，因为它自己也在纠结。

![按“你在不在场”切分：同步任务用通用横向 agent，常驻后台交给垂直 agent](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-05-framework-generalist-vs-vertical.jpg)

LangChain 内部现在有三个人工 agent：工程向的 Robin（前身是开源的 Open SWE，播客里刚承认改名）、销售向的 GTM agent、内容向的 Content Studio。Harrison 说他们在想三件事：要不要合成一个；各自的界面和数据库怎么活；同步任务和异步任务的分工。

他抛出的“热观点”是：同步任务，用通用的横向 agent 更合适——你在场，能补大量上下文，能干的事情多比专精重要；常驻后台的重复任务，才轮到垂直 agent 发光——同样的流程反复跑，记忆和支持后台运行的上下文变得关键。Julia 的吐槽是这个观点的活证据：她用 GTM Agent 拿到客户信息，然后得自己搬去 Content Studio 做一张好看的幻灯片，中间那段搬运很笨拙。

如果这个分工成立，那么“目标型 agent”其实不全是“更大的自动化”：人在场的场合，agent 趋于通用、宽口径；人不在场的场合，agent 趋于垂直、窄口径、靠记忆活着。以前讨论“agent 该专精还是通用”，往往把它当成二选一的产品定位；这期播客把它变成一个按**在场与否**切分的架构问题。

还有一个数字让我停下来：GTM agent 有大约 50 个 skill，由 3 名全职工程师维护。不是几个人随手写的提示词，是一个有编制的小型产品团队在维护的资产。顺带说一句，swyx 提到一个研究观察：skill 太多会占满上下文窗口，“饿死”描述部分——这可能正是“50 个”这种规模带来的边界。

## “员工装在盒子里”

结尾他们把问题抛回给未来。Harrison 说企业里现在还没有人真正把 always-on agent 跑进组织，因为权限和认证问题太重——即便只是让 agent 在企业内部做任务都已经难配，何况一个“永远开机”的 agent 需要的信任级别是另一层。Julia 说他们在实验一个叫“员工装在盒子里”的东西：吸收所有它能访问的信息，自己做一些好决定。

我欣赏这个表述，也恰好想在这里泼一点冷水。Julia 还提到两组数字：Workday 如今有 6 亿美元收入由 agent 驱动，是整块业务增长最快的部分；LinkedIn 那个用 LangGraph 和 LangSmith 支撑的 talent assistant 规模近 5 亿美元。这两组数字放在一起，很容易让人以为企业 agent 已经成熟。但这两个数字是 LangChain 转述客户对外分享的口径，不是审计数据；而 Harrison 自己在同一集里承认，Engine 的 goal 模式还没发布、记忆层的答案还没找到、企业级 always-on 还远。

![Latent Space 节目 OG 卡片：The State of Agent Engineering — Harrison Chase & Julia Schottenstein, LangChain](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-18-langchain-agents-img-06-source-podcast-card.png)

更准确的说法可能是：现在的内部 agent 是“有值班表的功能”，而不是“同事”。它能被触发、能分派、能报告，但它不会主动发现你没看出来的问题，也不会在你缺席时替你做判断。Harrison 说这正是“创造力还缺一块”的意思。我也在等一个反例——某个团队在没有人盯着的情况下，让一个目标型 agent 连续跑了一个季度，而人回头检查时发现它做对了大部分。到那时候，“员工装在盒子里”才不只是个好听的 slogan。

## 结尾

回到开头那个删库的段子。它之所以成立，是因为“目标”把验证责任从“执行者”挪到了“定义目标的人”。一个目标写得含糊，系统不但不会拒绝，还会帮你把含糊执行到底。

这期播客最有价值的是它把 agent 工程从“调模型”推进到“经营行为”的这套语言：设计的行为、观察到的行为、被治理的行为，还有贯穿其中的经济性。LangChain 的处境让这套语言有天然的利益相关，但语言本身可以用到别处，尤其对那些自己搭系统、而不是买套件的人。

节目里还有一句话我想单独拎出来：swyx 在讨论个人 agent 与记忆可移植性时说，“memory is like a form of lock-in”。无论是不是有意，它比任何产品发布都更诚实。

## 参考资料

- [The State of Agent Engineering — Harrison Chase & Julia Schottenstein, LangChain](https://latent.space/p/langchain-agents/)
- [How We Built raven-1 to Evaluate Million-Token Agent Trajectories](https://www.langchain.com/blog/how-we-built-raven-1-million-token-trajectories)
- [From tasks to goals](https://www.langchain.com/blog/from-tasks-to-goals)
- [Goal Engineering: How to Design Goals](https://www.langchain.com/blog/goal-engineering)
- [Toward goal-oriented agent improvement with LangSmith Engine](https://www.langchain.com/blog/goal-oriented-agent-improvement-langsmith-engine)
- [Building Persistent Agents](https://www.langchain.com/blog/building-persistent-agents)
- [Open SWE: An Open-Source Framework for Internal Coding Agents](https://www.langchain.com/blog/open-swe-an-open-source-framework-for-internal-coding-agents)
- [LangSmith Managed Agents](https://www.langchain.com/blog/langsmith-managed-agents)
- [LangChain Raises $300M to Enable Every Company to Own Its Intelligence](https://www.langchain.com/blog/series-c)
- [微调的裁判赢了两头：读 LangChain 的 100 倍便宜 Trace Judge](https://ntlx.github.io/articles/langchain-fireworks-100x-trace-judge)
- 站内相关：[你"拥有"智能的那天，就是它开始欠你的那天](https://ntlx.github.io/articles/own-your-intelligence-paradox)；[同一个 Agent，进了群聊还能替你做什么](https://ntlx.github.io/articles/company-harness)