---
$schema: starlight
title: 同一批模型，8.1 倍的差距
description: 读 OpenAI 2026-12-15 企业 AI 报告：前沿与典型企业人均输出 Token 差距 8.1 倍，模型却是同一批。差距长在组织工程里——可委派的目标、配齐的资源、人的验收与治理；token 是使用强度排名，不是价值排名。
date: 2027-01-01
category: ai-industry
tags: ["AI Agents", "Enterprise AI", "OpenAI", "组织变革", "AI 度量"]
primarySourceUrls: ["https://openai.com/zh-Hans-CN/index/enterprise-ai-in-2027/"]
---

OpenAI 在 2026 年 12 月 15 日发布的《AI 应用加速普及，企业间的差距也在不断扩大》（[英文版标题](https://openai.com/index/enterprise-ai-in-2027/)是更直白的 "AI use is accelerating. So is the gap between companies."），是一份写给企业客户的年度使用报告。它最有传播力的数字是 8.1 倍：[主文原文](https://openai.com/zh-Hans-CN/index/enterprise-ai-in-2027/)给的口径是"前沿企业的使用量在 5 月为典型企业的 4.9 倍，到 11 月已达到 8.1 倍"——都以每位活跃用户的输出 Token 计。而报告里所有出名的案例主角——Asana、BNY、Amplitude——用的都是 OpenAI 同一批模型。差出来的 8.1 倍，显然不是模型本身能解释的。这篇读后感想回答的就是这个问题：差距从哪里来，以及它该怎么被读。

![文章核心信息图：同一批模型，8.1 倍的差距](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-openai-enterprise-ai-2027-img-00-infographic-core-summary.png)

## 一把名叫"人均输出 Token"的尺子

先说清楚这把尺子是什么。支撑主文的 [Enterprise Signals 方法论页](https://openai.com/zh-Hans-CN/signals/enterprise-data/)写得很明白：每月按"每位活跃用户输出 Token 数"给合格的 ChatGPT Enterprise 组织排名，前 10% 叫前沿企业，中间 10%（第 45 至第 55 百分位）叫典型企业，前沿差距就是两者均值的比值。

OpenAI 对这把尺子的边界有自己的声明，而且写得很诚实："Token volume offers a useful measure of the depth of AI use and how much work employees are asking AI to take on. However, it does not directly measure business value or cost."（Token 总量能衡量 AI 使用的深度、衡量员工把多少工作委派给了 AI，但不直接衡量商业价值或成本。）

所以 8.1 倍首先是一个"使用强度排名"，而不是"价值排名"。还有一个容易被略过的技术细节：图表下方注明"方法论更新：自上次发布以来，我们已使用更可靠的数据修改了计算前沿差距的方法"。这条差距时间序列的计算方式刚被修订过，纵向比较时需要多一点保留。

![OpenAI 原文图表：前沿企业与典型企业每位活跃用户的输出 Token 走势，2026 年 11 月差距 8.1 倍](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-openai-enterprise-ai-2027-img-01-frontier-gap-over-time.png)

站内此前整理 Vercel 年报时专门拆过 token 口径的问题——[token 份额不等于客户份额，测量方法本身会制造宏大数字](https://ntlx.github.io/articles/vercel-production-ai-2026)。把那个判断带过来同样适用：token 是投入侧的代理指标，它的解释力上限就在"投入"。

另一个容易被忽略的事实是分母也在涨。主文第一段写的是"典型企业（使用量接近中位数的企业）过去一年的使用量增长了一倍多"。差距从 4.9 倍扩大到 8.1 倍，是分子涨得比分母快，而不是落后者原地踏步。对大多数组织来说，"涨了一倍多但差距在扩大"和"被甩开了"是两种完全不同的处境，前者的问题仍然是"怎么用得更深"，而不是"还有没有意义"。

最后是样本。Signals 的图表数据显示，前沿企业里专业服务和信息业企业更常见，典型企业里金融和制造业企业更常见；北美企业在前沿样本中占 64%，在典型样本中占 52%。这份"差距"是在 ChatGPT Enterprise 的存量客户里、以科技行业和北美为重心量出来的。它很有信息量，但只覆盖那把尺子量得到的那部分世界。

## 同一批模型，差出 8.1 倍

尺子确认之后，看差距本身的结构。主文给的两个维度都指向"使用强度"而不是"模型能力"：

一个是行业维度。2026 年 11 月，被研究的每个行业里，智能体产品生成的输出 Token 都超过一半，从金融和保险业的 62% 到制造业的 82% 不等，行业之间的极差约 20 个百分点（82% 减 62%）。

另一个是职业维度。不同职业之间智能体产品的输出 Token 占比相差 43 个百分点，主文自己指出这"约为行业间差距的两倍"。计算机、数学和工程领域高度依赖智能体产品，而商务、行政、法律岗位近一半的输出 Token 仍来自普通 ChatGPT 对话。

也就是说，职能比行业更能预测一家组织把 AI 用到什么深度。这个口径并不新鲜——站内拆解 OpenAI《Work at the Frontier》时已经写过，[岗位边界在任务层面早就开始变虚线](https://ntlx.github.io/articles/ai-task-crossover-work-frontier)，43 个百分点的职业差，是那条曲线在企业侧的延续。

![OpenAI 原文图表：按 AI 使用类型划分的企业产出 Token 份额，智能体产品 2026 年 11 月达 76%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-openai-enterprise-ai-2027-img-02-agentic-output-share.png)

主文还有一句话值得单独拎出来："前沿企业中经常使用 AI 智能体浏览网站和操作软件的员工比例，是典型企业的 7 倍。"在这几组高级功能的对比里，这是倍数最大的一组——差距首先出现在"敢把浏览器和软件直接交给智能体"这种最不像传统办公的动作上，其次才是"交给智能体之后干得多深"。

## 三个案例里，真正的变量都不是模型

主文把答案放在三个案例链接里。顺着点开读完，会发现三个案例的共同点非常清楚：决定结果的都是组织工程，模型只是其中的一个常量。

**Asana：验收密度决定速度。** 这家工作管理软件公司用 Codex 替换老旧测试框架 Enzyme，按此前进度预计还要约五年，实际约两周完成。案例页里的细节比"五年变两周"重要得多：整个迁移从一段五句话的 prompt 启动，最多四个 coding agents 并行、各在一份独立代码副本里工作，工程师每天检查两次进度并审阅每一个提议改动；模型与基础设施成本约 1.2 万美元，Asana 估算同等范围的手工工程约值 600 万美元——后者是企业自报的估算，不是实际账单。Asana 的 CTO Amritansh Raghav 还给这个故事加了限定句："Not every years-long project will collapse into weeks."（并非每个多年项目都会塌缩成几周。）两周的实质是：工作被拆成了机器可以并行领取、人可以逐个验收的单元。站内拆解 Anthropic 代码审批报告时总结过的那套"外部验收回路"，在这里换了个行业又出现了一次。

**BNY：治理被证明是加速器。** 纽约梅隆银行（BNY）的法务团队用 AI 智能体对照银行政策与不断变化的监管要求检查合同条款，每年 3,000 多份供应商协议的法律审查时间缩短 75%——案例页给的口径是从 4 小时降到 1 小时。这个 75% 挂在一整套基础设施上：内部平台 Eliza 把提示词、agent 开发、模型选择和共享全部放进受控环境；2 万员工在积极构建 agents，99% 的员工完成了生成式 AI 培训（且强制培训是使用前提）。负责技术的副总法律顾问 Watt Wanapha 的原话是："Good governance has allowed us to move much more quickly."（好的治理让我们走得更快。）在金融这个行业语境里，"治理拖慢创新"是最常见的预设，BNY 给了一个反例。

**Amplitude：被指派的和被忽视的。** 数字分析公司的产品 agent Wave 把产品改进的交付从约一个月压到估计 1–2 天（企业自报估算）。它把"找机会"和"实现"分开：模型按任务分层（深度调查用 GPT-6.1 Sol，高频低成本扫描用更小的模型，线框图用图像模型），机会成熟后带着技术方案和验收标准交给 Codex 等 coding agents，改动上线前仍要过 A/B 测试。它最有说服力的实验反而很小：首页的建议卡片，100 条会话回放里 80 位用户自己打字提问、只有 12 位点选预设建议，Wave 据此提出个性化方案，上线首日卡片驱动的消息发送量较对照组增长 160%。Amplitude CEO Spenser Skates 的总结是："AI can now find useful work we never thought to assign it."（AI 现在能找到我们从未想过要指派给它的有用工作。）这句话对应的主文判断更激进：在智能体企业里，"员工负责确定方向，持续运行的智能体则围绕目标持续开展工作，无需明确指示，就能主动发现问题和机会"。

三个案例合起来读，8.1 倍差距的构成项就清楚了：能不能把工作拆成可委派、可验收的目标；有没有给智能体接上插件、流程文档和工具权限；有没有一条人类验收与治理的回路。这三件事都买不到现成品，都得企业自己搭。站内从 Basis、Clay、Exa 三个案例归纳过的那个判断——组织要先变成"接得住 agent 做过的事"的工作记忆系统——在这里再次得到印证：[Agent 的产出要留得下来，靠的是组织的工作记忆](https://ntlx.github.io/articles/agent-workflow-operating-capability)。

## 连前沿企业也只吃掉了一小口

主文里最容易被读成"凡尔赛"的一节，其实是全文信息量最高的部分。OpenAI 把自家内部数据和客户基准并排放：

- 经常使用浏览器或计算机工具的员工比例：OpenAI 超过 75%，前沿企业 15%，典型企业 2%；
- 经常使用插件（让智能体访问公司信息和工具）的比例：OpenAI 近 90%，前沿企业 23%（约为典型企业的 4 倍）；
- 经常使用技能（为智能体提供可复用任务指令）的比例：OpenAI 几乎所有员工，前沿企业 42%（约为典型企业的 3 倍）。

![OpenAI 原文图表：典型企业、前沿企业与部分 OpenAI 团队每位活跃用户的输出 Token 对比（2026 年 11 月）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-openai-enterprise-ai-2027-img-03-team-output-per-user.png)

三组数字里最值得注意的是 15% 和 2%。"计算机使用"是 OpenAI 最新模型主推的能力（[Skydive 发布公告](https://openai.com/index/meet-skydive/)给出的导语口径是比现有 ChatGPT 计算机使用能力快逾 10 倍），能让智能体操作没做专门集成的旧软件——这恰恰是最需要被 AI 接管的那类工作。但即便是排名前 10% 的前沿企业，也只有 15% 的员工经常用；典型企业是 2%。主文自己说"即使是前沿企业，也才刚刚开始发掘 AI 的潜力"，这不是谦虚的修辞，是渗透率数据。

还有一个更具体的缺口：Signals 页面写明，每一类插件都有超过 30% 的周活跃用户已获得连接权限、却尚未连接。权限发了，插头没插。这意味着相当一部分"差距"不涉及预算审批，只涉及配置和习惯。

当然，这一节要带着主文自己的限定读："尽管 OpenAI 在运营中面临的限制与大多数公司不同，我们的实践仍能为企业的未来提供参考。"那张 OpenAI 各团队人均输出 Token 从 59× 到 259× 的柱状图，只能当作参照上限看——OpenAI 用自家产品重构自家职能，样本里只有它自己。用它给自家组织定 KPI，是把参照系当成了目标。

## 2027 年该盯什么，不该盯什么

主文把 2027 年称为"智能体企业时代"的起点，并把路径排成一条线：2022 年 ChatGPT 开启聊天机器人时代，2024 年是推理模型，2025 年智能体进入软件工程，2026 年成为主流。顺着这个叙事，它给出五项举措：围绕智能体重新设计工作方式；部署持续运行的智能体；为智能体配备完成工作所需的资源；帮助员工与智能体协作；从一开始就纳入治理与安全机制（独立身份、最小权限、可监控、可介入）。

把这五项和三个案例对照着读，会发现它们根本不是采购清单，而是组织工程清单——每一项都对应着案例里那个"买不来的变量"。这也回答了"该盯什么"：2027 年真正拉开差距的动作，大概率不在新模型的发布日，而在各家组织把哪些流程拆成了可委派、可验收的目标，以及拆完之后有没有人（和治理回路）接得住结果。

至于"不该盯什么"，OpenAI 的 CFO Sarah Friar 在[那篇 AI 原生财务团队的反思](https://openai.com/index/building-an-ai-native-finance-function/)里给了一个现成答案。她主导的两个目标（zero-day close、连续预测）原文写得清楚，"We are still building toward both ambitions"——仍在建设中。但文中两条原则已经可以执行：其一，真实成本要把"员工时间、复核、返工"算进去，"The cheapest model isn't always the most economical"（最便宜的模型未必最经济）；其二，IR-GPT 让原来耗时数小时甚至通宵的尽调初稿在数秒内产出，她从中学到的却是"an important lesson about control"——控制权留给谁。token 总量、席位覆盖率、模型订阅数，都是投入侧的记号；"每单位智能的价值"才是产出侧的账。

所以，读完这篇报告，8.1 倍这个数字我会这样用：把它当成"组织工程欠账"的读数，而不是"模型能力差距"的证明。尺子是 OpenAI 的，尺子上的差距却长在每个组织自己的流程、权限和验收习惯里。差距会继续扩大还是会收窄，取决于哪一方先把那五件买不来的事情做完——这也是这份来自"卖模型的厂商"的报告里，最不像营销的部分。

## 参考资料

- 主文：AI 应用加速普及，企业间的差距也在不断扩大（OpenAI，2026-12-15）：<https://openai.com/zh-Hans-CN/index/enterprise-ai-in-2027/>
- Enterprise Signals 方法论页（中英双语）：<https://openai.com/zh-Hans-CN/signals/enterprise-data/>
- Asana 案例：completed a years-long code migration in 2 weeks with Codex：<https://openai.com/index/asana/>
- BNY 案例：AI for everyone, everywhere：<https://openai.com/index/bny/>
- Amplitude 案例：ships product improvements in 1–2 days with OpenAI：<https://openai.com/business/customer-stories/amplitude/>
- Skydive 发布公告：<https://openai.com/index/meet-skydive/>
- What building an AI-native finance function taught me（Sarah Friar）：<https://openai.com/index/building-an-ai-native-finance-function/>
- Improving support with every interaction at OpenAI：<https://openai.com/index/openai-support-model/>
- Empowering teams to unlock insights faster at OpenAI：<https://openai.com/index/openai-research-assistant/>
- 站内相关：《[token 份额 62%，支出份额三成：Vercel 年报里的四把尺子](https://ntlx.github.io/articles/vercel-production-ai-2026)》《[当岗位边界变成虚线：OpenAI 这篇报告在量什么？](https://ntlx.github.io/articles/ai-task-crossover-work-frontier)》《[Agent 真正学会工作了吗？三个 AI 原生案例给我的答案](https://ntlx.github.io/articles/agent-workflow-operating-capability)》《[PR 每 45 天翻一倍：Anthropic 把代码审批改成了一套控制回路](https://ntlx.github.io/articles/anthropic-pr-approval-outer-loop)》
