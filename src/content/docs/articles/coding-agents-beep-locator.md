---
$schema: starlight
title: 五台设备找到一声蜂鸣：编码变便宜后，工程师的工作转向哪里
description: AI 代理能接手大量实现和试错，但问题如何被建模、结果如何被验证、工作何时结束仍要有人判断。Simon Willison 的寻声项目，把代码变便宜后的工程工作展示得很具体。
date: 2026-11-30
category: ai-coding
tags: ["AI Coding", "AI Agents", "软件工程"]
primarySourceUrls: ["https://www.lennysnewsletter.com/p/coding-is-solvednow-what-do-we-do"]
---

一间塞满纸箱的房间里，有个设备隔一阵就叫一声。声音不够连续，站在屋子中央也难辨方向。Simon Willison 本来可以逐个打开箱子，最后试了另一个办法：把几台闲置的手机、平板和电脑变成一组麦克风，让 coding agent 帮他找声音的位置。

在他的项目记录里，系统把蜂鸣位置缩小到约 40 厘米范围。Willison 翻开对应那堆箱子，找到一个急需换电池的一氧化碳探测器。[他记录了 Beep Locator 的实现过程](https://simonwillison.net/2026/nov/9/mysterious-beeps/)，页面上还放了定位界面的截图。

![Beep Locator 的问题定义、测量和现场核对流程](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/coding-agents-beep-locator-00-infographic-core-summary.png)

Lenny Rachitsky 访谈里，Willison 说过去半年自己写的代码约有 98% 是 AI 替他写的。这个数字很醒目；我读完更在意的却是那间房子：代码写得再快，仍要有人决定机器该听什么、怎么判断它听对了，以及什么时候可以去翻那只箱子。

![Lenny's Podcast 中 Simon Willison 的节目封面](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/coding-agents-beep-locator-01-source-episode-cover.png)

## 先把一声蜂鸣变成能测量的问题

这个项目有一段值得看清的技术细节。Beep Locator 不是让模型直接“听懂房间”。它把多台设备接入浏览器麦克风，让它们同时收集声音；当某台设备捕捉到蜂鸣，系统再让一台设备发出同步 chirp，供其他录音对齐。随后，程序根据各个设备收到声音的时间差估计声源位置。

Agent 找到的旧论文 [BeepBeep](https://www.microsoft.com/en-us/research/publication/beepbeep-a-high-accuracy-acoustic-ranging-system-using-cots-mobile-devices/) 确实提供了有用的方向：用普通设备上的扬声器和麦克风估算设备之间的距离。但论文解决的是设备间测距，不是直接定位房间里已有的报警声。Beep Locator 还要把蜂鸣检测、录音对齐和多点定位接在一起；[项目代码说明](https://github.com/simonw/beep-locator)也把这几部分分开列了出来。

![BeepBeep 的设备间测距与 Beep Locator 的房间声源定位对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/coding-agents-beep-locator-02-comparison-beepbeep-locator.png)

更能说明工程工作的，是自动校准并不顺利。Willison 加了 rough mode，自己把设备点位拖到大致位置，再让声音测量修正。他还加上拍手测试，看系统能不能定位一个已知声源；蜂鸣出现后，他回放各台设备的录音，确认地图上标出的确实是那声蜂鸣。系统能给出坐标，Willison 则用拍手和回放检查坐标是否可信。

## Agent 会找路，人得替结果接上现实

这个项目里的方案和实现来自双方。Willison 说，Agent 找到了 BeepBeep 论文、构建出应用雏形，还能根据运行情况继续改代码；他的项目记录也列出许多由他追加的功能要求。

人仍然参与了几个决定结果是否可信的环节：设备在房间里的粗略位置、用拍手来测试、通过回放确认事件，最后到相应的箱子旁找到探测器。这里的工程经验不是“我亲自写出了每个声学算法”，而是能把目标、测量手段、测试样例和现实中的结果连起来。

我以前写过一篇[关于专家经验的文章](https://ntlx.github.io/articles/claude-code-expertise)，讨论一份使用研究如何衡量经验与验收能力。Beep Locator 补上了一个现场案例：人的判断具体落在设备位置、测试声源和录音回放上。Agent 可以提出并生成步骤，工程师还得对照房间里的实际情况检查它们。

这也是我对“coding is solved”的理解边界：一部分实现工作确实能交给 Agent 长时间运行，特别是目标清楚、结果可测、失败后能重试的任务。它没有自动解决软件该做什么、实际环境是否提供了正确观察、以及测量结果是否足以支持结论。

## 产出变快以后，人的注意力成了新成本

访谈里，Willison 一边谈代码产出提速，一边描述自己进入 AI mania：新点子一个接一个，多个项目同时转动，兴奋压过了休息。他回忆某个周日同时推进六个项目，来回切换非常耗费脑力。他早前用“Deep Blue”称呼工程师面对技能被自动化时的失落感，[文章](https://simonwillison.net/2026/feb/15/deep-blue/)记录了这个词的来历。访谈也把数学家 Steven Strogatz 对 AI 的感受拿来类比；[Cornell 对 The Daily 访谈的介绍](https://as.cornell.edu/news/when-ai-comes-your-purpose-life)确认了这场讨论，但不同职业的变化不能简单画等号。

对我来说更实际的一点是：能同时启动的工作变多，不会自动增加人的注意力。项目一多，人就得在更多结果之间切换和验收。Willison 的体验是个人案例，不能当作普遍规律；它至少提醒我们，衡量 Agent 的价值不能只看它生成了多少代码，还要看人是否更快得到可靠结果，以及工作节奏是否仍由人掌握。

所以，在我看来，编码正在从工程师日常中退到后台，问题定义、反馈设计和完成判断被推到前台。写代码的责任可以交给 Agent；它是否解决了现实中的问题，工程师仍要负责。纸箱里的蜂鸣声最终找到了来源，正是因为人和系统把目标、测量与现场确认接在了一起。

## 参考资料

- [Coding is solved—now what do we do? | Lenny's Podcast with Simon Willison](https://www.lennysnewsletter.com/p/coding-is-solvednow-what-do-we-do)
- [Locating the source of a mysterious beep with Claude | Simon Willison](https://simonwillison.net/2026/nov/9/mysterious-beeps/)
- [BeepBeep: A High Accuracy Acoustic Ranging System using COTS Mobile Devices | Microsoft Research](https://www.microsoft.com/en-us/research/publication/beepbeep-a-high-accuracy-acoustic-ranging-system-using-cots-mobile-devices/)
- [BeepBeep original ACM paper (PDF)](https://www.cs.purdue.edu/homes/chunyi/pubs/sensys106-beepbeep.pdf)
- [Beep Locator source code](https://github.com/simonw/beep-locator)
- [Deep Blue | Simon Willison](https://simonwillison.net/2026/feb/15/deep-blue/)
- [When AI comes for your purpose in life | Cornell Arts & Sciences](https://as.cornell.edu/news/when-ai-comes-your-purpose-life)
