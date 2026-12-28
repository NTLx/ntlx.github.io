---
$schema: starlight
title: 每加一个零，瓶颈就换一次位置
description: "读 Addy Osmani《Your Ambition is your Agent's Bottleneck》：除以 30 的估算练习、2x–100x 的乘数阶梯与实验漏斗，最后都指向三件仍归人管的事——验证、决定，以及敢不敢杀掉。"
date: 2026-12-28
category: ai-industry
tags: ["AI Agents", "AI Coding", "工程管理", "产品设计"]
primarySourceUrls: ["https://x.com/addyosmani/status/2128026328871952420"]
---

10–100 倍更有雄心的目标版本，用今天的模型可能比你以为的更容易达成；真正拦住你的，往往不是模型做不了，而是验证、决定和杀掉。这是 Addy Osmani 12 月 2 日发布的长文 [Your Ambition is your Agent's Bottleneck](https://x.com/addyosmani/status/2128026328871952420) 开头的判断。他 2026 年在 Anthropic 做 Claude Code，此前在 Google 待了 14 年以上（[官方简介](https://addyosmani.com/bio/)）。这个身份容易让人把文章当成模型能力的宣传；通读下来，它更像一张瓶颈地图。

这张地图的起点是一个老比喻。1900 年前后，美国工厂开始把蒸汽机换成电机，但多数厂子保留旧格局：贯穿厂房的传动轴和皮带、多层建筑，机器围着轴转。生产率没有太大变化。直到 1920 年代，工厂才普遍按电机的用法重建：每台机器一台电机，单层，按工作流布置。经济史学家 Paul David 在 1990 年的论文 [The Dynamo and the Computer](https://econpapers.repec.org/RePEc:aea:aecrev:v:80:y:1990:i:2:p:355-61) 里用过这段历史，解释电脑为什么也没出现在生产率统计里。Addy 把它往当下挪了一步：新电机装进老厂房，得到的是老结果。

他常常看到团队做同样的事：30 天而不是 90 天，3 倍提速，同一份计划、同样三个功能，只是更快；给 agent 的是交给实习生的那种小任务，再按这个小任务的表现评价它。看上去换了动力，产出的仍是旧布局。

![文章核心信息图：每加一个零，瓶颈就换一次位置——两个估计、乘数阶梯（2x 工具 / 5x 流程 / 10x 验证 / 100x 决策）、三类约束、实验漏斗与边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-00-infographic-core-summary.png)

![原文配图：老厂房剖面——蒸汽机换成电机，但传动轴、皮带和多层布局保留；图注「Around 1900: the steam engine came out and a motor went in. The line shaft, belts and floors stayed.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-01-source-line-shaft-factory.jpg)

## 除以 30，先问什么必须为真

文章给出的第一个可执行动作，是拿一份具体的估算除以 30：三个月的变成三天，三周的变成明天。Addy 特意提醒，这不是承诺，是个实验。只问一句：「要在这个日期前完成，什么必须为真？」

把答案写出来，拦在路上的东西会自己分堆：真正绕不过去的约束、继承下来的惯例、手里还没有的验证。他举的例子很日常：给企业客户加 SSO。按一个季度排期的项目，除以 30 之后，开发根本不是约束：agent 用测试 IdP 一天内就能跑通集成；真正的约束是安全评审，以及和客户那边 IT 管理员的协调，这两件事今天就能开始；那里假定存在的是一个两轮设计文档流程，为当年做不出原型的特性而设；缺的验证则是针对真实 IdP 沙箱的自动化测试。最终可能两周而不是三天，但绝不是一整个季度，至少现在知道为什么。

![原文配图：三类约束表——Real constraints / Inherited constraints / Verification constraints，以及每一类「听起来像什么」与「怎么处理」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-02-source-three-constraints.png)

这个练习之所以有意义，是因为估算大多是对过去的记忆。人们听过的所有「这件事要多久」，都来自过去几个 sprint 才做完的同类事情，那些又建立在人类打字的节奏上。构建成本降下去，估算不会自动更新，只会被打折。「用 AI，30 天而不是 90 天」听起来雄心，通常只是人类打字方式的 3 倍效率提升。原文的说法是：速度不是目的，它让你更早拿到证据，更早决定什么该留、什么该杀；一天发货而不是一个月，换来的是一个月的真实用户，而不是一个月的猜测。

帝国大厦也出现在这套论证里：大约 13 个月建成，钢框架每周上好几层。它靠的是整个项目为速度而设计：材料按需准点进场，构件预切，工序协调到没有工人互相等。速度是计划的属性，不是人的属性。

![原文配图：帝国大厦施工——钢框架每周上升好几层，材料按需进场；图注「Empire State Building took about thirteen months. Materials arrived when they were needed.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-03-source-empire-state.png)

## 两个估计：你的，还有模型的

限制首先来自问问题的人。Addy 描述了一个他见过很多次的模式：让 agent 做一件小而安全、边界清楚的事，agent 做得不错，于是再给一件小事；六个月后，人们说 agent「只擅长小事」。他的回应很直接：你的 agent 只是「只擅长小事」，因为你只让它做这些。给 agent 的活儿，就是你能发现它能力的天花板。

![原文配图：good for small stuff 与 the superintelligent version 对比——任务给出什么，就只发现什么；图注「The job we give an agent is the ceiling for what we can discover about its ability.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-04-source-two-estimates.png)

第二个估计来自模型自己。模型从人类文本里学习什么叫工作，有时只是在背诵人类关于「一件事要多久」的记忆；同样的继承让它对范围变得保守；有时是明智的，但常常只是写训练文本的谨慎人类的条件反射。所以有两个估计要跨过去：你的，和模型的。他建议先做一个心态实验：假装你的 agent 是超级智能，不管信不信，都按超级智能版本来跑这项任务；再给它更大的目标、护栏和清楚的完成定义，但不写死步骤，让一个想清楚的检查来帮助决定。

这和 Felix Rieseberg 那篇被原文引用的文章可以对着读。Felix 在 [How to be more ambitious: A tutorial for humans with models](https://felixrieseberg.com/how-to-be-more-ambitious-a-tutorial-for-humans-with-models/) 里把「更有雄心」分成四类：Speed（同样的事更快）、Altitude（升到更高的抽象，看结果而不是单个任务）、Depth（用领域顶尖专家会用的工具和方法）、Range（跨领域借工具）。Addy 的阶梯与它有一一呼应：2x 对应 Speed，100x 接近 Range。两篇放在一起，一个讲怎么把目标抬高，另一个讲抬起来之后如何不把「验证」那一步省掉。

## 每加一个零，瓶颈换一次位置

Addy 让人选一个乘数：如果这件事便宜 2 倍、5 倍、10 倍或 100 倍，我会怎么做？乘数不是生产力口号，而是一个提问；有用之处在于它们会在不同的位置断裂。原文的阶梯是：2x 换工具，5x 换流程，10x 换验证，100x 换决策。你不可能靠把 2x 的做法加倍得到 5x，必须改变某个东西；那个东西就是真正的瓶颈。

他的表里写着每一档对应的变化：2x 是把同样的事做得更快，5x 是重新组装事情，10x 是组合不同的事情，100x 是来自不同人的目标。原文的句子是：「每多一个零，就是一个新的要追的瓶颈。雄心是找瓶颈的习惯。」

![原文配图：乘数阶梯表——2x/5x/10x/100x 分别对应的真实动作、要改变什么、瓶颈移到哪里、要问的问题](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-05-source-multiplier-ladder.png)

麻烦在于坏产出也乘着同一股风。降低「做对」成本的因素同样降低「做错」成本，而且更糟，因为没人验证；有充分证据表明，slop 比两年前便宜 1000 倍构建。印刷术之后，书在几十年里变便宜，自信的胡言乱语也同样变便宜；验证好书的制度（编辑、可信的出版商、后来的同行评议）又花了好几个世纪。瓶颈从生产转向了验证。

![原文配图：印刷机、印刷品与验证——书在几十年里变便宜，验证好书的制度又花了几个世纪；图注「Books got cheap within a few decades of the press. Validating them took a couple of centuries more.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-06-source-printing-press.jpg)

所以他说，10x 产出今天很容易，10x 经过验证的产出才是目标。验证包括三件事：确认工作是对的、决定它值不值得发布、不值得时把它杀掉。如果没有这些，10 倍产出的结果就是把 `revert rate` 推高。原文的规则很简洁：只在检查跟得上的速度下加零；如果加了一个零而 `revert rate` 在上升，就退回一级，把跳过的检查补上。

还有两个容易被忽略的提醒。多数人处在 2x 却以为自己在 10x；2x 是真实的，也是所有人的起点，但如果误以为已在 10x，就永远不会去建 10x 需要的验证，最后得出「AI 只产 slop」的结论。另一句是：「你可以跳级，但不能跳过检查。」没有协调方式，一串实验会被协调问题吃掉；没有自动化验证，10x 会被 review 吃掉。2x 和 5x 只是更快的一双手；10x 计划会变，100x 公司会变。这是产品问题，不是工程问题。

## 实验比开会便宜的时候

后半篇是几件产品侧的具体动作。「清空 backlog」排在第一：backlog 是那些已经指定、估算、达成一致、然后一直没做的清单。它曾经是容量问题，现在容量变了。别问「下一步做哪几件」，问「一个月里把 backlog 前 50 项发出去需要什么」。认真想下去，挡路的是成堆的 code review、含糊的 spec、冲突的要求、客户一次吃不下那么多变化，都不是写代码。

他建议按风险与验证难度重排 backlog：低风险、好验证的批量做，放 flag 后发，不开会；高风险、难验证的是真实产品活：定价、定位、信任，人的时间放在那里。大量 backlog 就在「低风险、好验证」那一格，团队却多年不碰，因为太小，不值得在 sprint 计划会上提；很多公司靠一年一次的 fixit week 补。有了 agent 和好验证，这可以变成每晚的习惯：让验证扛住 45 个常规项，把判断留给需要它的 5 个。

![原文配图：按风险与验证难度排序的 backlog 2×2 矩阵——batch it / ship small, watch / review evidence / your human time](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-07-source-backlog-matrix.png)

第二件是「实验 20 次，不要争论一次」。原文描绘的场景很熟悉：为新 onboarding UX 开会，三个想法，设计师两张 wireframe，一位资深领导坚信第三个；三周开了四次会议，最后决定发一个，下个 sprint 把它做完，另外两个是否更好永远不会知道。当构建一个变体只要一个下午，这套模式就不合理了。原文那句写得很干脆：当构建时间小于开会时间，就别开会。

他用几组观察来支撑这个建议。Ronny Kohavi（做过 Amazon 和 Microsoft 的 personalization）说，Amazon 测过的改动超过一半没有推动目标指标，而这些改动已经通过了优先级过滤；Booking.com 的工程师说，他们任何时刻都在运行超过一千个测试。不是每个团队都是 Booking.com，唯一合理的反对是流量不够同时跑 20 个 A/B 测试。那就别跑 20 个 A/B，改成漏斗：建 10 个真原型（真代码、能用的 UI、真后端交互、跑在 sandbox）；全部 dogfood 一天，大概率会杀掉其中 5 个，原因往往是在 wireframe 阶段想不到的；剩下的每个做 5 个真实用户测试，Jakob Nielsen 那个「测试 5 个用户能发现大部分可用性问题」的经典经验仍然成立；最后 2–3 个用 fake-door 或小 cohort 看早期指标；最后 1 个拿现有流量做 A/B。原型就是 spec，学习日志就是 PRD。

![原文配图：实验漏斗——10 个真原型、dogfood 后剩 5 个、2–3 个进入小 cohort、最后 1 个做 A/B 测试；图注「Most ideas get cut at the top, in dogfooding and five-user tests.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-08-source-experiment-funnel.png)

第三件是「建你还不知道的东西」。产品组织总有一张「未来可能做」的清单：要不要公开 API、要不要做移动 App、好几个竞品都做了 Slack 集成要不要跟。它可以在规划文档里躺几个月甚至几年，因为过去发现成本几乎等于承诺成本，大家就用争论和类比做决定：「竞品 X 有，我们也该有」。现在发现成本几乎为零：建一个像样的猜测，标出来，给提需求的用户看，一周后你就知道了。

但构建便宜不等于维护便宜。每建一个功能，就多一份工单量、文档、边界情况、安全暴露，以及一件用户会忽略的东西。产品组织里少见「建起来贵」的产品，常见「维护起来贵」的产品；什么便宜就建什么的组织，很快会剩下许多功能、许多困惑，和许多看不懂的产品。原文的句子是：代码便宜，承诺不便宜。

所以他把「建来学」和「建来养」分开：发布前把指标写下来、写日期：比如 30 天后 15% 的需求者每周活跃使用，我们就留下；给它一个 kill date，到点默认杀掉，计划过的话杀掉也便宜；把爆炸半径缩到最小，标记出来、放进 cohort、标成 experimental；最后，庆祝 kill：Astro Teller 在 X 的实验室以激励人们早早杀掉自己的想法闻名，如果杀掉一样东西会影响职业前程，就没有人会真的做实验。

第四件是 100x 的问题：下一个产品、下一门生意。1985 年的 Intel 深陷泥潭，起家的存储芯片业务变成大宗商品、走向无利可图；Andy Grove 问 Gordon Moore 那句管理传奇问题：如果我们被开掉，董事会请一个新 CEO，他会做什么？Moore 立刻回答：退出存储业务。Grove 说：那我们为什么不直接站起来走出去，再走回来，就这么做？后来 Intel 成了微处理器公司。

他把这个问题放回今天：你所在市场里的新团队会建什么？不是另一个功能，而是今天从头开始会做的产品。内部工具里可能藏着产品（Slack 始于一个失败游戏工作室的聊天工具，Basecamp 始于一家网页设计公司的项目工具）；客户绕开你做的 workaround（周一导出 CSV、Zapier 自动化、实习生手动在两个产品之间搬数据），每一个都是一个粗糙但真实被需要的产品。还有那个会把你挤出市场的创业公司：设想它只有小团队，把 agents 建在核心，一两个工程师在几周内做出原型，再拿它对照你的产品。如果你因此发现别人能做出更好的产品，那是今年学到的最重要的事。当然也会骗自己：分发、信任、销售、支持，还有许多关于「不做什么」的判断仍然难；构建从来不是唯一的难点，现在只是小得多的那一个。

## 拦路的还是那几关人

文章在讲完四件产品动作之后问：到 10x 和 100x，真正拦你的是什么？答案是一张表：客户注意力、决策节奏、公司其他部门、并行工作之间的碰撞、品味。客户一天能吸收的变化有限，你等不了，就按相干的批次发；决策变快只是让你更常等最慢的那一步，那就让 agent 先把决策材料写成选项、证据、取舍、推荐和替代方案，人一次批一批；10x 的工程要跟支持、文档、销售、法务一起跑；多条并行线会在共享文件、抽象和测试上互相撞；而品味，是知道什么不该建。

![原文配图：10x/100x 的约束表——Customer attention、Decision cadence、The rest of the company、Collisions、Taste 及各自应对](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-09-source-five-constraints-table.png)

精益制造管这一行叫 inventory：已经做完、还没发出去的东西。堆在那里不会动，放久了会过期；很多走这条路线的团队最后会发现自己其实在经营一座仓库。原文最沉的一句是：构建很贵的时候，稀缺替我们做了很多决定；现在不依赖稀缺了，就需要新的强制纪律，而它们都扎根在有人有判断力、也有胆量用判断力。「你选择不建的东西，才是产品。」

![原文配图：货架上堆满已完成但未发货的盒子——inventory；图注「Work that is done but not shipped is inventory.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-10-source-inventory-shelves.png)

度量也不是没有。给每个约束配一个信号：验证看 `revert rate`，决定看从证据到决定的时间，杀看「错过阈值的实验里有多少按时被杀掉」。`revert rate` 是 slop 的计量器，要先看它。原文还建议在 repo 里放一份 `IMPOSSIBLE.md`，记下 agent 试过并失败的任务、prompt、上下文和失败的检查；它同时检验你的估计和模型的估计。模型每几个月换一代，下次换更好的输入和更好的检查重跑一遍，很多「不可能」只是没定义清楚。

![原文配图：revert rate 折线图——横轴 2x/5x/10x/100x，checks built 平缓、checks skipped 上升；图注「Add zeros one at a time, and watch the revert rate.」](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-11-source-revert-rate-chart.jpg)

把这份清单读到这里，我更愿意把它看成一份组织的入场券清单。Addy 一直在说验证、决策和杀，但没有把这个前提展开：一个组织得先写清楚「什么叫好」。他自己提了一句：很多「AI 只产 slop」的抱怨来自没有好 spec 的组织，没东西对照，模型只能猜。我在[《角色拓宽解决了交接，没解决验收》](https://ntlx.github.io/articles/anthropic-working-with-ai-verification)里写过类似的判断：瓶颈从生产挪到了验收，验收权落在谁手里决定了它能不能被执行；在[《Agent 进不了生产，常常因为公司没把自己写清楚》](https://ntlx.github.io/articles/tenex-ai-native-sdlc)里也见过同一面墙：公司不把自己写清楚，agent 就进不了生产。Addy 的四件产品动作（清 backlog、实验漏斗、建来学、下一个产品）说到底都在逼组织把「什么算好」「谁来决定」「什么时候杀」提前写出来。写不出来，10x 只是多了一堆待验收的东西。

它的边界也要说清楚。文章的经验主要来自作者在实验室和团队里的观察，外加 Amazon、Booking、Nielsen、Intel、帝国大厦这些选例，不是一项对「采用 agent 并以 10x 节奏交付」的系统研究；「10x 可达成」是有依据的实践判断，不是统计结论。「validated production」的单位也没有定义：10x 的是每周通过验证的改动、留存，还是收入？没有这个单位，乘数容易停在修辞。除以 30 是实验不是承诺，Addy 自己给了提醒；庆祝 kill 需要职业安全感和激励设计，原文承认如果杀东西会影响职业就没人做实验，但没有给出组织设计。最后，他自述站在 AI 实验室视角，多数人还要算 token 预算；他不是让人烧 token，而是挑现有计划里最能让你了解 agent 能力的那一个任务开始。这个限定值得保留。

## 把机器搬一搬

全文最后回到工厂。电机帮了工厂，但很多工厂的布局仍然围着旧轴转；要从电机得到更多，他们得把机器搬一搬。Addy 留给读者的动作也是这个意思：挑一个你一直拖着、因为看起来太大的项目，把估算除以 30，问什么必须为真，写下拦路的东西，今天开始处理那些因为旧流程而存在的，再补上缺失的检查。然后给 agent 目标、护栏、完成定义和检查方式，看它能走多远。

如果它行，就试更大的；不行，就弄清原因：是目标太含糊、缺检查，还是模型还做不到。能修的修，剩下的写进 `IMPOSSIBLE.md`，等下一个模型。原文最后一个提醒很真诚：不是每个人都有实验室的 token 预算，挑一个最能学到的任务就够了。

文章最末尾还附了一张 Pangram 的截图：Fully Human-Written，AI 1%，Human 99%。一篇讨论验证的文章，用检测器来证明自己是人写的。可以把它当成一个轻松的注脚：在「什么算好」还没写成 spec 的领域，验证自己也得靠外部裁判。

![原文末尾配图：Pangram 检测结果截图——Fully Human-Written，AI 1%，AI-assisted 0%，Human 99%](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-ambition-agent-bottleneck-img-12-source-pangram-human-written.png)

回到最初那道算术题：把估算除以 30 真正暴露的，是哪些工作其实不该按旧节奏做。你的计划大概是在构建很贵的时候定下的；在让 agent 跑得更快之前，值得先问一句：今天重做计划，你还会这么排吗？如果不会，从现在开始改。

## 参考资料

- [Addy Osmani：Your Ambition is your Agent's Bottleneck（X 长文）](https://x.com/addyosmani/status/2128026328871952420)
- [Felix Rieseberg：How to be more ambitious: A tutorial for humans with models](https://felixrieseberg.com/how-to-be-more-ambitious-a-tutorial-for-humans-with-models/)
- [Paul A. David：The Dynamo and the Computer（American Economic Review 80(2), 1990）](https://econpapers.repec.org/RePEc:aea:aecrev:v:80:y:1990:i:2:p:355-61)
- [Paul A. David：Computer and Dynamo 工作论文（1989）](https://gwern.net/doc/economics/automation/1989-david.pdf)
- [Addy Osmani 官方简介](https://addyosmani.com/bio/)
- [Ronny Kohavi：My Experimentation Career Journey（访谈）](https://experimentationjobs.com/interviews/ronny-kohavi-my-experimentation-career-journey/)
- [Booking.com：The role of experimentation at Booking.com（Click. Magazine）](https://partner.booking.com/en-us/click-magazine/industry-perspectives/role-experimentation-bookingcom)
- [Nielsen Norman Group：Why You Only Need to Test with 5 Users](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/)
- [Astro Teller：Moonshots Matter（10x 与 10% 的原始出处）](https://www.astroteller.net/op-eds/moonshots-matter)
