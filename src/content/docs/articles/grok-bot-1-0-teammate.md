---
$schema: starlight
title: 他们给 skill 记折旧：Grok Bot 1.0 里那套会自己消失的工程
description: Grok Bot 团队一个月提了 11,000 个 PR，不到两成是新功能。这期访谈真正有价值的地方，是他们把 skill 和 harness 当成会折旧的负债：默认不进上下文、把事故提炼成原则、目标是让插件自己消失。
date: 2026-12-04
category: ai-agents
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/deep_dive_on_grok_bot_1_0_lauren_tan_matt_palmer_spacexsi"]
---

我给自己的编码 agent 维护过一个目录，里面躺着几十个 skill 和规则文件。有几条是踩坑之后写的，有几条是从别人的配置里抄来的，还有几条我自己都记不清为什么在那里。有天想删掉其中一条，发现说不清它到底还在不在起作用：删了怕出问题，留着又不知道它在占什么。

所以读 Latent Space 这期 [Grok Bot 1.0 的深聊](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/deep_dive_on_grok_bot_1_0_lauren_tan_matt_palmer_spacexsi) 时，我最想知道的不是 1.0 加了什么功能。官方发布文已经把三条改进写得很清楚：bot 可以分享给团队、进 Slack 和 Teams、进视频会议；bot 会主动发现该做的事；浏览器、文档和演示更可靠。这些是产品说明。

两位嘉宾 Lauren Tan 和 Matt Palmer 聊的却是另一件事：他们自己每天维护的那套东西到底该怎么算账。听完之后，我把开头那个问题换了个问法。这批文件的麻烦在于它们会折旧，而维护的人通常没给它记折旧；只问资产还是负债，问不出该留哪一条。

![给 skill 记折旧：Grok Bot 1.0 的工程账本](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-04-grok-bot-1-0-teammate-img-00-infographic-core-summary.png)

## 一个月 11,000 个 PR，不到两成是新功能

先把那组容易被误读的数字摆出来。Lauren 在 CODE 2026 的演讲里说，团队上个月向生产环境提了 11,000 个 pull request；在本期节目里她又补了一句，这些 PR 里“也许不到 20% 是去做新功能的”，其余都花在打磨、修 bug、让应用更可靠、更快上。

这组数字旁边还有几个：PR 被回滚的比例按相对值算在下降，稳定在 0.5% 左右；团队每天切一个 stable 版本；10 月有 227 个人至少贡献过一个 PR。这些是她自己给的，没有第三方审计，但方向足够清楚。

把 11,000 读成“11,000 个功能”是错的，这一点她自己强调过。更值得看的是构成：绝大部分产能没有流向前台，而是流向了让已有东西不坏。这在传统软件团队里也成立，只是比例不会这么极端。当写代码变得便宜，瓶颈就从“能不能做出来”挪到“做出来的一堆东西怎么不被堆死”。

这也是我读这期节目时第一个被纠正的判断。我原以为 1.0 的发布意味着一次能力跃迁，听完发现它更像一次清理之后的结算：新增的部分不多，可靠性与协作被补上了，界面上的按钮数量和发布时相比“没有太大差别”。

## skill 常驻上下文，还会互相挤占

Lauren 讲 skill 的成本结构那段很具体。skill 的 name 和 description 会进入上下文，所以 skill 越多，描述之间会互相挤占；她甚至说“存在另一个 skill 这件事本身，可以影响你这个 skill”的效果。她给的经验上限是 100 个，并强调这是实用上限，不是理论极限。

我原来把 skill 目录当成工具箱，越多越全越好；按她的说法，它更接近一块固定大小的公告板，每贴一张就挤掉别的空间，贴到一定数量之后，谁也看不清。

![常驻公告板与按需抽屉的对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-04-grok-bot-1-0-teammate-img-01-comparison-always-on-vs-on-demand.png)

她的处理方式是把默认状态反过来。PStack 里所有 skill 都带一个 front matter 字段 `disable-model-invocation`，作用是告诉 harness 不要把这段描述自动塞进上下文窗口，需要时再显式调用。她还要求正文保持短，细节放到 assets 和 references 里，理由是早期很多 skill 的正文能写到一万字，读起来不知道它到底在干什么。

我把这套做法理解成资产管理，而不是省 token 的小技巧。省 token 是结果，真正的决定是：默认不可见，被调用时才付出成本。这个默认值一改，整个目录的性质就变了：原来它像一份常驻的说明书，现在更像一排按需打开的抽屉。

如果要落到可检查的动作，我自己会做三件事。把当前所有常驻上下文的东西列一遍，标出最近两周真正被用过的那几条；把没被用过的改成显式调用，或者干脆删掉；给保留下来的每一条写一句“它解决的是哪类问题”，写不出来的就是该删的。

## 把事故写成条目，是 overfitting

更让我改做法的是 Matt 提的一个反例。他说有人会这样用 skill：遇到一个真实的 bug，就让 agent 记下来，“以后绝对不要再犯”。结果你得到的是一张 bug 清单。Lauren 接过话，直接给这种行为起了名字：overfitting。

这个判断区分了两种知识。条目是事故的快照，一条对应一次具体的翻车；事故会不断发生，条目就会不断增长，最后变成一份没人读的流水账。原则是对事故的收敛，它不记“上次那个函数报错”，而是记“如果两个修法共享同一个前提、又都卡在同一个关卡上，就该回头质疑前提”。

PStack 里有一条叫 `attack the premise` 的原则型 skill，触发条件写得很干脆：两个或更多修法共享同一个前提、又都卡在同一个关卡上时适用。它不指向任何具体 bug，却能覆盖一整类卡住的情形。

这条区分解决了我开头那个困境。我删不掉某条规则，往往是因为它记的是一次具体事故，删掉就像把那次教训也删了。但如果把它重写成原则，事故本身就可以丢掉，原则留下来还能覆盖别的场景。条目会随事故增长，原则会随理解收敛，这两条曲线的方向是相反的。

![事故条目不断堆高，原则压成一张纸](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-04-grok-bot-1-0-teammate-img-02-comparison-entries-vs-principles.png)

## 他们的目标，是让插件自己消失

节目后半段有个容易被忽略的说法。Lauren 说她预期 PStack 会逐渐收敛成几条原则型 skill，“也许到某个时候就删掉，因为 agent 默认就会这么做”，然后她给了一个更狠的预测：PStack 会成为一个消失的插件，一两年之后可能就没有 PStack 了。

这不是谦虚。她接着解释了原因：做 harness 的人干的是“还没被训练进模型的那部分”，system prompt 里的东西是 bug fix，skill 里的东西也是 bug fix，都是因为模型现在还不会。模型变强，这些补丁就该拆。她估计 harness 现在“在替模型扛一部分”，六个月到一年会继续收缩。

这里要加一个限定，她自己也加了。她说的收缩有一个前提：模型持续变强。而且有两类东西不在这个前提里。一类是还没进权重的新体验，新产品、新交互形态，仍然可能需要定制 harness。另一类是多人协作里的身份与社交线索：模型并不太清楚“现在是谁在说话”，也不太能判断对面是 head of product 还是刚来的实习生，而这恰恰是 Team Bot 这类产品最需要的东西。

她举的例子很具体。每个 bot 都能进 Slack，所以 bot 之间会互相协作：她让自家的 bot 去找同事 Ian 的 bot，“聊清楚这件事，然后带一个 PR 回来”。她的评价是“能用，但可以更好”。

折旧表里最难分的一格就在这里。同样是 harness 里的一条规则，有的是“模型还不会”，半年后该删；有的是“产品形态本身要求”，只要还做多人协作就还在。分不清这两类，折旧表就会把该留的东西也删掉。

![模型变强，插件一层层被拆掉](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-04-grok-bot-1-0-teammate-img-03-framework-scaffolding-removed.png)

## 意图是删不掉的那部分

Lauren 提到她最喜欢的一个 skill，叫 In Your Own Words，只有一句话：让 agent 用自己的话把你刚才说的复述一遍。她说这句话解决的是“你到底听懂了没有”，而这件事在模型能连续工作几小时、几天之后变得更重要。

她把结论说得很直接：agent 已经能默认打印出不错的代码，瓶颈变成了 intent。她举了自己做音乐的例子。她没有音乐背景，缺少描述想要音色的词汇，于是用这个 skill 反复确认，“你到底理解我要的是什么”。

Matt 从另一个方向补了同一件事。他做很多视频，如果不知道 easing curve 是什么，就很难让 agent 做出想要的那种动画；而这些词是在和 agent 沟通的过程中学会的，和学写代码是同一种过程。

这段谈话划出了折旧表的边界。工具层面的东西会折旧：skill 文件、harness 补丁、上下文里的默认描述，都会随模型变强而失效。但“把想要的东西说清楚”这项能力不会折旧，它只会从写代码的手艺，变成提问和确认的手艺。

![两个对话气泡之间来回确认](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-04-grok-bot-1-0-teammate-img-04-scene-in-your-own-words.png)

Lauren 讲过一个能说明这点的观察。Grok Bot 刚做出来的时候，她觉得对非工程师来说像 iPhone 时刻：GTM、财务的同事第一次有了能做非编码工作的 agent。但她也说，把自己每天做的事翻译成自动化，本身就是一项技能，“其实相当难”。

这句话把“工具会变强”和“人会用工具”分开了。前者是团队能控制的，后者不能。

## productivity theater 是折旧管理的反面

访谈快结束时，主持人问什么样的状态算走过头。Lauren 给了一个很好用的自查：你这周花了一千亿 token，你 ship 了什么？如果没有答案，那就是她说的 productivity theater。

她用了工厂的比喻：我建了一个工厂，流水线很漂亮，但这个工厂什么都不产出。她还把这个问题归结成一个更朴素的问题：你的目标是什么，你想做成的那件事做成了吗？如果目标是把东西发出去，而你所有时间都花在配置环境上，那笔 token 的钱就花错了。

这个自查也给折旧表提供了一个校验标准。维护 skill、优化 harness、重构配置，都可以是正经工作，也都可能是 productivity theater。区别不在动作本身，而在有没有产出。她反复提到团队用 feature flag 试想法、不达到内部 PMF 就不发布、而且一直在 unshipping，说的是同一个道理：删除与不发布，和新增一样是产品动作。

需要说清楚这些数字的性质。11,000 个 PR、不到两成新功能、0.5% 的回滚率、227 个贡献者、每天一个 stable 版本，都来自 Lauren 自己的演讲和这期节目，属于公司自述；changelog 上“最新 1.7.0，2026 年 12 月 3 日，69 个 release”可以自己点开核对，但它仍然是产品页的自述。节目里主持人给的 9 月 40 万周活、10 月 80 万付费周活，是媒体口径，不是官方博文里的数字。这些能说明团队如何描述自己的工作，不能当作独立基准。

还有一层边界。这套折旧逻辑建立在模型继续变强的假设上。如果模型进步停滞，“等模型学会就删掉”就变成了空头承诺，被删掉的补丁没人补回来，配置会以另一种方式变成技术债。Lauren 自己用的词是 “maybe”，六个月到一年是估计，不是承诺。

所以我把开头那个目录的处理方式改了。不再问某条规则该不该留，而是问它属于哪一类：是模型还不会做的事，是产品形态要求的事，还是我自己还没想清楚的事。第一类记上复查日期，第二类保留并写清理由，第三类先删掉，等它真的再次出现再说。

## 参考资料

- Latent Space: Deep Dive on Grok Bot 1.0 — Lauren Tan & Matt Palmer, SpaceXSI：https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/deep_dive_on_grok_bot_1_0_lauren_tan_matt_palmer_spacexsi
- Lauren Tan, All Code Is Slop (Except Mine), AI Engineer CODE 2026：https://ai.engineer/code/2026/talks/lauren-tan
- Introducing Grok Bot 1.0（2026-11-11）：https://grok.com/news/grok-bot-1-0
- Introducing Grok Bot beta（2026-08-11）：https://grok.com/news/introducing-grok-bot
- Grok Bot changelog：https://grok.com/product/bot/changelog
- Grok Bot 产品页：https://grok.com/product/bot
- PStack（cursor/plugins 仓库）：https://github.com/cursor/plugins/tree/main/pstack
- SkillOpt, Microsoft Research：https://microsoft.github.io/SkillOpt/
- 站内延伸：把决定压到离证据最近的地方：https://ntlx.github.io/articles/grok-bot-one-month
