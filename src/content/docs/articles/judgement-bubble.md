---
$schema: starlight
title: 判断没有跟着建议一起降价
description: OpenAI 的《The judgement bubble》用通信成本解释了人的判断为何无法完全外包。但通信之外还有两笔账：验收与担责、练习；它们没有随建议一起降价。判断气泡不是保护区，而是一块要主动维护的实践区。
date: 2027-01-02
category: ai-industry
tags: ["OpenAI", "AI Agents", "Knowledge Work", "判断力"]
primarySourceUrls: ["https://openai.com/index/the-judgement-bubble/"]
---

让 AI 写完一段代码或一份材料，常常只要一会儿；决定要不要把它原样交出去，有时要花更久。这个时间差里藏着一个问题：当 AI 能把成品递到面前，人的判断还剩下什么？

OpenAI 在 2026 年 12 月 15 日发布的随笔 [The judgement bubble](https://openai.com/index/the-judgement-bubble/)，给了这个问题一个经济学色彩的回答。作者 Hemanth Asirvatham 与 Elliott Mokski 假设了一位“超级顾问”：它比任何人类都聪明，随时在你耳边，看得见你看到的，能在眨眼间试出无数种说法。文章没有从“AI 能不能做决定”讲起，而是先问：为什么即使这样一位顾问存在，它仍然不能替你做决定？

这是他们“next economy”系列随笔的第三篇，前两篇分别是 [The eternal complement](https://openai.com/index/the-eternal-complement/) 与 [The future of the firm](https://openai.com/index/the-future-of-the-firm/)；作者也注明，文章代表个人观点，不代表 OpenAI 或同事。下面是我读完后的判断：这篇随笔最有价值的动作，是把“AI 会不会取代判断”改写成“把建议送进一个人的头脑需要多少成本”；但它只算清了第一笔账。对真正要在工作和产品里使用 AI 的人来说，至少还有两笔账没有算。

![文章核心信息图：判断没有跟着建议一起降价](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-00-infographic-core-summary.png)

## 建议不是免费的

作者的答案是：建议从不免费。哪怕建议本身完美，把它从顾问的头脑送进你的头脑、再变成你的行动，仍要消耗时间、注意力和理解，这就是文章反复强调的 communication cost。

这个说法有旧文献支撑。[Bolton 与 Dewatripont 的《The Firm as a Communication Network》](https://business.columbia.edu/sites/default/files-efs/pubfiles/2021/The_Firm_CommNetwork.pdf)把通信昂贵的原因归结为“吸收别人发来的新信息需要时间”；[Simon 的《Designing Organizations for an Information-Rich World》](https://gwern.net/doc/design/1971-simon.pdf)更早指出，信息真正消耗的是接收者的注意力，“a wealth of information creates a poverty of attention”。文章用 mental bandwidth 来指这种稀缺：越细碎的建议，越会吃掉你的时间和心力。于是它给出一个朴素的经济学判断：当更细的指导花费超过它带来的增益时，经济上合理的做法是把自主裁量留给你。

![原文插图：彩色线绳从两侧灌入大理石半身像的双耳，对应建议对注意力和心理带宽的消耗](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-01-source-advice-threads.jpg)

翻译是最直观的例子。文章说，即使口译完全准确，对话仍然会慢半拍，笑话要等看到对方笑才反应过来，亲密感也在中间磨损；除非机器能把想法直接放进你的头脑，中介总有成本。

文章把这条边界画成一个圈：在你周围某个半径之内，被“喂建议”的摩擦超过了它比你原本做法多出来的那点改进。圈内的判断之所以赢，不是因为它更好，而是因为它已经在你的头脑里，没有通信开销。文章把这个受保护的空间叫作 judgement bubble——它区分的是“被建议”和“被当木偶”：

> Let’s call this protected space the judgement bubble. It’s the difference between being advised and being a puppet.

![原文插图：一个人走在巨大的虹彩肥皂泡中](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-02-source-judgement-bubble.jpg)

沿着这个定义，文章把任务分成三类。异步、精心准备、不需要你在场的产出（备忘录、代码库、报税单、隔夜跑出来的诊断）通信负担小，气泡可能缩小，因为顾问可以把成品直接递给你。需要现场决策的高节奏工作（读房间、稳住病人、抓住三十个青少年的注意力、应对证人临时冒出的回答）更受保护，因为说话和行动的人必须是你。文章把“完美食谱”链接到了 [Ryle 的《Knowing How and Knowing That》](https://www.informationphilosopher.com/solutions/philosophers/ryle/Ryle_KnowHow.pdf)：不能把好厨师定义为会引用食谱的人，因为食谱描述的是好厨师怎么做菜，厨师的卓越在烹饪本身；食谱可以交给厨师，剩下的一千次认知和身体上的本地决策却仍要她自己做。第三类则可能把气泡撑大：当人缺少专业前提知识、和医生这类专家存在信息不对称时，超级顾问可以给出足够的背景，让人在原本只能交给别人的事情上做出知情决定。

![原文插图：乐谱弯成琴弓，悬在小提琴上方，对应食谱之外的本地决策与手艺](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-03-source-recipe-knowhow.jpg)

文章还用了一个我很喜欢的比喻：我们的手臂不是执行器，对话也不是写好的脚本；我们至少是“边缘计算机”，凡是指令化不划算的部分，仍归我们自主。所以无论气泡缩小还是扩大，它都不会消失。

## 异步交付把判断挪到了验收

读到“异步产出可能让气泡缩小”，我停了下来。顾问把成品交到你手里，不等于替你做了决定。代码库、报税单、备忘录、隔夜诊断，这些东西是“可以交出去”的，不是“可以不用看”的。人还要验收、接受、为后果负责；这仍然是判断，只是它从“做”挪到了“验”。

![原文插图：一个人伏案工作在一颗透明球体里，一条蓝带穿过气泡与桌面](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-04-source-async-bubble.jpg)

这里有一笔文章没有算的成本：验收成本。生成一份代码或一份材料越来越便宜，数量越来越大，错误也可能越来越隐蔽；检查它是否改对了地方、有没有破坏别的行为、表格之间是否对得上、诊断依据是否成立，往往比生成更费时间。我在使用编码 Agent 和自动化流程时，最常卡住的从来不是让它们写出东西，而是确认它们改的是不是该改的地方、有没有悄悄改变边界条件。验收不是 AI 之外的手续，它本身就是判断气泡里剩下的工作。

我此前在[《多 agent 团队的时间账：λ、setup 期与审查容量》](https://ntlx.github.io/articles/anthropic-scaling-agents)里读到，多 agent 团队扩到一定规模后，最后的瓶颈会落在审查容量上：总得有人读得懂、审得动那一批输出。把这篇随笔和那篇并排看，“异步产出让气泡缩小”只说对了一半：生成侧的成本确实在降，验收侧的成本却成了新的约束。验收便宜、错误可逆的任务，当然可以更多交给 AI；反过来，验收昂贵或后果不可逆的任务，恰恰是气泡最该保留的地方。

![原文插图：玩具火车驶向断桥，旁边是笔直排列的蓝色道路砖](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-05-source-broken-bridge.jpg)

更有意思的是文章自己引用的那项经验研究。为“超级顾问能在我们原本做不到的事上让人自行决策”做注脚的，是 [Bloom、Garicano、Sadun 与 Van Reenen 关于信息技术与通信技术如何影响企业组织的研究](https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2014.2013)。文章取了它“赋能”的一面，但这篇研究的摘要写得很清楚：信息技术是分权力量，通信技术是集权力量；更好的信息技术与更多自主权、更宽的管理跨度相关，而改善通信的技术（例如数据内网）反而降低了工人和厂长的自主权。这提醒我们，AI 建议到底是“信息工具”还是“通信工具”，结果可能相反：它给你材料、背景和选项，让你自己判断，更像前者；它直接告诉你下一步怎么做，更像后者。降低通信成本未必自动扩大你的气泡，也可能把决定权挪向掌握信息的一方。

## 照着建议做，练不出判断

文章并不天真。它明确担心一种“更糟的版本”：如果人把自己训练成更好的演员，只会复述听到的话，那就是 “Too far down the path of the puppet is counterproductive and un-fun.” 但它把这当成一种可以避免的偏差，而不是默认趋势；它认为更现实的版本是人会成长为更好的学习者，把宽泛的建议记在心里，用 AI 去探索本来没有根基的领域。

问题在于，这份乐观缺少机制。文章把 Bainbridge 的[《Ironies of Automation》](https://gwern.net/doc/sociology/technology/1983-bainbridge.pdf)链接在“一个纯粹的社交名流会不断需要把建议喂进耳朵里”这一句上，但贝恩布里奇的论证要锋利得多：自动化拿走常规工作、留下监控和异常处理；出了异常，操作员需要更高而不是更低的技能、更少而不是更多的负荷；更关键的是，“When following advice the operator's reactions will be slower, and less integrated than if he can generate the sequence of activity himself; and he is getting no practice in being 'intelligent'.”

把这句话放进判断气泡里，意思很清楚：气泡可以靠通信成本在经济上继续存在，但里面的人可能已经没有判断力了。最需要现场判断的任务（读房间、稳住病人、在法庭上临时接招）恰恰最难、也最少被练习；如果日常判断都交给顾问，人就没有机会在那些高风险时刻之前练手。自动化不一定把人从重复劳动里解放出来再练成高手；它也可能只是撤走练习，留下考试。

![原文插图：一只折纸鸟展开翅膀停在枝头，旁边是叠放着的折纸图解纸页](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-06-source-paper-bird-practice.jpg)

我之前读同系列第二篇《The future of the firm》时，写过一篇[《AI 成为同事以后，员工还怎么学会判断？》](https://ntlx.github.io/articles/ai-future-of-the-firm-worker-agency)，追问的是新人要去哪里练习判断。读完《The judgement bubble》，我的答案更悲观了一点：如果异步工作全部交出去，新人连练习的入口都没有；而如果高节奏任务让人自己扛，又要求他带着没练过的判断上场。我在元旦另一篇[《保留人类理解，为什么比暂停训练更难》](https://ntlx.github.io/articles/preserving-human-understanding)里也说过，理解无法靠签名入库，只能靠机制维持；判断气泡同理——它不会因为“低效”就自动保鲜，需要被有意识地练习。

## 更硬的内壁是问责

读到这里，文章最关键的论证出现了：因为建议有通信成本，人不能成为纯粹的木偶，所以判断气泡会留下。它给出的总结是：“It captures why we cannot be mere puppets. It’s inefficient, pure and simple.” 这是它反对人类失能的最终理由，也是它把判断气泡称为 “a separate, more concrete rationale against human disempowerment” 的底气。

![原文插图：红丝带捆住一个木偶舞者的手臂，另一个舞者把丝带另一端举过头顶](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-07-source-red-ribbon.jpg)

但效率这道墙没有看上去那么硬。文章自己承认，通信成本依赖接口：只要机器还不能把想法直接放进你的脑子，中介就有成本。那如果接口继续进步呢？如果 AI 能持续观察你的屏幕、读取你的上下文、记住你的偏好，在你开口前就把最相关的一条建议放到你面前，通信成本可以被压得很低。文章说超智能不能消除建议的费用，只能减少它；但它没有说明减少到接近零时，效率论证还剩下什么。这正是我认为它把最硬的墙放错了位置的原因。

更硬的边界有两个。第一个是权威。[Aghion 与 Tirole 的《Formal and Real Authority in Organizations》](https://people.duke.edu/~qc2/BA532/1997%20JPE%20Aghion%20and%20Tirole.pdf)区分了 formal authority（决定权）和 real authority（对决策的有效控制）：正式权威未必带来真正的控制；信息不足或过载的委托人会 rubber-stamp 下属的提案，把 real authority 交出去。“human in name only” 说的正是这种状态：头衔还是你的，决定已经不是你做的。文章用这个词很准确，但它没往下问：如果顾问掌握更多信息，按 Aghion 与 Tirole 的逻辑，谁更容易获得 real authority？答案显然不偏向那个只在名义上负责的人。

![原文插图：提线木偶站在讲台前演讲，丝线从耳后牵出](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-08-source-marionette.jpg)

第二个是问责。同一频道里，Dean Ball 在 [The silent consensus](https://openai.com/index/the-silent-consensus/) 中把问题放在另一条地基上：如果人的参与只会拖慢业务，管理者与所有者会有强烈动机把手从方向盘上拿开；但 “People must be tied to the actions of their agents”，人必须与 agent 的行为绑定。《The silent consensus》不属于这个系列，作者与论证路径也不同，但把它和《The judgement bubble》放在一起，边界就清楚了：一个从效率出发，一个从历史与问责出发。我倾向于后者更硬，因为问责不随通信成本下降。就算有一天机器能直接把想法放进你的脑子，签字、担责、被追问“为什么这么做”的人仍然是你；法律、职业伦理和组织制度都会把后果系在人身上。

所以，判断气泡最里面那层不是“建议太贵、送不进来”，而是“后果要由你承担”。文章其实碰到了这一点：它说 “Where we are necessary for our own governance, we are responsible for the successes and failures in our lives.” 只是它把这当成道德上的收束，而不是气泡得以持续的机制。把它放回机制的位置，文章的说服力反而更强：不是因为我们听建议太费劲所以必须自己判断，而是因为无论建议多便宜，承担后果的人都必须自己判断。

## 把气泡留在人这一侧

回过头看，这篇随笔最有价值的地方不是它给出的“气泡不会消失”这个结论，而是它把问题从模型能力挪到了成本和接口上。只是它只算了第一笔账：建议的传递成本。对于要在工作和产品里接住 AI 的人来说，还要算第二笔和第三笔：验收与担责的成本，以及维持判断能力的成本。三笔账合起来，判断气泡就不再是一个由通信成本自动守住的保护区，而是一块需要维护的实践区。

先说怎么判断一件事该不该交给 AI。只看“能不能异步交付”不够，至少还要问三个问题。第一，验收这件事便宜吗？如果检查结果的成本比自己做还高，或者错误很难被发现，那不如先自己判断，或者先把验收工具做好再交出去。第二，后果落在谁身上？可逆、低风险、没有人需要签字的小事，可以大胆交给顾问；一旦涉及职业责任、健康、法律、他人的利益，气泡里必须留一个能说“不”的人。第三，这件事的判断能力你以后还要不要用？还要用，自己做就是在交学费；不再需要，交出去并保留结果也无妨。这三个问题比“AI 能不能做”更接近文章说的成本，也更接近真实工作里的分工。

对做 AI 产品和系统的人来说，有几件事值得做。既然验收和问责才是更硬的边界，设计目标就不该只是“让 AI 把成品递给人，让人少想一点”。更值得做的是让 AI 拓宽气泡：把依据、来源、反例和不确定性摊开，让人能检查；把选项和取舍讲清楚，让人能选择；把改动做成可回滚、可对比、可追溯的差异，让人能验收；把审批权做实，让负责的人真的能拒绝，而不是在最后一步盖一个橡皮图章。还有一点容易被忽略：如果产品只把人留在流程里点头，他既得不到判断的练习，也承担不了真正的责任。那只是把 “human in name only” 做成了交互设计。

![原文插图：一只手在模型小镇的河面上放下一座人行桥](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-09-source-footbridge.jpg)

对个人来说，结论更朴素：挑几件自己在意的事，坚持自己判断。可以是一段重要的文字，可以是一次关键的技术取舍，也可以是一次需要临场回应的对话。文章说超级顾问会是 “venerable coaches”，而我们仍然是四分卫；教练能做的，是在你上场前帮你准备、在你下场后帮你复盘，不是替你接球。AI 越强，我们越需要刻意保留那些“低效”的练习：先自己写、先自己判断，再拿它对照；让它解释为什么，再决定信不信。

![原文插图：一名跑者沿蜿蜒山路前行，山谷里一辆汽车驶过笔直的桥](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-judgement-bubble-img-10-source-runner-car.jpg)

文章结尾说：“Superintelligence can’t eliminate the expense of advice; it can only reduce it.” 读完我想补一句：它减少的也不只是建议的费用，还包括我们练习判断的次数。判断没有跟着建议一起降价，因为最后那一段路——验收、负责、练习——本来就不在货架上。气泡会不会一直在，也许不取决于超级顾问有多强，而取决于气泡里的人还愿不愿意做那件低效、费时、却只能由自己完成的事。

## 参考资料

- 主文：[The judgement bubble — Hemanth Asirvatham、Elliott Mokski（OpenAI，2026-12-15）](https://openai.com/index/the-judgement-bubble/)
- 系列前作：[The eternal complement（2026-10-01）](https://openai.com/index/the-eternal-complement/)、[The future of the firm（2026-10-28）](https://openai.com/index/the-future-of-the-firm/)
- 同频道对照：[The silent consensus — Dean Ball（2026-11-18）](https://openai.com/index/the-silent-consensus/)
- 被引文献：
  - [Bolton & Dewatripont, The Firm as a Communication Network（QJE, 1994）](https://business.columbia.edu/sites/default/files-efs/pubfiles/2021/The_Firm_CommNetwork.pdf)
  - [Simon, Designing Organizations for an Information-Rich World（1971）](https://gwern.net/doc/design/1971-simon.pdf)
  - [Ryle, Knowing How and Knowing That（1945–46）](https://www.informationphilosopher.com/solutions/philosophers/ryle/Ryle_KnowHow.pdf)
  - [Bloom, Garicano, Sadun & Van Reenen, The Distinct Effects of Information Technology and Communication Technology on Firm Organization（Management Science, 2014）](https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2014.2013)
  - [Aghion & Tirole, Formal and Real Authority in Organizations（JPE, 1997）](https://people.duke.edu/~qc2/BA532/1997%20JPE%20Aghion%20and%20Tirole.pdf)
  - [Bainbridge, Ironies of Automation（Automatica, 1983）](https://gwern.net/doc/sociology/technology/1983-bainbridge.pdf)
- 站内旧文：
  - [AI 成为同事以后，员工还怎么学会判断？](https://ntlx.github.io/articles/ai-future-of-the-firm-worker-agency)
  - [多 agent 团队的时间账：λ、setup 期与审查容量](https://ntlx.github.io/articles/anthropic-scaling-agents)
  - [保留人类理解，为什么比暂停训练更难](https://ntlx.github.io/articles/preserving-human-understanding)
