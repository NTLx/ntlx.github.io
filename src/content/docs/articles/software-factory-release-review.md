---
$schema: starlight
title: 谁能跳过人工评审？CodeRabbit 的发布驾照
description: CodeRabbit 把人工判断集中到发布，对部分工程师开放评审豁免，也会在生产回归后收回。读完 Harjot Gill 的访谈，我想把这张驾照发给熟悉特定系统、能观察并接手故障的人。
date: 2026-12-02
category: ai-coding
primarySourceUrls: ["https://newsletter.pragmaticengineer.com/p/software-factories-and-code-reviews"]
---

CodeRabbit 的 CEO Harjot Gill 在 The Pragmatic Engineer 播客里说，他一个月经手了超过 5,000 个 PR。主持人 Gergely Orosz 问他，这些 PR 都在改什么。他举的例子里有修 CI、处理偶发失败的测试、改缓存。为了让更多改动过得去，他得花相当一部分力气修理这条交付流水线。

节目还附了 CodeRabbit 的周提交量原图。提交量从夏末开始明显上升，最后一周有所回落。这张图统计的是全公司的 commit，Gill 开场说的是自己一个月的 PR。前者能看出仓库里的活动突然密集了。要知道团队给客户交付了什么，还得往后追到发布。周提交图及下文两张分类图均来自 [Gill 随节目附上的原帖](https://x.com/harjotsgill/status/2114823385872224373)。

这场访谈里，我最想追下去的是 Gill 所说的「发布驾照」。CodeRabbit 能对部分工程师免去同行评审，也能收回这种资格。他给出的依据是发布造成的影响，以及工程师有没有跟进。

![发布驾照示意，评估风险、灰度放量、观察回归、调整豁免](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-02-software-factory-release-review-img-00-infographic-core-summary.jpg)

![CodeRabbit 公司周提交量，来源为 Gill 原帖](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-02-software-factory-release-review-img-01-source-coderabbit-weekly-commits.png)

## 在一次发布里找到需要细看的改动

按 Gill 的描述，CodeRabbit 的工程师会在 Slack 里看一批待上线的变更，根据风险提示决定放行，或者撤掉其中某项改动。PR 仍然留下了修改记录。团队的人工判断可以从拟发布的这一版开始，再沿着风险信号查到具体 PR。

这样一来，工程师得在批准前回答两个问题。第一件事是这项改动值不值得发。Agent 已经写好、测试也过了，依然可以关掉 PR。代码进了主干，团队往后就得照料它。第二件事是这次发布可能影响谁，出问题以后怎么停下来。几个看起来各自独立的小改动，如果同时碰到一个共享字段，合在一起就值得再看一遍。

Gill 举了大表迁移的例子。我会让发布摘要把风险说具体。迁移会不会锁住仍在接受写入的表？新版本开始写数据后，旧版本还读得回来吗？这个时候我会打开 schema 变更和迁移脚本。应用有自己的回滚步骤，数据一旦改写，恢复时间就得另算。CodeRabbit 自己的工程文章也按错误的代价区分审查深度，把客户数据、公共接口和架构变化列为需要明确评审的情形。[CodeRabbit 的评审原则](https://www.coderabbit.ai/blog/software-factory-review-gate)

## 灰度结束以后，凭什么继续放量

Gill 说他们常用特性开关先放一小部分用户，观察日志和性能，再逐步扩大范围。一次发布因此也可以是一场实验。实验能告诉你多少，取决于谁用到了新功能、等了多久、看了哪些指标。

假设新版本只是把报表里一个常用查询改成异步，灰度期间总错误率很平稳，但这段时间没人导出过大报表。这轮灰度只覆盖了普通查询。值班的人还要确认大报表的导出完成率和排队时间，再决定是否放量。Google SRE 对灰度的解释里有个朴素的要求，试用流量要能代表接下来要接入的流量，指标也要能反映本次改动。停留多久应由这两件事决定。[Google SRE 的灰度发布章节](https://sre.google/workbook/canarying-releases/)

![灰度观察示意，普通查询有样本，大报表导出没有样本](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-02-software-factory-release-review-img-02-comparison-canary-coverage.jpg)

可靠的验证同样可以发生在上线前。Gill 说团队用 TLA+ 给 Slack 机器人的消息队列和沙箱生命周期建模，查到了先前漏掉的竞态。这个例子里的问题很具体，关闭沙箱和收到新消息如果赶在一起，状态怎么变化？模型可以探索这些动作的不同顺序，至于实现能否遵守设计，还得另查。Hillel Wayne 在这档播客的另一集里建议，多数团队可以从属性测试入手。[Hillel Wayne 谈形式化方法](https://newsletter.pragmaticengineer.com/p/formal-methods-with-hillel-wayne)

## 一张驾照该覆盖多大的范围

按 Gill 的说法，有资格免人工评审的人若让回归在生产暴露太久，团队会追到引入它的 PR。多次出现这种情况，团队可以恢复同行评审，经观察期后再放行。我在[《谁在为 Agent 写的代码签字？》](https://ntlx.github.io/articles/who-signs-agent-code)里讨论过按变更风险分流。Gill 的做法还把发布者的履历纳入了决定。

我倾向于把豁免的范围写到服务和改动类型。熟悉报表查询的工程师可以自行发布有开关的查询优化，涉及共享数据表的迁移时仍应请维护者一起看。评估发布记录时，也得看故障暴露的范围和发现过程。发布者主动发现一处灰度回归并及时停止，提供的是一条监控和回退都起效的记录。客户先发现、问题留在生产迟迟无人处理，则暴露了另一项缺口。只按事故条数扣分，这两种行为会记成同一笔，主动报告也容易变成吃亏的事。

回归只靠客户发现的服务，还有一笔监测欠账。团队得能从异常指标查到本次放量，再找到上线的改动。OpenAI 的 Performance Factory 有一个可对照的做法。工程师评审性能修复，上线后由 Agent 再检查指标有没有回到基线。这个检查结果正好可以交给下一位值班的人。[OpenAI 的性能恢复流程](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)

## 吞吐量上去以后，维护工作会写进账单

Gill 发布的 CI 分类图统计了 1,953 个已合并的 CI PR。靠前的工作包括处理偶发失败与隔离测试、改善代码检出与依赖准备、复用构建产物。代码写得越快，越频繁地遇到这些原本还能忍一忍的等待。

![CodeRabbit 的 CI 工作分布，来源为 Gill 原帖](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-02-software-factory-release-review-img-03-source-coderabbit-ci-prs.jpg)

另有一张 CD 分类图，统计了 1,658 个已合并的 CD PR。部署编排是当中最大的一块，图里还列出了发布调度、灰度流量、重试和回退。看过这两张图，再听到「改成按发布评审」，就容易理解它的前提。有人得先把部署和回退做成接手的人能执行的动作。

![CodeRabbit 的 CD 工作分布，来源为 Gill 原帖](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-02-software-factory-release-review-img-04-source-coderabbit-cd-prs.jpg)

Gill 估计个人每月 AI 花费在 25 万至 27.5 万美元。节目还提到当时的 CI 供应商给出每年 1,300 万美元的报价。实际的年度 CI 开支，节目里也没有给出。对外卖开发工具的 CodeRabbit 有理由把一部分内部投入算作研发，团队碰到的 CI 问题可能也是客户的问题。把这套办法用到需求相对稳定的内部系统时，我会先看一次发布可以少等多久、回归能否更早发现、承担值守的人是否更少被打断。PR 图本身回答不了这几笔账。[访谈的 AI 成本章节](https://www.youtube.com/watch?v=4Cjb7691GJ8&t=3125s)

Gill 说 Agent 卡住时他会在凌晨 3 点起来补指令。他也希望把会话移到同事接得过来的环境，让班加罗尔团队在他睡觉时能继续处理。这张驾照发出去以后，我会看它能不能经得起一次交班。批准发布的人下线后，下一位值班工程师能不能查到灰度开到了哪里、哪个信号决定继续或暂停、出了问题手里的权限够不够？这几件事能交出去，团队才有余地把发布做得更频繁。

## 参考资料

- Gergely Orosz 对 Harjot Gill 的访谈与节目笔记。[The Pragmatic Engineer 原文](https://newsletter.pragmaticengineer.com/p/software-factories-and-code-reviews)
- 人工评审与发布驾照的原视频片段。[从 25:37 开始播放](https://www.youtube.com/watch?v=4Cjb7691GJ8&t=1537s)
- Gill 在谈 Rust 写前日志时引用的 Cursor Origin 设计。[Git at any scale](https://cursor.com/blog/git-at-any-scale)
- 节目提到的 CPU 容量问题。[The Pragmatic Engineer 的专题报道](https://newsletter.pragmaticengineer.com/p/the-pulse-a-new-trend-of-cpu-shortages)
