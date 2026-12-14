---
$schema: starlight
title: 一场能改排期的试用
description: Jeff Patton 做自己的故事地图插件时，也是一上来就写。读完他的复盘，我想把原型省下来的时间用在一次真实交接上，看见用户卡在哪儿，也让这次观察来得及改变排期。
date: 2026-12-14
category: engineering
tags: ["产品管理", "AI", "软件工程"]
primarySourceUrls: ["https://www.lennysnewsletter.com/p/a-grounding-conversation-on-what"]
---

Jeff Patton 写过一本教人画用户故事地图的书。轮到他给 Claude 做一个故事地图插件，他直接动手了。插件越写越顺，他一路加功能。等坐到别人旁边看他们用，他才发现，有好些用法自己压根儿没想过。[他后来写了一篇复盘](https://jpattonassociates.com/story-mapping-claude-plugin/)，承认自己开工前没给这个插件画过一张故事地图。

访谈里 Patton 说，AI 让我们更快地做蠢事。他自己的插件已经能跑起来，本来让 Patton 有机会更早地请人试用。同样的速度也让他很容易再加点东西，等做得更像样了再给人看。我想知道的是，代码提速以后，第一次有机会推翻设计的反馈，能不能也提前？

![假设的报销流程，从收到退回通知到审核人接手](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-ai-product-learning-img-00-infographic-core-summary.png)

## 演示结束以后，谁还得用它？

Patton 在节目里讲了一家有 265 万用户的公司。它要把一项新服务塞进原来的产品，团队说赶不及，管理层后来找到了愿意用 Claude 承接的外部团队。东西做出来了，用户反应很差。Patton 没透露公司名字，也没具体说用户讨厌哪个改动。这个故事能说明的，是做得出来和用得下去之间有一段路。节目只交代了发布后的反应，关于用户怎样试用、在哪儿卡住，我们没有更多细节。[节目原页](https://www.lennysnewsletter.com/p/a-grounding-conversation-on-what)

Patton 借了 Alan Cooper 的「跳舞熊」来形容这类错觉。你看见熊跳舞，惊讶的是它居然会跳。同样，团队最知道原型来得有多快，难免用刚才的生成过程给眼前的界面加分。用户没坐在旁边看那段过程。原来每天都能快手办完的事，现在多等一次、多问一个人，他们感受到的是这笔新账。[Cooper 的原书节选](https://www.oreilly.com/library/view/inmates-are-running/0672326140/ch04.html)

![Jeff Patton 访谈，Lenny’s Podcast 官方节目缩略图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-ai-product-learning-img-01-episode-thumbnail.jpg)

Patton 把这笔账拆成三层。上线了审批助手，这是团队交付的东西。申请人被退回之后能自己补好材料，这是用户得到的结果。运营团队少花时间来回催办，才是公司有望得到的收益。上线可以按交付单确认，后两层得等事情走完才看得见。聊天次数涨了，甚至可能是因为申请人反复问同一个问题。

## 用原型试一次真的交接

访谈里，Lenny 提到 Gergely Orosz 的问题。实现变快以后，详细的前期规划会不会重新划算？Patton 翻回了 Winston Royce 那篇经常被当成瀑布模型出处的论文。原文讲的是大型软件，Royce 担心有些时序和存储约束要等到测试才会暴露，届时一个发现可能把团队推回需求阶段。他在图 7 提出的办法，是把关键部分先做一遍缩小版。前移的是可以作出判断的时刻。[Royce 原论文](https://www.praxisframework.org/files/royce1970.pdf)

![Royce 原论文图 7，小规模试做如何反馈到正式开发](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-ai-product-learning-img-02-royce-figure-7.png)

在产品里，我想把这件事落到一次真的交接。假设我们要给内部报销做一个助手。先找一位申请人和一位审核人，拿最近退回的一笔申请，把敏感数据换掉。请两个人从收到退回通知开始，各自按平时的办法走。申请人怎么知道缺的是哪张凭证？补好之后，审核人从哪里接手？如果原审核人刚好休假，谁能接着办？

这是一张很小的用户故事地图。横着排的是人从收到通知到事情办完的动作，下面再放每一步可能用上的界面或办法。有了这条线，可以请 Claude 快速搭出通知和补交入口，约同样的角色试一遍。假如申请人看到明确的退回理由就知道去哪里补，聊天功能可以先缓一缓。假如审核人还是收不到补交提醒，原型下一轮就该先改交接。故事地图先把这两种结果说清楚，免得每次演示结束，剩下的动作都是再做一个功能。

我们[写 Sherif Mansour 时](https://ntlx.github.io/articles/ai-product-team-judgment)曾提到 Confluence 用户拿红绿星星标任务进度。工程师进了用户访谈，才听见一个看起来像界面偏好的行为，原来是团队在追谁把事情办完了。报销的例子也是如此。只听申请人评价聊天界面，审核人接不到材料这件事依然可能漏掉。值得挑进原型的那段流程，常常就藏在两个人交手的地方。

## 让试用结果改一次排期

Patton 判断一个团队时，会问他们最近有没有见过用户，上一次上线后有没有去看变化。Marty Cagan 会问团队接到了什么。有的团队拿到一道自己有权解的题，有的收到一份已经定了日期的功能清单。如果聊天入口已经向上承诺，就算试用发现补交通知更紧急，团队也可能只能把这个发现写进纪要。[Cagan 谈产品团队与功能团队](https://www.svpg.com/product-vs-feature-teams/)

接下来真要上线试，我会先留意退回后的原任务能不能继续。申请人有没有找人问、有没有补错材料、审核人多久接着办。把这些放回原来的处理方式里比较，也看补交变顺之后，审核人是不是多担了一份确认工作。这样一来，使用数据回来时，手上已有一个可以改主意的决定，比如先留下退回提示，把聊天入口移出本次发布。

我挺喜欢这个小得有点不起眼的结果。原型做得快，团队就能带着具体东西去见人。等那个人把用不上的部分指给我们看，他也还有机会让我们少发一点东西。

## 参考资料

- [Lenny Rachitsky 与 Jeff Patton 的访谈和节目说明](https://www.lennysnewsletter.com/p/a-grounding-conversation-on-what) · [官方视频](https://www.youtube.com/watch?v=asPA1ke_c8c)
- [Jeff Patton 回顾开发 Claude 故事地图插件](https://jpattonassociates.com/story-mapping-claude-plugin/) · [故事地图早期教程](https://jpattonassociates.com/the-new-backlog/)
- [Gergely Orosz 关于前期规划的提问](https://x.com/GergelyOrosz/status/2120058798178009574) · [Winston Royce 论文原文](https://www.praxisframework.org/files/royce1970.pdf)
