---
$schema: starlight
title: 把配送功能交给 Codex 之前，团队得决定什么？
description: Figma 用一个虚构的配送项目演示了怎样把设计交给 Codex。配送图标的显示条件、地图原型和计划上的评论，分别说明了团队需要交付哪些决定，又该把哪些问题留给人确认。
date: 2026-12-11
category: ai-coding
primarySourceUrls: ["https://www.figma.com/blog/workflow-lab-specs-and-the-figma-agent/"]
---

Figma 的配送演示里，地图上的商品卡片旁有个小货车。设计师加了一条标注，只有支持配送的商品才显示这个图标。如果只把画面交给编码 Agent，小货车很容易变成每张卡片都有的装饰。读到标注，接手的人才知道，这里需要一个判断，也可以用一件不支持配送的商品来验收。

读这篇 Workflow Lab 时，我最想知道的是，这么短的一条规则，怎么从画板传到代码里？Figma 的做法是先把规则和它所指的画面放在一起，再把实施计划交给 Codex。演示快结束时，工程负责人还停下来，请设计师修改了计划里的一处细节。这个停顿让我重新看了一遍交接前的工作。

![配送功能的交接过程，从汇集资料、审阅计划到交给 Codex](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-figma-specs-design-handoff-00-infographic-core-summary.jpg)

## 地图能演给你看，配送条件得写清楚

Pickup 是 Figma 虚构的二手交易应用。团队打算只在一座城市试点配送，最初连城市都没定。工程负责人通过 Figma Agent 调用 Hex，把各城市的使用和订单数据带进画布，与地图并排看。在演示里，团队选了班加罗尔。交接时，编码 Agent 需要据此理解试点范围。想知道为什么选这里，可以回看当时的城市比较。

![Figma 原图｜模拟城市使用报告与地图并排，供团队比较配送试点](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-figma-specs-design-handoff-01-source-city-comparison.png)

地图原型要传递的是另一类信息。商品挤在一起时怎么聚合，拖动地图时动画怎么过渡，都可以在画布里运行的代码图层上试一遍。配送流程图和技术规格则回答买家、卖家和配送员各做什么，以及怎么上线和观察运行情况。计划里的组件要求可以直接指向地址组件和用法说明。以前写 Figma 设计编辑，我谈过画布上的一个标签究竟连着组件库里的哪个组件。到了工程交接，同样值得沿这条关系找下去。接手的人能确认代码该复用哪个组件，再查它已经处理了哪些交互状态。[关于 Figma 设计编辑的读后感](https://ntlx.github.io/articles/figma-editing-model-reading-notes)

![Figma 原图｜绿色标注要求仅对支持配送的商品显示小货车，橙色标注要求使用本地货币](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-figma-specs-design-handoff-02-source-design-annotations.png)

## 哪些话已经可以照着做？

Figma Agent 根据团队预设的指令生成实施计划。工程负责人展开计划，核对组件、测试、可观测性和上线安排。遇到一处不准确的细节，他请 Figma Agent 提个改法供自己审阅。另一处需要设计师确认，他就在相应段落点名请同事修改。复核之后，他才把 Spec 链接交给 Codex。

![Figma 原图｜实施计划上被高亮的配送条款、锚定评论和地址组件规范链接](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-figma-specs-design-handoff-03-source-plan-comments.png)

假设探索阶段有一张旧原型，在每件商品旁边都画了小货车，而评审过的标注写着「仅对支持配送的商品显示」。编码 Agent 可以按这条规则做出显示和隐藏两种状态。代码又该从哪里知道商品支持配送？如果现有接口没有这个信息，Agent 就应该把缺口提出来，请团队决定数据从哪来。光凭原型里有什么商品，推不出这个接口的行为。

我会把这类审查放在交接前。流程和界面有好几版时，实施计划应该明确指向团队选定的版本。还有分歧，就写清谁来确认、哪部分先等一等。这样地图聚合可以先做，图标的显示条件也能先写成测试。上线时要用的资格数据，等接口约定清楚了再接。

演示最后，Codex 通过 Figma MCP 从 Spec 链接读到计划和相关设计资料，团队随后可以评审和测试实现。换成团队现有的工单、文档和原型也可以试这个办法。找一条容易漏掉的规则，让一位没参加设计评审的同事接手。如果他能说清在哪种情况下显示小货车、从哪查资格、缺信息该找谁，交给 Agent 的这份材料才算准备好了。

## 参考资料

- [Figma Workflow Lab：用 Specs 和 Figma Agent 整理实施计划](https://www.figma.com/blog/workflow-lab-specs-and-the-figma-agent/)
- [Figma Workflow Lab：在画布上用代码图层比较 Pickup 原型](https://www.figma.com/blog/workflow-lab-build-with-code-on-the-canvas-using-the-figma-agent-and-code-layers/)
- [Figma Specs 官方指南](https://help.figma.com/hc/en-us/articles/44049066011671-Guide-to-Specs-in-Figma)
- [Figma MCP 如何把设计资料交给编码工具](https://www.figma.com/blog/the-tldr-on-mcp/)
