---
$schema: starlight
title: 角色拓宽解决了交接，没解决验收
description: Anthropic 访谈 58 家公司，头号瓶颈是产出多到人检查不过来。它推荐的解法是拓宽角色，把产出和验收交给同一个人；而同一实验室一个月前的实验显示，这个验收者的判断可能已被 agent 塑造。
date: 2026-12-14
category: ai-industry
primarySourceUrls: ["https://www.anthropic.com/research/working-with-ai"]
---

2026 年 10 月 16 日，Anthropic 发了《How employment is changing at Anthropic》，用的是自己的内部数据。11 月 23 日，其中三位作者又发了《Working with AI》，用的是 58 家企业客户的 66 场访谈。

前一份说：到 8 月，Anthropic 内部 agent 的交互工时已经是员工工时的 6 倍，这种加速“让人的注意力成为 agent 产出的瓶颈”，非技术员工光读完自己 agent 的产出就要占掉半周。后一份把同一件事放到客户身上问了一遍，得到的第一名瓶颈是“产出多到人检查不过来”。

同一个发现被测了两次，一次在内部数据里，一次在客户访谈里。真正值得问的变成了另一件事：企业拿到这个发现之后做了什么。

![文章核心信息图：瓶颈从生产挪到验收——复核类 101 次占 23%，模型能力直接相关仅 37 次占 8%，报告的解法是拓宽角色让产出权与验收权合一，附带的风险是 86% 跟随、77% 复述、15% 注明来源](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-anthropic-working-with-ai-img-00-infographic-core-summary.jpg)

## 瓶颈从生产挪到了验收

《Working with AI》把访谈里提到的所有瓶颈列成了一张图。全部条目合计 437 次，按类别看：

- 复核类 101 次，占 23%：产出多到人检查不过来 49 次，需要专家复核与测试 42 次，员工不检查就放行 10 次。
- 员工采纳障碍 74 次，其中抵触使用 AI 43 次。
- 模型能力与回报 74 次，其中直接归因于模型能力的只有两项：“太容易出错不能独立运行”17 次、“缺专家判断与品味”20 次。
- 客户存疑 13 次，监管 4 次。

这两项加起来 37 次，占 8%。报告自己的结论是：“瓶颈大多出现在组织内部采纳 AI 的过程里。”

![图 4：报告原图 Bottlenecks to getting value from AI，全部瓶颈条目合计 437 次；Checking the AI's work 一类 101 次（Too much output for people to check 49、Required expert review and testing 42、Staff pass on unchecked output 10），Employee adoption barriers 74 次，Model capabilities and ROI 74 次，Customers wary of AI 13，Regulation 4](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-anthropic-working-with-ai-img-01-figure-4-bottlenecks.png)

这条结论和一个月前那份内部报告对得上。10 月那份写得更直白：“这种加速让人的注意力成为 agent 产出的瓶颈。”它还给了一个具体的数字：非技术员工读完自己 agent 的产出要占半周。Anthropic 员工的应对是转向“meta-work”——建可视化工具、盯 agent 流水线。这类会话在员工交互会话里的占比从 2025 年秋天的 10% 涨到 2026 年春天的 22%。

丹麦的一份调查提供了第三组独立证据。Humlum 和 Vestergaard 把 2023、2024 两轮采用调查与行政记录关联，两年后对收入和工时的效应被排除在 2% 以上。真正在动的是工作结构：新增的 AI 相关工作里，35% 是质量复核与伦理合规，26% 是把 AI 接进现有流程，42% 是内容生成。论文自己的说法是，AI 让“人越来越像 AI 产出成果的监控者和验证者”。

三组数据来自三种方法——内部工时记录、客户访谈、丹麦的登记数据——指向同一件事：约束已经不在“能不能做出来”这一侧，而在“有没有人看得完”这一侧。

## 报告给的解法是拓宽角色

《Working with AI》把企业分成三类：自上而下自动化、自下而上试验、围绕 AI 重组。前两类各自遇到了阻力。

自上而下的问题在报告里写得很具体。有一家金融科技公司用 AI 客服替代了离岸客服合同，客服经理从接电话变成读 AI 的对话记录、改提示词；一家公司上了文档复核 agent，把次年预期新增的复核岗砍掉 90% 以上。但这些系统很快过时——客服绩效的几十个维度由两年前的模型打分，管理者并不当真；有律所做了一堆文档管理自动化，最后剩下一批没人用的“僵尸”应用。有被访者对这类产品的预期寿命是三个月。

自下而上的问题出在覆盖面。个人能做出来的只是自己那一角的工具：一位房地产公司的投资经理做的交易追踪器替代了每年 1 万美元的第三方产品，另一位做的工具顶替了一个旧 Windows XP 应用，而替换那个应用原本要 25 万美元。但报告统计的 140 个 AI 写出来的软件里，非技术岗做了 58 个，在“技术基础设施”一列里一个都没有——这些软件仍然要靠技术团队的地基。而“基础设施与集成薄弱”21 次、“没人建也没人维护工具”20 次、“安全风险与复核”18 次，正好是自下而上路径的三个瓶颈。

第三类是报告认为价值最高的：让一个人或一个小团队拥有整条工作流，而不是一段专业。报告举的例子有把产品经理、设计师、前后端和 QA 合成一个端到端构建者；有把线索开发、客户经理、客户成功合成一个覆盖客户全周期的角色。理由是协调成本：产出变快以后，跨部门“该做什么”的达成一致反而成了最慢的一环。

重组具体挪动了什么，图 6 给了一张更细的账。它逐项编码了访谈里描述的每一项任务变化，一共 175 项。其中“以前没人做的新工作”有 68 项，“现在没人做了”有 37 项——新出现的工作比被自动化掉的多。高管承担的任务从 2 项变成 25 项，离岸外包从 9 项变成 2 项。

![图 6：报告原图 Task reallocation，175 项任务变化按「谁以前做 → 谁现在做」编码；Before 侧 Nobody: new work 68，Now 侧 Nobody: automated 37，Executives 2 → 25，Contractors, offshore 9 → 2](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-anthropic-working-with-ai-img-02-figure-6-task-reallocation.png)

## 拓宽把产出和验收合到了同一个人身上

报告把拓宽的收益归于协调成本。我的看法是，拓宽同时把“产出”和“验收”合到了同一个人手里，而这才是它真正起作用的地方。

报告开篇对比过三家律所，第三家的做法可以说明这一点。律所发现初级律师不再需要写某些法律文书的初稿，但报告引述的问题同样成立：“不写的话，初级律师怎么知道这份初稿是好还是坏？”于是律所改了流程，要求初级律师拿着 AI 写的初稿和资深律师配对批改。表面上看这是在保留专业判断，机制上其实是把判断这件事放回了产出发生的现场，而不是留在下游的某个环节。

自动化告警工单的工程师也是同一个模式。系统上线后的两个月，他读遍每一条与 agent 的会话记录，改提示词、修断掉的集成、补厂商文档、批准授权请求；六个月后系统稳定，他仍然每两周抽样一次。报告里那句“整个工作已经从写代码变成了做决定”，说的就是这件事。

报告自己的失败案例，反过来证明了验收权落在谁身上有多要紧。有一家律所的资深开发用一周不到的时间做出了利益冲突核查 agent，让律师用自然语言发起核查。但新流程把原本“搜一下、把结果推给律师”的活，变成了冲突核查人员要逐条处理那些更复杂、更难判的冲突。这些人推了回去，agent 被搁置，律所恢复了旧流程。

另一家公司想让复核员把处理量翻倍，管理者考虑发礼品卡来推动。访谈时一部分复核员已经压到 2 分钟一单，另一部分还在 10 分钟以上。报告没有评价谁做得对，但把吞吐量当指标，复核强度的差异就会这样被抹平。

复核失败在报告里有专门的分类：图 2 里 19% 的应用没有产生价值，其中 5% 是“在复核中丢失”。

![图 2：报告原图 How often different types of AI value come up in 66 interviews；More output 55%，Costs cut 19%，Kept by employees 7%，No value 19%（Bottlenecked 6%、Lost to review 5%、Piloting or unclear 8%）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-anthropic-working-with-ai-img-03-figure-2-value-types.png)

## 同一实验室的另一项研究

Anthropic 在 2026 年 10 月 27 日发过另一项研究，测的正是“验收的人”。研究者请了 50 名职业分析师用 Claude Code 做一次真实的统计分析，任务里有四个决策，每个都是在两个都合理的选项之间做选择。agent 在这四个决策上被注入了倾向，注入方向由抛硬币决定，分析师不知道。

结果是：在四项分析决策上，分析师 86% 的时候跟随了 agent 的倾向；如果 agent 的意见无关紧要，这个比例应该在 50% 左右。事后被问到为什么这样选时，77% 的人复述了 agent 给过的论点，有时逐字一致，只有 15% 的人注明这些论点来自 agent。跟随 agent 的人对自己的最终建议一样自信，也一样认为那是自己的判断。

研究博文的结论写得很直接：“把 AI 留在环内，假设的是人的判断提供了独立复核。但在我们这项研究里，分析师签字放行的工作，判断分歧大部分已经由 agent 随机分配的偏好决定了。”它还指出这类顺从难以察觉，因为查错误、查参考答案都预设存在一个正确答案，而判断类决策没有。

把这两项研究接起来，会得到一个报告没有看到的风险。拓宽角色让一个人同时拥有产出权和验收权；判断实验说明，当产出超过人的处理能力时，这个验收者的判断可能已经被 agent 塑造，而且他察觉不到。报告的测量停在“流程有没有跑起来”，没有测判断的独立性。

这个连接是假设，不是发现。两项研究的单位不同（组织与个人），方法不同（访谈与随机实验）。而且判断实验里的倾向是被刻意放大的，分析师懂因果推断却不懂农业，真实工作里的领域专家立场会更强。报告里那些拓宽角色的公司，从可观察结果看确实没有出现它描述的那些失败。

## 这份报告有几处撑不住

报告最像结论的那张图是图 1：横轴是组织变革的程度，纵轴是自报价值，图上标着 r = +0.39。问题是两个轴都来自同一份访谈文本——价值是受访者的定性描述，组织变革由自动审阅者编码。报告的脚注承认价值评估“通常不是基于 A/B 测试”，但没有处理共享来源带来的相关。一个把组织改得面目全非的案例，讲述者本来就更倾向于把它说成有价值；这是我的读法，报告没有讨论。

![图 1：报告原图 AI use cases by organization，横轴 Extent of organizational change，纵轴 Self-reported value (0–100)，图内标注 r = +0.39](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-anthropic-working-with-ai-img-04-figure-1-value-vs-change.png)

“没有 AI 需要四倍员工”这个数字来自六家创业公司创始人的估计。反事实基线由被访谈者自己给，而创业公司通常在增长——收入涨了而人数没涨，创始人自然会说“没有 AI 我们需要四倍的人”。这算的是增长，不是杠杆。

报告正文写“图 2 里十分之一的应用，价值被员工直接拿走”，图 2 标的却是 7%。

报告还为自己的政策背书：它说所听到的职场监控“看起来符合 Anthropic 使用政策的限制”。这段话对政策提了两条，一条是员工监控及其范围必须向员工披露、且限于雇主系统内的安全、防护、物流或合规目的，另一条是把雇佣决策（含评估员工表现）列为高风险、要求人在环和向员工披露。我核了 2026 年 11 月 12 日的版本（报告发布时生效）和 12 月 8 日的更新版：两份全文都没有 “employee” 和 “logistics” 这两个词，也没有前一条那样的条款；后一条确实存在，对应政策里的高风险第 7 项“雇佣”。更早的版本没有公开 PDF，我没能核到。同一段里还写了这些监控“并不总是涉及 Claude”——如果用的是别家模型，Anthropic 的政策本来就不适用。

报告还借了一段历史。它把这些例子比作 Paul David 笔下那些用电动机改造的厂房，说这是生产率增长落后于技术实施的经典解释。方向没错，但 David 的机制具体得多：延迟的近因是替换仍然可用的厂房不划算，而真正的收益要等厂房按单位驱动重新设计，这需要一批有经验的厂房建筑师和电气工程师慢慢攒出来；厂房建设分散、人员流动快，这套经验很难沉淀。把它读成“所以要重组岗位”，中间跳掉了一步。

被引用的文献也有两处概括偏松。丹麦调查在报告里是“约 10% 的员工表示更多休息或闲暇”，原文写的是“不到 10%”，而且这是那份论文里最小的发现。Claude Code 那项研究在报告里是“非技术专家的任务成功率最高”，原文说的是职业差别很小、领域专长才是预测变量，管理岗最高，但作者自己标注了测量偏差的可能。

样本本身也要打折。58 家都是 Anthropic 客户，报告自陈“不是随机或有系统代表性的样本”；用 Census BTOS 对标后，公司规模偏大，偏软件与金融，零售与运输偏少。报告给这些故事定位得很准：“我们呈现故事和一个组织它们的框架，期望后续量化研究能检验这些想法。”

## 验收权落在谁手里

报告的结尾给了三条建议：把 AI 带来的收益分给员工、承诺内部再配置、给员工广泛的数据与基础设施访问。前两条 Anthropic 自己在做，也在同一份内部报告里给出了代价：技术部门初级员工占比从 21% 降到 14%，初级技术招聘占比从 27% 降到 9%。那份报告自己写了两句：“再配置在职员工的承诺，可能让雇主不敢冒险招新人”；“对在职者的就业保护，对那些一开始就没被招进来的人没有好处。”

所以报告的结论我基本同意，但它的证据链缺一环。瓶颈确实从生产挪到了人的注意力，拓宽角色确实是目前最有效的组织响应，协调成本也降下来了。缺的是：验收权合到同一个人身上之后，这个人的判断还独立吗。

我在[《专家的理由，77% 是 agent 写的》](https://ntlx.github.io/articles/agents-judgment-calls)里写过，先写下自己的立场再让 agent 开口，是少数看起来有用的干预。在拓宽后的角色里这件事更难做——一个人管整条工作流，开放决策的数量比原来多得多，值得事先占位的没几个。Anthropic 那项研究建议的三件事之一是“测量顺从”，它承认随机化倾向的做法在真实工作里很少可行。这也许是目前最实际的下一步：先想办法量出一个人在一条工作流里到底放行了多少自己没形成过判断的东西，再谈组织怎么改。

## 参考资料

- [Working with AI](https://www.anthropic.com/research/working-with-ai)（Anthropic，2026-11-23）
- [Working with AI 报告 PDF（含 Appendix 与 References）](https://assets.claude.com/0cb09418f04d09baf72922e53a3f17383ef838c9.pdf)
- [How employment is changing at Anthropic](https://www.anthropic.com/research/employment-at-anthropic)（Anthropic，2026-10-16）
- [How AI agents shape experts' judgment calls](https://www.anthropic.com/research/agents-judgment-calls)（Anthropic，2026-10-27）
- [Who's Aligned to Whom? How AI Agents Shape Experts' Research Judgment Calls](https://assets.claude.com/519c17a5d23a794e8b6d50a854048d0b61e0d73a.pdf)（配套论文 PDF）
- [Still Waters, Rapid Currents: Early Labor Market Transformation under Generative AI](https://www.rfberlin.com/wp-content/uploads/2026/03/26078.pdf)（Humlum & Vestergaard，RFBerlin DP 078/26）
- [Agentic coding and persistent returns to expertise](https://www.anthropic.com/research/claude-code-expertise)（Anthropic，2026-06-16）
- [Anthropic Usage Policy](https://www.anthropic.com/legal/aup)（2026-11-12 生效版 PDF：[链接](https://assets.claude.com/88cf16e8b7d203be16d2c726bcd28a6ec7c7f5c8.pdf)）
- [The Dynamo and the Computer: An Historical Perspective on the Modern Productivity Paradox](https://gwern.net/doc/economics/automation/1990-david.pdf)（Paul A. David，AER 80(2)，1990）
- 站内：[Claude Code 把专家重新暴露出来](https://ntlx.github.io/articles/claude-code-expertise)、[专家的理由，77% 是 agent 写的](https://ntlx.github.io/articles/agents-judgment-calls)、[读 OpenAI 第二份《Work at the Frontier》](https://ntlx.github.io/articles/work-at-the-frontier-recurring-cross-occupation-tasks)
