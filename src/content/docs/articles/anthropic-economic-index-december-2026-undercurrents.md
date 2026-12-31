---
$schema: starlight
title: 从一张稳健性表读 Anthropic 的十二月经济指数
description: 报告一边测得 AI 高暴露行业生产率加速，一边说失业与工资未动，却在专业选择、初级招聘和劳动份额上留下明显痕迹。把正文与附录并排读，三本账的错位比任何单一结论都更有信息量。
date: 2027-01-01
category: ai-industry
tags: ["Anthropic", "Economic Index", "劳动经济学", "AI 就业"]
primarySourceUrls: ["https://www.anthropic.com/research/economic-index-december-2026-report"]
---

Anthropic 十二月经济指数报告的附录里有一句很少被转述的话：如果把正文图 2 的回归斜率外推到全经济，等于说 2025 年以来 AI 让美国劳动生产率每年多涨 4.4 个百分点；而同一套行业数据的实际增速只有 1.9%。作者给这个推算的判词是「大得不可信」，因为照这个数字倒推，没有 AI 的美国生产率得在下降。正文里那个更容易被媒体摘走的 6 个百分点，指的只是暴露度最高的四分之一行业相对于其他行业的加速，报告在第一页就补了一句限定：AI 很可能不是唯一原因。

我愿意从附录而不是从 Key findings 开始读这份报告。它对自身结论的约束比对同类行业报告更清楚：连续暴露度模型在加入远程工作趋势和行业大学学历占比之后失去统计显著性；唯一在所有控制下保持稳健的，是把最高暴露四分之一行业单独拎出来的对比，每年多出 6.3 个百分点，折算全经济的上限约 1.5 个百分点。再叠加 TFP 在 2025 年后没有明显提速、利用率调整后的 TFP 近两年几乎没增长，作者最终只肯给出一个 0.3 到 1 个百分点/年的审慎区间。这份报告不断用自己的数据收窄结论，不宜当成一份成果发布来读。

![文章核心信息图：产出账、感受账与分配入口账三本错位，以及 2027 年可复核的三条观察线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-anthropic-economic-index-december-2026-img-00-infographic-core-summary.png)

## 附录先撤回了正文最容易被引用的数字

这份报告的方法骨架并不复杂：按 Claude 在各类职业任务上的实际使用定义「观察暴露度」，把 BEA 各行业按暴露度分组，比较 2025 年以来劳动生产率增速与既有趋势的偏离。自 ChatGPT 发布前起算，高暴露行业每小时产出多了超过 20%，低暴露行业只多 3%；2025 年之后的加速尤其显眼，按 2020–2024 趋势本该比低暴露行业多增 5 个百分点，实际多增 13 个百分点。连续回归给出的系数是暴露度每提高 10 个百分点、年生产率增速提高 2.4 个百分点，置信区间 1.2 到 3.5。

![原文 Figure 1：2012 年以来按 AI 暴露度分组的劳动生产率累计增长与组间差值趋势](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-anthropic-economic-index-december-2026-img-01-source-figure-1-productivity.png)

作者在附录 A.3 拦下了这条斜率的外推。除了 4.4 个百分点与 1.9% 的冲突，附录 Table 1 还逐列加入了利率敏感性、进口投入占比、可离岸性、远程工作比例和大学学历占比。前几组控制几乎不动点估计，后两组一加进去，连续暴露度效应就变成统计不显著——高暴露行业的从业者本来就更常在家办公、更常持有本科学位，宏观行业数据很难把这几股力量分开。只有「最高暴露四分之一行业」这个粗粒度对照扛住了全部控制，折算全经济的上限约 1.5 个百分点，与工人时间节省推算出的约 0.4 个百分点/年才开始接近同一个量级。

![原文 Figure 2：各行业高于趋势的生产率增速与观察 AI 暴露度散点及拟合线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-anthropic-economic-index-december-2026-img-02-source-figure-2-scatter.png)

生产率分解也没有给出更干脆的答案。TFP 在 2023 年增长 2.8%，此后放缓到约 1.2%/年，仍高于疫情前但明显低于 1990 年代末 IT 繁荣时期。用每名工人工作时长变化推出来的利用率缺口有 1.1 个百分点，看起来能解释 TFP 的疲弱；但拆到行业后，缺口主要来自 AI 暴露度最低的三分之一行业，汽车、建筑、食品制造占了大头，反而没法用来否认高暴露行业的加速。把这些证据放在一起，效应可能真实存在，但量级远小于最顺手的外推，识别边界也已被作者标出。

## 三本账分别量的是产出、感受与分配

正文剩下几章给出三组彼此对不上的数字，分别记在行业产出、劳动者自评和分配结构上。

第一本是行业产出账，即上面那组 0.3–1 个百分点/年的区间。第二本是劳动者自评账：4 月与 10 月都接受访谈的高暴露岗位里，认为 AI「大幅」或「极大」提高生产率的比例从 73% 升到 84%，低暴露岗位从 61% 升到 67%；全员估计 AI 已经能独立完成的工作任务占比从 36% 升到 44%。第三本是分配与入口账，它的方向最不一致：美国失业率在 2026 年 11 月为 4.0%，高暴露与低暴露职业的失业率差自疫情结束保持稳定，两组实际时薪自 2012 年以来几乎同步增长；可与此同时，劳动收入份额自 2022 年初在 AI 暴露行业明显下滑，最高暴露四分之一行业贡献了约九成降幅，而且下滑在 ChatGPT 发布前几个季度就已经开始。

雇员、自雇者和有雇员的企业主报告「大幅提高生产率」的比例分别是 70%、77% 和 78%，差距不大；但预期 AI 对自己薪酬有正面影响的比例分别是 49%、69% 和 78%。同样使用工具、同样承认省了时间，对收益归属的判断却随资产位置分岔。我在[《49 万份 AI 访谈，先看回答的人站在哪》](https://ntlx.github.io/articles/anthropic-your-thoughts-on-ai/)里讨论过「问自己与问别人」会让答案换号，这里出现的则是另一种位置差：问「有没有提效」时大家接近，问「提效归谁」时立刻拉开。纽约联储的预期数据也呈现类似的分裂，42% 的受访者认为一年后失业率会更高，但只有 15% 认为自己明年会丢工作，三个月内再就业的概率则降到 47%。

![原文 Figure 8：雇员、自雇者与有雇员企业主对 AI 影响薪酬的正面、中立、负面预期分布](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-anthropic-economic-index-december-2026-img-03-source-figure-8-pay-expectations.png)

入口账上最先出现变化的是年轻人。Stanford 的 [Canaries in the Coal Mine?](https://digitaleconomy.stanford.edu/app/uploads/2026/08/Canaries_Aug2026.pdf) 用 ADP 行政工资数据测得，22–25 岁年轻人在 AI 暴露职业的就业比「与低暴露同龄人同步增长」的反事实低 19%，且主要通过少招而非多裁发生；作者自己强调这是描述性的早期信号，不是因果估计。这份十二月报告给出了方向一致但口径不同的两条：美国四年制大学计算机专业入学较 2024 年峰值下降近 20%，而 2017 到 2024 年它曾增长 54%；把专业映射到毕业生岗位的观察暴露度后，暴露度每高 10 个百分点，2025 到 2026 年春季入学下降 3.1%。UNC 系统的分年级数据里，一、二年级计算专业学生下降 26%，全部本科生只降 11%。22–24 岁大学毕业生只占美国劳动力约 2%，所以这些变化再剧烈，也几乎不会在总失业率上留下刻度。

![原文 Figure 11：各专业入学自 2017 年以来的变化与专业 AI 暴露度和春季入学变化的回归](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-anthropic-economic-index-december-2026-img-04-source-figure-11-enrollment.png)

## 任务构成解释了总量安静与入口收缩为何并存

为什么人均产出在动、劳动份额在动、入口在动，总失业率和平均工资却不动？报告 Figure 4 给出了一组直接的分类数据。它把受访者带去 Claude 的工作对话按任务归类：计算职业有 49% 的对话属于计算任务；法律与教育约三成对话对应本职；而在销售职业里，34% 的工作对话是计算任务，只有 6% 涉及实际销售。其他绝大多数职业也如此：人们把 Claude 叫来做的是那些「能用软件加速的活」，它常常落在传统岗位边界之外。

![原文 Figure 4：各职业带去 Claude 的工作对话按本职任务、计算任务与其他任务的构成](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-anthropic-economic-index-december-2026-img-05-source-figure-4-work-tasks.png)

这解释了「暴露」这个度量到底在记什么。它反映的是岗位里可拆分的执行片段被抽走的比例，整份工作被接管并不在它的测量范围内。Census 的调查与之吻合：2025 年下半年只有 28% 的企业在至少一个业务职能使用 AI，其中 57% 的采用者只在三个及以下职能使用。企业并不会因为某几个环节变快就立刻改写整个工资表，却完全可以据此决定下一轮少开几个初级岗位。Anthropic 对 58 家企业客户的 [Working with AI](https://www.anthropic.com/research/working-with-ai) 访谈把这条行为链写得很直白：三分之二受访企业因 AI 减少招聘，只有两家出现自动化直接导致的岗位裁撤，另有九家削减了外包；一位受访者的说法更贴切：「我们也许没有裁员，只是不再招人。」同一项访谈里还提到，编码变快之后，代码评审、销售和战略决策成了新的瓶颈，高价值应用几乎都要求重新划分角色和流程。

这点与我之前写过的[《角色拓宽解决了交接，没解决验收》](https://ntlx.github.io/articles/anthropic-working-with-ai-verification/)接得上：任务级提效不会自动变成企业总产出，更不会自动变成劳动者报酬，中间隔着组织重组、验收能力和议价权。[81,000 人的经济学调查](https://www.anthropic.com/research/81k-economics)里，提到受益归属的受访者中有 10% 说雇主或客户要求并拿走了更多产出；职业阶段的差异更清楚：只有 60% 的早期职业者认为本人从 AI 受益，资深专业人士是 80%。增益以「工作范围扩大」被提及的比例为 48%，高于「速度加快」的 40%——这更像扩张个人职责，而不是把省下的时间直接兑换成工资。作为单个公司的参照，Anthropic 自己披露，到 2026 年 8 月员工主导的 agent 工时已达员工工时的 6 倍，技术部门初级员工占比自 2025 年初由 21% 降到 14%，初级技术录用占比由 27% 降到 9%。样本只有一家公司，不宜外推，但它把「存量稳、入口收」的机制演示得很具体。[Revelio Labs](https://www.reveliolabs.com/news/ai-and-work/after-a-decade-of-growth-global-call-center-employment-is-shrinking/) 的全球呼叫中心数据也是同一方向：就业较 2023 年 12 月峰值低 5.3%，连续八个季度同比下降，离开者只有 10.8% 进入技术支持、客户成功或软件与数据岗位。

我在[《新手用 AI 提效最多，为什么大公司反而先少招初级程序员？》](https://ntlx.github.io/articles/ai-coding-labor-demand/)里讨论过一项用企业采购周期识别 Copilot 影响的工作论文，结论同样是招聘入口收缩而非存量裁员。这次的宏观报告把同一现象放回美国经济的总账里：它不否认入口在动，只是提醒总量指标太钝，看不见 2% 的劳动力发生了什么。

## 替代解释没有被排除，但可以分开检验

这份报告最值得信任的地方，是它把反方写在了正文和附录里。劳动份额下滑早于 ChatGPT，高暴露行业净减岗位从 2023 年前后就开始了，而 2012–2019 年这些行业的就业增速本来每年就比低暴露行业慢约 0.5 个百分点；2025 年之后的下滑并未显著偏离这条旧趋势。远程工作、利率、疫情后数字行业招聘回吐、关税都仍然是候选解释，报告脚注 18 还引了认为远程工作比 AI 更能预测年轻毕业生弱势的研究。Canaries 的作者同样注明，控制大学比例后 19% 的缺口明显收窄，而且在生成式 AI 普及之前已有分化苗头。

口径本身也在变动。十二月随报告发布的[数据更新](https://www.anthropic.com/research/economic-index-data-release-december-2026)说明，采样、分类器、O*NET 与 SOC 版本都已重建，官方要求把这次数据当作新基线，不要与旧报告直接连成时间序列；同一发布里，Claude Code 中修复、构建或配置软件的会话占比从 56% 降到 45%，产出文档、报告与分析的占比从 19% 升到 23%。经济指数调查虽覆盖约 34,000 人，但美国受访者只占 16%、约 4,200 名在职者，全球自评 AI 可完成任务为 38%、美国为 32%，且未按国家加权；Figure 4 的对话关联又只覆盖个人版账号，律师这类受合规约束的用户很可能不在其中。把这份报告与[《越把工作交给 AI 的人，为什么越乐观？》](https://ntlx.github.io/articles/anthropic-economic-index-automation-optimism/)里六月版的曲线接在一起画，会得到一条看似连续、实则口径断裂的线。

预期差异同样提醒我们别急着下结论。2026 年 8 月的[期望鸿沟调查](https://www.anthropic.com/research/ai-expectations-gap)里，39% 的美国成年人预期 2030 年前 AI 能做出诺贝尔级发现，Anthropic 员工是 91%；对 2030 年 AI 能做自己当前工作的比例，两组分别是 28% 与 75%。有意思的是，在给定「自己的工作需要被自动化多少」之后，两组对失业率的预期反而接近。分歧主要落在能力推进速度，不在劳动力市场怎么消化能力。报告结尾提到，2026 年 10 月 FRI 专家对「年底前 AI 协助再解一道千禧年难题」只给 20% 的概率，一个月后 Anthropic 的数学家与 Claude 就发布了黎曼猜想的证明。能力侧的意外与宏观侧的安静仍在同时发生。

## 2027 年可以回到哪几个刻度

读完整份报告，我更愿意把它留下的东西当成一组明年可以逐项复核的刻度，而不是一个关于「AI 是否改变就业」的定论。

第一组是生产率识别：最高暴露四分之一行业与其他行业的 6 个百分点差距能否继续扩大，且在控制远程工作与学历结构后仍然稳健；TFP 与利用率调整后的 TFP 会不会跟上。若差距只在控制前存在，附录里的保守区间就会继续往下压。第二组是分配：劳动收入份额在 AI 暴露行业的下滑是否从 ChatGPT 之前的趋势里分离出来，生产率收益有没有开始进入普通雇员的工资。雇员与雇主在薪酬预期上 49% 对 78% 的裂口若能收窄，比任何一次生产率超预期都更能说明传导发生了。第三组是入口：22–25 岁在高暴露职业的招聘、计算机专业入学、以及企业初级录用比例能否止跌。Canaries 与这份报告用的是不同数据源，却都把「少招」而不是「多裁」指为主要渠道，这是目前最值得持续追踪的一条线索。

总量数据仍然安静，并不意味着什么都没发生；它只说明旧账本记不下正在挪动的那部分。把产出、感受和分配三本账分开看，再盯住附录里的稳健性条件，2027 年的新数据来了才不至于被某一个漂亮数字牵着走。

## 参考资料

- [Anthropic Economic Index report: Undercurrents（2026-12-15）](https://www.anthropic.com/research/economic-index-december-2026-report) 与 [官方完整 PDF](https://www.anthropic.com/document/economic-index-december-2026-report)
- [官方附录（19 页，A.2–A.4、B、C）](https://www.anthropic.com/document/economic-index-december-2026-appendix)
- [Anthropic Economic Index data release: December 2026](https://www.anthropic.com/research/economic-index-data-release-december-2026)
- [Working with AI：58 家企业 66 次访谈](https://www.anthropic.com/research/working-with-ai)
- [What 81,000 People Told Us About the Economics of AI](https://www.anthropic.com/research/81k-economics)
- [How Employment Is Changing at Anthropic](https://www.anthropic.com/research/employment-at-anthropic)
- [The AI expectations gap](https://www.anthropic.com/research/ai-expectations-gap)
- [Labor Market Impacts of AI: A New Measure and Early Evidence](https://www.anthropic.com/research/labor-market-impacts)
- Brynjolfsson, Chandar & Chen, [Canaries in the Coal Mine?（2026-08）](https://digitaleconomy.stanford.edu/app/uploads/2026/08/Canaries_Aug2026.pdf)
- Revelio Labs, [After a Decade of Growth, Global Call Center Employment Is Shrinking](https://www.reveliolabs.com/news/ai-and-work/after-a-decade-of-growth-global-call-center-employment-is-shrinking)
- [Forecasting Research Institute LEAP：千禧年难题专家预测](https://leap.forecastingresearch.org/forecasts/millennium-prize)

