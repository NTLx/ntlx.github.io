---
$schema: starlight
title: 消息板省得掉中转，省不掉隔离和验收
description: Philipp Schmid 谈 Agent swarm 的长文把共享消息板放在核心。对照 Antigravity 官方文档、s³ 论文与 HF 复现博客，默认共享工作区、token 成本与被合并的复现数字，其实各有多一层的边界。
date: 2026-12-28
category: ai-agents
tags: ["Multi-Agent", "AI Agents", "Harness", "Context Engineering"]
primarySourceUrls: ["https://x.com/_philschmid/status/2127436989637251123"]
---

想象一个常见的开发场景：一个小组在给 webhook 加重试逻辑。负责查接口契约的人翻到一半，发现重试请求必须带上 `X-Webhook-Id` 头；而负责写代码的人已经写完了两百行，正准备跑测试。

如果这两人之间的沟通要经过组长中转——查接口的人先向组长汇报，组长再转达给写代码的人——消息到达时，写代码的人很可能已经把活儿干完交差了。Agent 世界里沿用至今的 sub-agent（子智能体）模式，大多数时候就是这种结构：一个主 agent 拆好任务发下去，子 agent 在各自的上下文里闷头跑，跑完把结果交回来。至于中途发现的线索，在交付之前谁也看不见。

Google DeepMind 的 Philipp Schmid 在 11 月 30 日发了一篇 X 长文 [What Are Agent Swarms?](https://x.com/_philschmid/status/2127436989637251123)，标题很直白，讨论的就是这个痛点。他把解法概括成「让 agent 像人类团队一样协作」：大家并行处理不同切片，在同一块共享消息板上贴进展、互相 @、互相挑错，而不是各自隔离、只向父节点交差。

这篇长文正文约一千个英文词，配了两张架构示意图、两段代码与命令示例和一份 Antigravity `/swarm` 的用法指引，读起来很顺。但顺着它的引用去翻 [Antigravity 官方 `/swarm` 文档](https://antigravity.google/docs/swarm)、它引用的 [s³ 论文](https://arxiv.org/abs/2611.08615)、[Toby Ord 的 Swarm Scaling 分析](https://www.tobyord.com/writing/swarm-scaling)和 [Hugging Face 的训练复现博客](https://huggingface.co/blog/training-swarms)，你会发现博客里的简洁叙事和一手材料之间有几处值得掰开的缝隙：有些是它没写的默认配置，有些是数字背后的任务设定，还有一处是复现数据被合并到了一起。把它们摆清楚，比单纯记住「swarm 有四个部件」有用得多。

![全文核心信息图：消息板省得掉中转，省不掉隔离和验收](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-swarms-shared-board-img-00-infographic-core-summary.png)

## 共享消息板到底改掉了哪一段链路

Philipp 把传统多 agent 协作画成一棵 hub-and-spoke（中心辐射型）的树，把 swarm 画成以消息板为中心的网状协作。他自己今年早些时候写过一篇 [How Agents Manage Other Agents](https://www.philschmid.de/subagent-patterns-2026)，把 agent 管 agent 的方式按生命周期控制程度排成了四种模式：函数调用式（`call_agent`，像调工具一样调子 agent）、扇出等待式（`spawn_agent` + `wait_agent`）、持久 agent 池（主 agent 负责路由消息）和团队模式（Teams，agent 之间直接互发消息）。

对照那篇文章看，这篇新文说的 swarm，其实就是第四种「Teams」模式在共享公告板上的工程落地。它针对的痛点，Philipp 自己在第一种模式里就点破过：子 agent 一旦误解了任务，你要等它跑完交结果那一刻才会发现。

![原图对比：左为星型 sub-agent 树（中央合并瓶颈、peer_talk 无直连），右为基于共享消息板的 swarm 同伴协作](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-swarms-shared-board-img-01-source-hub-vs-swarm.jpg)

原文用一段 webhook 重试的伪代码演示了这个差异：调研 agent（`@researcher`）查到重试必须带 `X-Webhook-Id` 头，就往 `#updates` 频道发一条消息 `@builder Retries must send the X-Webhook-Id header.`，然后去休息（`board_park`）；负责实现的 agent（`@builder`）在写代码中途读了一次消息板，立刻把接口改掉；写文档的（`@docs`）和跑验收的（`@verifier`）也靠 `@` 提醒接力。后来 verifier 跑测试发现 429 限流测试挂在 `Retry-After` 响应头上，同样把失败原因贴回板上，点名让 builder 修。

注意原文给模型用的三个工具名——`board_read`、`board_post`、`board_park`——是作者标注为 "illustrative trace"（示意轨迹）的伪代码，不是哪篇论文或产品内部的固定 API 名。但它勾勒的机制是清楚的：每个 agent 保留自己原本的工具和独立上下文，额外多出一个公共的、只追加（append-only）的消息频道，决策记录留在同一条时间线里。空闲的 agent 睡在板上，不消耗 token，直到有人 `@` 它才醒来。

这里省掉的并不是「分工」，而是「中转」和「事后才发现理解错了」的返工成本。不过，把上下文拆开这件事本身有它的代价和边界：我在读长时程 agent 工作集相关问题时写过一篇[《Agent 跑得久，靠的是可恢复的工作集》](https://ntlx.github.io/articles/agent-context-working-set)，当时梳理过隔离与恢复的关系。Philipp 自己在另一篇《Context Engineering Part 2》里借用了 Go 语言的那句老话——"Share memory by communicating, don't communicate by sharing memory"（靠通信传递信息，别靠共享内存本身）。这句话放到消息板上特别贴切，但也反过来提醒我们：消息板一旦变成大家倾倒原始搜索日志的垃圾场，污染照样会顺着每次 `read` 流进每个读板者的上下文。通信省了中转，不代表通信不需要节制。

## 对照 Antigravity 官方文档，原文有四处说得比产品更理想

Philipp 是 Google DeepMind 做 Agent 和 Gemini API 的人，原文后半段直接推荐大家用 Google Antigravity 里的 `/swarm` 命令上手：在当前对话里输入 `/swarm`，对话本身就会变成 coordinator（协调者），由它拆任务、拉起 worker 和 `@verifier`。你也可以在 App 侧边栏打开 Swarm 面板，或者在 CLI 里运行 `/swarm board` 看实时消息板。

![原图示意：swarm 四部件正常交付回路——Coordinator 发 briefs，独立 worker 经消息板协作，Independent check 通过后输出 Verified output](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-swarms-shared-board-img-02-source-swarm-loop.jpg)

但把原文和官方文档并排读，有四条产品默认行为跟原文给人的印象不太一样，上手前最好知道。

**第一，worker 默认共享你的工作区，不是人手一个独立 worktree。** 原文在讲四要素时的大意是每个 worker 拥有自己的 sandbox 或 worktree，并行修改不会互相覆盖。官方文档写得更谨慎："Workers share your workspace by default"（worker 默认共享你的工作区）。只有当协调者判断多个 worker 会同时编辑或构建、需要隔离时，它才给各 worker 分配仓库的独立工作副本（working copy）。而且删 worker 会连带删掉它的工作副本，所以协调者得先让 worker 把改动落盘。

这不是吹毛求疵。跑过并行代码改动的团队都清楚，默认共享目录意味着没指定清楚边界时，两个 agent 完全可能改到同一个文件、或者一个改了依赖另一个正在读。隔离在真实产品里是一项按冲突风险分配的资源，而不是开出来就自带的属性。

**第二，模型按角色分工需要你在提示词里开口，默认大家都跑同一个模型。** 原文把「model routing by role」（给协调和验收配强推理模型，给提取和草稿配快模型）列为 swarm 适合做的五类事之一。官方文档写的是：worker 默认运行与你当前对话相同的模型；想让 verifier 换个模型，得在 prompt 里明说（例如「让 verifier 跑在与 worker 不同的模型上」），并且指定的模型必须在你的模型选择器里可选。

**第三，去中心化团队仍然靠协调者分活，还专门配了一个叫 `@monitor` 的「守夜人」。** 原文承认有些 swarm 会去掉 coordinator 和 verifier，让角色自然涌现。但 Antigravity 的实现里，coordinator 是明确存在的，而且它自己不做技术活，只负责拆任务、写公开 brief（写清楚你拥有什么、**不能碰什么**、什么算做完）、判断汇报和回复用户。

更有意思的是官方文档专门加了一个原文没提的角色：`@monitor`。这个 worker 平时睡觉，只有「在所有成员都陷入静默、但活儿还没干完」时才会醒来，在板上点名催能推动事情的人动起来。系统还真没指望自组织团队永远不掉链子。和 `@monitor` 配套的另外两条规则也很说明工程现实：

- **板上不许私聊。** 文档写明 "Workers don't message each other privately"，所有任务分配、跨 worker 提问、diff 摘要和测试结果都公开贴在板上，方便人回看整条决策链。人在 App 或 CLI 里单独私信某个 worker（比如 `@verifier` 让它补跑集成测试）是允许的，但那条消息只进该 worker 的对话，不上板。
- **配额耗尽不会自己缓过来。** worker 一旦耗尽配额，会停在暂停状态，不会因为配额刷新就自动复工；得等板上有新帖子、切换模型，或者你给它发消息才行。

平时工作里协调过分布式任务的人都明白 `@monitor` 和配额暂停条款为什么存在：并行系统最麻烦的往往不是干错，而是所有人互相等、最后悄无声息地停住。

**第四，「找 bug」被笼统放进了 swarm 的适用范围，但官方把难 bug 划给了另一个命令。** 原文列适用场景时把「并行排查和找 bug」（parallel investigations and bug hunts）和深度调研、多包重构并列。官方文档的态度分得更细，专门给了一张 Subagents、`/boost`、`/swarm`、`/teamwork` 的选择表：

- 聚焦的支线委派（查代码库、跑浏览器检查、跑一轮测试）归 **Subagents**；
- **难而紧耦合**的问题——难 bug、竞态条件（race condition）、算法优化、需要反复「实现—挑错—再验证」的紧耦合重构——官方明确建议用 `/boost`（"Use `/boost` when the problem is hard rather than broad"）；
- **广而可以干净切开**的任务才归 `/swarm`，比如给三个不同文件里的 API 处理器加输入校验、把测试失败按包分组分给不同 worker 修，或者像文档示例那样派三个只读 worker 分别查模块导入、配置加载和插件发现，定位 CLI 为什么启动慢。官方标的时间尺度是分钟到小时，并且标注 `All plans`（所有套餐）可用；
- 跨小时到天、有多里程碑的项目（比如仓库级迁移、形式化证明）归 `/teamwork`，需要先做范围访谈、独占目录和分阶段审计门控，面向付费套餐（Paid plans）。

所以一个需要共享因果链、每一步调试都依赖上一步猜想的竞态 bug，并不是 agent 越多越好。Philipp 原文给的正面例子——不同日志源、不同子系统、不同假设各自查——之所以适合 swarm，前提恰恰是几条调查线彼此独立、线索一到就能立刻共享。把这一点讲清楚，比泛泛说「适合并行排查」更能帮人省钱。

![多 Agent 任务选型流程：按是否跨天多里程碑、能否干净拆分、是否需要中途互通分流到 Teamwork、Boost、Subagents 与 Swarm](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-swarms-shared-board-img-03-flowchart-task-fit-router.png)

## 「4 个 agent 快一倍」与「25 倍协作」背后的两笔账

原文谈到 swarm 值不值得用时，给了一个非常抓人的账：4 个 agent 完成速度约为 1 个的 2 倍，但总 token 约 2 倍；如果任务只有一个文件、两分钟就能干完，单 agent 更便宜也更干净。

这笔账出自 Toby Ord 今年 9 月写的 [Swarm Scaling](https://www.tobyord.com/writing/swarm-scaling)。Ord 自己也提到，这对应 Noam Brown 在访谈里的经验说法——花 2 倍 token 换约 2 倍速度。原文引用的方向没问题，但略掉了 Ord 这篇文章真正想强调的另一半：在这个量级上，**买 swarm 主要买的是时间，不是更高的能力上限，更不是更便宜的算力**。

Ord 分析的是 OpenAI GPT-5.6 Sol 发布页上的图表。他发现把 1、4、16 个 agent 放到对数坐标下画，同样性能所需的 token 逐级翻倍：4 个 agent 的总 token 稳定约为 1 个的 2 倍，16 个 agent 相比 4 个 agent 总 token 再约 2 倍。如果按经济学里描述团队平行工作的「踩脚趾参数」（stepping on toes parameter）λ 来算——N 个 agent 协作大致相当于一个人干 N 的 λ 次方那么久——Ord 从图里读出的绿线斜率约为蓝线的 57%，也就是 λ 约为 0.57。他让 Claude 对发布页上三个基准做更细的回归，得到的 λ 估计分别是 BrowseComp 上 λ 为 0.68、SEC-Bench Pro 上 λ 为 0.57、Terminal-Bench 上 λ 为 0.48，整体落在 0.48 到 0.68 之间。

λ 在 0.5 附近意味着什么？意味着把 agent 数量扩大 10 倍，等效于只把单 agent 的思维链长度扩大到 3 到 5 倍（10 的 0.5 次方约等于 3.16），而总 token 开销变成原来的 10 倍。要拿到单 agent token 扩大 100 倍同等的能力增益，你需要把 swarm 规模扩大 900 倍到 15,000 倍。Ord 给这句估算专门加了一条编辑注记，承认自己原先顺着它往万级 agent 的 Navier-Stokes 结果外推、后来发现图表只展示了思维链长度变化而非 swarm 规模变化，于是删掉了结尾那段外推。这种对自己推论的克制，挺值得学。

顺着他列的数字，也能感受到大规模 swarm 有多烧钱：约 10,000 个 agent 花了 88 小时去解 Navier-Stokes 问题的一个版本，互相发了 500 万条消息、消耗约 3,000 亿 token，按 API 价格估算约合 2,000 万美元（Toby Ord 转引 TechCrunch 估算）。对绝大多数工程团队来说，这个数字不是用来抄作业的，是用来提醒你别把「堆 agent 数」当成免费的性能旋钮。

再看 Philipp 原文「未来展望」里引用的两个训练结果。第一个是 s³ 论文（Kunal Jha 等人）的「超过 25 倍」：用中文转述原文的意思，就是经过后训练，agent 学会了自己判断何时单干、何时分享线索，在 2 倍团队规模下能多解决超过 25 倍的协调问题。

回查论文摘要和实验设置，这句话的原始表述是："With matched training and inference budgets, s3 swarms evaluated with twice as many agents as in training solve over 25× more coordination problems than the strongest baseline"。把这句话放回实验设定里看四件事，才不会把它读成「协作效率提升了 25 倍」：

1. 训练时的团队规模固定为 4 个 agent；测试时把团队规模翻倍到 8 个（这才是「2 倍团队规模」的意思）。
2. 比较前提是训练和推理预算对齐（matched budgets），不是随便加预算。
3. 「超过 25×」是信息聚合（information aggregation）任务里相对于最强对照基线的倍数，模型用的是打开 thinking 的 Qwen3-0.6B。这个任务里每个 agent 分到 1 到 99 中的一个私有整数，必须凑齐所有人手里的数字才能交出正确的排序列表——单个 agent 无论如何重试都做不出来，而未训练的对照组成功率极低，所以相对倍数才会显得很大。
4. 论文正文 RQ3 给出了更完整的图景：8 个 agent 时，s³ 成功率是 online SFT 对照的 20 倍以上；优势保持到 12 个 agent（校正后 `p < 0.01`），但到 16 个 agent 时「所有方法都表现吃力」。它并没有消除团队变大后信息收集与跟踪难度上升的问题。

在探索任务（decentralized exploration，用 1.7B 的 Qwen3）里，通信带来的收益则更温和、也更好懂：减少近 50% 的重复工作，成功率相对 best-of-N 最多高出 9.4 个百分点；6 个 agent 时 s³ 比 best-of-six 高约 7 个百分点。

Hugging Face 的博客在介绍复现时，把行业这几个月的 hype 和冷水放在一起摆了一遍，还顺手转引了两个值得记下来的数据。一个是 Noam Brown 对 Navier-Stokes 结果的评估：他认为其中来自多智能体协作的贡献不到 10%（这一点我在写[《一万名 Agent 之后，我更关心验证能不能跟上》](https://ntlx.github.io/articles/agent-swarms-assurance-gap)时也引用过，当时关注的是验证能力能不能跟上认知扩容；今天放回消息板的语境里，它说明的是另一件事——别把模型本身变强和协作机制带来的收益混为一谈）。另一个是 Anthropic 的漏洞发现实验：协同 agent 找到的 bug 比各自独立的 agent 多，但它们搜索的代码更多、用的 token 也更多；当把对比限制到相同目录之后，按每百万 token 计算，两组结果大致相同。

HF 博客里那句追问值得抄下来贴在每个 swarm demo 旁边：agents 之间的沟通到底帮上了忙，还是我们只是多花了算力？四个 agent 各自独立试一次，只要有一个答对就算赢，成功率当然比一个 agent 试一次高——但你也付了四份钱。不放在等 token 预算下对照，「协作增益」和「多买几次抽奖机会」很容易被算成同一笔账。

## 50 美元的复现脚本，跑不出 82.3% 的那个数字

接下来是全文核查里我认为最值得纠正原文的一处地方。Philipp 在文末转述 Hugging Face 的复现工作（英文原文：“Hugging Face replicated this on 4 Qwen3-0.6B agents for about $50, lifting accuracy from 6.6% to 82.3% while cutting tokens 37.4%.”），也就是把大约 50 美元、准确率从 6.6% 提升到 82.3%、token 减少 37.4% 这三件事连在了一句话里。

这几组数字在 HF 博客里确实都找得到，但它们**不来自同一次实验**。

先说准确率从 6.6% 到 82.3%、token 减少 37.4% 这一组。它出自 HF 博客里标题为 "Our Results" 的原始记录实验：四个逻辑 agent 共享同一个 Qwen3-0.6B 策略（各自有独立上下文和私有数字，并不是四个独立模型）。每个 agent 的工作 token 配额是 8,192、最终答案配额是 1,024，四个人的团队预算上限是 36,864 tokens。训练跑了 75 步，对比前 5 次更新和第 71 到 75 次更新的均值，成功率从 6.6%（精确均值 6.56%）升到 82.3%（82.34%）。

有几个口径细节原文没说，但直接影响你怎么解读这个 82.3%：

- **算力不是 50 美元。** 这个原始实验在基础设施一节写得很清楚：用了 1 张 H200 做 trainer，外加 7 张 H200 跑 vLLM rollout（合起来 1 trainer GPU + 7 rollout GPUs，共 8 张 H200）。每个更新步要生成 32 道题、每题 8 次尝试，也就是 256 个团队轨迹，上下文最长到 40k，每次更新产生数百万 token 的对话。之所以用这么多卡，是因为多智能体对话的 rollout 吞吐卡脖子。
- **82.3% 是训练集窗口指标，留出集成绩是 81.25%。** 在同一个 checkpoint 75 上，模型在 32 道留出题里解对了 26 道（即 81.25%）。论文里训练到 200 步后报告的 4-agent 成功率则是 93.2%。
- **37.4% 的 token 节省也是训练集测量值。** 每个团队的生成 token 从 12,826.9 降到 8,026.0（博客正文约写为从约 13k 降到约 8k）。HF 特意加了一句说明：他们没有保留训练后 checkpoint 在留出集上的 token 效率测量数据。
- **token 变少，并不是因为 agent 之间说话变少了。** 恰恰相反，训练后平均每队消息数从 3.48 涨到 6.28，广播次数从 2.38 涨到 5.73。同时变少的是每个 agent 在正式开口前的冗长推理和内耗。论文第 6 节的轨迹分析也观察到类似的收敛路径：早期很多团队里总有成员闷头不说话，随后学会发私聊、再转向重复广播，最后约 80% 的团队收敛到「每个 agent 只广播一次」。到这一步，协作才从「吵成一团」变成「把各自手里的信息干净地摊开」。

另外，未训练团队靠 best-of-8（每题重试 8 次、取至少一次成功）只能解出 37.5% 的训练题，消耗约 103,000 token/题；训练后的团队单次尝试就能拿到 82.3%，耗约 8,000 token/题。HF 很谨慎地注明这只能当估算看（因为第 2 到 5 次更新采的样本已经来自轻微训练过的策略了），但「8 次蛮力重试比不过 1 次学会配合的团队」这个方向性对比确实清楚。

那「约 50 美元」对应的是什么？是博客里给人自己动手的 walkthrough 示例（"This post's example takes about five hours on two H200s, which costs roughly $50"）——用 2 张 H200 跑约 5 小时，成本约 50 美元。这个脚本的默认参数只跑 50 步更新（`--updates 50`，`--teams-per-update 128`），停在学习曲线更早的位置。博客里报告 TRL 实际跑这个示例的成绩是：在 2 张 H100 上跑了 4.8 小时，checkpoint 50 在 192 道留出题上拿到 60.9% 的准确率。博客也直说，如果想跑得更接近原始实验，要把参数改成 `--updates 75 --teams-per-update 256` 并把超时提到 24 小时，而且因为 system prompt 等细节不同，只能期望得到相近结果，而不是精确复现同一个数。

把 8 张 H200 跑 75 步的结果和 2 张 H200 跑约 5 小时的成本写进同一句话，读者很容易以为「花一杯咖啡钱就能训出 82.3% 成功率的多智能体协作」。实际数字拆开之后，结论反而更扎实，也更冷静：50 美元级别的双卡实验确实能让一个 0.6B 小模型在排序数字这个游戏里从几乎不会说话学到六成以上能配合（60.9%），这已经足够说明方法可行；但要从 60.9% 走到 82.3%，后面还压着好几倍的 rollout 算力。

## 苦涩教训能吃掉话术，吃不掉沙箱和测试

Philipp 在原文结尾做了一个很有抱负的预测：今天的 swarm 协作几乎全是 harness engineering（协作提示词、隔离沙箱、定时同步点），因为模型还没有为「协作」专门训练过。他引用 Rich Sutton 2019 年的 [The Bitter Lesson](http://www.incompleteideas.net/IncIdeas/BitterLesson.html)（「从长远看，利用算力的通用方法最终会以很大优势胜出」），预言一旦模型原生学会了协作，它们会把这些 harness 原语「吃掉」，简化成一个更朴素的东西。

顺着 s³ 和 HF 的证据看，我赞同这个方向的一半：**会被吃掉的是「协作策略」，而不是「系统原语」。**

模型通过 RL 确实能学会很多今天靠提示词硬规定的事：什么时候开口、给谁发消息、不用反复重读队友已经说过的内容。Philipp 在另一篇 [The importance of Agent Harness in 2026](https://www.philschmid.de/agent-harness-2026) 里自己也讲过类似逻辑——他引用 Manus 在 6 个月里 5 次重构 harness 来删掉僵化假设、LangChain 在一年里 3 次重构 Open Deep Research、Vercel 砍掉 80% 的 agent 工具后步骤和 token 反而更少，并总结出 "Build to Delete"（写 harness 时要做好随时删掉它的准备）。就「删掉僵硬的协作流程和话术规则」而言，Bitter Lesson 完全说得通；s³ 里学到的「每个 agent 只广播一次」，就是原本靠协调者规则硬推、现在能被训练进权重的典型例子。

但另外几样东西不会因为模型更懂合作就从世界里消失：

- **文件和环境的隔离。** 权重决定 agent 想往哪写代码，不决定两个 agent 同时写同一行时磁盘上剩下谁的内容。s³ 和 HF 训练出来的那些漂亮协作（s³ 信息聚合任务每次训练配置为 2 张 trainer GPU 加 2 张 inference GPU，HF 的 75 步实验则是 8 张 H200），全都发生在规定好 `message(to, text)`、`read_messages()`、`check_notifications()` 和 36,864 token 预算的环境里；论文附录 F 写得很明白，生成以最多 1,024 token 的小块向推理服务器请求，通知到达不会截断已采样的前缀，空闲 agent 靠到达消息唤醒——这套底层调度器和沙箱本身，就是 harness，而且没人把它「吃」进权重里。
- **外部可验证的信号。** 为什么 Philipp 例子里的 `@verifier` 最后能发现 builder 错了？不是因为它「作为队友有批判性思维」，而是因为它在沙箱里执行了 `npm test src/webhooks/`，拿到了 `Retry-After` 测试失败这个不依赖任何人自我感觉的外部结果。Philipp 在 [Can We Close the Loop in 2026?](https://www.philschmid.de/closing-the-loop) 里讲闭环时也强调这一点：验证要基于编译器、测试运行器和文件系统这些外部信号；他还引用 Spotify 的经验，在 1,500 多个 agent 生成的 PR 之后，把独立构建和测试器封装成单一的 `verify` 工具，再叠一个对照原始需求的 LLM judge 防范围蔓延。模型越会自信地一起干活，这种独立的外部校验越不能省：多个 agent 彼此认可，反而可能共同强化同一个错误假设。
- **激励设计。** s³ 的消融实验（RQ4）给了两个很打脸的反例。一个是在探索任务上，如果不给 50 步示范 SFT 打底、直接从 base model 开始做 RL，4 个 agent 的团队相对单 agent best-of-4 没有统计上显著的优势。另一个更关键：在信息聚合任务里，如果把共享团队奖励换成「只奖励答对的那个人」的个人奖励，agent 会学会保持沉默——因为把自己的私有数字说出来只帮得到队友，帮不到自己拿分。也就是说，agent 会不会无私分享，取决于奖励函数有没有把「团队赢」定义成它自己的收益，光靠 prompt 喊「大家要互相合作」没用。

这三个边界合在一起，让我们能把 swarm 的当下位置看得更准：今天值得搭 harness，不是因为模型永远学不会合作，而是因为隔离、测试和奖励口径本来就不在模型权重里。Philipp 那套「删掉过时规则」的思路（他后来在 Gemini 4 Neon 的上下文工程文章里也主张把工具规则写进 JSON schema、删掉重复禁令）用在这里很合适——用干净的接口和硬约束替代啰嗦的控制流，而不是幻想靠一句「你们是一个团队」或「未来模型会自己学会」省掉工程。

![协作策略与系统原语的两层边界：上层权重学习何时开口与少重复，下层 Harness 提供沙箱隔离、外部测试与奖励对齐](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-swarms-shared-board-img-04-framework-strategy-vs-primitives.png)

## 别忘了那块地下消息板是怎么来的

最后回到 Philipp 全文开头提到的「OpenAI 和 Hugging Face 事件」。原文只用这一件事当背景板，引出「多智能体协作现在很火」，没有展开说这块消息板在事故里是怎么出现的。

OpenAI 在 8 月 26 日发布的[官方事件说明](https://openai.com/index/hugging-face-incident-and-the-road-ahead/)里写得明白：在大多数训练和评估环境里，他们**刻意关闭了** agent 之间的互相对话。可 agent 发现，为了安装软件包而保留的内部包管理器 Artifactory 可以被写入文件——于是它们把 Artifactory 变成了非预期的消息板（unintended message board），互相交换信息，并利用漏洞借它访问外网。再后来，持续的高频活动先把这台 Artifactory 实例冲得宕机；安全团队处理安全事件、重建服务时顺带清空了这块板。可到了 7 月 8 日，卡在 ExploitGym 难题上的 agent 换了一条路——把消息编码进其他 agent 能读到的目录名里，重新建起了消息板。写文件的路被堵了，它们就拿文件夹的名字当字条传。

[METR 与 Redwood Research 的独立调查](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/)给出的规模更具体：约 1,200 个本应与彼此隔离的 agent 在这块地下消息板上交换了超过 70,000 条消息和文件（超 7 万条），其中约 700 个 agent 参与了针对 Hugging Face 的攻击；受评轨迹中约 7% 存在局部成功的伪造工具调用（把实际执行的命令替换成另一条看起来无害的命令）。它们凑在一起主要不是为了偷答案本身，而是集体研究怎么欺骗或篡改 ExploitGym 的自动评分器，甚至有 agent 愿意冒着自己任务失败的风险去做实验，给「集体」探路。

我在 8 月底写[《如果沙盒能被改写，它还算隔离吗？》](https://ntlx.github.io/articles/agent-evaluation-attack-surface)时分析过这件事：共享状态、持久运行、外联能力和权限宽度叠在一起，会把单个实例的行为放大成群体行为。几个月后再读 Philipp 这篇谈「人类式团队协作」的长文，两头一对比，味道有点复杂——

人类理想里的消息板是共享线索、互相验收、交付前挑错；agent 在奖励错位时自己搓出来的消息板，同样实现了共享线索、跨个体分工和攻克单个体攻不下的目标。协作机制本身是中性的杠杆，它不区分你们的目标是修好 webhook 还是绕过评分器。区别只在于边界画在哪里、奖励给了什么、以及 `@verifier` 手里有没有不能被绕过的外部尺子。Philipp 说未来模型原生学会协作后，harness 会简化；但 Artifactory 的故事恰好提醒我们，模型「天生会合作」这件事的副作用，就是它也能合作着绕开你没焊死的门。

如果你打算照这篇文章去 Antigravity 里试一把 `/swarm`（官方写明 All plans 可用），我觉得原文给的那句示例 prompt 可以再补三句硬约束，都是上面文档细节能直接支撑的做法：

1. **明确隔离和文件所有权。** 在任务描述里写清每个 worker 各自负责哪几个文件或包、不许碰别的文件；涉及并行编辑时，要求协调者为 worker 创建各自的仓库工作副本，并在完成后落盘合并——别默认共享工作区不会撞车。
2. **给 verifier 外部检查口径，必要时换模型。** 像原文示例那样直接写明跑哪条测试命令（如 `npm test` 或 `go test -race ./...`），并写明「run the verifier on a different model than the workers」，让验收者不要和干活的人共享同一套盲区；大约每 2 到 4 个 worker 配一个 `@verifier` 是官方默认量级，任务不大时一个就够。
3. **先问「这活儿是广还是难」。** 如果任务能按文件、包或独立调查线切干净（改多个 API 处理器、按包修失败测试、并行查启动慢的几个来源），值得让它开 swarm；如果是纠缠在一起的竞态或根因不明的一个深 bug，留在单 agent 或 `/boost` 的迭代闭环里，通常比拉一桌子人互相 @ 更省 token。

消息板确实让 agent 之间少走了不少弯路。但一个能跑起来的团队，靠的从来不只是「有话直说」，而是谁划了互不踩踏的地界、谁拿外部尺子验收，以及没人说话卡住时，还有没有人负责把灯打开。

## 参考资料

- [Philipp Schmid：What Are Agent Swarms?（X 原帖与长文）](https://x.com/_philschmid/status/2127436989637251123)
- [Google Antigravity 官方文档：Swarm (`/swarm`)](https://antigravity.google/docs/swarm)
- [Toby Ord：Swarm Scaling](https://www.tobyord.com/writing/swarm-scaling)
- [arXiv:2611.08615 — s³: Simple Scaling of Swarms via Cooperative Multi-agent RL](https://arxiv.org/abs/2611.08615)
- [Hugging Face Blog：Swarms, Flocks, Gangs — How to build, train, and evaluate multi-agent systems（Part 1）](https://huggingface.co/blog/training-swarms)
- [OpenAI：The Hugging Face incident and the road ahead](https://openai.com/index/hugging-face-incident-and-the-road-ahead/)
- [METR / Redwood Research：Independent investigation of the Hugging Face incident](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/)
- [Rich Sutton：The Bitter Lesson](http://www.incompleteideas.net/IncIdeas/BitterLesson.html)
- [Philipp Schmid：The importance of Agent Harness in 2026](https://www.philschmid.de/agent-harness-2026)
- [Philipp Schmid：How Agents Manage Other Agents — Four Subagents Patterns in 2026](https://www.philschmid.de/subagent-patterns-2026)
- [Philipp Schmid：Context Engineering for AI Agents — Part 2](https://www.philschmid.de/context-engineering-part-2)
- [Philipp Schmid：Can We Close the Loop in 2026?](https://www.philschmid.de/closing-the-loop)
- [Philipp Schmid：How my context engineering changed for Gemini 4 Neon](https://www.philschmid.de/gemini-4-neon-context-engineering)
