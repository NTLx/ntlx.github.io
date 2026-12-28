---
$schema: starlight
title: OpenRouter 回放：输入少 60%，成本却是稳定前缀方案的 3.1 倍
description: OpenRouter 的一次 Agent 回放显示，滑动重剪旧工具输出虽然减少输入 token，却破坏前缀缓存、抬高成本。缓存、裁剪和压缩解决的是不同问题，应该连同任务质量一起验证。
date: 2026-12-28
category: ai-agents
primarySourceUrls: ["https://openrouter.ai/blog/tutorials/reduce-token-usage-ai-agents/"]
---

把 Agent 的旧工具输出越剪越短，账单理应越低吧？OpenRouter 做的一次编码会话回放给出了相反结果：每次请求都重新裁剪历史里的旧工具输出，相较稳定前缀方案，输入 token 少了 60%，成本却达到它的 3.1 倍。

这个结果值得注意，不是因为 3.1 倍能套用到你的模型，而是它把两个经常被混为一谈的指标拆开了：请求里一共带了多少 token，以及这些 token 有多少能从缓存读取。对 Agent 来说，历史消息既是记忆，也可能是后续请求重复携带的前缀。缩短历史的方式如果改写了这个前缀，省下的输入量可能抵不过缓存失效的代价。

![Agent 历史管理方式的 token、缓存与成本实测对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-tool-output-cache-cost-img-00-infographic-core-summary.png)

## 少发 token，不保证少付钱

OpenRouter 把同一段合成编码会话按 40 个时点重放。每个请求都带着当时的系统提示、工具定义和完整历史，因此前几轮的内容会在后续请求中重复出现。主要设置每种跑了三个 session，用四个精确答案检查末尾的记忆表现。

在“稳定前缀”设置里，每个 session 发送 5.25M 输入 token，95% 计入缓存，成本是 $0.084。只改了一处：每次请求都把当前时间放到 system prompt 开头，缓存比例就降为 0%，成本升到 $0.658。两组发送量相同，差异来自重复内容有没有沿着相同前缀到达模型服务。

滑动重裁剪旧工具结果的设置则把输入量从 5.25M 降到 2.09M，但缓存同样变成 0%，成本达到 $0.263。旧消息在每一步都被改写，模型服务就无法把前一步缓存的那段前缀接着复用。token 计数下降了，读取缓存带来的低价也一起丢了。

这不是说缓存总比裁剪重要。缓存仍受模型、provider、最小长度和过期时间影响；固定 `session_id` 可以帮助 OpenRouter 把同一会话送到已有缓存的 provider，但不能让缓存永久存在。它说明的是：比较优化方案时，光盯着总 token 数不够，得同时看缓存读取和实际费用。

此前我在[一篇关于 Agent 会话成本的文章](https://ntlx.github.io/articles/agent-session-cost-by-task)里讨论过，缓存、模型回合和返工会共同影响任务成本。这次 OpenRouter 的回放补了一个更细的机制：就算任务和请求次数不变，历史消息怎么变，也会改变重复输入的价格。

## 在工具结果入场时裁剪一次

同一组比较里，成本最低的是“工具输出只在进入历史时裁剪一次”：每条结果留下开头和结尾，中间插入删去了多少字符的说明。这个设置每个 session 发送 3.35M 输入 token，95% 仍被缓存，成本 $0.054；相较只保持前缀稳定，输入少 36%，总成本也更低。

它抓住了一个时序差别。工具刚返回时，Agent 还没把结果加入消息列表，可以先删掉大段无关输出；一旦结果成为历史，后续调用就沿用这份记录。新消息继续追加，旧前缀不再被滑动窗口反复改写。截断说明也很重要：模型要知道手上的文本不完整，不能把首尾片段当成整份文件。

![OpenRouter 原文的抽象筛选图，没有实验数据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-agent-tool-output-cache-cost-img-01-source-openrouter-filter.png)

这当然不是一条固定的“首尾各留 800 字符”通用规则。代码文件、测试日志和搜索结果的有效信息位置不同，盲目裁剪会丢掉后来需要的内容。更实用的原则是按结果类型设边界，保留可回查路径，并在需要细节时重新读取原文件或只查相关范围。优化对象是重复塞进上下文的噪声，不是把证据剪到无法核实。

## 压缩主要解决窗口和长会话退化

一次性裁剪限制单条工具结果的体积，却没有阻止会话历史继续增长。OpenRouter 的 compaction 设置在历史超过阈值后，将旧消息分块总结，保留最近八条原文，并把已有摘要原样留下。末次请求的 prompt 从 260K 缩到 63K token；把 61 次摘要调用也算进去，每个 session 成本 $0.068。它比本轮最低成本的单次裁剪方案贵一点，但最终上下文小得多。

因此，压缩和裁剪不能只按同一个“省了多少 token”排序。前者适合会话逼近窗口边界、延迟变重要，或模型没有便宜缓存读取的情况；后者更像入口处的限流，能减少每个后续请求重复携带的大工具结果。对长会话而言，压缩还可能改善模型使用历史的能力。OpenRouter 另一项 context-rot 回放在 2M 字符的会话里，分块压缩设置答对 54/60，完整历史答对 49/60；这是同一机构的另一组合成测试，不能据此承诺所有任务都会变准。

摘要本身也要有版本边界。OpenRouter 首次尝试把旧摘要和新历史重新一起总结，那个单独 session 只答对 1/4。单个样本不足以证明反复总结必然导致信息丢失，但它足以提醒：每次都重写摘要会让早期细节经历连续压缩。更稳妥的做法是新增摘要只描述新一段历史，旧摘要保持不变；计数、权限、最新配置等不应丢的状态，另存为可校验字段，而不要每次让模型从长历史里重建。

我此前[整理 Pi 的 compaction 机制](https://ntlx.github.io/articles/compaction-in-pi-context-engineering)时关注过压缩怎样影响缓存和交接。OpenRouter 这次提供了一个有用的量化补充：如果压缩后最终 prompt 的尺寸才是瓶颈，较高的总成本可能值得；如果只是重复工具结果太大，一次性裁剪或许更划算。要先说清自己想降低的是账单、窗口占用，还是长上下文下的错误。

## 推理预算也要单独算

Agent 的总成本不只有输入。推理 token 按输出计费，也可能占掉输出预算。OpenRouter 在另一条简单分诊请求中观察到，一个模型把 4,000-token 输出预算全部用于推理，最后没有可见回答；设为低 effort 后才解决。这个例子没有纳入上述 40 步对照，因此不能当作同一实验里的第四种省钱方案。

实际使用时，低 effort 可以作为简单步骤的候选设置，高 effort 留给需要规划或难以回滚的判断；但不同模型支持的 effort 档位和行为并不一样。关闭 reasoning 也不等于降低 effort，有些模型会拒绝关闭推理的请求。应该按任务类型检查可见输出、推理 token 与结果质量，而不是全局套一个开关。

## 用每步账单验证改动

OpenRouter API 响应提供 prompt token 数、缓存 token 数和费用。接入 agent loop 后，可以先记录 `usage.prompt_tokens`、`usage.prompt_tokens_details.cached_tokens` 与 `usage.cost`，观察缓存从第几步开始命中、哪些操作之后掉了，再把总成本和任务完成质量放在一起比较。不同 API/profile 在多轮调用中的字段口径可能不同，要按实际响应解释。

一轮有用的对照，不妨保持模型、工具、任务和请求次数不变，只更换历史管理方式：前缀稳定、入历史时裁剪、滑动重裁剪、分块压缩。检查最终费用、缓存比例、prompt 大小，以及 Agent 是否仍记得早期约束和失败次数。OpenRouter 这篇回放里，主要设置的四题总分都在 9 到 10 之间；这个差距不足以宣布谁的记忆能力更好，却足以说明成本曲线不能单独代替任务质量。

对我来说，最可复用的工程结论不是“尽可能少发 token”，而是让会话历史的变化有明确时点：新结果进来时做准入和裁剪，旧记录尽量稳定；历史过长时再分块压缩，并把关键状态留在结构化、可核查的位置。这样才能分辨省下来的究竟是无用输入、缓存折扣，还是完成任务所必需的记忆。

## 参考资料

- [How to Reduce Token Usage in AI Agents (Measured) — OpenRouter](https://openrouter.ai/blog/tutorials/reduce-token-usage-ai-agents/)
- [Context Rot: Why Your AI Agent Gets Worse in Long Sessions — OpenRouter](https://openrouter.ai/blog/tutorials/context-rot/)
- [Prompt Caching — OpenRouter Docs](https://openrouter.ai/docs/guides/best-practices/prompt-caching)
- [Prompt Caching and Sticky Routing — OpenRouter](https://openrouter.ai/blog/tutorials/prompt-caching-sticky-routing/)
- [Compact Long Agent Sessions with ScaleDown Summarize — OpenRouter Cookbook](https://openrouter.ai/docs/cookbook/building-agents/compact-agent-sessions-with-scaledown)
- [Reasoning Tokens — OpenRouter Docs](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens)
- [Usage Accounting — OpenRouter Docs](https://openrouter.ai/docs/cookbook/administration/usage-accounting)
