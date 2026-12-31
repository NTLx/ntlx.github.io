---
$schema: starlight
title: 49 万份 AI 访谈，先看回答的人站在哪
description: Anthropic 的 49 万份访谈里，答案先随位置分岔：问自己还是别人、要安全还是要接入、谁受益谁受损，以及由谁记录和分类。读下来，它更像一张位置图，而不是一份全球民意。
date: 2026-12-31
category: ai-industry
tags: ["Anthropic", "用户研究", "AI Safety", "AI Access"]
primarySourceUrls: ["https://www.anthropic.com/institute/your-thoughts-on-ai/"]
---

同一项调查里，有两组可以并排放的数字。在谈到 AI 对自己的经济状况有什么影响的人里，76% 说变好了，24% 说变差了；在谈到 AI 对周围的人有什么影响的人里，82% 说变差，18% 说变好。问的还是 AI 的经济影响，只把参照对象从自己换成别人，正负号就调了个头。

这两组数字来自 Anthropic Institute 在 2026 年 12 月 10 日发布的 [Your thoughts on AI](https://www.anthropic.com/institute/your-thoughts-on-ai/)，分析报告题为 [What half a million people want from AI](https://www.anthropic.com/institute/your-thoughts-on-ai/analysis/)。研究在 2026 年 9 月 29 日至 10 月 7 日进行，访谈了 180 个国家的 490,074 人；截至 12 月 10 日，其中 187,098 份访谈经参与者同意公开，作者说这 49 万人的谈话时间加起来超过 14 年。每场访谈约 15 分钟、9 个主问题，由 Anthropic Interviewer 完成——一个用 Claude 主持对话式访谈的工具。

网站首页把发现列成四条：安全还是接入、自己还是别人、想保护什么、想改变什么。读完这四条，我越来越不想把它们当成四个可以分开引用的结论；它们更像同一项调查在几个位置上的切片。我把它当成一张位置图，而不是一份「全球对 AI 的民意清单」：答案先取决于回答的人站在哪。

![文章核心信息图：49 万份 AI 访谈里的位置差——问自己与问别人相反、安全与接入按收入分岔、职业间收益与受损不同、以及 Claude 访谈与分类的方法边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-00-infographic-core-summary.png)

## 问自己还是问别人，答案先分岔

经济影响的数字最直观。报告统计了 22,285 条关于自己经济状况的轶事，和 9,062 条关于周围人的轶事：涉及周围人的轶事里，超过 80% 是负面的；报告说，整体上约四分之三的轶事讲的是 AI 改善了经济结果。换成「AI 让事情变好 / 变坏」的两组轶事，差异更清楚：394,655 条「变好」的轶事里，96% 讲的是自己使用，只有 4% 讲别人或泛泛而谈；338,388 条「变坏」的轶事里，76% 讲自己，24% 讲别人或泛泛而谈——讲坏事时把镜头对准别人或「AI 一般如何」的可能性，是讲好事时的六倍。

![报告 Figure 6：AI 对自身经济影响 76% 变好、24% 变差；对周围人 18% 变好、82% 变差（22,285 条与 9,062 条轶事）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-01-source-self-vs-others.png)

课堂里的角色差异也指向同一个方向。在关于「学生使用 AI」的第一手叙述中，说「有帮助」的比例分别是：学生说自己用 74%，家长说孩子用 62%，学生说同学用 34%，老师说学生用 14%。一位伊拉克的英语老师说得更直白：让学生用 AI 写作，学到的东西很少，这比作弊更值得担心：「学生以为自己进步了，老师看到更好的作业，大家都开心，直到工具被拿走的那天。」（引文转引自报告英文译文，下同。）

![报告 Figure 12：学生自用 74%、家长 62%、同学 34%、老师 14% 说 AI 对学习有帮助](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-02-source-classroom-roles.png)

报告自己给了几种解释：第三人效应（third-person effect），即人们倾向于认为媒体对他人的影响大于对自己，尤其是负面影响；负面新闻比正面新闻更易记；以及研究人群本身可能带来的差异。这些解释在这份数据里没有被区分开。我的保留是：三种不同的问法（经济影响、AI 使用的归属、课堂里的身份）都朝同一个方向偏，这让它不太像某一道题的措辞效果；但原因仍然不能定，可能确实是人一边自己受益、一边看见别人受损，也可能是记忆和样本在推着答案走。

一位日本开发者的回答把这两面放在了一句话里：「我的单价涨了，但周围的初级工程师不见了。」同一项调查里，谈到自己的经济状况时 76% 说 AI 帮了自己，谈到周围的人时 82% 说 AI 害了别人；这两个数字不矛盾，它们回答的不是同一个问题。所以看到「X% 的人说 AI 有害」这类结论时，我想先问一句：说的是谁？

## 安全还是接入，取决于先付不付得起

报告问的是：你希望 Anthropic 做点什么，或者做得不一样？把回答归类后，排在前面的依次是：更安全地开发 AI 32%，让更多人用上 27%，帮助人与社会 20%，改进 Claude 的回答 13%，保持现状 10%，加速并移除限制 7.4%，重新思考公司方向 2.8%。32% 是一个相对多数，不是多数；而且人们可以提不止一项，所以这些百分比加起来超过 100。

![报告 Figure 1：地区对 Anthropic 的首要诉求（更安全开发 vs 改善接入），全体为 32% / 27% / 20% / 13% / 10% / 7.4% / 2.8%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-03-source-what-people-want-anthropic.png)

更有信息量的是分布。更安全是北美、欧洲、东亚和大洋洲的主导答案；在非洲、拉美、中东、中亚、南亚和东南亚，更多人要求通过更低的价格、更多功能或更高额度来扩大接入。国家财富与这两类回答有很强的相关：越富的国家，越多人要求更安全（r = 0.886）；越穷的国家，越多人说 AI 太贵（r = −0.894）。撒哈拉以南非洲的受访者说 AI 太贵的可能性是北美受访者的四倍。高收入国家约 6% 的人明确要求放缓或暂停 AI 开发；安全诉求在 12 个地区都是前三，每个地区至少五分之一的人要求更好的接入。

![报告 Figure 2：人均 GDP 与要求更安全 AI 的比例散点（r = 0.886）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-04-source-safety-vs-gdp.png)

具体的人把这种分布讲得更清楚。一位喀麦隆老师说，月度套餐占工资的四分之一，很难承受。一位德国受访者说生活太贵，已经到了「在食物和 AI 之间做选择」的地步。报告也提到，一些受访者把订阅费和食物、房租放在一起权衡。另一位西班牙受访者说，值得退后一步、慢一点：「我希望我们不要为了照亮世界而把世界点燃。」而一位用 AI 写 98% 代码的创始人说：「我简直不敢相信我会这么说……慢一点。」

速度上的分裂同样按地区排开。东亚有 8.0% 的人希望 AI 加速、2.3% 希望减速；北美是 5.9% 想减速、4.0% 想加速；大洋洲是 6.8% 想减速、3.3% 想加速。日本受访者希望 AI 接手工作或缓解劳动力短缺的可能性约为美国的 2 倍。一位韩国程序员认为大规模失业不可避免，并说国家越快度过这一关，就能越早达到某种基本收入。另一位日本受访者则把放缓的代价说得很具体：如果放缓 AI，科学也会跟着慢下来，本来能被救的生命就救不了了；「那不是概率问题；如果慢下来，就是确定的。」美国还有一位受访者把 AI 用在专家证人的工作上：AI 写的研究简报留下错误脚注，还引用了一个网络论坛，对方律师发现后，这名受访者最终被移出案件。

![报告 Figure 4：各地区想放缓/暂停 vs 想加速 AI 开发的比例（东亚 2.3% 对 8.0%，大洋洲 6.8% 对 3.3% 等）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-05-source-pace-by-region.png)

我的判断是：「安全优先」的框架本身有价格位置。能来参加调查的人都是 Claude 的 Free、Pro、Max 用户，账户至少用了两周；连已经用上 Claude 的人里，仍有人说订阅费占工资四分之一，要在食物和 AI 之间选。接入问题不只是「没触达」，也是「触达之后仍付不起」。同时，报告补了一句：在低收入国家，要求更安全 AI 的人较少，但当他们提出时，最关心的同样是「AI 正在超出人类控制」。安全关切本身是共通的，不同的是排序。东亚的加速偏好和日本的科学论证也提醒我，「慢下来」不是唯一的道德答案，它也是一种有位置的判断。

这些是国家层面的相关，不是因果；报告还承认，问题里举了工作、学校、医疗、政府作例子，可能引导了答案。

## 谁在变好，谁在变差

把经济轶事按起始职业分组，净差（说收益的占比减说损失的占比，单位是百分点）从 +79 排到 −39：贸易、体力、服务类 +79；教育、健康、法律、科学 +61；软件、IT、数据 +5；自雇的软件、IT、数据 −3；艺术、设计、媒体 −14；自雇的艺术、设计、媒体 −39。报告共分析了 10,585 条这类轶事。首页另外概括：艺术、设计、媒体从业者把 AI 描述为损害的可能性是其他领域的两倍；软件工程师正负各半。报告也提醒，职业是从访谈内容推断的，不能保证每个做过这行的人都提到了自己的工作。

![报告 Figure 5：按起始职业的经济影响净差（10,585 条轶事，+79 到 −39 百分点）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-06-source-occupation-gains-losses.png)

按任务看，「平均有用」更站不住。8 个任务类别整体有 76% 的体验是正面的，但代码审查约三分之二是负面，自我反思 90% 是正面，政治与社会议题只有 40% 是正面。报告说，人们的体验比「AI 擅长或不擅长哪一类工作」更参差。

![报告 Figure 7：8 个任务类别的好评率；整体 76%，代码审查约三分之二负面](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-07-source-task-sentiment.png)

对依赖的担心则分布得很广。215,038 人提到过度依赖 AI；其中 62% 见过它发生：30% 只见过发生在自己身上，22% 只见过发生在别人身上，10% 两者都见过；38% 担心会发生。一位日本受访者说，自己以前还会先想一遍再问 AI，最近连想都不想，直接问，感觉像「小学生喊妈妈」。一位美国受访者说，自己曾伸手问 AI 怎么做一件非常基础的体力活，等它回答的 5 秒里，自己就会了。

![报告 Figure 10：215,038 名提到过度依赖的人中，62% 见过（30% 只自己、22% 只别人、10% 两者）、38% 担心](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-08-source-overreliance.png)

报告还和 2025 年 12 月的 81k 研究做了粗略对比，并明确说两次的问题和参与者都变了，不能直接比较。在这个前提下：提到 AI 不可靠的比例从 27% 升到 41%，「失去技能或思考变少」从 16% 升到 29%，错误信息从 14% 降到 9%，「AI 拦截太多」从 12% 降到 8%，存在性风险从 7% 升到 11%。报告也承认，2026 年问担忧问得更直接，所以不能把上升全读成变化。

![报告 Figure A2：2025-12 与 2026-10 各项担忧的访谈占比（不可直接比较）；不可靠 27%→41%、失去技能 16%→29% 等](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-09-source-worries-2025-2026.png)

不想让 AI 改变的东西：工作与岗位 12%、友谊与社交 12%、艺术 10%。地区上，北美和西欧最常答友谊与社交，东亚和东欧答艺术，其他地方答工作。最想让 AI 改变的东西：教育 29%、工作与经济 29%、政府与政治 27%、科学与技术 21%、医疗 21%。西欧最想改变政府与政治，北美、大洋洲、东亚、东南亚最想改变工作与经济，非洲、南亚、拉美、中东、中亚和东欧最期待教育。报告提醒，问题里给了工作、学校、医疗、政府作例子，可能把答案往这些方向引，所以地区差异比总体排名更有信息量。非洲是个好例子：工作既是那里第一想保护的领域，也是第二想改变的领域；报告说这两者不矛盾——想改变的人多半希望工作更轻松或帮人谋生，想保护的人多半不想让 AI 抢走岗位。

![报告 Figure 9：各地最不想让 AI 改变的事；全体为工作与岗位 12%、友谊与社交 12%、艺术 10%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-10-source-protect-by-region.png)

我的判断是：「平均而言 AI 有帮助」会把这些位置差平均掉。净差最低的是自雇的艺术、设计、媒体从业者（−39），并不是所有和艺术沾边的人都一样；软件工程师正负各半，也说明「技术从业者全是赢家」不成立。另一方面，不想被改变的不只是工作，还有友谊和艺术；提到过度依赖的有 215,038 人，且 62% 说亲眼见过。把这些都装进一个「AI 好不好」的总分里，会丢掉它们各自指向的具体问题。

## 这些数字是谁记录、谁分类的

这份报告的方法本身，也是理解数字的一部分。

访谈由 Anthropic Interviewer 完成——一个用 Claude 运行对话式访谈的工具；每场约 15 分钟、9 个主问题，常带依回答而定的追问，所以多数访谈不止九个问题。参与者是 Claude.ai 和 Claude Code 的 Free、Pro、Max 用户，账户至少两周；自愿参加；公开访谈又经过一次自选。

分类是这样来的：研究者让 Claude 从 19,100 份访谈（约占公开数据集的 10%）里把相似答案聚成高层类别，再人工改名和重组；然后由 Claude 给每份访谈打标，每个问题最多选 6 个类别、指定 1 个主类，有子类时再选最多 3 个子类。非英语访谈由 Claude 翻译（部分精选引文由人工翻译）。

数字的精度也有边界。公开子集与全集在 315 个标签上，97% 的标签占比相差不到 2 个百分点；三类问题 × 12 个地区的 36 组对照中，31 组的最常答案一致，5 组不同。报告自己说，他们只能从自己平台的用户里取样，这不是公众的代表样本；他们还提醒，职业与个人情况是从访谈推断的，答案依赖自述。作者用「we believe」说，这可能是规模最大的定性研究；这是他们的说法，不是独立核实的结果。

![报告 Figure A1：315 个标签在全集与公开子集中的占比；97% 的标签差异在 2 个百分点内](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-anthropic-your-thoughts-on-ai-img-11-source-public-vs-full.png)

这份研究是 2025 年 12 月那项 81k 研究的延续。上一项研究有 80,508 人、覆盖 159 个国家和 70 种语言，只公开了高层结果和少量引文；这一次更新了问题、覆盖更多平台，首次让参与者选择是否公开完整访谈。截至 12 月 10 日，公开了 187,098 份，Parquet 版 275 MB，JSONL 版 480 MB。公开是可选的；参与者在公开前会被告知别人可能从内容里认出他们；可以请求移除副本，但删不掉别人已经保存的内容。

再识别的风险不是假想。2026 年的发布公告在「别人能认出我吗」的问答里引用了 arXiv 2602.16800 的研究：那篇论文的 Anthropic Interviewer 实验用的是 2025 年 12 月的 125 名科学家子集，在 33 名可搜索者中正确识别了 9 人（82% 精度），并估计至少能识别 9/125。这项实验不是对 2026 年这 18.7 万份访谈的测试；但它说明，公开访谈的匿名性不能只靠去掉姓名和邮箱。报告在公开前告知、允许请求移除，已经是对这种风险的回应，但「公开即永久」仍是它自己写在问答里的话。

读到这里，我认为更准确的说法是：一个用 Claude 采访 Claude 用户、再由 Claude 分类的 49 万份自述，加上人工修改分类和少量抽检。数字是近似值，不是 ground truth。它的可检查性来自两处：报告把 5 组区域翻转、样本自选、Claude-based analysis 都写了出来；以及它真的把 18.7 万份访谈放了出来。站内前作[《重大任务过半、72% 人类主导》](https://ntlx.github.io/articles/anthropic-independent-research-claude-insights)写过 Anthropic 向外部研究者开放约 25 万条真实 Claude 对话；这次把开放的对象换成了访谈，而且由参与者自己决定是否公开。公开语料大概是这份报告最耐用的贡献：别人可以重算，也可以用不同的分类反驳它。

## 我会怎么读这份报告

我会带走三个问题，下次看到任何「多少人怎么看 AI」的数字时都先用一遍。

- **问的是谁？** 自己、周围的人、同学、学生、某个职业——同一项调查里，参照对象一换，答案就会翻面。谈到自己的经济状况时 76% 说变好、24% 说变差，谈到周围的人时 82% 说变差、18% 说变好；这不是两个互相矛盾的数字，它们是两个不同的问题。
- **谁付得起？** 「安全优先」和「接入优先」的分歧，与收入高度相关；连已经用上 Claude 的人里都有人说月度套餐占工资四分之一。讨论 AI 风险时，先看说话的人站在什么价格位置上。
- **谁记录、谁分类？** 受访者是 Claude 用户，访谈由 Claude 主持，标签由 Claude 打。数字不是不能用；它们更像「Claude 读自述」的结果，精度和可外推性都要按这个来理解。

站内前作[《自认被 AI 弄生疏了某项技能，为什么不觉得自己变差》](https://ntlx.github.io/articles/ai-wellbeing-2000-claude-users)读 Anthropic 另一项 Claude 用户研究时，也碰到类似的错位：自认某项技能变差的人，能力自评没有明显下降，下降的是关系与自我认知。那一篇提醒的是「自评和外部参照不是一回事」；这一篇提醒的是「自评和参照对象不是一回事」。

公开数据集还给了一个可检验的观察点：如果有人用另一套分类重跑这 18.7 万份访谈，自己与他人的不对称还在，它就更可能是真的；如果缩小，至少一部分来自 Claude 的标签。另一个更简单的测试是随机化提问顺序或参照对象：先问别人再问自己，看 76% 对 24%、82% 对 18% 会不会变。在这些测试出现之前，我倾向于把这份报告当成一张可被翻案的公共记录，而不是一张判决书。

18.7 万份公开访谈，背后是超过 14 年的谈话；它们能留下的也许不是 32% 或 76% 这些数字，而是让后来的人有机会重新数一遍。

## 参考资料

- Anthropic Institute，[Your thoughts on AI（总览）](https://www.anthropic.com/institute/your-thoughts-on-ai/)，2026-12-10
- Anthropic Institute，[What half a million people want from AI（分析）](https://www.anthropic.com/institute/your-thoughts-on-ai/analysis/)，2026-12-10
- [报告 PDF 全文](https://www.anthropic.com/institute/your-thoughts-on-ai/analysis/what-half-a-million-people-want-from-ai.pdf)
- [About this study（方法与局限）](https://www.anthropic.com/institute/your-thoughts-on-ai/about/)
- [Download the data（187,098 份公开访谈）](https://www.anthropic.com/institute/your-thoughts-on-ai/download/)
- Anthropic，[What do you want from AI?（发布公告与 FAQ）](https://www.anthropic.com/research/your-thoughts-on-ai)，2026-09-29
- Anthropic，[About Anthropic Interviewer](https://www.anthropic.com/about-anthropic-interviewer)
- Anthropic，[What 81,000 people want from AI](https://www.anthropic.com/features/81k-interviews)，2026-03-18
- Lermen et al.，[Large-scale online deanonymization with LLMs](https://arxiv.org/abs/2602.16800)，USENIX Security 26
- 站内相关：[《自认被 AI 弄生疏了某项技能，为什么不觉得自己变差》](https://ntlx.github.io/articles/ai-wellbeing-2000-claude-users)、[《重大任务过半、72% 人类主导》](https://ntlx.github.io/articles/anthropic-independent-research-claude-insights)
- 说明：文中受访者引文转引自报告网站或 PDF 提供的英文译文（部分为人工翻译）。
