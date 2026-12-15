---
$schema: starlight
title: Anthropic 打回了一条通过测试的 Claude 修复
description: 重写 Claude API 时，一条修复通过了本地对照，工程师却没有合并它。这个例子让我想到，验收迁移时还得动一动上游，看看新系统能不能跟着变化。
date: 2026-12-15
category: engineering
primarySourceUrls: ["https://newsletter.pragmaticengineer.com/p/how-anthropic-builds-software-in"]
---

Claude 给 Anthropic 提交过一条很省事的修复。新版 API 给模型组装提示词时，漏掉了网页搜索工具的描述。Claude 把描述复制进文本文件，让 Rust 从文件里读。改完以后，新旧系统拼出来的提示词一致，本地检查通过。

工程师打回了这条 PR。旧版 API 从内部服务读取工具描述，新版上线前也要接上那个服务。这份文件能消掉眼下的差异，可它很快就得被拆掉。Anthropic 把这段来回写进了[迁移复盘](https://www.anthropic.com/research/migrating-api-to-rust#verification-loops)。

我读 Katelyn Lesse 在《The Pragmatic Engineer》上的访谈，本来想知道 Anthropic 怎么确认 Claude 写的那些代码能用。这条 PR 留给我一个更具体的问题。既然本地检查给出的结果是对的，工程师放行前还需要看什么？[Lesse 的完整访谈](https://newsletter.pragmaticengineer.com/p/how-anthropic-builds-software-in)

![导读示意｜上游发布新描述后，静态副本仍可能返回旧描述](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-15-anthropic-software-verification-img-00-infographic-core-summary.jpg)

## 测试通过时，线上还差多远

Messages API 原本用 Python 写。早期团队小，研究和推理团队已有 Python 代码，直接接起来更容易。后来请求量上升，分词、流式输出解析这些推理前后的工作越来越吃 CPU。团队先尝试把输出解析单独换成 Rust，收益有限，还让每个 token 在两种语言之间来回传递。全面迁移后，Anthropic 公布的单区域每请求 CPU 用量下降约 70%。[迁移复盘与统计口径](https://www.anthropic.com/research/migrating-api-to-rust#looking-ahead)

Claude 写出核心请求路径的首版用了约一周。Lesse 回忆，整个迁移前后约五六个月。迁移期间，Rust 版约 98% 的测试已经通过，生产对照样本里却只有约四分之一的输入匹配。移植测试时，工程师查出一百多条断言变弱了。与此同时，真实请求还带来了测试里没想到的功能组合。一个常见问题可以影响很多请求，所以也不能从匹配率倒推出有多少独立缺陷。[集成测试和生产流量对照](https://www.anthropic.com/research/migrating-api-to-rust#how-we-verified-the-migration)

团队把生产请求交给两套 API 来处理，但只调用一次模型。模型生成的结果重放给 Rust 版，输出侧就可以比较两边对同一份结果的处理，不会把模型恰好换了一种措辞也算成迁移差异。输入侧则逐步比较请求校验和提示词组装。工程师和 Claude 排查时拿到的是差异出现的步骤、位置和长度等信息，记录里没有客户请求或回复原文。Claude 可以自己构造请求，试着在本地重现相同的差异。拟进入外层流量验证的修复还要过 PR 审查。[影子流量和复现过程](https://www.anthropic.com/research/migrating-api-to-rust#how-we-verified-the-migration)

![节目原图｜两侧逐步比较，模型输出只生成一次并重放。图中差异位置为示意，由 The Pragmatic Engineer 刊载](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-15-anthropic-software-verification-img-01-flowchart-shadow-traffic.png)

之前读 [Prime Agent 的 Rust 重写](https://ntlx.github.io/articles/prime-agent-rust-verifiable-rewrite)，我关心的是怎样把失败报清楚，让负责修复的人少猜一点。Anthropic 也做到了这一步。网页搜索那条 PR 麻烦在于，差异确实被消掉了，检查也如实报了通过。剩下的问题要等一个新事件才会显出来。

![Anthropic 迁移复盘图 12｜Claude 提议读取本地文本，工程师指出上线仍需从服务读取，撤回这条修复。图中文字经原作者整理](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-15-anthropic-software-verification-img-02-scene-rust-review.png)

## 把上游描述改一次

假设工具团队明天改了搜索描述。Python 版去服务端读取，新版若仍读那份文件，就可能继续给模型旧描述。这里值得单独验收的是，更新发布后，新版能否在约定时间内取到它，以及它没取到时，负责团队能否看出来。测试可以用一份自己可控的描述，先读旧值，再更新上游，观察新版如何跟进。这样，工程师也有办法评估带缓存的实现。只要刷新和回退符合约定，新版就有机会采用不同的内部结构。

类似的变化就在迁移期间发生过。另一支团队把 Python 侧的一个功能从测试开放推到了正式发布，影子流量的差异突然增多。后来团队在合并时要求 Python 的修改也有对应的 Rust 改动，或者明确申请豁免。旧版可以用来对照，前提是大家知道对照对象什么时候变了。[Lesse 的迁移访谈](https://www.youtube.com/watch?v=9oNvKMd7xJo&t=1420s) · [Anthropic 的合并检查](https://www.anthropic.com/research/migrating-api-to-rust#memory-loop)

对我来说，这比争论要读多少行代码更具体。接手一个迁移里的 PR，我会问，原系统以后还会接收哪些变化？谁发布这些变化，新系统通过什么路径收到，漏掉之后会留下什么信号？有了答案，能重复检查的部分就可以交给机器。判断某个差异现在可以放过、上线前必须消掉，还是应该被当成产品行为的修改，则需要能解释这个约定的人参与。

## 新版出了问题，谁会收到告警

Lesse 讲的代码审查也有这样的分工。Claude 会先判断变更的风险。像 SDK 升版本这类机械改动，有机会自动合并；有风险的改动则会发给相关团队的人看。访谈里提到一位产品经理。他和 Claude 做出了开发者控制台里的缓存诊断功能，并将它发到生产。按 Lesse 的解释，控制台出了故障，收到告警的仍是拥有它的开发者体验团队。他们可以再找那位产品经理了解细节。[人工审查与上线责任](https://www.youtube.com/watch?v=9oNvKMd7xJo&t=3887s)

![The Pragmatic Engineer 节目封面｜Anthropic Claude 平台工程负责人 Katelyn Lesse](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-15-anthropic-software-verification-img-03-scene-katelyn-lesse.png)

如果我是那支要接警的团队，评审时会特别想看到一条证据：上游改变时，这段代码表现怎样。网页搜索的工具描述现在能对上，只是交接的一半。另一半要等上游换一次描述，让接手的人亲眼看见新版也跟着变。

## 参考资料

- [The Pragmatic Engineer · How Anthropic builds software in 2026 with Katelyn Lesse](https://newsletter.pragmaticengineer.com/p/how-anthropic-builds-software-in)
- [Anthropic · Migrating our Messages API to Rust](https://www.anthropic.com/research/migrating-api-to-rust)
- [Katelyn Lesse · What the CPU shortage means for software teams](https://www.katelynlesse.com/blog/cpu-shortage-software-teams)
- [The Pragmatic Engineer · How building software is changing at Anthropic](https://newsletter.pragmaticengineer.com/p/inside-anthropic)
