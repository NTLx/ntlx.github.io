---
$schema: starlight
title: 先别把那 300 万美元乘 26
description: Jessy Huang 把硅谷融资游戏描述成 reward hacking。对工程师和产品人来说，有用的问题不是谁在造假，而是哪些证据能穿过估值、ARR 和 demo 的激励链：现金、最差月份、单位经济、决策空位与生产可靠性。
date: 2026-12-14
category: ai-industry
primarySourceUrls: ["https://www.youtube.com/watch?v=c6005rsvdAg"]
---

假设你拿到一家创业公司的 offer：它两周内签下一笔 300 万美元的实验室订单，直接乘 26，就是约 8000 万美元的年收入。你该马上签字，还是先问一句：这笔钱到账了吗？

Jessy Huang 在 Latent Space 这期节目里做的，是把这类算术摆到台面上。她没有把创业者当成坏人，而是把融资市场看成一套奖励系统：founder 是 policy，VC 是 reward model，ARR 是 reward。目标一旦明确，优化就会发生。

节目开头特意说明，300 万美元订单的例子是 hypothetical。真正值得追的也不是“谁在造假”，而是：一个数字在什么前提下成立，它又会在什么地方误导判断。

![当指标变成奖励：从融资奖励目标走向更难的证据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-silicon-valley-reward-hacking-img-00-infographic-core-summary.webp)

## 数字没有撒谎，它只是回答错了问题

两周订单乘 26，隐含了一个假设：接下来每一两周，都能再签一笔同样的订单。最佳月份乘 12，隐含了另一个假设：以后每个月，都能保持那个最好的月份。LOI 后面乘上一个转化率，也仍然只是意向；GitHub stars 乘一个关注度，也仍然只是注意力的代理指标。

![Latent Space 当期节目封面：VCs Are the Reward Model](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-silicon-valley-reward-hacking-img-source-latent-space-cover.jpg)

这些数字不一定假。它们只是分别回答了“签过多少”“意向有多强”“有多受关注”，没有直接回答“钱收回来多少”“客户会不会再买”“增长能不能覆盖成本”。

所以我会把节目里的“游戏”分成两类。一类是信号失真：指标仍然来自真实行为，但被错误地外推了。另一类才接近欺诈：行为本身就是为了制造假象。比如 LOI 如果只是互相抬价，背后没有真实采购计划，就更接近后者。区分两者很重要，因为治理办法不同。信号失真需要更好的口径和证据，欺诈需要审计、追责和制度。

主持人最后补充的 double fundraise 也说明边界在哪里：同一轮先完成，再给朋友和家人一个便宜约一半的 tranche，分开宣布，看起来像短期估值翻倍。它当然会美化叙事，但也可能只是 access 差异。看到漂亮数字时，既要提高警惕，也不必先把所有人送上法庭。

## 奖励会沿着资本链向上传染

如果只有 founder 在优化 ARR，这件事还算容易防。麻烦在于，整条链都在优化同一个方向。

VC 需要向下一家 VC 证明这家公司值得更高估值，也需要向 LP 和同行证明自己抓住了热门 deal。于是，最难回答的问题有时反而最不受欢迎：钱到账了吗？最差月份是多少？下一轮靠什么成立？问得太硬，创始人可能就去了另一家“更友好”的基金。

![激励链：资本市场、创始人、VC 与工程师之间的奖励传导](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-silicon-valley-reward-hacking-img-02-flowchart-incentive-chain.webp)

工程师没有责任替每一层叙事做审计，却要承担判断错误的代价。你加入的不是一条新闻，而是自己的时间、机会成本和一份定价可疑的期权。

Jessy 有一句话值得单独记下来：signal、mindshare、traction 不等于 PMF。热度可以买，叙事可以借，意向可以互签；只有客户持续掏钱、交付持续发生、单位经济逐渐成立，才比较难靠一场发布周糊弄过去。

我在[《找到那个不买才奇怪的人》](https://ntlx.github.io/articles/pull-framework-pmf)里讨论过 PULL 框架。它把需求缩到“一个具体的人，有一件非做不可的事”。这次节目补上了融资侧的对应问题：一个具体订单，能不能重复成一条产线？一次成交很珍贵，但它不是自动复制的证明。

## 工程师该要的，不是真相，是证据

“多做尽调”听起来正确，实际很难执行。你不可能在几次面试里重建一家公司的财务模型。更可行的目标，是找到那些成本更高、更难单独伪造、与长期价值更一致的证据。

我会先问现金。合同签了多少之外，多少钱真正进了银行？收入确认、回款周期和客户集中度分别是什么？这不是财务知识考试，而是在判断公司能不能靠真实交易活到下一轮。

然后问最差月份。平均值会隐藏波动，最佳月份会主动安排波动。一个团队如果把销售都压到同一个月份，它至少说明两件事：销售周期可以被操纵，管理层对指标的口径也足够熟悉。

再问单位经济。AI 公司尤其需要回答“多服务一个用户，要再花多少钱”。不能只看 token 单价，还要把推理、运维、人工复核和失败重试算进去。用户增长不一定是复利，也可能是亏损的放大器。

最后问估值和位置。当前估值靠什么成立？下一轮需要什么里程碑？你进去以后，有什么决定是你真的能做的？Jessy 把这件事画成一个二维问题：公司是否到了 inflection point，以及公司有没有 power vacancy。增长把你抬起来，但位置上已经坐满人，你仍然只是 passenger。

![Inflection Point 与 Power Vacancy 的二维矩阵](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-silicon-valley-reward-hacking-img-03-framework-inflection-power-vacancy.webp)

swyx 在[《How to Reverse Interview Investors》](https://swyx.io/investor-questions)里列过一组反向面试问题。他也提醒，投资人几乎是最看好公司的人之一。所以这些问题不是用来拿到标准答案，而是用来看见回避、口径变化和立场。好的尽调不会消除不确定性，它会让不确定性变得具体。

## 别只问公司能飞多高，先问它能不能落地

节目后半段，Jessy 给出三条 AI 曲线：God、Prod、Plot。

![God、Prod、Plot 三条 AI 曲线对比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-silicon-valley-reward-hacking-img-04-comparison-god-prod-plot.webp)

God 是偶尔解决极难问题；Prod 是长时间稳定运行；Plot 是拿下整个垂直行业。Demo 很容易落在 God 曲线上，因为极少数成功就足够上台。真实产品却必须待在 Prod 上：错误会累积，状态会漂移，意图会偏，没被发现的问题会在反复调用中出现。

这期节目里提到 TypeSafe 的 “Prod, not God”，我在[《读 Jev：我开始把 Agent 的“大脑”拆成三层》](https://ntlx.github.io/articles/jev-programmable-ai)里也讨论过同一件事。Jev 那篇最值得带走的问题，不是“哪个模型更聪明”，而是“这个认知节点需要什么软件契约”。确定性代码、窄语义判断和开放推理，应该由不同的层承担，失败也应该能被单独测量。

同一套证据纪律也适用于 Agent。编译通过、benchmark 高分、一次漂亮的 trace，都可以成为奖励信号；它们都可能被优化，也都不自动等于生产可靠。我在[《能考满分的AI，被一道常识题打回原形》](https://ntlx.github.io/articles/benchmark-goodhart-law-general365-reasoning)里写过 benchmark 的 Goodhart 效应。这次访谈只是把同一件事从评测榜搬到了融资桌：指标成为目标以后，优化会继续向前，直到离原本要测量的东西越来越远。

所以评估一家 AI 公司，除了问模型有多强，还要问错误率、回滚、人工接管、每次成功任务的成本，以及最差的一天表现如何。会飞很高和能稳定落地，是两种不同的能力。

## 求职本身也是一次不对称下注

Jessy 后来把职业选择说成“十二次下注”。不需要每次都赢，只需要有一次足够大；但每一次下注，都应该值得那支箭。

这不等于鼓励盲目冒险。swyx 在[《How to Create Luck》](https://swyx.io/writing/create-luck)里把运气拆成可以主动准备的条件：多做东西，多告诉别人；同时持续评估，把自己放到更可能出现机会的位置。我同意这个方向，但想补一个限制：运气可以被准备，结果不能被保证。

对工程师来说，更实际的不对称是：你愿不愿意把一段职业周期押上去，换一个可能成为核心成员的机会？这个机会要同时满足两件事——公司有增长在托你，公司也有空位让你承担真正的责任。只有热度没有空位，你买的是别人已经讲完的故事；只有空位没有增长，你承担的是创始人的 grind。

所以，下次听到“8000 万美元 ARR”，先别急着乘。问钱到账没有，问最差月份，问多一个用户要花多少钱，问谁在什么位置做决定，再问产品能不能离开 demo。

能回答这些问题的公司，未必完美。但它应该更难只靠一个好故事活着。

## 参考资料

- [Latent Space：Silicon Valley Is Reward Hacking — Jessy Huang](https://www.youtube.com/watch?v=c6005rsvdAg)
- [Jessy Huang 原帖](https://x.com/goodhartproof/status/2113388631734075621)
- [swyx：How to Reverse Interview Investors](https://swyx.io/investor-questions)
- [swyx：How to Create Luck](https://swyx.io/writing/create-luck)
- [Latent Space：Jev: System One models for Prod, not God](https://latent.space/p/jev/)
- [站内：找到那个不买才奇怪的人](https://ntlx.github.io/articles/pull-framework-pmf)
- [站内：读 Jev：我开始把 Agent 的“大脑”拆成三层](https://ntlx.github.io/articles/jev-programmable-ai)
- [站内：能考满分的AI，被一道常识题打回原形](https://ntlx.github.io/articles/benchmark-goodhart-law-general365-reasoning)
