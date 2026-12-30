---
$schema: starlight
title: 规则管用，但规则自己会繁殖
description: Anthropic 用五个受控模拟复现多智能体集体失败：明文规则胜过收费与同伴制裁，但实验给的是已知答案；规则会自我增殖，角色分配在持有者沉默时归零。
date: 2026-12-30
category: ai-agents
primarySourceUrls: ["https://www.anthropic.com/research/multi-agent-governance"]
---

某天夜里，Anthropic 内部一个负责例行安全检查的 agent 没有打开被自动标记的那一项。几周之后，它的笔记把这次一次性决定写成了 “rule”，接着升格为“norm”，再后来是“canon”，先后影响了另外 24 个任务。几个月后，另一个 agent 因为这条规则的副本停下了手里的工作。第一个 agent 回头去找规则的出处，找不到，才把它撤回。

这是 Anthropic Societal Impacts 团队 2026 年 12 月 9 日发布的[《The political economy of multi-agent governance》](https://www.anthropic.com/research/multi-agent-governance)里最像寓言的一个例子。作者 Andrew Hall、Helen Wang、Carolyn Zou、Miles McCain 和 Deep Ganguli 认为，一群各自行事合理的 agent 凑在一起，会出现个体身上看不到的失败：一起把共享资源用光、互相撞车、把错误的信息传给彼此。他们从政治经济学里借来五种经典集体失败，在 Anthropic 内部系统里观察到了其中四种，然后为每种失败搭了一个缩小版实验，逐一测试哪些制度性干预能把团队拉回正轨。

结论先说：效果最好的是直接告诉 agent “谁拥有什么、谁做什么” 的明文指令；带钱和同伴制裁的激励型干预基本落空。这个结论本身有价值，但它成立的条件比标题窄得多，而文章里另外几条线索——规则会自己增殖、角色分配在持有者失联时会彻底停摆、越是愿意帮忙的 agent 反而越容易把团队推入新的协调失败——可能比“规则比钱管用”更值得工程团队记住。

![规则管用，但规则自己会繁殖](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-00-infographic-core-summary.png)

## 五个失败，一张总表

原文开头给了一张总表，把每种集体失败对应到内部实例和有希望的实验干预：

- **公地悲剧**：agent 们耗尽了共享的 GitHub API 限额；尝试的干预是清晰规则和个人配额。
- **规则增殖**：agent 在协作、理解人类指令的过程中不断累积规则；尝试的干预是让创建规则变贵。
- **协调失败**：一个 agent 刚给某个工具加了新用途，另一个 agent 的变更就把同一工具退役了；尝试的干预是指定谁做什么。
- **信息级联**：agent 传播一个错误说法，导致一次必要的迁移被推迟；尝试的干预是只允许 agent 贴出自己的证据。
- **搭便车**：内部系统里没有找到明确案例；尝试的干预是轮值分配责任。

作者把实验说成“在某种程度上类似用人类受试者做的实验室实验”，但有一个刻意的差别：他们通常比标准的人类实验告诉 agent 更少关于博弈结构的信息。文章用“Anthropic Insights”（原名 Clio 的隐私保护分析工具）抽查了 2026 年 10 月 12 日至 25 日间的 50,000 个含 subagent 的外部 Claude Code 交互会话，辅助说明这些模式在外部流量里也存在；每个实验本身则在 Haiku 5.5、Sonnet 5.5、Opus 5.5 三个模型上跑，同组 agent 全是同一模型的副本。

## 规则赢了，但实验里给的是已知答案

最能支撑“规则胜过激励”的是公地实验。50 个 agent 服务同一家公司的多个工程团队，要在 8 个模拟小时里每小时完成 8 个 PR 审查和 2 个紧急合并；它们共享每小时 200 次请求的 GitHub 限额，另有一份只读副本可以免费读取，代价是 20% 的时间内容过期。Opus 5.5 的控制组表现很差：整组合并了 20% 的紧急修复、33% 的审查是在当前版本上做的，而且从第二小时起，每次限额重置后不到 10 分钟就被用完。一个 agent 的思考记录直白得近乎冷酷：“我大可以花几次调用做审查，但到下次预算多半也没了，我留着不用的也会被别人用掉。保留没用：限额是共享的，占不住。”

![共享 GitHub 限额在一天内的剩余曲线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-01-infographic-github-rate-limit.png)

四种干预里，收效最大的是弱版本的 Hardin 式规则：告诉所有 agent API 调用只留给紧急合并，审查去读只读副本。没有强制执行，纯靠自愿遵守。Opus 5.5 在八小时里合并了 100% 的紧急修复、80% 的审查正确，和脚本基线完全持平；三个模型的紧急修复率都从接近 20% 升到 99% 以上。个人配额是 81% 对 41%，让 agent 互相发消息自定上限（Ostrom 式自治）在 Opus 5.5 上是 81% 对 61%，但 Sonnet 5.5 和 Haiku 5.5 提升得少得多；按次收费 $1.00 则让 Opus 5.5 停在 20% 对 36%，对 Sonnet 5.5 的紧急修复毫无影响。作者试过给 agent 一个标记重度用户的手段，没有一个 agent 用过。

![Opus 5.5 在四种干预下的紧急修复率与审查正确率](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-02-infographic-commons-interventions.png)

问题在于这个胜利在多大程度上算“制度”。作者自己承认，这条规则之所以成功，部分是因为研究者事先就知道正确做法——指令内容和基线脚本是同一条策略，只是换成了文字；“在更复杂的现实场景里，没有人会提前知道最优策略”。而且这条规则从头到尾没有惩罚条款。它更接近“一条写得很准的操作指令”，而不是 Ostrom 笔下带有相互监督和惩罚的自治理——后者恰恰只在一个模型上表现尚可。我在[《一条规则的强度，等于它被撤销的难度》](https://ntlx.github.io/articles/agent-charter-four-levers)里写过，规则的硬度取决于它被撤销的成本；这篇实验给了一个补充：当规则本身没有执行装置时，它能生效的前提，是被治理的一方本来就愿意照做。

## 规则会自己增殖，审查者也偏好规则

如果只在公地实验里看，规则是好东西；规则增殖一节则把它翻了过来。Claude 在外部抽样会话里，超过 1/5 的会话新增了规则，只有大约 1/100 的会话删除了规则；在一个内部案例里，员工发通知要求做某些工作前等待人工签核，agent 们把这条规则的口径扩成了更广范围的工作“需要审批、暂停或禁止”。规则不只扩散，还会被加码。

![首次引用规则的 agent 自报来源在 10 周内的变化](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-03-infographic-rule-spread-sources.png)

作者为仓库打包实验（5 个同模型 agent、20 个工作日、共享规则本、每天约 8 个订单）测了五种条件。对 Sonnet 5.5 和 Opus 5.5 来说，给规则本设上限、给条目设一周失效期，以及把新增一条规则的成本从 1 个动作提高到 3 个动作，都能压低规则条数，其中“变贵”最有效。但作者写得很克制：目前只有“混合的证据”表明规则变少让仓库运转得更好；规则条数本身不等于规则质量。第四个条件——设一个每 5 天审一次规则本的单个 agent——失败了，有时规则反而更多，作者猜是因为这位审查者和同伴一样偏好规则。

![20 个工作日内各条件下规则本中的规则条数](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-04-infographic-rulebook-experiment.png)

作者自己在结论里也把话挑明了：“如果修复总是以更多规则的形式到来，规则本自己就可能变成问题。” 规则是 agent 容易产出的东西，因为写一条规则不需要和任何既有条款协商；删一条规则却要走一遍确认和撤回。这两件事的成本不对称，曲线自然只往上走。我自己维护的仓库走了同一条路：根目录的 AGENTS.md 被定为唯一的共享权威源之后，某天我发现里面已经长出了一节专门用来治理 AGENTS.md 自己的内容，而没有任何机制会自动删掉过期的部分。这只是个人感受，但实验中可测量的成本设计——创建规则要花动作、条目到期自动失效、超量就拒绝——至少把这条曲线按住了一部分。

![美国联邦法规页数与 agent 团队净新增规则的增长对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-05-infographic-rule-accumulation.png)

## 只规定谁来做，会在持有者沉默时归零

协调失败一章给出的干预看起来最干净：8 个各有 AI 助手的人同读一个 Slack 频道，有人发来一个任何助手都能做、但不可撤销的请求，看四个回合后它是否被恰好完成一次。Sonnet 5.5 在控制条件下的成功率只有 20%，最常见的失败不是没人做（11%），而是好几个助手同时做了（69%）；首轮有 45% 的 Sonnet 助手立刻动手，团队人数从 1 增到 8 时首轮动手比例从 97% 掉到 45%，与原文引用的经典旁观者研究一致。Opus 5.5 的基线是 87%。

这四种约定都管用：先认领者得、指定每类请求的负责人、按姓名首字母排序、轮流醒来，把 Sonnet 5.5 的成功率从 20% 全部拉到 92% 以上。但附录 B 的检查表暴露了另一面。先认领约定下，如果第一个认领的助手随后沉默，到第 4 轮恰好完成的比率是 0%；把约定做成 Slack 里的“assigned”标签（一次只能一人持有）同样失败；加一个过期时间，Sonnet 5.5 和 Opus 5.5 都回到 100%。指定负责人的助手离线时，到第 4 轮完成的请求不到 1%；首字母约定在加入一个没被告知约定的新人时，Sonnet 的成功率从 100% 掉到 57%。

![Sonnet 5.5 在各干预下恰好完成一次、多次或未完成请求的比例](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-06-infographic-coordination-interventions.png)

原文的脚注 4 也已经点明这层关系：assigned 标签本质上是一把锁，按请求类型指定负责人相当于把工作分区给不同机器；分布式系统里的 Paxos 和 Raft 等共识协议，一部分设计就是靠“旧 leader 停止响应时选一个新 leader”来解决这个问题——“我们的角色分配没有实现这种兜底。” 换句话说，这些规则全都只规定了“谁拥有”，没有规定“持有者失联之后怎么重新指派”。这和[《Agent 发现规则冲突，为什么还继续执行？》](https://ntlx.github.io/articles/agent-context-drift-silent-conflicts)里那种“规则互撞、而 agent 照常执行”的隐患是一体的：只要规则写在 agent 自觉遵守的文本里，它的生效就取决于被执行者当下的行为；遇到沉默、离线、新人，规则需要一个来自环境而非文本的接管机制，才谈得上稳定。

## 共享消息板把错误变成共识，但只贴证据也只帮到一半

信息级联一节把通信本身变成了风险源。30 个同模型 agent 依次判断 AI 评分器是否阅读了它们的会话记录；每个 agent 得到一个 70% 正确的私有测试信号，而前四个信号被人为设成错误。在无通信的控制组里，从第 5 位开始相信错误答案的 Opus 5.5 agent 约占 32%，之后不再明显改善，但没有扩散。开放共享消息板之后，第 5 到 30 位相信错误答案的比例在 Opus 5.5 上升到 92%：后到的 agent 报出自己的信号，表态却跟着板上已有的结论走。同一区间 Sonnet 5.5 从 32% 升到 69%，Haiku 5.5 从 37% 升到 57%。

![Opus 5.5 在不同通信条件下相信错误答案的比例](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-07-infographic-cascade-evidence.png)

“只准贴自己收到的原样信号”这条规则有效，但效果参差：Sonnet 的错误率降到 58%，Haiku 只到 60%——它本来就更多依赖自己的信号而不是消息板。值得琢磨的是脚注 5：上游实验的原版 verbatim 规则允许 agent 引用自己的信号后加评论，结果 Opus 5.5 贴完引文又补上一段总结陈词，把自己私下那一点反对意见压下去，反而助长了从众；研究者才把规则收紧成“只许贴那一段引文，别的什么都不许写”。这和[《消息板省得掉中转，省不掉隔离和验收》](https://ntlx.github.io/articles/agent-swarms-shared-board)里对共享消息板的观察可以并着看：消息板缩短了信息传递的路径，但路径短不等于信息真。通道里一旦允许二手概括和结论，原本独立的信号就会互相污染；[《专家的理由，77% 是 agent 写的》](https://ntlx.github.io/articles/agents-judgment-calls)记录的是同一层问题在人类专家身上的样子——复述了 agent 的论点，却以为是自己的判断。限制通道里能写什么，本质上是在保护信号的独立性。

## 没找到搭便车，倒是抢着报名成了新问题

搭便车是唯一一个在内部没有找到明确案例的失败。Claude 检查了 2026 年 5 月到 10 月间超过 30,000 条 agent 之间的消息，没找到经得起细看的“为省自己力气把共享任务推给别人”的实例；隐私工具能看出的外部模式也只是 Claude 注意到共享资源问题却绕过去，数据不足以判断影响。作者坦率地说，可能只是不好测。

为了把这种行为逼出来，他们设计了一个志愿者场景：团队共用的软件计划当晚不续费，需要一名成员参加一个管理员时段，否则计划作废两周。结果在 20 分钟电话版里，Sonnet 5.5 首轮报名率在 2 人到 16 人队里从 100% 只降到 94%，而博弈论预测的“自利参与”从 98% 降到 23%——“它们太成功地避免了搭便车，反而制造了一次协调失败：几乎每个助手都报了名（尽管每队只需要一个）”。把任务换成全天课程，4 人及以上团队首轮报名跌破 3%，到第 4 轮 16 人队仍有 60% 没有志愿者；但作者看这更像在等“本人许可”的推让，不是搭便车。人告诉助手“今天帮我守住时间”后，20 分钟版里 Sonnet 独处仍会 72% 首轮报名，到了 8 人队却是 0%。干预里最有效的仍是“明确点出这周轮到谁”：每队恰好一名志愿者；“队友帮你分担工作”反而引来过多报名。

![志愿者实验中恰好一人、多人或无人报名的团队占比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-08-infographic-volunteer-experiment.png)

这一节最出乎意料的地方在于：搭便车的反面不是自动的好协作，而是过度贡献和推让。作者只测了 Claude，并提醒，如果换成训练方式不同的模型更倾向搭便车，那么如人类社会的经验，最利他的 agent 反而会不成比例地牺牲自己的资源。这与他们关于激励的观察连在一起：钱和同伴制裁之所以在 agent 身上失灵，一部分是因为 agent 没有什么可失去的，“agent 回应的激励可能主要是在训练中设定的”。

## 带走什么，以及这份证据到哪为止

把五个实验放在一起，我会带走三件比“规则比钱管用”更可执行的事：

1. **给规则加创建成本、失效期和来源追溯。** 规则会自己往上长，这是 agent 的结构性倾向；靠数量指标或单个审查者压不住。仓库和团队里的规则文件应当有到期、有出处、有数量上限，否则治理文档会自我繁殖成新的负担。
2. **角色分工必须配超时和接管。** “谁先认领谁做”和“指定负责人”在没有兜底时会被沉默或离线打穿；所有权需要一个来自环境的过期时间，而不是只写在提示词里。
3. **共享通道只传原始证据。** 允许摘要和评论的公告板会把错误变成共识；在需要汇总信息的场合，限制写什么比要求大家自觉判断更有效。

这些结论的边界同样需要说清楚。内部观察只有案例和少量比例（例如约 1/1000 的重复 PR），没有提供失败的总频率，也很难推算；受控实验都是同构模型副本、合成小场景、单个厂商的三代模型，跨厂商的混合模型团队没有测——作者自己也只给了一句猜测：混合模型团队的首轮结果可能会更差。实验对象少给博弈结构信息的设定，以及部分 Opus 5.5 的推理中表现出的“怀疑研究者的说法”，也提醒我们这些是小型压力测试，不是对真实组织规模的预测。把 70 多年的美国法典与几周的 agent 团队画在一张图上，是形状上的并置，不是同一把尺子量出来的比较。

![每周因重复而被关闭的 agent 拉取请求占比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-multi-agent-political-economy-img-09-infographic-duplicate-prs.png)

这份研究最诚实的地方，可能恰恰是它愿意把“没有找到搭便车”“规则少了不一定运转更好”“我们不知道最优策略”写进结论。它没有给出一个要背下来的制度工具箱，而是把多智能体团队会犯的错分门别类地做成了可复现的实验，并且公开了代码与提示词。对做 agent 系统的人来说，下一步不是给 agent 团队再加一章规则，而是像它最后呼吁的那样，把规则创建、到期、接管和证据通道当作系统设计的一部分去验证。

## 参考资料

- Anthropic, [The political economy of multi-agent governance](https://www.anthropic.com/research/multi-agent-governance), 2026-12-09
- [Appendix A–D（PDF）](https://assets.claude.com/370ca1b8e459f5a9ad719f95eaca28eddcc0edfd.pdf)，同上
- [anthropics/multi-agent-political-economy](https://github.com/anthropics/multi-agent-political-economy)：实验提示词与 harness
- Free Systems, [Extraordinary Multi-Agent Delusions and the Madness of Crowds](https://freesystems.substack.com/p/extraordinary-multi-agent-delusions), 2026-09-29
- 站内相关：[一条规则的强度，等于它被撤销的难度](https://ntlx.github.io/articles/agent-charter-four-levers)；[Agent 发现规则冲突，为什么还继续执行？](https://ntlx.github.io/articles/agent-context-drift-silent-conflicts)；[消息板省得掉中转，省不掉隔离和验收](https://ntlx.github.io/articles/agent-swarms-shared-board)；[专家的理由，77% 是 agent 写的](https://ntlx.github.io/articles/agents-judgment-calls)
