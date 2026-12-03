---
$schema: starlight
title: 微软给 6 万人发离职选择，Anthropic 给公众发治理承诺
description: 同一周的两份 offer：微软劝 6 万员工自愿离开，Anthropic 用信托向公众保证使命不变。并排读完两篇报道，我发现选项都是发 offer 的一方定的，而两边最缺的都是能说不的验证者。
date: 2026-12-03
category: ai-industry
primarySourceUrls: ["https://techcrunch.com/2026/11/18/microsoft-ceo-satya-nadella-explains-why-he-asked-60k-employees-to-quit/", "https://www.theverge.com/ai-artificial-intelligence/1037459/anthropic-ipo-safe-ai-reputation-power-structure"]
---

11 月 18 日，Satya Nadella 在 DealBook Summit 上解释了一个月前的决定：为什么微软向约 6 万名员工提供买断，劝他们自愿离职。第二天，The Verge 报道了 Anthropic 的上市——按募资额计史上最大的 IPO，813 亿美元——以及随之而来的疑问：那套号称能守护安全使命的治理结构，到底守护得了什么。

两条新闻通常被分开读，一条是劳动力市场故事，一条是公司治理故事。我把 TechCrunch 和 The Verge 这两篇报道连同它们引用的官方文件一起读完，注意到一个共同点：两家公司都在向受影响的人递出一份「选择」。微软对员工说，你可以留下转型，也可以拿钱走人；Anthropic 对公众说，股东虽然管不了我们，但有信托替你们看着。两份 offer 都比各自的替代方案——强制裁员、毫无制衡——要好。但选项集合本身，都是发 offer 的一方定的。

![两份 offer 导读：选项谁定？](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-two-offers-defined-by-the-offerer-img-00-infographic-core-summary.png)

## 买断不是裁员，但也没有第三个选项

先把事实摆清楚。微软 10 月 26 日确认向约 6 万名员工提供 Voluntary Exit Offer，覆盖美国、加拿大、印度、英国特定团队中 VP 及以下（官方口径为 level 70 及以下）的员工；据 Bloomberg 报道，Xbox、Windows、Copilot、Finance 等部门参与，数据中心和销售与市场部门排除在外。条款类似标准遣散费，另加职业规划资源。首席人事官 Amy Coleman 的员工信写得很克制：「限时、自愿」，「没有一刀切的方案」。截至 6 月底微软有 223,000 名员工，这次买断覆盖了大约四分之一。此前 4 月面向退休年龄员工的买断中，约 8,750 名符合条件者有超过三成接受——说明这类 offer 确实接住了一部分本来就想走的人。

![Satya Nadella 在 DealBook Summit 演讲（图：TechCrunch）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-two-offers-defined-by-the-offerer-img-src-nadella.webp)

Nadella 在 DealBook 上给出的理由是自主感：买断是「为了确保至少每个人都觉得自己在做选择时有 agency」。他同时承认了另一面。上周在 Gergely Orosz 的 Pragmatic Engineer 播客里，他说：「我们对这场 AI 革命的谈论方式，让人们觉得自己无法掌控命运，制造了巨大的焦虑。」他点名了奇点言论和「AI 会拿走所有工作」的预测。一家公司的 CEO 承认行业叙事（包括自己行业的叙事）伤害了员工的心理安全感，这不多见。

但焦虑的解药为什么是一份离职 offer？Nadella 的逻辑链条是这样的：软件工程没有死，只是换了「operating point」——团队的组织方式和工程师的工作内容都变了；微软 51 岁了，不是 AI-first 长大的公司，转型「会比任何人预期的都更花时间」；在这个过程中，有些人会说「我想做别的选择」。买断就是给这些人的出口。TechCrunch 的解读更直白：要么加入这个激进改变你工作的 AI-first 计划，要么拿钱去过自己的人生。

两个选项都真实存在，也都比被裁掉体面。只是没有第三个选项：按原来的方式继续做原来的工作。新 operating point 长什么样、旧岗位为什么消失、转型的时间表怎么定，这些都不在员工的协商范围内。我在企业里做过系统集成和流程改造，见过太多次「自愿」的转岗通知——文件上写着自愿，是因为拒绝的代价没有写出来。买断的善意我不怀疑；「agency」这个词的适用范围，值得较真。

## 「管理 AI」的新工作，账单上最贵的是验证

那么留下的人要做什么？Nadella 举了 Cowork 团队的例子——Microsoft 365 里的 AI agent 产品。他说这个团队只有 11 名开发者，「他们建造生产产品的软件工厂，而不是亲手造产品」。他由此预言：「这种指挥层级的工作，将会发生在所有岗位上。」

微软官方工程博客 11 月 2 日发布的 Cowork 复盘给出了更精确的版本：9 名工程师（与 Nadella 说的 11 人口径不同，本文以官方工程文章为准），10 月 21 日单日向主分支合并 1,211 个 pull request。从 1 月 13 日首次 commit 到 6 月 16 日全球 GA，四个半月；月合并 PR 从 1 月的 257 涨到 5 月的 2,754，10 月前 20 天达到 10,323。agent 写了大部分代码。

![Cowork 月合并 PR 柱状图（微软 Command Line 官方 Figure A）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-two-offers-defined-by-the-offerer-img-src-cowork-figure-a.png)

这份复盘里，六条实践几乎没有一条关于「怎么写代码」，记录的都是人类的时间花在哪里：

先写 spec 再写代码——「没有 markdown spec 就不写代码」，因为瓶颈从来不是 agent 写得慢，而是人没想清楚要什么。agent 容器里不放用户凭证，所有 Microsoft 365 操作经过一个 trusted host，由它掌管身份、策略、审批和审计；agent 可以请求任何事，host 决定什么真的发生。每个检查必须报告自己检查了多少文件，每个新检查必须配一个故意让它失败的测试——因为他们吃过亏：一个 lint 检查的输出被管道接了 `tail`，shell 返回的是最后一个命令的退出码，于是这个检查永远绿灯。自动循环要有目标和上限：把 PR 推到合并的 agent 跑满 20 轮、或同一个 CI 失败撞见 3 次，就停。

![Trust boundary：agent 容器无用户凭证，trusted host 决定什么真的发生（微软 Command Line 官方 Figure B）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-two-offers-defined-by-the-offerer-img-src-cowork-figure-b.png)

Rust 迁移那段尤其能说明问题。把在线运行时从 Python 换成 Rust，靠的不是读两边代码对照，而是约 430 个 fixture：让生成器跑真实 Python 代码录下行为，Rust 测试回放并精确匹配；测试先断言 case 数量，防止空集回放也能通过。10 月 9 日删除 Python 运行时，约 8,000 个文件、490 万行。

这就是「管理 AI」的日常：定义意图、划边界、造能证明自己干过活的检查、给循环设刹车。全是验证劳动。而且验证还不能全交给 AI。复盘里记了一次事故：一处敏感改动，所有 reviewer agent（各自进化了至少一万代、首评审中位只要四分半钟）都没发现问题，人类工程师读同一个 diff，读出 4 个 blocking 问题。团队的结论是关键变更保留至少一道人工检查。

我读 GitHub 那篇 [80 万行 Rust 重写](https://ntlx.github.io/articles/github-copilot-rust-runtime-rewrite)时写过类似的判断：正确性要放在 agent 改不到的地方。Cowork 这份复盘把同一件事展开成了组织形态——工程师没有离开流程，只是从写代码挪到了决定「什么算完成、什么不能坏、哪个测试能作证」。Nadella 说这会发生在所有岗位上；至少在这支团队里，它已经发生了，而且账单很清楚：稀缺的不是生成能力，是敢对一次合并说不的判断力。

回头看那份买断 offer，含义就更具体了。公司不是请 6 万人离开，而是请不接受这份新账单的人离开。新账单要求每个人把精力从产出转向验证——这未必是坏事，但它是一种技能结构的置换，有人擅长、有人不擅长、有人不愿意。买断给了不愿意的人一条体面的路。这依然是善意；只是「你可以选择」的前提，是你先接受了选项的定义。

## 信托守护使命，但受托人守不了日常

Anthropic 那边的 offer 发给公众。11 月 18 日官方公告：IPO 定价每股 83 美元，发行 9.8 亿股 Class A 普通股（其中约 2,365 万股是老股东出售），19 日起以 ANT 为代码在纳斯达克交易。总募资约 813 亿美元，超过 SpaceX 此前的 750 亿，fully diluted 市值约 1.5 万亿美元。

![Dario Amodei（图：The Verge）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-two-offers-defined-by-the-offerer-img-src-amodei-verge.jpg)

支撑「安全公司」声誉的治理装置，我在[上个月那篇读招股书的文章](https://ntlx.github.io/articles/anthropic-ipo-governance-safeguards)里逐条核对过：七席董事会，长期利益信托（LTBT）通过 Class T 股选任四席，创始人通过 Founder LLC 恒握 50.1% 投票权，普通股东一席也决定不了。当时的结论是：这套结构锁得住投票权，锁不住市场压力——Anthropic 数千亿美元级的算力长约（那篇文章核验过具体数字）决定了它必须比对手更快赚钱，而这个压力不走投票通道。

The Verge 11 月 19 日这篇报道补充了几个细节，让我重新掂量「守护」二字。

S-1 层面，信托选的四席董事中有一席实际上需要创始人认可，所以信托连简单多数都不稳；提名或罢免董事还要提前 30 天通知一个三人委员会——主席是联合创始人 Daniela Amodei，另两位是 Reed Hastings 和投资人 Yasmin Razavi。与 OpenAI 旧非营利董事会也不同：后者曾有权干预日常决策、甚至延迟或阻止模型发布，而 Anthropic 的 S-1 显示信托只有任命和部分罢免董事的权力。未来生命研究所的 Hamza Chaudhry 说得直接：「信托和受托人对日常决策没有任何决策权。」

再看受托人是谁。官方页面 2026 年 10 月的名单：Neil Buddy Shah（主席，全球健康组织 CHAI 的 CEO）、Richard Fontaine（国家安全智库 CNAS 的 CEO）、前美联储主席 Ben Bernanke、哈佛物理教授 Christopher Stubbs。2023 年初始名单里那位真正懂对齐的 Paul Christiano——ARC 创始人——2024 年 4 月就离任了。科罗拉多大学法学教授 Ann Lipton 的质疑被 The Verge 原样刊出：「他们都是非常显赫的人物，但 Ben Bernanke 懂什么 AI？」

「财务上无利益」也不等于挖不动。前受托人 Tino Cuéllar 今年 8 月卸任，转身出任 Anthropic 首席全球事务官——这是官方页脚自己记录的。AI 行业监督组织 Midas Project 的创始人 Tyler Johnston 由此指出一条路径：如果某个受托人「显得太 activist」，公司可以开出数百万美元的薪酬请他离开信托。这不是指控已经发生的事，而是结构上没有堵死的路。

一位 IPO 前离职的匿名前员工对 The Verge 说得更重：受托人「缺乏提供有效监督的能力」，而且是被刻意挑选为不会惹事的人。这是单一匿名来源，我无法核实，只作归属记录。但同一段采访里那句「当前的发展速度在正常市场结构下不可持续」，与公开可查的离职潮互相印证：安全研究负责人 Mrinank Sharma 二月离职时称「世界处于危险之中」，研究员 Jacob Coxon 九月称两家公司「径直冲向自我改进的超级智能，拿我们的性命赌博」（两条均转引自 The Verge 所引 X 帖），Joe Benton 九月离开安全团队去了独立评估机构 METR，离职文里写：Anthropic 没出过 HuggingFace 那种级别的事故，「我认为部分是运气」。

IPO 当周，Center for AI Safety 发起了 MisAnthropic Statement，我逐个看了签署名单：Steven Pinker、Hugging Face 的 Thomas Wolf、Stuart Russell、Judea Pearl、Tristan Harris、四位菲尔兹奖得主，还有加速主义阵营的 Beff Jezos——150 多人，横跨平时互相看不上的阵营。声明的核心指控是：Anthropic 警告递归自我改进的 AI 可能集中权力、脱离人类控制，却抢着第一个造它；用安全品牌吸引投资者、员工和公众，同时悄悄弱化安全承诺。指控成立与否可以争论，但如此跨阵营的签署本身是一个信号：「好人」叙事的信用额度正在被透支。

Lipton 在报道结尾把问题收拢成一句话：「这个信托和创始人 together 才是真正拥有治理权力的人。所以你要么相信他们会恰当地平衡社会利益，要么不信。无论如何，对他们任何社会冲动的真正约束，是 Anthropic 需要钱。」

注意这份 offer 的结构：公众被邀请「相信」，但没有被授予任何核查手段。股东至少还持有股票、还能用脚投票；公众连那份有限的选择都没有。Dario 自己其实承认这个缺口——他在九月那篇《We Must Pace the Frontier》里提出放慢能力提升速度，并单方面承诺引入 embedded evaluators：给第三方评估者员工级的访问权限，让他们核查公司是否真的在做自己声称在做的事。这个方向是对的，我在此前[讨论独立评估的文章](https://ntlx.github.io/articles/anthropic-independent-evaluation-public-trust)里追踪过它的落地细节。但承诺与结构是两回事：评估者能进办公室，信托进不了董事会的日常。Benton 们离职去 METR，等于用脚给出了自己的答案——与其在里面劝，不如到外面查。

## 两份 offer，同一个未决问题

把两边并排放，同构的地方比表面看起来多。

微软和 Anthropic 都在把「做事」外包出去：前者外包给 agent，后者外包给递归自我改进的研发循环——[The Verge 对 S-1 的分析](https://www.theverge.com/ai-artificial-intelligence/1021476/anthropic-s-1-compute-recursive)引用了风险因素原文：用 AI 开发 AI「可能导致模型能力的提升快于我们开发、验证和实施相应安全、对齐与保障措施的能力」。两边也都承认人类判断是瓶颈：Cowork 团队把人类检查保留在关键变更上；Dario 说 RSI「若不受控，可能超出我们理解和控制这些系统的能力」。区别在于，微软把验证写成了一套可以照抄的工程纪律——spec、fixture、故意失败的测试、循环上限；Anthropic 把验证写成了一份治理承诺，而兑现它的结构还没有到位。

![验证的两种形态：已落地的工程纪律与尚未到位的治理承诺](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-two-offers-defined-by-the-offerer-img-05-comparison-verification-gap.png)

所以我倾向于这样概括这两份 offer：它们都是真实的改善，也都是单方面的定义。买断比裁员好，信托比没有好；但「好」不等于「可选择」。员工不能协商新工作的内容，公众不能核查使命的解释权——选项集合外的路，两边都没有留。

我不想把这个观察写成犬儒的结论。Nadella 承认焦虑、微软公开复盘里的失败案例、Dario 主动提出放慢和外部评估，这些都是可以核实的诚意，比沉默的公司强。我只是在读完两篇报道后，给自己留下一条更具体的判断标准：下次一家公司向我递出「选择」——无论是转岗方案、治理承诺还是安全白皮书——先不看选项本身，先问两件事。选项之外还有没有路？最终那个能说不的验证者，是谁，他手里有没有信息和权力？

Cowork 的架构图里，agent 可以提出任何请求，trusted host 决定什么真的发生。这张图画的是软件，也恰好画出了这两份 offer 的形状。问题只剩一个：在组织和治理的层面，谁来当那个 host。

## 参考资料

- [TechCrunch：Microsoft CEO Satya Nadella explains why he asked 60K employees to quit（Julie Bort，2026-11-18）](https://techcrunch.com/2026/11/18/microsoft-ceo-satya-nadella-explains-why-he-asked-60k-employees-to-quit/)
- [The Verge：With the biggest IPO of all time, Anthropic's 'good guy' reputation is on the line（Hayden Field，2026-11-19）](https://www.theverge.com/ai-artificial-intelligence/1037459/anthropic-ipo-safe-ai-reputation-power-structure)
- [TechCrunch：Microsoft offers buyouts to around 60,000 employees（Aisha Malik，2026-10-26）](https://techcrunch.com/2026/10/26/microsoft-offers-buyouts-to-around-60000-employees-reports-say/)
- [微软官方：Introducing a Voluntary Exit Offer（Amy Coleman 员工信，2026-10-26）](https://blogs.microsoft.com/blog/2026/10/26/introducing-a-voluntary-exit-offer/)
- [微软 Command Line：Nine engineers, 1,211 pull requests in a day — Lessons from building Copilot Cowork（Bas Brekelmans，2026-11-02；Figure A/B 原图出处）](https://commandline.microsoft.com/how-we-built-copilot-cowork-python-to-rust-migration/)
- [The Pragmatic Engineer：Software engineering after code becomes cheap with Satya Nadella（Gergely Orosz，2026-11-16；播客 takeaway 与时间戳）](https://newsletter.pragmaticengineer.com/p/software-engineering-after-code-becomes)，[视频版](https://www.youtube.com/watch?v=0NE89Nzfk20)
- [The Verge：Anthropic's business plan: Build God or die trying（Elizabeth Lopatto，2026-10-29；S-1 风险因素引文出处）](https://www.theverge.com/ai-artificial-intelligence/1021476/anthropic-s-1-compute-recursive)
- [Anthropic 官方：Anthropic prices initial public offering（2026-11-18）](https://www.anthropic.com/news/anthropic-prices-initial-public-offering)
- [Anthropic 官方：The Long-Term Benefit Trust（含受托人变更页脚，2026-12-03 核对）](https://www.anthropic.com/news/the-long-term-benefit-trust)
- [The Verge：Anthropic's elaborate plan to keep Wall Street at bay（Robert Hart，2026-10-27）](https://www.theverge.com/ai-artificial-intelligence/1019470/anthropic-ipo-resist-investor-pressure-cut-corners-safety)
- [Dario Amodei：We Must Pace the Frontier（2026-09）](https://darioamodei.com/post/we-must-pace-the-frontier)
- [The MisAnthropic Statement（签署人名单，2026-12-03 核对）](https://misanthropicstatement.com/)
- [Joe Benton：Why I left Anthropic's safety team to hold AI companies accountable（2026-09-11）](https://jbenton1.substack.com/p/why-i-left-anthropics-safety-team)
- [站内：Anthropic 上市：股东选不了董事，市场照样能施压](https://ntlx.github.io/articles/anthropic-ipo-governance-safeguards)
- [站内：Claude 越省算力，Anthropic 为什么还在签长约？](https://ntlx.github.io/articles/anthropic-ipo-compute-obligations)
- [站内：读 GitHub 的 80 万行 Rust 重写：正确性要放在 Agent 改不到的地方](https://ntlx.github.io/articles/github-copilot-rust-runtime-rewrite)
- [站内：Anthropic引入独立评估后，公众还能核对什么？](https://ntlx.github.io/articles/anthropic-independent-evaluation-public-trust)