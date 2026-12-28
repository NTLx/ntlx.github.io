---
$schema: starlight
title: 自认被 AI 弄生疏了某项技能，为什么不觉得自己变差
description: Anthropic 调查约 2,000 名 Claude 用户，半年后回访 624 人：有意使用与幸福感同步，却预测不了后来的变化；自认技能变差的人，能力自评没有下降，下降的是关系与自我认知。
date: 2026-12-28
category: ai-industry
tags: ["Anthropic", "用户研究", "Wellbeing"]
primarySourceUrls: ["https://www.anthropic.com/research/wellbeing-ai-use"]
---

535 份关于能力的访谈里，有 82 人（15%）提到自己某项技能在变差。按直觉，这群人的「能力自评」应该明显更低。但在 Anthropic 的 2,000 人研究里，控制年龄和性别后，他们的能力感只低了 0.17 个标准差，p=0.20，在统计上算不上一个明确的结果。明显低下去的是别处：关系感低 0.34 个标准差，自我认知低 0.32，生活满意度低 0.31，连意向性得分都低了 0.47。

Anthropic 在 2026 年 12 月 2 日发布《Wellbeing and AI use: a study of 2,000 Claude users》，正文之外还有一份 47 页的全文与附录。它想回答「AI 对用它的人好不好」。我读到的中文报道大多把结论收成一句话：用多久不重要，有没有意识地用才重要。读完正文和附录，我更愿意把重点放在上面那组对不上的数字上：自认技能变差的人，不觉得自己能力变差；他们说变差的地方，也不在能力这一栏。

要判断哪些数字能拿走，得先看它是怎么问出来的，再看使用量、意向性、技能变差和年龄这几条线索。

![文章核心信息图：自认技能变差，能力感却没下降？——研究做法、535 份访谈画像、使用时长与意向性两条线索、年龄与边界、结论](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-anthropic-wellbeing-ai-use-img-00-infographic-core-summary.png)

## 研究怎么做，谁在打分

首轮在 2026 年 3 月 23 日至 31 日进行。研究者从全球 Free、Pro、Max 用户中随机抽取约 3%，这些账号都至少注册了一个月；他们在 Claude.ai 网页上看到一个可关闭的横幅，完成后得到 15 美元礼品卡。2,362 人作答，2,192 人（93%）通过注意力检查。流程 15–25 分钟：一组关于生活状态的陈述、四道关于 AI 使用方式的题、一道生活满意度题，以及一段由 Anthropic Interviewer 主持的开放式访谈。受访者被随机分到能力、关系、自我认知、意向性四个主题，分别得到 535、578、544、513 份访谈。

9 月 2 日至 14 日回访，同样的人重做选择题，完成给 5 美元；624 人（占 3 月样本 28%）通过两轮注意力检查，进入纵向分析。样本偏重活跃、付费的用户：3 月参与者在过去 28 天里用 Claude 的中位天数是 18 天（当周活跃的 Claude.ai 用户为 9 天），Free 计划占 41%（活跃用户为 65%）。研究没有招募非 Claude 用户，也没有对照组。

四个维度的量表由研究者自编，松散地基于自我决定理论，Cronbach's α 在 0.60–0.69。能力题有天花板效应：92% 的人同意「我在持续建立新技能和知识」。另外，访谈由 Claude 进行，访谈归类与态度评分（80% 正向、15% 中立、6% 负向）由 Claude 完成，增强感与认命感由 Claude Sonnet 4.6 按 0–10 打分（n=1,968）。研究的是 Claude，测量里也有 Claude。作者在附录写清了流程，但没有讨论这会把答案往哪边带。

![原文表 1：五项自评测量的题项、3 月正向占比与 3→9 月均分变化（能力感 4.21→4.12，−0.09*）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-anthropic-wellbeing-ai-use-img-01-infographic-measure-table.png)

使用数据来自 Anthropic Insights，按个人账户聚合。八月我读过同一套设施向外部研究者开放的约 25 万条对话（[《重大任务过半、72% 人类主导》](https://ntlx.github.io/articles/anthropic-independent-research-claude-insights)），那篇看的是人在真实任务里怎么用；这一篇把问卷、访谈和日志放在同一个人身上，问的是用的人过得怎么样。

## 用多久，几乎什么也没说

Claude.ai 的活跃时长、对话量、使用年限，与四项幸福感分数都没有关系；用量最重的前 5% 和前 1% 用户，也没有更低的幸福感。也就是说，最容易量的那个数，几乎不回答「用多了会怎样」。

例外是 Claude Code。在 610 名 Claude Code 用户里，活跃分钟数与生活满意度 β=0.12、与能力感 β=0.13，活跃天数与生活满意度 β=0.11。Claude Code 用户整体比非用户的能力感高 0.21 个标准差，意向性反而低 0.14 个标准差。女性用户中只有 14% 用 Claude Code，其他受访者是 36%。

作者列了三种可能的解释：本来就觉得自己有能力的人，更敢用它接更大的活；用 Claude Code 确实可能让人更能干；收入之类的第三因素同时抬高两者。这些解释没有被区分开。这里还能看出一点：把「有意识地用」当成好用法，和 Claude Code 用户画像对不上——这群人用量更大、能力感更高，却更少觉得自己是深思熟虑后才打开它。

## 「有意识地用」是温度计，不是方向盘

意向性由四道题组成。73% 的人得分在 3.5/5 以上；86% 说使用是有意选择，76% 觉得能控制用量，69% 说能轻松一整天不用，38% 承认有时出于习惯去用。

它与四项分数的相关分别是：自我认知 r=0.36、关系 0.29、能力 0.21、生活满意度 0.17。控制年龄和性别后变化很小；在两项用来排查「有些人就是习惯给自己打高分」的检查之后，自我认知和关系的关联还在，能力和生活满意度的关联变弱。作者自己的措辞是「a modestly useful indicator of wellbeing」。年龄也沿着这条线走：年纪越大使用越有意向（r=0.26），即使控制四项幸福感分数，相关仍有 0.20。

![原文图 4：意向性与四项分数的相关系数：自我认知 0.36、关系 0.29、能力 0.21、生活满意度 0.17](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-anthropic-wellbeing-ai-use-img-02-infographic-intentionality-correlations.png)

给这条线索踩刹车的是附录 A12。研究者想看意向性和幸福感会不会互相加强：3 月的意向性能不能预测 9 月分数的变化？3 月的分数能不能预测 9 月意向性的变化？两个方向都没有预测力（No March level detectably predicted change in the other）。基线调整模型里，3 月意向性与 9 月的能力、关系、自我认知相关（+0.10 至 +0.14，p≤0.01），但他们更愿意用变化模型，因为本来更有意向的人 3 月分数就更高，按住 3 月分会把这种先发优势误读成增长。

所以我会把它读成一支温度计：一个人若对生活还有掌控感，他使用 AI 的样子也会显得更从容。把它当方向盘（以为「更有意识地用」能提升幸福感），研究没有给这个证据。中文报道里「时长无害、意图性有害」或「有意识地用更好」的说法，都比原文多走了一步。另一个概念上的麻烦是，这四道题里有两道（能控制用量、能轻松一天不用）更接近对依赖程度的自评，把它们合成为 intentionality 这个分数，名字比内容宽。

## 说技能变差的人，差在别处

回到开头。535 份能力访谈里，80% 至少提到一项技能改善或获得新技能，15%（82 人）提到某项变差，29% 提到把某项技能交给了 AI；按提及次数算，66% 是获得或改善、9% 是变差。变差提得最多的是逐行写代码（19%）、独立思考（16%）、写初稿（11%）。新技能里有 69% 依赖 AI，改善型技能里是 39%。换句话说，人们说「学会了新东西」，多半是「会用 AI 做某件事」；说「变好了」的技能，离了 AI 还在的更多。

控制年龄和性别后（n=486），提到技能改善的人能力感高 0.33 个标准差，提到获得全新技能的高 0.27；提到变差的人，关系低 0.34、自我认知低 0.32、生活满意度低 0.31、意向性低 0.47，能力感只低 0.17 个标准差（p=0.20）。把技能交给 AI，与任何一项幸福感都没有明确关系。18–24 岁有 25% 提到变差，45 岁以上是 7%。

访谈题目的问法也值得看一眼。能力组的开场问题是：「使用 AI 是否改变了你觉得自己能做的事？想想你自己的技能和能力——把 AI 帮你做的部分分开看——你觉得这些自你开始用 AI 后有变化吗？」研究者已经明确请人把 AI 的帮助扣除，自认变差的人还是没有在能力自评上明显更低。

作者的猜测是：人们已经把「我现在能用 AI 做到的事」算成了自己能力的一部分。这个猜测没有被直接检验，但和另一类结果对得上。八月我写过 Anthropic 的另一项研究（[《专家的理由，77% 是 agent 写的》](https://ntlx.github.io/articles/agents-judgment-calls)）：50 名分析师带着随机给定倾向的 agent 做分析，77% 的人事后用 agent 给出的理由解释自己的选择，而且大多认为那是自己的判断。能力自评可能是同一种归属感的日常版本：过程里多了 AI，结论还是记在自己名下。

这并不能证明技能退化只是错觉。研究量的是自评，没有测任何外部可验证的技能——代码写得好不好、文章改得怎么样。能力感不降，可能是人真的还能把事做成，也可能只是尺子换了。能确定的只有一点：当一个人说自己某项技能变差时，他同时在关系、自我认知和「这是我选的」上给了更低的分；这些是「我 + AI」记不进去的账。自评与外部可核验表现的差距，我在[《模型说得像懂你，怎么算证据？》](https://ntlx.github.io/articles/llmentalist-effect-reading)里写过：对话里的感受和可复核的表现是两件事。

## 18–24 岁：一致的梯度，分不开的原因

18–24 岁在四项幸福感分数上都是最低的一组；意向性均分 3.54，65 岁以上 4.50；对 AI 态度正面的占 75%，55 岁以上 89%。半年里，他们的能力感降了 0.27 分，全体是 0.09，前者是后者的三倍；25% 提到技能变差，45 岁以上 7%。

![原文图 3：能力感在 3 月与 9 月的均分对比，按年龄分组；18–24 岁降幅最大](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-anthropic-wellbeing-ai-use-img-03-infographic-capabilities-change.png)

这些方向一致，不太像单点噪声。但原因分不开。作者自己提了两种：9 月是很多年轻人开学或入职的时间；研究没有非用户对照组，也不能把变化归给 AI。更早的智能手机研究也发现，年长者较少习惯性、问题性使用，2020 年前后幸福感更高；年龄本身就和「更从容地使用技术」绑在一起。

作者说下一步会专门研究年轻人，包括非 Claude 用户。这给了一个可以检验的观察点：如果能力感的缺口是 AI 带来的，年轻组与其他组的差距应在后续追踪里持续或扩大；如果主要是开学、入职这类阶段转换，等过渡过去应该收窄。现在这两种解释还分不开。

## 我会怎么用这份报告

我不会把它当使用指南。它没有给出每天用多久合适，也没有证明有意识地用能让人更幸福。我会拿它做三件事。

- 把使用时长从仪表盘上拿下来。Claude.ai 的时长和幸福感没有关系；Claude Code 的正相关更像是「谁在用它」和「它能让人做什么」的混合，不是「用久一点更好」。
- 把意向性当温度计，不当方向盘。等纵向证据表明它能被改变、改变后又带来分数变化，再谈它是不是杠杆。
- 把能力自评当成最迟钝的探测器。如果关心 AI 对人的影响，更值得看的是：有多少人开始说某项技能变差，他们的关系与自我认知怎样，以及他们是否还觉得使用是自己选的。

方法上，这份研究样本不算大，回访只有 28%，量表自编，访谈和评分都用了 Claude。但它把问卷、访谈和使用日志放在同一个人身上跟了半年，47 页附录把效应量、置信区间和局限都摊开，作者还写了一句「we can't wait for perfect measures」。对一份早期研究，这种把问题拆成可以被别人反驳的数字的做法，比一个让人安心的结论更有用。

它没有回答 AI 是否让人更幸福。它把问题从「用多久」改写成了「你还觉得哪些事是自己做的」。在更好的尺子出现之前，我至少知道该盯哪几个数。

## 参考资料

- Anthropic，[Wellbeing and AI use: a study of 2,000 Claude users](https://www.anthropic.com/research/wellbeing-ai-use)，2026-12-02
- [全文与附录 PDF（47 页）](https://assets.claude.com/98080aa210e7f161968ae0e25dc88591353d2c10.pdf)
- Anthropic，[What 81,000 people want from AI](https://www.anthropic.com/features/81k-interviews)，2026-03-18
- Anthropic，[About Anthropic Interviewer](https://www.anthropic.com/about-anthropic-interviewer)
- Anthropic，[Economic Index report: Economic primitives](https://www.anthropic.com/research/anthropic-economic-index-january-2026-report)，2026-01-15
- Anthropic，[Anthropic Interviewer 隐私说明（2026-03-23 起）](https://privacy.claude.com/en/articles/14170919-anthropic-interviewer-sessions-completed-after-march-23-2026)
- Anthropic Institute，[Your thoughts on AI, 2026](https://institute.anthropic.com/your-thoughts-on-ai)
- Ryan & Deci，[Self-Determination Theory (2000)](https://selfdeterminationtheory.org/SDT/documents/2000_RyanDeci_SDT.pdf)（原文引用）
- APPSO/爱范儿，[用了 AI 之后，我变得不幸福了](https://www.huxiu.com/article/4911142.html)（虎嗅转载）
- 站内相关：[《重大任务过半、72% 人类主导》](https://ntlx.github.io/articles/anthropic-independent-research-claude-insights)、[《专家的理由，77% 是 agent 写的》](https://ntlx.github.io/articles/agents-judgment-calls)、[《模型说得像懂你，怎么算证据？》](https://ntlx.github.io/articles/llmentalist-effect-reading)
