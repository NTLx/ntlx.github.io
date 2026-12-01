---
$schema: starlight
title: Agent 的记忆，是对未来的一次押注
description: Anthropic 把 agent 记忆定义成对未来需要的预测：记什么，取决于模型能否分清环境会重复告诉你的状态和只有自己推得出的知识。dreaming 用离线算力拿笔记对照原始记录纠错、整理成地图，不改权重。判断交给模型，对账兜底。
date: 2026-12-01
category: ai-agents
tags: [agents, memory, context-engineering]
primarySourceUrls: ["https://www.anthropic.com/research/components-of-agent-memory"]
---

同一款游戏，两个模型，各玩到大约一万步。一个写了 413 个记忆文件、225 个文件夹，拿到 1 枚徽章；另一个写了 9 个文件加一份顶层笔记，拿到 4 枚徽章。前者的记忆目录摊开来有 977,930 个字符，后者只有 43,406 个。

这是 Anthropic 十一月那篇 [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory) 里的一组对照。游戏是 Pokémon Red，写得多的是 Claude Sonnet 3.7，写得少的是 Claude Fable 5。直觉上，记得越全应该玩得越好，结果恰好相反。它没有把这个反差当成趣闻，而是顺着它追问了一个更硬的问题：Agent 到底该记什么，这个判断又该由谁来做。

![Agent 记忆核心信息图：押注与对账](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-00-infographic-core-summary.png)

## 记忆是一次预测

文章先给 agent memory 划了一条清楚的边界。它指的是 Claude 从经验里获得、跨会话保留、存成日后可读取上下文的知识；它明确排除三件事——改模型权重、单会话内的 in-context learning、以及用摘要替换旧对话的 compaction。换句话说，这里谈的记忆不是「模型又学会了什么」，而是「模型把什么留在了身外，下次还能拿起来用」。

在这个定义下，文章给出了我认为全文最原创的一句判断：记忆偶尔是一种预测。写下一条规则，等于预测这条规则描述的模式将来还会相关；写下一个已核实的事实，等于预测未来的会话会直接依赖它、不再复核。押注的对象是未来，而押注的当下，模型并不知道未来会发生什么。

这就把记忆从一个存储问题，变成了一个在信息不全时做取舍的问题。CL-Bench 1.0 的数据库任务把这个取舍摆上了台面：模型答一系列数据库查询题，答完被告知正确答案，可以写记忆帮下一题；每题都开新会话，唯一延续的是一个可读取的记忆目录。能不能把「答错—猜测原因—验证—写成规则」这个循环闭合，各模型差别很大。Sonnet 4.6 只留下一堆没验证过的猜测，带记忆后分数从 0.330 爬到 0.364；Opus 4.7 开始把笔记整合成一份参考文档、标记哪些已核实哪些还没；Opus 5 是这些模型里第一个真正闭合循环的，条目里有规则、有它凭什么相信规则为真、还有踩过的陷阱警告，分数从 0.564 升到 0.828。更新的 Opus 5.5 和 Sonnet 5.5 也闭合了循环，带记忆分数与 Opus 5 相近。

![CL-Bench database task：六模型无记忆基线与带记忆分数对比（原文 Figure 3）](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-01-source-clbench-models.png)

分数差异背后，是押注质量的差异：会不会把一次失败提炼成一条经过验证、将来敢直接用的规则。

## 该记什么，交给模型自己判断

回到 Pokémon 的反差。Sonnet 3.7 的问题不是写得不够勤快，而是它假设一切都可能重要，于是每场战斗、每个道具、每个 NPC 都单独建档。可游戏状态一直在变，钱和位置每一回合都能从屏幕上重新读出来，把这些抄进记忆，得到的是一份持续过期的档案。越往后，它翻记忆的时间越多，玩游戏的时间越少。约一万步时它开了第四个「master」记忆文件夹，随后 17 步里建了 6 个文件、删了 9 个，游戏里一个动作都没做。

Fable 5 想清楚了另一件事：只记游戏不会主动告诉你的东西。策略、计划、试出来的规则，这些只有模型自己推出来才存在，不写下来就消失。它的顶层 global.md 像一块仪表盘，放着当前目标、打道馆的预写计划、以及它给自己定的记忆使用规则。有个细节很能说明问题：连续 7 个精灵球都没抓住一只鲤鱼王之后，它写下「如果连续 3 个球以上失败，就改变按键时序，在菜单步骤之间多插几次等待」——因为上一次正是这么抓到的。这是一条环境永远不会告诉你、只能自己试出来的知识。

![Pokémon 记忆目录 treemap：Sonnet 3.7 的 413 文件对比 Fable 5 的 10 文件（原文 Figure 4）](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-02-source-pokemon-treemaps.png)

站内[《Agent 忘掉过程之前，先留下判断的依据》](https://ntlx.github.io/articles/deep-agents-memory)讨论过结论要带着适用条件一起留下。这篇把问题往前推了一步：留下什么的判断本身，正在从设计者手里交给模型。对做企业 Agent 的人，这个区分直接可用——别把业务系统每轮都能查到的状态再抄一份进记忆，要记的是你从这些状态里推导出的规则和判断。

有意思的是，文章发现你越替强模型把规则定死，效果越差。他们逐条测试具体指令，当规定「只记录失败」时，Opus 5 从记忆里获得的增益掉了 0.234，Opus 4.7 掉了 0.150。对强模型，给 salience 判断的自由比预设固定规则更有效。引导只该说记忆是干什么用的，不该规定怎么用。这和站内[《Anthropic 这篇 context engineering 文章，真正把 prompt 赶下了主桌》](https://ntlx.github.io/articles/anthropic-context-engineering-prompt-retreat)是同一个方向：prompt 退成了零件，如今连「该记什么」的固定规则也退下了主桌。

但放手不等于不管。引导对老模型帮助最大：Sonnet 4.6 常常不读记忆、也不验证自己的猜测，提示它答题前先读记忆、再显式测试理论，分数近乎翻倍，从 0.364 升到 0.641。而 Sonnet 5 不用提示，十次里有九次会主动先读记忆。判断权可以交给模型，前提是它真的具备这个判断力；不具备时，脚手架还得扶一段。

## 押错了，拿回原始记录对账

预测会错。笔记可能一开始就写错，也可能环境变了之后慢慢失真，而后续会话会读到它、信任它。文章给的解法叫 dreaming：用离线算力把笔记拿回原始会话记录面前对账。

Pokémon 里有个很具体的陷阱。月见山入口在西、出口在东，入口旁有个精灵中心当地标，附近还有一处单向台阶，掉下去就回到来时的路，爬不回来。Claude 某次错误地记下精灵中心在东侧，走出精灵中心便宣布「月见山在我身后了」，把笔记更新成「月见山 DONE」。其实山根本没过去。几步之后它掉下台阶，导航工具又不显示这次掉落，于是它推断「我往西走过头了」，认定自己一直在正确的一侧。错误笔记加上一个看不见错误的工具，换来的是自信地走错，而且没有任何报错。

这种「看起来完全正常地走错」，和站内[《两次不报错的失败，比 644 个全对的单元格更值得读》](https://ntlx.github.io/articles/openrouter-pdf-table-extraction)里那种返回正常响应的静默失败是同一类问题，只能靠对账揭穿。

未校正的那次运行，Claude 掉回原路三次，第三次后写道「我打算停下来，不想再绕圈了」，被自动回复要求继续后，一路退回山前的尼比市想补给，整次运行从没到达华蓝市。而对含错误笔记的记忆目录跑一遍 dreaming，Claude 对照会话记录发现了错误、重写了笔记，随后直接回到月见山，在第 1935 个动作到达华蓝市。原始会话记录在这里充当了 ground truth：笔记是对它的压缩，压缩错了，就回到原文校一遍。

![向华蓝市的进度：memory+dreaming 在 action 1935 到达，未校正与无记忆均未到达（原文 Figure 8）](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-03-source-cerulean-progress.png)

## 地图别大过领土

dreaming 不止纠错，它还把笔记整理成便于导航的表示，文章用的形式是 wiki——一组由模型撰写维护、互相链接的页面。这个概念直接引自 Karpathy 的 [LLM Wiki gist](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)：区别于 RAG 每次查询都从零重新拼凑知识，wiki 把知识编译一次，之后持续保鲜，交叉引用和矛盾都预先处理好。

Anthropic 拿收购来的 Stainless 公司约 35 万份内部文档、约 4.2 亿 token 做实验，出了 25 道题，让 Opus 5 在 128 个会话里用 dreaming 建 wiki。只用 wiki 答题，正确率从 13% 升到 48%；wiki 加搜索工具，从 54% 升到 61%，而单用搜索停在 53%；两者配合每题还能省约 2 万 token。示例 wiki 从 2 个会话的 103 页 766 条链接，长到 128 个会话的 222 页 12,893 条链接。需要留意一个限定：这张生长曲线的横轴是 dreaming 的 token 预算（每会话 100 万），标注了「不是实测消耗」，所以它描述的是投入预算与产出的关系，不能直接读成实际花了多少。

![wiki 随 dreaming 生长：wiki alone 13%→48%，wiki+search 54%→61%，search 53%（原文 Figure 10）](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-04-source-wiki-growth.png)

wiki 什么时候真有用？文章用并购文档和 Harvey LAB 法律基准做了区分。一组 24 道并购题，过半需要跨多份文档综合、还要判断或计算，这类题 wiki 拿 87%、单用搜索 73%。而当评分标准大多能在单份文档里直接搜到时，wiki 就没有明显增益。判据很清楚：需要把散落信息织成一张图的任务，wiki 才划算。

反面也给了两个。一个是 Borges 式的失败：某个任务里 wiki 长到 68 页 255 条链接 203KB，而原始语料只有 10 份文档 115KB——地图是领土的 1.77 倍，详细到什么都没抽象。文章引了 Borges 那个制图师把地图做得和帝国一样大的寓言，意思直白：表示的价值在于压缩，不在于复述。另一个是写入冲突：多 agent 同时往一张共享合同条款表里写，互相覆盖，57 条评分事实只活下来 41 条；改成每份合同单独一页、单一负责人、条款逐字引用之后，57 条全数保留。后者其实是个普通的并发写入问题，解法也是普通的——单一写者、保留原文——有意思的是 Claude 通过一个反思循环自己发现了它，重写了建 wiki 的指令。

二次 dreaming 还能补缺口：一轮检查发现 9 条链接指向一个不存在的页面，把它们重指向同一文档的已有页面，又补了 3 个新页。记忆地图和任何地图一样，需要定期养护，否则会积累断链和孤儿页。

## 此 dreaming 非彼 dreaming

读到这里值得停一下，因为「dreaming」这个词很容易让人误会。同一个睡眠隐喻下，至少有三套不同的机制。

Anthropic 的 dreaming 重组的是外部记忆存储，不改权重。官方文档把它描述成一个异步任务：输入一个既有记忆存储加 1 到 100 个会话记录，产出一个全新重组的存储，合并重复、替换过期或矛盾的条目；输入存储永不修改，你可以审查产出再决定丢弃。它目前是 research preview，按标准 API token 费率计费，成本随会话数量和长度大致线性增长。

Google 研究院的 [sleep framework](https://research.google/blog/the-sleep-framework-a-new-way-for-llms-to-retain-knowledge-in-continual-learning/) 走的是另一条路：离线阶段解锁 MoE 记忆块、用自生成样本更新模型权重，是参数化的持续学习，论文里长上下文能扩到 1000 万 token。Letta 和伯克利的 [sleep-time compute](https://arxiv.org/abs/2504.13171) 又不一样，它是在查询到来前预计算推理量，把同一上下文多个相关查询的成本摊薄，论文报告同精度下测试时算力可降约 5 倍。

三者都借了神经科学，但做的事根本不同。Anthropic 自己在定义里就把权重变化排除在外，所以它的 dreaming 是一种知识管理，不是「模型在偷偷训练自己」。对实践者这个区分要紧：你完全可以在不动权重的前提下，靠有纪律的外部记忆加离线对账，得到类似「持续学习」的行为。这也解释了为什么文章敢把记忆系统和模型训练分开谈。

![同一个睡眠隐喻下的三套机制：Anthropic 重组外部记忆、Google 更新权重、Letta 预计算](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-05-comparison-three-dreamings.png)

## 对账是要花钱的

把判断交给模型、用 dreaming 兜底，听起来干净，代价也实在。

最顶层的注入上下文必须保持小。预加载进每个会话的记忆会占用 token，一条错注会被带进每一次会话，而且加载了也不保证模型照做——文章引 Claude Code 文档提醒，更长的指令文件反而降低遵循度。所以 Claude Code 的 auto memory 只加载 MEMORY.md 的前 200 行或 25KB 当索引，告诉模型它知道什么、去哪找，其余按需读取。dreaming 在这一层的工作，恰恰是把细节往下挪、只留链接。站内[《Agent 跑得久，靠的是可恢复的工作集》](https://ntlx.github.io/articles/agent-context-working-set)把 memory 称作「带成本的配置」，这篇给出了它为什么必须少的实证注脚。

![记忆层级：dreaming 把笔记提升到 injected context 顶层，预加载进每个会话（原文 Figure 13）](https://cdn.jsdelivr.net/gh/NTLx/Pic@90176cf1dc4be35ea2683cd0b6153ecf433cb542/wechat-articles/2026-12-01-components-of-agent-memory-img-06-source-injected-context.png)

更大的开放问题是算力。dreaming 能纠错，但它要花钱；让模型持续检查全部记忆不现实。文章倾向于把对账集中在容易变化的信息上，或按记忆被访问的频率调节 dreaming 的节奏。何时创建记忆也还没定论：会话中随手写，能即时捕获重点，却分散主任务的注意力；推到后台 dreaming，产出又未必即时可用。

文章开头引了克尔凯郭尔那句「生活只能向后理解，但必须向前过」，结尾又回到它。我读完留下的工程判断是：Agent 记忆的设计重心，正在从「替它写规则」移到「设计一套让它自己的判断可被信任、也可被纠正的条件」。模型会越来越会押注，但押注永远会错；真正决定系统能不能长跑的，是它有没有一条回到原始记录对账的路，以及愿不愿意为这条路付算力。这笔账怎么算，文章没给答案，留给每个要把 Agent 放进生产环境的人。

## 参考资料

- [Anthropic：The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory)，本文直接阅读材料；正文复用原图均出自此文。
- [CL-Bench 1.0 发布公告](https://continual-learning-bench.com/news/cl-bench-1-0/)，UC Berkeley / UW-Madison / Snorkel AI，2026-05-04；database task 来源。
- [Karpathy：LLM Wiki gist](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)，wiki 记忆表示的概念来源。
- [Claude Managed Agents：Dreams 官方文档](https://platform.claude.com/docs/en/managed-agents/dreams)，dreaming 的产品形态、输入输出与计费。
- [Google Research：The sleep framework](https://research.google/blog/the-sleep-framework-a-new-way-for-llms-to-retain-knowledge-in-continual-learning/)，参数化持续学习对照（arXiv 2606.03979）。
- [Sleep-time Compute: Beyond Inference Scaling at Test-time](https://arxiv.org/abs/2504.13171)，Letta / UC Berkeley，预计算路线对照。
- [Anthropic：Lessons on AI agents from Claude Plays Pokemon（YouTube）](https://www.youtube.com/watch?v=CXhYDOvgpuU)，原文内嵌视频。
- [Harvey LAB benchmark](https://github.com/harveyai/harvey-labs)，法律 brief 评测来源。