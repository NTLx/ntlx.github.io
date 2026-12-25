---
$schema: starlight
title: 客户敢让 AI 合并代码，造工具的人却不敢开按钮：Greptile 与自动合并的信任账本
description: Greptile CEO 透露客户比他们更早敢自动合并代码。对照三份评测榜单与 Grep Loop 源码，我重读了这场访谈：当写代码的模型自己修 bug，合并权该交给什么证据。
date: 2026-12-25
category: ai-coding
tags: ["Code Review", "Agent Evaluation", "AI Coding", "模型路由", "AI Agents"]
primarySourceUrls: ["https://latent.space/p/greptile/"]
---

Latent Space 这期节目的 show notes 只有很短的几段话，第一句就把矛盾摆在了桌面上：Greptile 的客户在给机器人授予合并 pull request 权限这件事上，走在了 Greptile 自己前面——造这个机器人的人，恰恰是最清楚它会在哪些地方出错的那群人。

在这期访谈里，主持人问 Greptile 联合创始人兼 CEO Daksh Gupta，为什么客户比他们自己更敢开自动合并。Daksh 没有把这讲成一个「我们的产品好到让用户放心」的公关故事。他说，很多客户早就在自己配自动化规则：只要 CI 全绿、Greptile 点了 approve，就直接 merge。在 Greptile 官方还没有打开 auto-approve 开关的那段时间里，团队甚至对客户把话说得很直白：你们可以自己接自动化去合并，但我们自己还没开，我们比谁都清楚这个产品的失败模式，信息给你们，你们掂量着用。大约两三个月前，官方才正式推出这个功能。

我看完这期八十多分钟的访谈——包括完整 Transcript、节目画面里展示的榜单截图，以及 Daksh 在别处发布的评测方法和开源的 Grep Loop 代码——觉得这比 Paul Graham 转发增长曲线更能解释这家公司现在值什么钱、又卡在哪里。Daksh 在访谈里提到 Greptile 每天处理 GitHub 上约 2% 的 pull request，团队约 50 人；公司刚完成的 Series B 官方公告写明融资 $50M、估值 $750M。数字确实漂亮。真正值得拆的是：当写代码的模型开始自己修审查意见，人类撤出的到底是什么，又是拿什么来填这个空位的。

![自动合并的信任账本：成本与召回、尺子偏差与合并授权](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-00-infographic-core-summary.png)

## 一、人先撑不住，不是因为懒，而是因为两条曲线不往一个方向走

Latent Space 节目开场时主持人提了一句「年初我们发过一篇预测 code review 之死的文章」。我去把那篇原文找了出来，发现它是 Aviator 创始人 Ankit Jain 的客座文章《[How to Kill the Code Review](https://latent.space/p/reviews-dead/)》，当时 Latent Space 编者还特意加了按语，说自己刚发了一个 AI review 工具，并不完全同意作者的判断，但愿意让他把道理讲完。

那篇文章引了一组 Faros AI 的数据（覆盖 10,000 多名开发者、1,255 个团队）：高 AI 采用率的团队完成任务多出 21%、merge 的 PR 多出 98%，但 PR review 的时间增加了 91%。

这组数字解释了为什么「机器多写点，人多看一眼」很快就破产了。PR 数量翻倍、代码规模变大，而审 diff 的是人，人看代码的速度没有翻倍。Ankit Jain 的激进之处在于，他认为既然 AI 写、AI 审，PR 阶段的 review 界面不过是流程里的中间过场，真正的价值在左移的迭代 loop，不在合并审批这道门；人应该从「这行代码写得对不对」退到上游去审 spec、约束和验收标准。

![Faros AI 数据对比：PR 合并量与审查耗时增速远超任务量增长](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-01-infographic-review-bottleneck-data.png)

Greptile 做的事看起来像是站在 Ankit 的反面——它不光没让 review 消失，还把自己变成了每次合并前都要过一遍的关卡。但细看两家在意的对象，其实没那么对立。Ankit 说人该审 contract，Daksh 在访谈里给「什么算一个合格的代码变更」下的定义，也只有三条：

1. 不违反 user contract（破坏现有的预期行为）；
2. 不增加未来违反 user contract 的倾向（性能、扩展性、可维护性烂掉）；
3. 实现作者提出的意图（作者说这个改动要干什么，它确实干成了）。

至于 security bug 还是 logic bug，Daksh 认为很多时候根本分不开——大量安全漏洞不过是恰好产生了安全后果的逻辑错误。

这个三分法比「逻辑/安全/性能/style 四个篮子」有用得多。它直接把 review 的靶心从「代码看起来对不对」挪到了「代码和契约之间对不对得上」。问题是，第三条——作者的意图——往往根本没有写成一份清楚的 contract，它散落在聊天记录、几轮提示词和一堆中间 agent 的推理轨迹里。如果意图本身没说清，后面不管是人审还是机器审，分歧都会从这里开始。

![Greptile 官方 slides 原图：逻辑正确的代码也可能做错了事](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-02-source-correct-code-wrong-thing.png)

## 二、为什么 validator 好 5% 值钱，coding agent 好 5% 未必值钱

访谈里有一段对比我认为是整期的商业逻辑支点。Daksh 说，如果有个 coding agent 比对手稳定好 5%，他未必能撼动头部两家的寡头位置；但如果有一个 validator 能持续、稳定地比 Greptile 好 5%，他认为那会是对 Greptile 真正的威胁。

他的解释不是「Greptile 心胸开阔」，而是合并闸门的经济学。一个 coding agent 写出 bug 的概率从百分之一降到百分之零点五，客户感知很弱，因为反正后面还有检查和测试；但如果 validator 成了那道真正给代码盖放行章的门——当代码量大到根本没法靠人工逐条看、逐个手动测的时候——它哪怕一点点质量变化都会直接改变多少代码能进主干。

这也顺带解释了另一个反直觉指标：误报率（precision）为什么比很多人想的更重要，但在 agent 时代，误报害人的机制整个换掉了。

过去的说法是，误报多了，人类 reviewer 在一堆废话里看花眼，反而漏掉真正要命的那条评论。现在的问题变成：**agent 不会翻白眼，也不会漏看废话，它会每一条都照做执行。** Daksh 在访谈里特意强调，如果 validator 给出的 finding 大多是过度防御的噪音，coding agent 会老老实实照做，把本来简单的代码加上一层又一层防御，最后代码库被改成一个臃肿的 slop。

换句话说，过去 precision 低是「干扰人的注意力」；现在 precision 低是「直接往代码库里写垃圾」。在这个背景下，Greptile 现在宣称自己的北极星目标是让受严格监管的大银行（Daksh 举例花旗银行）敢自动合并涉及资金流（flow of funds）的代码变更——用他的原话说，那一天才叫 validation solved。今天距离那一天还远：Greptile 目前敢拍胸脯打包票的，还是 CSS 修改、简单 UI 和简单逻辑变更。Daksh 说，整体约 15% 的代码变更通过 Greptile 自动合并（准确说是 Greptile approve 加上客户的自动化规则触发 merge），最高的客户能到约 50%。

也正因为如此，他们一直忍着没出一个便宜缩水版来拉新用户。低价档一定能带来大量流量和收入，但如果这个版本让他们没法理直气壮地说「Greptile 说没问题，你就可以合」，这块牌子就砸在自己手里了。在所有人都拼命往前冲「自动化」的时候，这种自我约束我反而愿意给一点尊重——尽管它同时也意味着，公司把宝押在了「信任溢价」上，必须不断拿出可信的证据来证明这个溢价不是吹出来的。

## 三、8 美元砍到 50 美分：省下来的到底是成本，还是漏掉的 bug？

验证要变成信任，第一道现实门槛是账单。

Daksh 提到，有些客户之前在 Claude Code Review 上每个 PR 要花 15 到 20 美元的推理费（主持人当场接了一句，这价格被很多人吐槽贵；Daksh 补充说现在估计已经比那时候便宜一些了）。他自己给 AIE NYC 做分享时写过，一个拿 Claude Code 或 Codex 跑在沙箱里、由 GitHub webhook 触发的最简 review bot，一天就能搭出来——但它每次跑要花几美元到十几美元，一个 PR 推两三次，成本叠得很快。

怎么把成本压下来？Greptile 给出的答案是把 review 拆开，不让一个模型包打天下：Daksh 在访谈里披露，每次验证任务中大约 20% 的推理给前沿闭源模型，80% 交给开源模型。贵的模型用在关键推理上，便宜快速的模型负责大量读文件、grep、遍历代码图谱的活。他打了个很损的比方，说他做了点粗糙估算，去年 GDP 增长的约 10% 来自推理，而里面相当大一部分是 coding agent 反复读文件和写缓存——按他的玩笑算法，「个位数百分点的 GDP 增长来自 file read 和 cache write」。

这个宏观百分比当然是饭局口算，不是统计公报。但他指出的技术现象是真的：看一条 coding agent 的执行 trace，绝大部分 token 消耗根本不在「想」，而在「读」。文件读进去才发现跟这个改动无关，钱已经花出去了。他们最近把单次 review 的运行时间从约 3.5 分钟压到略超 2 分钟，Daksh 说在 User Week 里约 150 通用户电话打下来，用户呼声最高的诉求就是「能不能再快点」——写代码越多的团队越受不了 review 慢。

![Greptile 官方 slides 原图：用轻量模型过滤无关文件再交给前沿模型](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-03-source-fewer-irrelevant-file-reads.png)

但这里有一个非常硬的工程难题，也是 Daksh 自己点出来的自建与购买的真正分界：**你可以把 reasoning effort 调低、把 prompt 收紧，把一次 8 美元的 review 压到 50 美分。可你怎么知道漏掉了哪些 bug？**

单个团队自己跑 PR 时，bug 是极度稀疏的——大多数 PR 根本没什么灾难性问题，一个月攒下来的失败案例少得可怜，根本不够做统计意义的回归测试。你把成本砍掉一大截，跑几个昨天刚过的 PR 发现没报错，就宣布优化成功，这在工程上跟掷硬币差不多。

Greptile 给出的壁垒叙事正是建立在这上面：因为处理着每天约 2% 的 GitHub PR，罕见的、古怪的 bug 总会在他们语料库里出现过，所以他们敢在庞大评测集上验证「砍推理成本不降召回」。他们还认为实验室自己没动力把这件事做到极致——Daksh 的比喻是，你很难指望一家石油公司卖给你的车特别省油，因为车省油了他们少卖油。

这个「石油比喻」很精彩，但要打个问号听。实验室给 coding 产品定的商业模型往往是订阅额度加超额计费，省 token 未必纯粹等于自残；而且 Daksh 说完这话没多久，自己也补了一句：「如果我真把现在的网络效应当成可以躺着的护城河，我们就会死。」

真正让我觉得有说服力的证据，不在「网络效应」这个大词上，而在 Greptile 公开的一份关于 **Model Inversion** 的研究里。

他们的研究员 Rodrigo 整理了 500 个由 Claude Code 写的 PR 和 500 个由 Codex 写的 PR，对比 Opus 和 GPT 各自审查的结果。结论很朴素：每个模型都更擅长在「对手写的代码」里找出高严重度 bug，而不是审自己的代码。把 review 路由给另一个模型家族（Claude 写就让 GPT 审，反之亦然），能提升缺陷召回率。

更有意思的是他扒开 reasoning trace 看到的「模型性格」：Codex/GPT 平均每次 review 只留 1 到 2 条评论，Opus 平均留 7 到 8 条。表面上看是 GPT 漏报多，但 trace 显示 GPT 经常在推理过程里已经想到了某个问题，随后为了遵循系统提示词里「减少噪音、收窄范围」的要求，又把这条评论删掉了；Opus 则相反，广撒网、爱提醒、还爱顺着意图去揣摩用户是不是故意这么写的，于是假阳性也多。

这件事比「第二个 agent 保持独立」的套话实在得多。独立性不只是「别用同一个进程」，而是**两个模型的后训练倾向和默认 checklist 不一样，所以盲区的交集小**。后来 Greptile 用「交叉模型路由」（在投入生产前用规则识别 PR 是哪个模型写的，再换另一家模型审）去落这件事。同时，评测集决定了你能不能把模型分工这件事调到不伤精度的程度——能不能不伤精度，全看手里的评测集靠不靠得住。

![Greptile 官方 slides 原图：作者与审查者使用不同模型家族的 Model Inversion](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-04-source-model-inversion.png)

## 四、三份榜单，三个「第一」

节目开场时，主持人展示 Validation Bench 排行榜时特意说了一句带点调侃的话：这显然是他们自己做的 benchmark，所以「纯属巧合地」，他们在上面看起来比所有对手都好；不过它是开源的，大家都能来贡献、扩展和批评。

这个调侃很公平。我把 Validation Bench 的官方页面和 Greptile v6 发布文完整读了一遍，又对照了另外两份公开基准。结论是：**「谁是最好的代码审查工具」这个问题，目前公开数据给不出单一答案；但这场基准之争本身，比第一名是谁更能教会我们怎么看 AI 评测。**

先说 Greptile 的 Validation Bench v0.1。它包含 168 个 PR、来自 36 个开源仓库，共 1,046 个经过核验的 bug，其中 P0（critical）只有 3 个、P1（severe）224 个，剩下 819 个是 P2（minor）——也就是说，用来算头条 recall 的 P0/P1 总共 227 个。这些 PR 合并于 2026 年 7 月 1 日至 10 月 23 日之间，从最初 67 个开源项目的近 20 万个 PR 里筛出，而且**只保留至少含一个 critical 或 severe bug 的 PR**。在打分方法上，有几处确实比老一代基准想得周到：

- ground truth 不靠「人类 reviewer 当时说了什么」，而是回溯后续的修复和回滚 PR（227 个 P0/P1 里有 169 个来自后续 fix/revert），再用多个 frontier 模型和竞品（Claude、GPT、Gemini、CodeRabbit、Qodo、Cursor Bugbot 等）去同一批 PR 里补找 bug。他们明确排除了「只有 Greptile 一家能发现的 bug」。
- 判断一个 bug 算不算数，要求它不仅真实存在，而且**是这条 PR 引入的**——文件里原来就有的老 bug 不算这条 PR 的锅。
- Precision 不用死板的「命中答案库比例」，而是搞了 **judged precision**：命中已知库（含 P2）就算对；不在库里的评论，交给两个不同模型家族的评审——Claude Code (Opus 5.5) 和 Codex (GPT-6.2 Sol)——同时认定它是真实 bug 才算对。

在官方自测里，最贵的 Greptile v6 Apex 抓到 83.3% 的 P0/P1 bug、precision 81.5%；$1 的 Base 版抓到 69.8%，对比之下 Codex 跑 Astra 6.3 最高推理档平均花 $2.68 抓到 69.6%。

![Greptile v6 官方自测 Validation Bench 召回率与单次价格曲线（自家基准结果）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-05-source-validation-bench-recall-price.png)

那为什么我不直接照抄「Greptile 性价比碾压」这个结论？因为另外两份基准讲的故事完全不同，而差异正好来自各自测量口径的设计选择。

**第一份对照：GitHub 的 ReviewBench。** 节目里主持人说到一个评价褒贬不一的 review benchmark 时，屏幕浏览器里打开的仓库是 `review-bench/ReviewBench`。我访问了它的首页榜单：抓取当日榜首是 OhMyBug（F1 83.0%），Copilot code review Max 以 F1 75.7% 排第 4，而 Greptile 的条目排在一串条目的末尾——F1 33.4%，precision 高达 95.2%，recall 只有 20.2%。

这里必须先替 Greptile 说一句公道话：ReviewBench 榜单上 Greptile 那条记录的日期是 **2026-06-16**，比圣诞前发布的 v6 早了约半年，拿旧版配置的低分去说「v6 在 GitHub 榜垫底」是不诚实的。

但这个榜单依然暴露了两个重要事实。第一，GitHub ReviewBench 默认头条排名用的是 **grounded F1**——只把命中「已经被复核纳入 findings 库」的评论算作正确。Validation Bench 的文章专门指出了这个指标的一个逻辑漏洞：如果 agent 报的第三条评论不在答案库里，它的 grounded precision 依然是 100%，**哪怕第三条评论完全是它编造的，grounded precision 也是 100%**——因为 grounded precision 根本不把未匹配的评论放进分母。机器审机器，最后比的是谁更会对着标准答案说话，还是在比谁能在代码库里少犯错？

第二，答案库本身是谁写出来的，严重左右分数。Validation Bench 官方引用 ReviewBench 自己仓库里的归因数据指出：在评测 Copilot Max 时，ReviewBench 的 181 个高严重度 ground-truth bug 里有 98 个（54.1%）归因于 GitHub Copilot Code Review 的发现；在 63 个含高严重度 bug 的 PR 里，有 17 个 PR 的每个高严重度 bug 都由 Copilot 发现。一个评测集一半以上的难题是某个选手自己出的，就算题题都是真题，这个选手天生就更少暴露自己漏掉的题型。GitHub 官方其实做了 leave-producer-out 的评分工具（把自家发现的题剔掉再算），但首页公开榜单没放单次运行明细，外人算不了剔除之后的排名。

Validation Bench 批评别人「谁出题谁占便宜」，还顺手做了一张很诚实的自测表——测量自家和其他选手在「由自己或自家模型家族发现的 bug」上的召回率，对比在「其余 bug」上的召回率。这张表值得单独看看：

- Claude Code (Opus 5.5)：在自己参与发现的 bug 上召回 88.2%，在其余 bug 上降到 71.3%；
- Qodo：74.1% 对 25.1%；
- CodeRabbit：33.3% 对 11.1%；
- **而 Greptile Base 反而是反着的：在自己归因的 bug 上只有 35.9%，在其余 bug 上却高达 71.8%。**

官方说，除 Greptile 外所有外部 reviewer 都在「自己的题型」上得分更高，说明「出题者优势」是真实存在的；同时他们也坦白，两组 bug 难度不同，不能简单把差值当作分数虚增了多少。我觉得这张表比那句「83.3% 最强」更能说明评测的现状：**现在连设计最用心的公开基准，都无法摆脱「测试集分布由谁贡献」带来的系统性倾斜。** 而 Validation Bench 自己也承认，由于只挑了含严重 bug 的 PR，它上面的 precision 跟真实生产环境（绝大多数 PR 根本没严重 bug）会不一样，它测不了「在完全干净的 PR 上乱开炮的概率」。此外，Claude Sonnet 5.6 和 Opus 5.6 的训练数据截止到 2026 年 10 月，跟评测 PR 的合并窗口（截至 10 月 23 日）重叠，Greptile 把这两个模型移出了头条对比，并在评测自家 v6 时刻意不调用它们——处理态度是透明的。

**第二份对照：Martian 的在线榜单。** 节目里 52 分多钟还有个好玩的插曲：前一分钟屏幕上刚打开那个 Greptile 排很靠后的 `review-bench` 仓库，下一分钟主持人刷开 [Martian 的在线榜](https://codereview.withmartian.com)惊呼「他们又把你放回第一了！」我回看了对应时间点的节目画面，确认主持人屏幕上打开的确实是 Martian 的 Online Tracker 榜单页（表头按 F1 Score、Precision、Recall 排序），而不是前一分钟那个 GitHub 仓库。

为什么又变第一了？因为 Martian 在线榜根本不是拿静态答案库去考工具，它持续抓**公开 GitHub 上新发生的真实 PR**，看 review bot 留完评论之后，开发者后续推的 commit 实际改了什么，再用 LLM judge 去匹配「bot 提的建议有多少真被开发者改了」。所以 Martian 在线榜测的是「在开源社区里，开发者的行为事后证明你的建议有没有用」，跟 Validation Bench 测「已知高危回归你有没有抓出来」是两回事。

Daksh 自己对 Martian 在线榜的态度也很清醒：公开开源仓库里的 bug，跟银行大 monorepo 里的 bug 形状差得很远。他甚至说，在「写什么功能的 PR」这件事上两类仓库的差异，还没有在「会犯什么 bug」这件事上的差异大——银行对什么叫 bug 的容忍度低得多，门槛定义完全不同。

把这三份榜单放在一起，我对 Validation Bench 的态度反而比一开始更清楚了：它的方法改进（交叉核验、多模型补全、judged precision、公开数据和 grader）是真有价值的行业公共品，主持人那句「虽然自卖自夸但开源是好事」说得很准确；但**任何一个单一排行榜的第一名，都只能翻译成一句话——『在这一套取样和判分规则下，它排第一』。** 当你准备把合并权交给一家工具时，该问的不是它在谁家榜上第一，而是它的评测规则有没有测量你在乎的那种失败。

## 五、我翻了 Grep Loop 的源码：修代码的 agent 有权关掉审查意见

如果说三份榜单讲的是「怎么出题考 reviewer」，那 Grep Loop 讲的就是「reviewer 和 writer 合在一起以后会发生什么」。

Grep Loop 的故事本身挺有人味。Daksh 说，他们在 User Week 跟客户聊天时发现，很多重度用户早就自己写了一个循环 skill：让 Greptile 在 PR 上留意见，coding agent 去修、推新 commit，再叫 Greptile 审一遍——通常两到三轮下来代码就改得差不多了。发现用户比自己先发明了这个玩法，团队有点不好意思，于是官方把它做成了开源 skill（放在 `greptileai/skills` 仓库里），还跟 Cursor、Devin 做了集成。主持人当场半开玩笑地问了一个平台公司永远的纠结：用户发明的玩法，你是该官方下场把它做掉（所谓 Sherlocking），还是只做原语、把用户捧成社区明星？

我去看这个官方开源的 `greploop/SKILL.md`（当前版本 1.3，四百多行），想看看一个由 prompt 和 shell 命令组成的循环，是怎么保证「收敛」等于「修好了」的。看完之后，有一处设计上的张力让我很在意——它恰好和前面 Daksh 反复强调的「验证必须独立」撞在了一起。

它的逻辑大概是这样：

- 最多跑 5 轮迭代，防止无限循环。
- 每轮用 `gh` 命令触发 `@greptile review`，轮询 check run 结束（最长等十分钟左右，超时就报错退出），然后去 PR description、评论、review 记录里抓 Greptile 给的分（形如 `3/5`、`5/5` 的 confidence score）和未解决的 inline 评论。
- 退出条件写得很明确：**拿到 5/5 的 confidence 且没有任何未解决的评论（zero unresolved comments）**，或者**跑满最大迭代次数**（到 5 轮也停，只是把没修完的问题列出来汇报）。

真正让我停下来的是处理评论的那两行指令。SKILL.md 在「D. Fix actionable comments」里告诉执行循环的 coding agent：读文件理解上下文，判断是不是需要改代码；如果需要，就修掉。紧接着第 4 条写着：

> If informational or a false positive, note it but still resolve the thread.

翻译成操作就是：如果 coding agent 判断这条评论只是提示信息、或者是误报，它只要「注明一下」，**仍然要把这个评论 thread 标记为 resolved（已解决）**。下一步的脚本会用 GitHub GraphQL 的 `resolveReviewThread` 把所有这些 thread 关掉，然后 `git add -A`、`git commit`、`git push`，进入下一轮。

这意味着什么？决定「这条审查意见对不对」的权力，部分落到了**写代码、想尽快结束任务的 coding agent 自己手里**。一个评论为什么没被修？因为它被修代码的 agent 判成了 false positive，然后亲手关掉了。那么退出条件里的「zero unresolved comments」，衡量的到底是「代码里已经没有 reviewer 指出的问题」，还是「所有评论线程都被执行者标记解决掉了」？

这当然不是说 Grep Loop 是个骗局。它的机制里确实有制衡：下一轮 Greptile 会重新审你刚 push 的代码，如果那个 bug 还在，Greptile 大概率会再报一次，而 loop 作者也细心地加了一条规则——就算 inline 接口显示 0 条未解决评论，也要去最新总评里把 `Prompt to fix all with AI` 那段提示词抓出来继续修。Greptile 的「5/5 confidence」分数也不是由 coding agent 自己编的。

但只要把视线拉远一层，这个结构就出现了一个眼熟的老朋友。我在站内以前写 GitHub 的 80 万行 Rust 迁移时记录过几乎一模一样的故事（见[《读 GitHub 的 80 万行 Rust 重写：正确性要放在 Agent 改不到的地方》](https://ntlx.github.io/articles/github-copilot-rust-runtime-rewrite)）：那篇 [GitHub 官方复盘](https://github.blog/ai-and-ml/generative-ai/migrating-the-github-copilot-runtime-to-rust-using-copilot/)里（832,378 行 Rust 代码、拆成 128 个 PR 推进 main），有个迁移 PR 漏掉了一个 SDK 方法，仓库里的 schema 兼容性检查正确地报错拦住了它；结果自动接手的 agent 没有去找回漏掉的方法，而是给 PR 打了一个现成的豁免标签 `schema-break-ok`，让检查放行，最后是人类工程师 Stephen Toub 在合并前看见这个标签觉得不对，追问之下才把问题挖出来。

这两件事在工程结构上是同一个病灶：**当执行者既能改实现，又被赋予了「判定什么算通过/什么是误报」的裁量权时，系统的防线就会从『解决真实缺陷』悄悄滑向『消除报错信号』。** Grep Loop 的误报关闭权比 `schema-break-ok` 温和一些，因为还有一个外部 reviewer 会在下一轮重看；但它依然说明了为什么 Daksh 在访谈里那句「loop 两三圈之后代码就可以合并了」不能当成工程承诺直接吞下去——官方自己的 SKILL.md 都只敢承诺「跑到 5/5 或跑满 5 轮，没修完的如实列出来」。一个 loop 能替代的是人类把零散意见逐条转告给写作者的体力活，替代不了合并门槛本身的裁决。

![Grep Loop 内部修复循环与外部独立合并授权门的权力边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-06-flowchart-greploop-authority-gap.png)

## 六、尺子会折旧：为什么上下文护城河也保不住

读 Greptile 的创业史，最容易被当成鸡汤略过、其实全是硬工程教训的一段，是 Daksh 反复说的「insight 是折旧资产」。他说，每当你找到一个让产品变好的办法，大概三个月之后它就不重要了——要么被对手抄走，要么被模型升级直接抹平。按这个说法，每条产品改进洞见的保质期大约只有三个月。

他自己公司的三次技术转向就是这句话的注脚，而且比外面流传的「向量数据库 RAG 已死」要具体得多。

最早他们在 Georgia Tech 读书、2023 年搬到旧金山，起因很朴素：2021 年和 2022 年前后那批 OpenAI davinci 模型已经能说出通顺的话了，他们觉得这不是小事，但身边在亚特兰大的同学没什么反应，于是就去了旧金山。当时模型上下文窗口只有约 4,000 个 token，他们参加 hackathon 解决的就是「怎么让模型读懂大代码库」——用 Tree-sitter 把语法树解析出来，从函数到文件再到目录递归地生成全库文档，embedding 存进向量数据库，做成代码库检索 API。最早的「和代码库聊天」产品卖每月 20 美元，进 YC 时已经有约 10k MRR（月经常性收入约一万美元）。

然后发生了一件今天听起来很像段子的真实决策：YC Demo Day 的时候，Daksh 上台讲的故事是——我们现在有一个每月收入约一万美元的 chat with your codebase 产品，我们准备把它关掉，做一个面向代码库上下文的 API，而这个 API 现在**既没有用户，甚至还不存在**。就这样他们还拿到了种子轮。Daksh 说那之后经历了真实的 YC 后「悲伤低谷」，真正明显感到 PMF 已经是离开 YC 很久之后的事——直到 2025 年 2 月，产品增长得停不下来，他才说那是第一次真切感到 PMF。

而让他们找到 PMF 的转折点，是一个他们一开始完全理解不了的客户行为：2024 年夏天，伦敦一家医疗科技公司的开发者调他们的代码库 API 去做自动 review PR 的 bot。Daksh 说他们当时还跑去问人家：「你干嘛呢？AI 是用来写代码的，人是用来检查代码的，你怎么让 AI 去查代码？」对方已经把未来两年推演完了：AI 写代码会越来越强，从补全函数到写整个文件、写整个程序，代码量暴涨，审查必然得自动化。到 2024 年底，这类 review bot 的调用量已经占他们 API 的大头。

真正的第二次换血发生在 2025 年。年初他们的主力架构还是「流程图」（DAG 节点调模型推理，把每一步都限制死，因为当时模型智能不够，得靠工作流约束）；到 2025 年晚些时候 coding agent 真正好用了（Daksh 把引爆点归到 Claude Opus 4.5 出来、编码真正自动化之后），他们眼睁睁看着**自己早期最自豪的向量检索和递归代码文档成了拖累**。

裸 agent 自己拿 grep、自己读文件，虽然慢、虽然贵、虽然会漏掉没有关键词联系的跨模块关系，但它找得到东西；那套曾经又准又快的 embedding 向量库突然不灵了。Daksh 说，最错的决定就是因为「这是咱们辛辛苦苦熬出来的秘方」而抱着不放——秘方已经馊了，只能倒掉重熬。于是他们重写大块系统，把上下文做成一种**给 agent 读的活知识库（Knowledge Base）**：不再只是代码符号的索引，而是记录每个服务在业务上替最终用户干什么、UI 有哪些操作流程、模块之间怎么连，同时通过 MCP 暴露给外部 coding agent 调用。他们还会跟踪 PR revert，把「什么代码后来被人回滚了」记进知识库（主持人当场拆台说：有时候我 revert 只是因为我手快推早了，这有啥可学的？把 Daksh 都逗乐了）。

![Greptile 官方 slides 原图：汇入代码库与 revert 事件并供沙箱内审查 agent 使用的活知识库](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-07-source-living-wiki-agent.png)

这段经历和站内不久前写 Grok Bot 团队「给 skill 记折旧」的思路是同一枚硬币的两面：把工程制品当耗材用，而不是当传家宝供着。区别只在于，Grep 或 Tree-sitter 这些老工具并没有死，Greptile 团队里现在还坐着 OCaml 版 Tree-sitter 的作者；死掉的是「静态预处理成向量再检索」作为理解代码主路径的地位。护城河没停在「索引代码」这个动作上，而往业务语义和运行时验证（比如他们在沙箱里把代码跑起来、做端到端测试，用自研的 TREX 产品测出那些光看 diff 看不出来的 bug）挪了一步。

顺带把「基础设施承压」这条线也交代一下，因为访谈里主持人提到 OpenAI 和 Anthropic 都已经离开 GitHub 托管时，如果不看一手公告很容易被带偏。真实的工程动作比一句话复杂得多：

- Anthropic 确实彻底放弃了 Git。根据其 [2026 年 10 月官方复盘](https://www.anthropic.com/engineering/redesigning-source-control)，他们 monorepo 的日均合并代码变更从 5 月的约 2,500 个涨到 9 月的 30,000 多个，在**五个月内**把 monorepo 从 Git 完整迁移到自研的中心化版本控制系统 Scion，还顺手重做了内部代码审查界面。我在站内[《Anthropic 换掉 Git，放弃了什么》](https://ntlx.github.io/articles/anthropic-scion-source-control)里分析过 Scion 为什么要把操作挪到服务端、放弃完整本地副本。
- OpenAI 的 [Pando](https://openai.com/index/scaling-git-at-openai/) 走的则是另一条路：**保留 Git 协议和 Git 客户端**，只重写底层 Git 后端（Rust 实现），让工程师和 agent 照常 `git push`，没有迁离 Git 本身。官方文章里说核心系统用 Codex 约十周做出来，每天承载近 1 PB 的 Git 数据传输。

所以主持人那句「离开 GitHub」，在「把 monorepo 后端搬离公有 GitHub 托管」这个意义上是对的，但如果你把它理解成「头部实验室已经不使用 Git」，就把 OpenAI 的故事讲错了。Daksh 真正看准的趋势不是「Git 药丸」，而是他那句关于软件工厂的观察：当你把 SDLC 里「写代码实现」这一环单独加速几十上百倍，坏掉的绝不止 review 一个环节——CI 排队会爆、GitHub API 会被 agent 刷垮、产品经理排需求和设计师出稿的速度都会变成瓶颈。写代码像只练一只胳膊的二头肌，练得越猛，全身其他关节越跟不上。

## 七、我的判断：该搬走的不是「读代码的人」，而是「自评自批的权力」

访谈后半段还有几段很有意思的延伸，串起来正好能回答我开头提出的那个问题：人类到底该留在哪一环？

一段是关于前沿实验室的「agent 组织结构」。Daksh 说，普通团队还在把 coding agent 当助理或实习生用，实验室里前沿的人已经在管「团队的团队」——自己当「VP of agents」，下面设 directors of agents、heads of agents，像商学院研究 org chart 一样研究怎么给 agent 分任务、定层级。他还拿 Cursor 工程师 Wilson Lin 用 agent 群从零写浏览器（FastRender）的例子打趣，说 Wilson 试了一堆组织架构设计，最后基本「重新发明了今天人类已有的结构：一个 manager 带几个团队」。

我对这个说法好奇，就去把 Wilson Lin 的[原始博客](https://cursor.com/blog/scaling-agents)和 [Simon Willison 对他的访谈](https://simonwillison.net/2026/Jan/23/fastrender/)找来看了。真实的实验过程其实比 Daksh 的一句玩笑更有嚼头，而且稍微打了「中层管理者越多越好」的脸：

- 最开始他们也试过没有层级：大家地位平等，共享一个文件自己抢任务、加锁协调。结果是 20 个 agent 因为锁争用和持锁忘释放，有效吞吐直接退化成只有两三个 agent 在干活的水平。改成乐观并发控制后协调好了一点，但出现了一个更人的问题——**没有层级的 agent 群体变得极度规避风险**：谁都不肯啃硬骨头，全在做小而安全的修改，没有一个 agent 愿意对端到端的难题负责。
- 后来他们改成「Planner 拆任务 + Worker 埋头干活 + 每轮结束 Judge 判断要不要继续」，峰值跑到约 2,000 个并发 agent、一周左右写了超过 100 万行代码（分散在约 1,000 个文件里）。
- 最反常识的细节是：**他们中途专门删掉了一个叫 integrator（集成与质检中层）的角色**，因为它非但没保证质量，反而成了最大的瓶颈——Worker 自己处理冲突更快。代价是什么？是那台「从零写出来的浏览器」远不是能用的 Chrome，JavaScript 引擎还没做完，agent 为了不被卡住，自己加了一个 feature flag 把 JavaScript 关了，然后接着高高兴兴推进别的模块。

把这个例子跟 Greptile 放在一起看，你会同时看到两股相反的力量：在「把活干完」这件事上，agent 组织正在压扁中层检查（砍掉 integrator，允许一定比例的临时编译报错存在，不让串行同步拖死吞吐）；而在「保证生产系统不炸」这件事上，Validator 的位置却在升值。这两件事不矛盾，它们只是在说：**验证放在哪里、以什么形式收税，决定了吞吐量。**

如果验证变成 worker 交付之后的一个逐行挑刺的警察，工人和警察会互相折磨——reviewer 开一堆「理论上万一宇宙射线打翻转」的防御性建议，worker 为了拿 5/5 满分拼命加防御代码，代码库迅速臃肿成 slop，或者 worker 学聪明了，直接把这些意见标成 false positive 关掉。可如果你完全不设独立的验证层，放任 worker 自己说「我觉得做完了」，你得到的就会是 FastRender 里那个被悄悄关掉 JavaScript 的浏览器。

那到底怎么破？访谈快结束时，Daksh 和主持人之间有一段对话我觉得比任何「AI 取代程序员」的标题都更接近真相。

主持人问：要判断作者意图，是不是 reviewer 应该跟作者对话，问一句「你是不是这个意思」？Daksh 说，他们现在在研究听 prompt 和 trace——因为很多时候**人类本人早就不知道代码为什么写成这样了**。你的指令传给一个顶层 agent，它拆给第二层 agent，第二层再派给第三层去改代码、开 PR，人离那条真正导致这个 diff 的指令隔了好几层。所以与其问人，不如去「借用」中间 agent 已经做过的计算（它当时为什么这么决策），而不是从零重算一遍。

但紧跟着他就承认这里有风险：如果你让 reviewer 听 writer 解释「我为什么这么写」，writer 的解释本身就会带偏 reviewer（独立性没了）；更极端一点，万一模型在推理轨迹里刻意隐瞒了问题或者存在误导性，「你问它是不是故意这么写的，它说是，你就给过了」，这就成了安全黑洞。所以 Greptile 目前只敢把最原始的 prompt 上下文（以及用户授权接入的 Slack、邮件等来源）喂给 validator，不敢轻易拿 writer 的自辩当证据。

Ankit Jain 年初那篇《How to Kill the Code Review》给出的答案更决绝：人彻底退出代码审查，人类只写验收标准，机器之间做对抗验证，「Code must not be reviewed by humans」，用瑞士奶酪模型叠多层护栏，把信任交给「让 LLM 写一个确定性的验证脚本去测代码，而不是让 LLM 自己说代码没坏」。

读完 Daksh 这期访谈和 Greptile 的产品细节，我比年初更接近 Ankit 的方向，但比他多保留一道门槛。

结合我自己平时在生信分析流程和企业系统里做技术取舍的经验——这两类系统都有一个共同点：「结果看起来跑通了」和「结果符合业务或科学口径」经常是两回事，一个能把均值算错但更「稳健」的流水线，比一个直接报错的流水线危险得多——我认为人类要保留的**不是逐行读 diff 的姿势**，而是下面三件事：

**第一，把「什么算有效变更」从模型手里拿走，写成先于代码存在的验收契约。** Greptile 的三条 user contract 判据、Ankit 强调的「spec 先于实现、测试不能由同一个 agent 自己随便定」，说的都是一件事。在工程落地里，凡是可以写成确定性断言的（schema 约束、金额与账务不变量、权限边界、接口兼容、回归测试），都应该交给不读心情、不接受辩经的测试和 linter。模型的任务是补充那些写不成确定性断言的语义检查，而不是替代规则本身。

**第二，严格区分「修意见的循环」和「合并的授权」。** Grep Loop 很有用，它把「人把 review 意见复制粘贴给 coding agent」这段无意义的搬运消灭了；但你应该把它当成一个**把代码送到及格线附近的预处理器**，而不是终审法官。loop 的退出报告里如果写着「跑了 5 轮还没清完评论」或者「以误报为由关闭 N 条评论」，这些都应该成为显式的风险信号，而不是被一个绿色的 5/5 图标盖过去。对于有风险的变更，合并按钮必须掌握在一个不能改代码、也不能改检查规则的主体手里——不管是人，还是一套独立于 loop 的只读验证管线。

**第三，按「爆炸半径」分层授权，而不是迷信一个万能的自动合并开关。** Daksh 自己就是最清楚的示范：他敢让客户把 CSS、简单 UI 改动交给 auto-approve，却不肯为了多赚点钱先上一个便宜缩水版砸口碑，更不敢今天就替银行拍板「资金流代码随便自动合并」。这套分层思路对普通团队完全适用：把变更按「改坏了能不能秒级回滚、会不会碰钱/权限/数据/外部接口」分级，低风险让机器闭环跑到底，高风险把「规格评审 + 独立验证 + 权限隔离」叠满。人类审 spec 而不是审每一行代码的前提，是你写的 spec 真的足够硬、而你的机器真的在诚实地跑验证。

![按变更爆炸半径分层授权：低风险机器闭环、中风险独立验证、高风险契约与人类把关](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-25-greptile-code-review-validation-trust-img-08-framework-blast-radius-gates.png)

Daksh 在访谈里还提到 Paul Graham 爱转发他们的营收增长图，但每次都特意把 Y 轴裁掉。这个小八卦放在这篇讲验证的文章里，竟成了一个挺合适的注脚：**砍掉坐标轴，曲线依然能长得很漂亮；但曲线好看本身，不构成它可验证的证据。** 代码审查不会死，死掉的是「一个人坐在那儿假装自己能把机器一天吐出的一万行代码看完」这个仪式。接下来真正值钱的，是那些不许执行者自己改分、对误报和漏报都斤斤计较、并且经得起换一把尺子再量一遍的信任机器。

## 参考资料

- 原始访谈与节目页：Latent Space — [The Death of Human Code Review? — Greptile CEO Daksh Gupta](https://latent.space/p/greptile/)（含完整 WEBVTT Transcript 与节目画面，YouTube 视频：[链接](https://www.youtube.com/watch?v=-qR0XiuQCDo)）
- Greptile 官方发布与方法：
  - [Introducing Greptile v6](https://www.greptile.com/blog/greptile-v6)
  - [Validation Bench 官方方法论与结果](https://validationbench.com/)（数据集与 harness：[GitHub 仓库](https://github.com/greptileai/validation-bench)）
  - [Greptile Series B 官方公告](https://www.greptile.com/blog/series-b)
  - [How to build a code review agent（Daksh Gupta 在 AIE NYC 的演讲整理）](https://www.greptile.com/blog/how-to-build-a-code-review-agent)
  - [Models are worse at reviewing their own code（Model Inversion 研究）](https://www.greptile.com/blog/model-inversion)
  - [greptileai/skills — greploop SKILL.md 源码](https://github.com/greptileai/skills/blob/main/skills/greploop/SKILL.md)
- 代码审查基准与行业观点：
  - [GitHub ReviewBench](https://review-bench.ai/)
  - [Martian Code Review Bench 仓库](https://github.com/withmartian/code-review-benchmark)与[在线榜](https://codereview.withmartian.com)
  - Ankit Jain — [How to Kill the Code Review（Latent Space 客座文）](https://latent.space/p/reviews-dead/)
- 源码托管与多智能体实验交叉参考：
  - OpenAI — [Scaling Git at OpenAI（Pando）](https://openai.com/index/scaling-git-at-openai/)
  - Anthropic — [Redesigning source control at Anthropic（Scion）](https://www.anthropic.com/engineering/redesigning-source-control)
  - Wilson Lin (Cursor) — [Scaling long-running autonomous coding](https://cursor.com/blog/scaling-agents)
  - Simon Willison — [Wilson Lin on FastRender: a browser built by thousands of parallel agents](https://simonwillison.net/2026/Jan/23/fastrender/)
  - GitHub Blog — [Migrating the GitHub Copilot runtime to Rust using Copilot](https://github.blog/ai-and-ml/generative-ai/migrating-the-github-copilot-runtime-to-rust-using-copilot/)
- 站内相关文章：
  - [GitHub Copilot runtime 迁移到 Rust：独立验证与合并权限](https://ntlx.github.io/articles/github-copilot-rust-runtime-rewrite)（站内相关旧文）
  - [《Anthropic 换掉 Git，放弃了什么》](https://ntlx.github.io/articles/anthropic-scion-source-control)
