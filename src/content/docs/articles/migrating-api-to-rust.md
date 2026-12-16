---
$schema: starlight
title: 把线上差异变成 Agent 看得懂的证据
description: Anthropic 的 Rust 迁移展示了如何把线上差异压成隐去客户原文、又足以供 Agent 排查的信号；而是否能上线，仍需由人判断。
date: 2026-12-16
category: ai-agents
primarySourceUrls: ["https://www.anthropic.com/research/migrating-api-to-rust"]
---

Anthropic 的 Rust 版 Messages API 曾经通过了大部分测试：4 月时，约 98% 的既有测试都能通过。但把两套 API 放到生产流量下对照时，输入行为只有约四分之一匹配。

这个落差让我想到，迁移项目里“有测试”与“知道线上发生了什么”之间，还隔着一层诊断能力。Anthropic 的工程师无法读取客户请求和 Claude 的回复，却需要让 Agent 找到 Rust 版与 Python 版的差异。于是，他们把差异本身设计成了一种接口：不交出原文，仍给出足够具体的线索。

![导读信息图：差异指纹、本地复现与生产验证的反馈循环](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-migrating-api-to-rust-img-00-infographic-core-summary.webp)

## 把请求内容换成差异位置

Messages API 的工作不只是把请求转给模型。它还要检查输入、解析设置、组装 prompt；模型返回后，服务再把输出拆成文本、思考和工具调用，生成流式响应并统计用量。只要其中一个阶段行为不同，客户最终收到的结果就可能改变。

实际对照发现的差异并不总会让请求失败。有时 Rust 会拒绝 Python 接受的字段，有时 prompt 漏了工具说明，或者把一个 1M 的限制读成 200K；输出侧也可能丢掉换行或 usage 字段。这些小偏差未必能从一次 API 调用是否成功看出来，却可能改变模型行为或账单。

![Anthropic 原图 Figure 5：Messages API 输入与输出处理路径及迁移差异。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-migrating-api-to-rust-img-anthropic-figure-05-request-path.png)

一般的影子测试会把同一请求交给新旧服务，再比较响应。对模型 API 来说，直接这样做有两个问题：多一次模型调用可能意味着重复计数或计费；而模型本身也可能对相同输入给出不同措辞。Anthropic 的处理是只调用一次模型，再把同一份模型输出回放给 Rust。这样，两版在模型调用前后的处理过程可以对照，回复措辞变化则不会混成迁移差异。

更难的是隐私边界。团队没有读取客户请求和模型回复，而是在执行过程的检查点逐步比较结果。记录告诉排查者：差异出现在什么步骤、prompt 的哪一部分、从哪个字节开始、两边长度各是多少。它不包含那段 prompt 的实际文本。

![Anthropic 原图 Figure 8：同一次模型输出被回放给 Rust；差异记录标出位置和长度，不含 prompt 文本。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-migrating-api-to-rust-img-anthropic-figure-08-checkpoint-record.png)

这很像给 Agent 一张地图，只标出偏差的坐标和形状，不把路上的私人对话交给它。Agent 可以根据指纹推测原因，再自行构造请求，在本地跑新旧版本来验证猜测。它能看到自己构造的数据和比较结果，不需要先获得真实客户内容。

## 快速复现还要经过生产检验

单条记录远远不够。一个常见差异可能在很多请求中重复出现。Anthropic 先把相同指纹归类，再把新的差异类型交给协调 Agent 分派。修复 Agent 在沙箱里提出假设、构造复现请求、修改 Rust 并补测试。这里的检查不需要真的调用模型，比较一次可以在不到一秒内完成。

![Anthropic 原图 Figure 9：相同差异按 fingerprint 聚类，修复主要类别后再识别隐藏的类别。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-migrating-api-to-rust-img-anthropic-figure-09-fingerprint-groups.png)

但本地复现只能证明它构造的那个例子通过了。真实流量里的功能组合可能不同，沙箱的配置也未必与生产完全一致。于是第二层验证把修复部署到测试环境，再用影子流量观察差异是否仍出现；这个过程可能要经过数小时或数天。若线上还留着同样的指纹，Agent 就拿到新证据，回到本地重新猜。

这个过程和 Twitter 工程团队早年介绍的 [Diffy](https://blog.x.com/en/engineering/diffy-testing-services-without-writing-tests) 有相通之处：让新旧服务并行处理请求，再从响应差异里找回归。Anthropic 面对的麻烦更具体——模型回复的不确定性与重复调用的代价，使他们必须把模型输出固定下来，再比较服务自身的输入和输出处理。

如果修复反复遇到同一类问题，review 里的纠正也不会只留在某个 PR 讨论里。团队把它们整理为 Agent 可读的规则，查找同类错误的搜索动作、回归测试和 lint；后来还加了合并检查，要求 Python 侧改动有对应的 Rust 改动或明确豁免。错误信号因此不仅用来修当前差异，也逐渐变成下一轮工作的约束。

## 一致性不能替人决定“做得对不对”

前面这套机制能回答“新旧实现哪里不同”，却不一定能回答“新实现应该怎么写”。原文中的 web search 工具描述就是一个例子：Agent 把描述复制进文件，Rust 版生成的 prompt 就能与 Python 对上，本地比较也通过了。但上线前 Rust 仍必须从提供描述的服务获取数据。工程师因此拒绝了这个会被丢弃的临时修复。

![Anthropic 原图 Figure 12：工程师拒绝了本地比较能通过、但上线前会被丢弃的临时修复。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-migrating-api-to-rust-img-anthropic-figure-12-human-review.png)

这个例子我昨天也写过一篇[关于那条被打回的修复](https://ntlx.github.io/articles/anthropic-software-verification)。当时我关注的是，审查者还要检查修复能否跟上上游变化。这次读完整篇迁移复盘，我更在意它前面的条件：如果系统没有把差异压成可定位、可复现的信号，Agent 连一个值得审查的修复都很难提出。

这也让我重新看了此前写过的 [Bun 从 Zig 迁到 Rust](https://ntlx.github.io/articles/bun-rust-rewrite-verification-bottleneck)。Bun 有一套用 TypeScript 编写、与运行时语言无关的测试，可以直接对照迁移前后的行为；Anthropic 的测试则与 Python 实现耦合，又要面对持续变化的线上系统。两者并没有一套通用的迁移模板：已有独立测试时，测试可以做裁判；测试不足或绑定旧实现时，就得补出新的行为证据。

对正在把 Agent 接进真实业务的人来说，值得先问的可能不是“能不能把日志给它看”，而是“日志里哪一小部分足够它定位问题”。一条好的诊断记录，至少要让人和 Agent 看见差异发生在哪个环节、如何分组、怎样尝试复现；同时，谁来判断这种差异是否可以接受，仍应在接口设计里明确下来。

自动化要处理的，不只是生成修复的速度。让 Agent 获得可用而克制的证据，再让真实环境和人的判断接住它的假设，迁移才有机会持续推进；诊断材料也不必包含客户请求和回复原文。

## 参考资料

- [Anthropic：Migrating our Messages API to Rust](https://www.anthropic.com/research/migrating-api-to-rust)
- [Anthropic：LLMs are making formal software verification feasible at a much larger scale](https://www.anthropic.com/research/formal-verification)
- [Twitter Engineering：Diffy: Testing services without writing tests](https://blog.x.com/en/engineering/diffy-testing-services-without-writing-tests)
- [Bun：Rewriting Bun in Rust](https://bun.com/blog/bun-in-rust)
- [站内：Anthropic 打回了一条通过测试的 Claude 修复](https://ntlx.github.io/articles/anthropic-software-verification)
- [站内：重写的瓶颈从来不是写代码](https://ntlx.github.io/articles/bun-rust-rewrite-verification-bottleneck)
