---
$schema: starlight
title: Agent 再试一次之前，该知道什么？
description: OpenRouter 的发票查询实验把步数上限设为 40，工具却实际执行了 41 次。读完日志，我更想给 Agent 留下一条能接着用的记录：刚才做了什么，结果有没有确认，等到什么条件再继续。
date: 2026-12-01
category: ai-agents
primarySourceUrls: ["https://openrouter.ai/blog/tutorials/ai-agent-infinite-loop/"]
---

OpenRouter 给一个查发票的 Agent 设了 40 步上限。日志里，查询工具实际执行了 41 次，每次问的都是 INV-2291。账单服务是模拟的，工具一被调用就抛出超时错误。最后给出的答复里，模型说账单服务一直超时。那次运行累计花了 0.0309 美元，下方的原图画的是这次实验的费用。

![重试前的三种处理](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-retry-progress-img-00-infographic-core-summary.png)

最初读到这里，我也想把重试次数调小。可教程里还有个细节。挡住重复调用之后，模型把发票号写成了小写，有时干脆只留数字。几种写法指向同一张发票。次数可以替程序叫停，下一次要不要放行，还得看看这次准备做什么。

![OpenRouter 原图。单次模拟故障实验的累计费用](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-retry-progress-img-01-infographic-openrouter-cumulative-cost.png)

## 同一张发票，可以有好几种写法

OpenRouter 默认用工具名和参数的指纹来识别重复。JSON 字段调换顺序仍能认出来，改动字段值就可能产生新指纹。教程用 `loopKey` 把不同写法归到一起。在这套模拟数据里，保留发票号里的数字就够用。换到有多家公司共用一套系统的场景，还得保留公司标识。两家公司的发票尾号可以一样，查错公司拿到一个金额，反倒比继续超时更麻烦。 [OpenRouter 的循环检测文档](https://openrouter.ai/docs/agent-sdk/call-model/doom-loop-detection)

同一个调用也有值得重做的时候。后台任务还在执行，隔一会儿查同一个任务编号，就可能读到完成状态。网络短暂抖动，等一小段时间再查也说得通。有些服务会直接告诉调用者该等多久，比如 OpenRouter 在并发请求占满在途额度时给出的 `Retry-After`。我会让调度程序按间隔和期限去等，把状态变化交给模型处理。这样一来，等待的这段时间里，模型用不着反复读同一条报错。 [OpenRouter 的额度与限流说明](https://openrouter.ai/docs/api_reference/limits)

## 超时以后，先弄清动作做到哪一步

假设工具要做的是付款。请求发出去了，响应没回来。此刻可以确定的是调用方没收到回执，钱是否已付要另查。如果目标系统允许按业务请求编号查状态，就先查。它也可能提供幂等键，让调用方沿用同一个标识重发，由服务端识别这是同一笔付款。确认不到结果，也缺少这种约定时，我会把这笔操作留在待核对状态。Agent 一侧的重复检测只能看到自己的调用记录。 [AWS 关于超时与重试的说明](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) [AWS 关于幂等 API 的说明](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)

![付款请求超时后服务端可能处于两种状态](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-retry-progress-img-02-infographic-payment-timeout.png)

这和我在[《真正替你刷爆 LLM 账单的，不是人，是“善意的重试”》](https://ntlx.github.io/articles/retry-isnt-kindness)里讨论过的故障很接近。模型调用已经成功且计费，出错的是保存结果的那一步。查发票的实验里，工具始终报错。两份记录放在一起看，同一句「任务失败」可能指完全不同的地方。决定从哪儿重来之前，得知道上次的结果落在哪一步。

所以日志里多出来的那次执行值得留意。按 SDK 的默认行为，停止条件触发后，还会执行已经待处理的工具调用，再让模型写收尾答复。放到付款的例子里，若业务要求到达期限就禁止再发起付款，程序应在发出请求前检查期限。平台上的 Key 额度和工作区预算管的是模型花费，工作区还可能有已发出的请求正在结算。 [OpenRouter SDK 的停止条件](https://openrouter.ai/docs/agent-sdk/call-model/stop-conditions) [OpenRouter 的工作区预算说明](https://openrouter.ai/docs/guides/features/workspaces/workspace-budgets)

## 停下来时，给接手的人留一条记录

如果把教程里的查票任务交给一个常驻程序，我希望在任务记录里看到发票号、最后一次调用的结果、下次允许查询的时间，以及超过任务期限后由谁处理。如果查的是付款状态，记录里还得有能拿去对账的业务请求编号。下一次定时器醒来，先读记录。到了时间可以重查，已经得到回执就收尾。需要人工核对时，就把业务编号和最后一次结果一起交过去。

运行预算到了，Agent 可以如实回复「还没查到」。过一会儿服务恢复，接手的人凭记录能找到那张发票，也知道这回该从哪里继续。读完 OpenRouter 这组日志，我最想给一个会自己重试的 Agent 加上的就是这条记录。

## 参考资料

- [OpenRouter 原文与累计费用图](https://openrouter.ai/blog/tutorials/ai-agent-infinite-loop/)
- [OpenRouter 工具调用循环示例](https://openrouter.ai/blog/tutorials/build-tool-calling-agent-loop/)
