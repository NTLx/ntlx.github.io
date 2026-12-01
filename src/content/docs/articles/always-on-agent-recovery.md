---
$schema: starlight
title: 一条待审批消息，为什么会让新闻监控停下来
description: OpenRouter 的常驻 Agent 等待发送审批时，会跳过 Hacker News 搜索。恢复后，滚动检索窗口可能已经漏过积压期间的条目。
date: 2026-12-01
category: ai-agents
primarySourceUrls: ["https://openrouter.ai/blog/tutorials/build-always-on-ai-agent/"]
---

读 OpenRouter 的常驻 Agent 教程时，我在流程图上停了一下。定时器醒来以后，先问上一轮有没有一条消息在等审批。如果有，程序就先看人有没有给出决定。没人作出决定时，即使 Hacker News 上出了值得看的新东西，Agent 也会跳过搜索。

这个安排很适合演示怎样暂停并恢复一次工具调用。放进每天都要交付的监控任务里，它会把是否继续搜索也交给审批进度。你没空点发送，程序就停在原地。

![假设情景中，周五新帖落在周一恢复搜索时的 48 小时窗口之外](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-always-on-agent-recovery-img-00-infographic-core-summary.webp)

## 等审批的时候，定时器在做什么

OpenRouter 的例子有两种输出。模型筛出相关条目，再把它们写进本地摘要。适合发到团队频道的消息需要人批准，教程里的示例工具只打印日志，给接入聊天 API 留了位置。

原文的流程图里，左边的定时器先走到中间的审批判断。有待批调用时，流程沿着黄色分支往下等决定。右边的模型调用、搜索和摘要都在另一条路上。这个选择出自示例程序的调度逻辑。SDK 负责保存暂停的对话以及待审批调用，程序自己决定这段时间还要跑哪些工作。

![OpenRouter 原文调度流程图，待审批路径沿黄色分支等待决定](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-always-on-agent-recovery-img-01-flowchart-openrouter-scheduled-check.png)

搜索工具只看最近 48 小时内发布的故事。假设周五傍晚挂起一条通知，周五晚上又出现一篇有用的帖子。等到周一上午有人处理审批，那篇帖子已经出了检索窗口。就算恢复顺利，下一次搜索也会把它排除在外。这是从示例代码推出来的情形。

教程为已经抓到的内容做了另一层保护。新 ID 先留在 `fetched.json`，一轮结束后再归入 `seen.json`。这样重启时可以继续处理已经拿到的材料。周五晚上的帖子没经过搜索，自然也没有留下 ID。看着摘要文件没有更新，值班的人很难分辨这段时间究竟没出新东西，还是根本没查过。

## 让审批只管它要批准的那件事

个人速读可以容忍这类空白。有些新闻过了一整个周末，本来就不必补进周一的阅读列表。遇到这种需求，我愿意沿用教程的单会话做法，少维护一套积压状态。团队如果把这份摘要当作产品发布或项目动态的监控，漏看的代价就得单独算。

我在《[Agent 暂停以后，任务得有人接着管](https://ntlx.github.io/articles/always-on-agents)》里谈过，恢复时要靠外部凭据确认动作有没有发生。这份教程让我沿着时间往前追了一步。团队成员此刻要决定的是某条消息能不能发给大家。继续搜集公开条目、整理本地草稿，通常用不到这份授权。

让只读采集照常跑，发送请求单独等待处理，是一种改法。轻量一点，也可以保留单轮处理，每次把实际查过的范围记下来，恢复时按上次查到的时间补扫停顿期间的条目。补查仍要面对搜索结果上限和分数变化。如果任务在意每条记录的覆盖，就得验证来源是否支持按时间分页，必要时保存采集到的条目，别只记它们的 ID。

![持续搜索可以继续写本地草稿，团队消息仍要等待批准](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-always-on-agent-recovery-img-02-comparison-collection-and-approval.webp)

我会给这样的监控做一次周末演练。挂起一条待发消息，往测试输入里放进一篇按规则应该收录的帖子，再把时间推过窗口，最后恢复任务。打开摘要就能看到那篇帖子有没有留下来，检查发送记录也能看到审批生效前有没有外发。只要摘要里找得到那篇帖子，发送日志又保持空白，团队就有理由让这两项工作在不同的节奏下继续。

## 参考资料

- [OpenRouter 原文和调度流程图](https://openrouter.ai/blog/tutorials/build-always-on-ai-agent/)
- [OpenRouter Agent SDK 的工具审批与状态持久化](https://openrouter.ai/docs/agent-sdk/call-model/tool-approval-state)
- [Hacker News Search by Algolia](https://hn.algolia.com/api)
