---
$schema: starlight
title: 别让 Agent 去吵架：一张医疗理赔单的价值在提交前就决定了
description: Commure 的 Agent 写完并发出 70% 的保险申诉，CTO Dhruv Parthasarathy 却说钱不在申诉里。顺着美国医疗账务的九个环节，我重新看了 Agent 该站在哪一步，也查了平台、驻场、买医院和那些数字的出处。
date: 2026-12-31
category: ai-agents
tags: ["AI Agents", "Enterprise AI", "Workflow", "Healthcare"]
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/how_ai_agents_are_transforming_healthcare_dhruv_parthasarathy_commure", "https://www.youtube.com/watch?v=RlczppXDDs8"]
---

一位保险公司的合同写着为某项服务付 20 美元，实际只付 15 美元，剩下的 5 美元要诊所自己去发现、去争、去仲裁。节目开头，Dhruv Parthasarathy 给了这个例子。

几分钟后，主持人给出另一组数字：Commure 的 Agent 已经写完并发出 70% 的保险申诉，约 90% 的进入门户做判定的工作也由 Agent 完成。听起来，AI 已经接管了医疗账务里最像“战斗”的环节。Dhruv 却在后面补了一句：钱不在这里。

这期 [Latent Space 播客](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/how_ai_agents_are_transforming_healthcare_dhruv_parthasarathy_commure)的标题是 How AI Agents are Transforming Healthcare，封面却写着 We Bought a Hospital for $515M。两个标题之间的落差，差不多就是这期节目最有趣的地方。顺着这笔账走一遍，我想弄清楚的是：当 Agent 已经能替诊所吵架，它该站的位置在哪里。

Dhruv 是 Commure 的联合创始人兼 CTO，也是 Athelas 的联合创始人。节目的前半段，他讲了自己怎样从一个家用血检设备，一步步走进医疗账务；后半段，他讲了 Commure 在做的平台、买下的医院，以及为什么工程团队现在要花更多时间做设计。把这些放在一起看，比我预想的更像同一件事。

![文章核心信息图：理赔单的贬值曲线与九个流程；上游预防漏损，下游拒付申诉；70%/90% 与 85%+ 口径区分；首轮拒付、申诉翻转率与系统边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-00-infographic-core-summary.png)

## 一张理赔单要走九步

先看钱怎么流动。主持人举了一个骨科诊所的例子（图源：Latent Space 节目视频，约 9:20）：患者 Maria 的诊所标价 260 美元，保险公司和诊所的合同把价格定在 140 美元；Maria 在 front desk 付 30 美元 copay，保险公司随后付 110 美元，剩下的 120 美元被 write off。患者接受服务，但大部分钱由保险公司付；诊所的收入不取决于标价，而取决于合同允许的金额和实际收到的款。

![三方资金流示意：患者 Maria、骨科诊所与保险公司；标价 $260，合同价 $140，患者付 $30，保险付 $110，核销 $120（节目视频约 9:20）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-01-source-three-parties.png)

一笔服务从发生到收款，要走九个动作：预约、查覆盖、就诊与文书、编码、提交理赔、付款方决定、收款过账、处理拒付、向患者账单。节目里的流程图把它们分成 front end、mid cycle 和 back end（图源：节目视频，约 38:15）；每一段都有自己的手工活。

![理赔单的九个步骤：预约、查覆盖、就诊与文书、编码、提交理赔、付款方决定、收款过账、处理拒付、患者账单（节目视频约 38:15）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-02-source-life-of-claim-flow.png)

预约看起来简单，其实要满足医生的排班偏好和一堆日历约束；多数患者还是打电话来约。另一种获客方式是转诊：家庭医生把患者的情况传真给一排专科医生，谁先接住，谁就拿到这个患者。查覆盖要确认患者有没有 prior authorization、诊所接不接受这个保险、这个子保单是否覆盖这项服务。保险卡上写着 UnitedHealth，可能只是约 5,000 个子保单之一；会员号错两位，诊所就可能白做一次服务。

就诊与文书：医生写 note 有两个目的，一是记录事实，二是向保险公司证明“为什么该付这笔钱”。ambient AI 把这部分变成了录音转写：医生说完，note 生成，保险公司能读，诊所也能收费。编码：同一个就诊有多种编码方式，高复杂度编码可能拿到 1.5 倍支付；医生必须在最后签字。

收款、提交、过账、拒付、患者账单：每一步都可能漏钱。前台要收 copay、coinsurance、deductible 或自费全额；付款方会发 EOB 或 ERA，诊所要把它们和银行流水对账；拒付要决定是 write-off、申诉还是留着 balance；最后还要向患者追款，而追款并不容易——债务催收只能把欠款卖到几分钱。

## 钱在提交之前就漏掉了

Dhruv 说，经营得好的诊所，first-pass rate 大概在 80% 上下；也就是说，至少有 15% 到 20% 的理赔单第一次提交就被拒。他把这个过程比作一辆开出车行的新车：一旦进入 back-and-forth，理赔单的期望价值已经显著下降；“最值钱的是从第一刻就拿到最高的金额”。

这句话把 Agent 的价值从“能不能完成一个像人的任务”挪到了“它站在交易链的哪一段”。电话、门户、申诉看起来最像智能，但那是价值已经漏掉之后的补救。Dhruv 说，他们大部分时间花在让 claim 从第一次提交就干净，而不是在后面的拉扯；电话是低杠杆的，因为你面对的是离决策很远的人，而且有些保险公司的合同明确禁止 bot 打电话，被发现可能直接取消合同。

下游也不是没有价值。2024 年 Premier 对医院和医疗系统的调查里，商业保险的首轮拒付率约 15%，Medicare Advantage 15.7%，Managed Medicaid 15.1%，Medicare 8.4%，Medicaid 16.7%；被拒的私人保险理赔中，超过一半（54%）最终被支付，商业保险推翻超过 60% 的初始拒付。KFF 的数据还显示，2024 年 Medicare Advantage 的事前授权拒付率是 7.7%，只有 11.5% 被申诉，但申诉后 80.7% 被部分或全部推翻。也就是说，有些拒付值得争；问题在于，争每一笔都要人、要时间、要等 15 到 60 天，而诊所没有那么多时间。Dhruv 把这种关系叫 asymmetric warfare：诊所的时间成本远高于付款方，所以付款方可以留下几美元不付，等你自己算。

这就是“上游”与“下游”的区别：上游是把模糊消掉，下游是在模糊已经发生后分配损失。上游做得好，下游的期望值才高；上游做不好，下游的 Agent 越勤快，越像在帮双方确认一笔本来就不该发生的争议。Dhruv 说，大系统没有大幅裁撤账单团队，而是“不再招人也能增长”，把人力转到 front desk 和 lead generation。这个细节也说明，Agent 改变的往往不是岗位数量，而是“这个团队被用来做什么”。

## 医生为什么把诊所卖了

医疗账务的麻烦不是孤立的技术问题。节目里有一张按 AMA 2024 年数据画的图（图源：节目视频，约 12:40），统计的是医生在哪里工作：医生拥有的私人诊所从 60.1% 降到 42.2%；医院持有的诊所从 23.4% 升到 34.5%；受雇于或直接与医院签约从 5.6% 升到 12.2%；私募股权持有的诊所（2022 年起统计）从 4.5% 升到 6.5%。70.8% 的卖诊所医生说，需要和付款方谈更高的支付费率是重要原因。

![2012 到 2024 年医生执业所有权变化：医生拥有的私人诊所 60.1%→42.2%，医院持有 23.4%→34.5%，受雇/签约 5.6%→12.2%，私募股权 4.5%→6.5%；70.8% 提到付款方议价压力（节目视频约 12:40；数据来源 AMA）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-03-source-practice-ownership.png)

Dhruv 的解释很直接：行政负担太重，医生不想再当会计和法务；医院发现买下诊所可以控制“leakage”——假设膝盖问题一辈子的护理费是 100 美元，医院希望那 100 美元里的 99% 都留在自己的网络内；付款方的费率表又由 CMS 的 Medicare fee schedule 锚定。他举例说商业保险常在 Medicare 费率上乘 1.3 倍；实际数据因服务而异，KFF 的综述里医生服务平均是 Medicare 的 143%、医院服务是 199%，MedPAC 2026 年的报告里 PPO 临床支付平均是 147%。1.3 倍只是一个示意，不是平均值。

为什么付款方这么强？主持人放了一张 2024 年美国医疗支出构成图（图源：节目视频，约 22:50；数据来源：Congressional Research Service，基于 CMS 数据）：商业保险 32.6%、Medicare 22.2%、Medicaid/CHIP 19.1%、自付 11.0%、其余 15.1%；保险和政府项目合计 73.9%，总额约 5 万亿美元。KFF 对同年 Medicare 占比给的是 21%，与图表略有口径差异；Medicare 是最大的单一付款方，但商业保险合计 32.6% 比它更高。Medicare 这边，2026 年有 55% 的合格受益人参加了 Medicare Advantage；Medicaid 也有 78% 的受益人在管理式医疗组织里（KFF）。公共支付和商业保险的边界，比名称看起来模糊。

![2024 年美国医疗支出支付方构成：商业保险 32.6%、Medicare 22.2%、Medicaid/CHIP 19.1%、自付 11.0%、其余 15.1%（节目视频约 22:50；数据来源 CRS/CMS）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-04-source-who-pays.png)

Dhruv 说约一半个人破产和医疗费用有关；Himmelstein 等 2019 年 AJPH 的调查里，66.5% 的破产申请人提到医疗费用或因病失业（58.5% 明确说医疗费用有影响，44.3% 提到因病无法工作）。他说 50% 是保守的圆整，不是精确值。价格透明也是同样的“方向对、程度要打折”：GAO 2024 年的报告里，CMS 在 2021–2023 年发起 1,287 次执法（2023 年 851 次），对 14 家医院罚了超过 400 万美元；OIG 估计 46% 的医院仍未完全合规（抽样 100 家中 37 家不合规）。

所以，AI 能把文书、编码、申诉的边际成本打下来，但改不了费率表、网络和议价权。它可以让独立诊所活得容易一点，也可能只是让医院和平台更高效地吸收它们。

## 一个平台、一家医院和一支驻场团队

Commure 的路径是把这些环节装进一个平台。Dhruv 说，医生不是工程师，不想从 20 个供应商买 20 样东西再自己粘；而且医疗旅程高度整合，不能只做其中一段。Dhruv 说他们要做“医疗界的 Apple”，把自己变成中央平台。

![Commure 与 Athelas 沿收入周期的产品矩阵：前端获客、中段文书与编码、后端账单与催收、记录系统（节目视频约 37:55）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-05-source-product-map.png)

Athelas 最早做家用血检设备，服务肿瘤化疗等需要监测血常规的患者：一滴血做成血涂片，设备用摄像头和算法数出白细胞、中性粒细胞等指标；产品拿到 FDA 许可，至今仍有几千名肿瘤患者在家用它监测血常规。但医生用这个设备，得能收到钱。他们从帮医生计费做起，发现医疗账务比设备本身难得多，后来做起了计费、文书、EHR 和 intake。2023 年 10 月，Athelas 与 Commure 宣布合并，合并后估值约 60 亿美元。2026 年 5 月，Commure 融资 7000 万美元，投后估值 70 亿美元；公开材料说有 500 多家机构、3,000 多个服务点、130 多家大型医疗系统、60+ EHR 集成，官网写着 60M+ Ambient Appointments 和 $25B+ Annual Claims。Commure 2026 年 5 月的融资新闻稿里给的口径是“85%+ 的 RCM 工作无需人工”，不是 70%/90%；这两个数字是 Dhruv 在节目里的运营说法。

买医院是同一逻辑的延伸。节目封面写 We Bought a Hospital for $515M。General Catalyst 的 HATCo 在 2024 年 1 月签署收购意向，2025 年 10 月完成对俄亥俄州 Summa Health 的收购；[Healthcare Dive](https://www.healthcaredive.com/news/general-catalyst-hatco-summa-health-deal-close/761571/) 报道的完成金额是 5.15 亿美元（同一篇正文写 5 亿美元，早期报道是 4.85 亿美元，数字有出入）。Dhruv 说 Summa 的 ambient documentation 都走 Commure，coding 也做一部分；Commure 的客户故事称 Summa 的 Ambient AI 达到 96% 合格医生活跃使用、每周 10,000+ 就诊、9 月返还 1,929 小时。

![节目封面/缩略图：We Bought a Hospital for $515M（General Catalyst/HATCo 收购 Summa Health）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-commure-healthcare-agents-img-06-source-hospital-cover.jpg)

Dhruv 不愿意把 Summa 叫实验室：实验室是实验结果不好的地方，而医院在提供重症监护，不能拿病人做实验。他的说法是，GC 拿自己的钱下场，做一个给行业看的样板；Summa 很多领导来自原有团队，外部空降的人难以获得社区信任。

平台、买医院、买诊所都指向同一个问题：谁控制了上游的入口和数据，谁就能决定钱怎么流。这也解释了为什么平台会往 EHR 走。按 PMC 2026 年的综述，Epic 服务 42.3% 的急性护理医院、覆盖 54.9% 的急性护理床位；Dhruv 说约一半市场不在 Epic，量级接近。Epic 聚焦学术医疗中心和大型医院；坐在 Epic 之上的公司，最终要面对 Epic 的竞争。Dhruv 说下一波大采购周期是 EHR，然后是收入周期和“帮诊所增长”的工具；此前每一波都有各自的窗口——ambient scribe 在 2022 到 2024 年，voice agents 大约一年半前才够好、call center 的采购周期大约在过去六个月。

FDE（前线部署工程师）是另一个方向。Dhruv 的团队做 FDE 至少三年；他要找的是面对客户、像创始人一样思考、能把现场定制沉淀回平台的人。他引用 Jesse Zhang（Decagon）的[《To FDE, or not to FDE?》](https://x.com/thejessezhang/article/2087198484093149421)：FDE 吃进痛苦、拉出产品；如果只是把痛苦再拉出来，就是 services business。但 Jesse 的文章还有后半句：知道用户旅程后，就应该把 FDE 撤出来；Decagon 现在三分之二的部署工作由自家产品（Duet）自主完成。Dhruv 说 FDE 不是 fad；Jesse 说 FDE 不能变成长期拐杖。两种说法不矛盾，但放在一起看，FDE 的正当性来自“把现场变成平台”，不是“永远在现场”。

节目里还有两个数字值得拆开看。Dhruv 说 Anthropic 内部用自家模型写代码，“他们的数字大概是过去六个月 10 倍”，他加了 I think。Anthropic 自己的文章给的是：2026 年 5 月每天合并约 2,500 个代码变更，9 月超过 30,000 个，合并代码量约 10 倍（总量）；每位工程师的提交量是六个月前的 5 倍；《When AI builds itself》说每季度交付代码量是 2021–2025 年的 8 倍，130 人的调查里，中位受访者自报产出约 4 倍，并警告代码行数会高估生产力。另一个是 Apollo 的图：Mag 7 的人均营收和利润率在涨，S&P 493 基本持平；Dhruv 说“非科技行业的 S&P gains 没动”，如果指营收和利润率是准确的，指股价则不是。

这些数字拆开之后，结论比节目里的说法更克制：AI 确实在改变工程产出，但“10 倍生产力”不是一个可以直接拿来推算的数字。

## 当执行变快，方向变贵

节目最后，Dhruv 把话题从医疗账务转到工程团队。他借用了一个常被归于 Elon Musk 的比喻：每个人是一个向量，管理的任务是让所有向量指向同一个方向；AI 让每个向量变长，所以你可以在错误的方向上跑得更快、更猛，犯错的代价也更高。所以 Commure 在产品设计和技术设计上花更多时间；原型和 MVP 可以一天做出来，很多 MVP 阶段可以跳过；工程师的角色更通才化。

这段话和前面的医疗账务是同一个道理：当执行变便宜，稀缺的不是把事做完，而是决定做哪件事。把 Agent 放在错误的环节，它只会更快地把你带到错误的终点。我之前读斯坦福 HAI 的[医疗 Agent 评测](https://ntlx.github.io/articles/medical-ai-workflow)时，记住的是“诊疗计划写好了，医嘱却没有开出去”；这期节目把同一条落差换成了钱：文书写完、码编好、单提交了，钱却没有收回来。站内之前讨论 [FDE 的判断链路](https://ntlx.github.io/articles/fde-node-count-decision-loop)时也碰到过类似的问题：编码变便宜之后，卡住的是从需求到判断的那条线，而不是执行本身。

我做过企业内部系统和 Agent 工作流，对这一点有相似的体感：演示最容易被“它自己完成了”吸引，但决定结果的常常是前面的数据有没有对齐、规则有没有写清、交接有没有人负责。医疗账务把这个体感放大了，因为每一步都直接对应钱和责任。

回到开头那张 20 美元与 15 美元的合同，以及 70% 的申诉。Dhruv 说这是一场 dual-sided war；保险公司也在用 Agent 接电话，合同里还写着不许 bot 打电话。如果 AI 把申诉成本降到接近零，保险公司会乖乖付钱，还是把拒付也自动化？上游做得越好，是不是只是把战争推到下一个接口？

这期节目没有回答这些问题。它给出的最有用的东西，是一个看 Agent 的位置感：先找到那张理赔单开始贬值的时刻。越早，越值钱；越晚，越像在跟整个系统的规则拔河。

## 参考资料

- [Latent Space 节目页](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/how_ai_agents_are_transforming_healthcare_dhruv_parthasarathy_commure)
- [YouTube 原片](https://www.youtube.com/watch?v=RlczppXDDs8)
- [Athelas 与 Commure 合并公告](https://athelas.com/tbh/athelas-commure-merging-to-create-a-6b-healthcare-infrastructure-company)
- [Commure 7000 万美元融资公告](https://www.commure.com/press-releases/commure-raises-70m-at-7b-valuation-to-transform-healthcare-operations-using-ai)
- [General Catalyst：收购 Summa Health](https://www.generalcatalyst.com/stories/our-acquisition-of-summa-health)
- [Healthcare Dive：HATCo 完成 Summa Health 收购](https://www.healthcaredive.com/news/general-catalyst-hatco-summa-health-deal-close/761571/)
- [Commure：Summa Health 的 Ambient AI 客户故事](https://www.commure.com/customer-story/summa-health)
- [Healthcare Dive：AMA 2024 医生执业所有权分析](https://www.healthcaredive.com/news/physicians-working-in-private-practice-dips/749388/)
- [AMA 2024 Physician Practice Benchmark Survey](https://www.ama-assn.org/system/files/2024-prp-pp-characteristics.pdf)
- [Healthcare Dive：理赔拒付率与推翻率](https://www.healthcaredive.com/news/Breaking-down-claim-denial-rates-by-healthcare-payer/883782/)
- [KFF：私人保险与 Medicare 费率综述](https://www.kff.org/medicare/how-much-more-than-medicare-do-private-insurers-pay-a-review-of-the-literature/)
- [MedPAC 2026 年 3 月报告：商业费率](https://www.medpac.gov/wp-content/uploads/2026/03/Mar26_Ch4_MedPAC_Report_To_Congress_SEC.pdf)
- [KFF：Medicare Advantage 2026](https://www.kff.org/medicare/medicare-advantage-in-2026-enrollment-update-and-key-trends/)
- [KFF：Medicaid 管理式医疗](https://www.kff.org/medicaid/10-things-to-know-about-medicaid-managed-care/)
- [KFF：Medicare Advantage 事前授权 2024](https://www.kff.org/medicare/medicare-advantage-insurers-made-nearly-53-million-prior-authorization-determinations-in-2024/)
- [Himmelstein et al., AJPH 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6366487/)
- [GAO：医院价格透明执法](https://files.gao.gov/reports/GAO-25-106995/index.html)
- [HHS OIG：医院价格透明合规](https://oig.hhs.gov/reports/all/2024/not-all-selected-hospitals-complied-with-the-hospital-price-transparency-rule/)
- [PMC：Epic 市场份额综述](https://pmc.ncbi.nlm.nih.gov/articles/PMC13008087/)
- [Jesse Zhang：To FDE, or not to FDE?](https://x.com/thejessezhang/article/2087198484093149421)
- [Apollo：No Signs of AI Payoff Outside the Tech Sector](https://www.apollo.com/wealth/insights-news/insights/daily-spark/no-signs-of-ai-payoff-outside-the-tech-sector)
- [Anthropic：Redesigning source control](https://www.anthropic.com/research/redesigning-source-control)
- [Anthropic：How employment is changing at Anthropic](https://www.anthropic.com/research/employment-at-anthropic)
- [Anthropic：When AI builds itself](https://www.anthropic.com/institute/recursive-self-improvement)
