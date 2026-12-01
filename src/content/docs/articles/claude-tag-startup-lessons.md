---
$schema: starlight
title: 在 Slack 里纠正 Claude 之后
description: Claude Tag 让同事看到一项工作如何被追问和改正。读完 Anthropic 的创业公司指南，我想用下一次相似请求来检验它的价值，看看谁还要重讲一遍背景，哪些改正已经写进团队维护的规则。
date: 2026-12-01
category: ai-agents
primarySourceUrls: ["https://claude.com/resources/articles/claude-tag-guide-for-startups"]
---

有份运输文件在网页里能新建，可打开一笔已有的交易，打印视图还是出不来。Anthropic 的 Claude Tag 指南里，Orderful 的 Slack 截图保留了这个差别。两种操作走不同的代码路径，最初只接通了新建的那条。后面的消息说，测试补上了，已有的交易也拿来对着打印视图验过。

往前翻，这项工作是从客户经理的一次跟进开始的。Orderful 的网页端缺少对 753 运输指示请求的支持，产品经理在 Slack 里叫来 Claude。Claude 先要了真实文件样本，再开草稿 PR。配套的 754 回复随后也进入了开发。原文用了这个例子讲从讨论串到上线可以多快。我读这段时，反复看的是截图里那次补查。**下次有人说某种单据“支持了”，整条讨论串里的人都知道还可以问一句，已有的交易打开来试过吗？**

![纠正后的两种去向。个案背景留在讨论串，共用规则更新到测试或定义](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-claude-tag-startup-lessons-img-00-infographic-core-summary.png)

![Orderful 用真实交易检查打印视图。图源为 Anthropic 指南，名字和图片已由原文替换](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-claude-tag-startup-lessons-img-01-scene-orderful-print-view.png)

## 一件活做完，旁边的人学到了什么

指南访问了八家创业公司，谈到值班分流、从讨论生成 PR、问公司内部问题、自助查数和例行交接。我最喜欢的是 Valence 的一张小图。两位同事在频道里致谢。她们看着另一位同事和 Claude 把一件事弄清楚，觉得这过程本身就值得学。有些问题，光看最后一句答复，想不到熟悉业务的人是从哪里查起的。

![Valence 同事在频道里感谢公开分享的协作过程。图源为 Anthropic 指南](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-claude-tag-startup-lessons-img-02-scene-valence-peer-learning.png)

Shopify 的 River 也让同事在频道里看见彼此怎样用 AI。读 Claude Tag 的案例，我更想追问这种经验怎样留得住。Orderful 那笔交易的背景，留在原讨论串就能帮人接手。要是团队决定今后每加一种单据都要验证已有交易，这条要求就值得写成测试，下次提交代码时还会跑一遍。[Shopify 的 River 为什么拒绝私信](https://ntlx.github.io/articles/ai-agent-refuses-dms-after)

## 在讨论里改一句，还是去改数据定义

指南转载了一幅查数示意图。数仓发现周二注册量下降，知识索引找到了同期支付服务的故障记录，下降又集中在受影响的地区。数值是示例。这里适合追问支付故障能解释多少变化，有没有未受影响的地区可供对照。能在讨论串里顺着链接问下去，是把这些材料摆在一起的好处。

![数仓与知识索引提供不同线索。图源为 Anthropic 自助数据分析案例，数值为示例](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-claude-tag-startup-lessons-img-03-flowchart-data-context.png)

另一种追问要落到别处。假如同事指出这张表把测试账号也算成了注册用户，得先问这次分析是否用错了表，或者团队维护的指标就漏了这项过滤。如果错在指标定义，只让 Claude 改一条回复，下一位同事打开仪表盘依然会看见原来的数字。

Anthropic 自己就遇到过规则和数据模型不同步的情况。团队报告说，内部离线评估的准确率从约 95% 降到约 65%。他们后来把分析技能和数据模型放进同一个仓库，改模型时检查有没有同步更新说明。这个例子给了我一个判断标准。**如果纠正会影响其他人的查询，找到负责那条规则的人，把改动留在查询实际依赖的地方。** 讨论串可以链接回变更，方便日后找出为什么改、从哪一版开始生效。[Anthropic 的自助分析实践](https://claude.com/resources/articles/how-anthropic-enables-self-service-data-analytics-with-claude)

## 给试点留一个能回头看的问题

人能看到过程，前提是那群人本来就能看这份材料。按官方文档，Claude Tag 的共享连接器使用频道配置的服务身份，同频道成员可调用同样的能力。个人连接器经发起人同意也可用于任务，结果可能贴回讨论串。原文里的 Moritz 就给自己的业务划了一条线。这个律所在 Slack 里用 Claude 整理进度和交接，客户文件和律师的保密谈话没有开放给它。[代理身份](https://claude.com/docs/claude-tag/concepts/agent-identity) · [频道中的个人连接器](https://claude.com/docs/claude-tag/concepts/personal-connectors)

如果挑一个地方试，我会从查询已审定指标的内部频道开始。挑一类反复有人问的数字，让熟悉口径的同事留下一次完整的纠正过程。然后请另一位同事问个相近的问题，看他能不能沿着回答找到定义，分清这回用的是哪个口径，遇到不一致时知道该找谁。再问数据负责人，这段时间少了几次重复解释，又多了多少核对回复的活。等同一类问题再出现，就能看到这笔时间花得值不值。

## 参考资料

- [Anthropic 给创业公司的 Claude Tag 指南](https://claude.com/resources/articles/claude-tag-guide-for-startups)
- [Anthropic 如何在 Slack 里部署自助数据分析](https://claude.com/resources/articles/self-service-data-analytics-in-slack-how-anthropic-deploys-claude-tag-for-ad-hoc-questions)
- [Anthropic 如何做自助数据分析的离线评估和规则维护](https://claude.com/resources/articles/how-anthropic-enables-self-service-data-analytics-with-claude)
- [Claude Tag 的服务身份](https://claude.com/docs/claude-tag/concepts/agent-identity) 与 [频道内的个人连接器](https://claude.com/docs/claude-tag/concepts/personal-connectors)
