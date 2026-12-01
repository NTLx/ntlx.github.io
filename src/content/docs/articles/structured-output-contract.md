---
$schema: starlight
title: 结构化输出，别只问模型支不支持
description: OpenRouter 的测试显示，结构化输出要按端点契约来设计：同一个模型，不同 provider 对 strict 的执行并不相同。先让不支持的请求明确失败，再选 schema、工具或决策模型，最后用自己的 validator 收口。
date: 2026-12-01
category: ai-models
primarySourceUrls: ["https://openrouter.ai/blog/tutorials/structured-output-llm/"]
---

退款金额 89.98 美元，模型返回了 `"89.98"`。JSON 解析得开，HTTP 状态码是 200，`finish_reason` 也是 `stop`，下游如果直接拿这个字段做数值计算，还是会出错。

这是 OpenRouter 的 [How to Get Structured Output from Any LLM](https://openrouter.ai/blog/tutorials/structured-output-llm/) 里记录的一个细节。Qwen 的 provider 明明列出了 structured outputs，却在强制工具调用中把退款金额返回成字符串。这个案例值得注意的地方，不是给某个模型下结论，而是它逼出了一个更基础的问题：当代码开始消费模型输出，所谓的结构化输出，究竟由谁保证？

我读完后最想带走的是一条执行链。Schema 定义形状，指令定义值，provider endpoint 决定是否强制约束，gateway 决定请求落到哪里，应用自己的 validator 决定结果能不能进入下游业务。任何一环把 `strict` 当建议，前面的类型声明都可能只是美好的愿望。

![文章核心信息图：schema、端点、网关与 validator 组成契约链，下方是四条输出路线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/structured-output-contract-00-infographic-core-summary.png)

## 能力属于端点，不属于模型名

OpenRouter 的[结构化输出文档](https://openrouter.ai/docs/guides/features/structured-outputs)把支持单位写得很明确：同一个模型可以由多个 provider 提供服务，其中只有部分 provider 支持 structured outputs，而且端点支持还会随时间变化。于是，“这个模型支持 JSON Schema”只是一句不完整的话。真正该问的是：这次请求会落到哪个端点，那个端点会不会执行 schema？

原文的总表把差异摆在了一起。支持列表里的 `structured_outputs` 只说明端点对外声称支持这项能力，不保证它把 `strict` 当强制执行。Qwen 的案例里，七条回复把 ticket 包进了数组；forced tool 则在有退款的 ticket 上把金额返回成字符串。JSON 都是合法的，错误却藏在形状和类型里。

![OpenRouter 原文数据表：各模型在六条输出路线上的有效结果数](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/structured-output-contract-source-valid-outputs-table.png)

请求前还有一道容易漏掉的开关。OpenRouter 的路由文档说，`require_parameters` 默认是 `false`：不支持全部参数的 provider 仍可能收到请求，并忽略未知参数。tools 和 response format 默认也只是软偏好：如果一个模型没有任何 provider 支持某项参数，请求还是会落到这个模型上，参数被忽略。原文中的 GLM 5.3 FlashX 就是这样返回了 0 条有效结果，24 条回复全带代码围栏，部分还有 schema 不允许的字段。

把 `require_parameters` 设为 `true`，请求就不会再路由到不支持全部参数的端点。原文案例中，没有合适端点时请求直接得到 404。我喜欢这个行为，因为它把“不支持但假装成功”的静默降级，变成了调用方必须处理的明确失败。这是一次请求前的 fail-closed 检查，不评价答案质量。

我之前在[《多模型系统别先选框架，先分清谁负责什么》](https://ntlx.github.io/articles/orchestration-routing-boundaries)里讨论 provider routing 时，更关注价格、延迟、可用性和回退。这篇教程把 provider routing 又往业务契约推进了一层：端点选择不只影响调用能不能完成，也影响你写出的类型声明有没有人执行。回归测试因此应该固定实际 provider，不能只记一个模型名。

## 先选输出契约，再选模型

原文最后那张“Which way to use”表，更像一份小型决策表。

| 需要什么 | 首选路线 | 仍然要管的事 |
| --- | --- | --- |
| 字段，且端点支持 strict structured outputs | `json_schema` + `strict: true` + `require_parameters: true` | Response Healing、本地 validator、业务规则 |
| 字段，但模型只有 tools | 把一个工具当作 schema 载体，并强制调用 | `tool_choice` 兼容性、strict tool 支持、参数校验 |
| 固定标签、是/否或分数 | Decisions API / decision model | 概率校准、cutoff、拒绝与缺失字段 |
| 字段，但既没有 structured outputs 也没有 tools | JSON mode + prompt 里的 schema + Response Healing + validator | 形状没有被强制，错误率要按自己的数据测 |

这张表里最容易被跳过的是最后一列。选 `json_schema` 不等于可以不校验，选 tool calling 也不等于参数就可信。JSON mode 在九个支持 structured outputs 的模型上 216 条全部通过测试，但文档自己说清楚：JSON mode 只承诺输出是 JSON，正确形状来自模型遵循 prompt，不是端点强制。把“能解析”读成“符合契约”，就会在测试里得到一串绿色，在生产里遇到一个字符串金额。

工具调用也常被误当成高级模式。实际上，它只是把同一份 schema 从消息文本搬到了 tool arguments 里；代码读取参数，并不需要真正执行那个工具。通道变了，保证并没有自动变强。

## 工具调用换的是通道，不是保证

强制调用工具时，provider 之间还有一个具体差异：named `tool_choice` 要求调用指定函数，`required` 只要求至少调用一个工具。请求里只有一个工具时，两者可能产生相同结果，但 provider 对这两个值的支持不一定相同。

GLM 5.3 FlashX 拒绝了 named `tool_choice`，改用 `required` 后，24 条里返回 22 条有效结果。剩下两条返回的 `order_id` 都是字符串 `"null"`，不符合 schema 的 pattern。这说明工具调用成功也不代表参数符合 schema。原文还提醒，`supports_tool_choice` 元数据可能过时，GLM 端点曾把 `required` 标成不支持，实际调用却成功了。元数据可以用来缩小测试范围，不能代替真实调用。

Claude 的 strict tool calling 又多一个 provider 细节：需要发送 `x-anthropic-beta: structured-outputs-2025-11-13`。没有这个 header，OpenRouter 会剥掉工具定义里的 `strict`；走 `response_format` 时则由 OpenRouter 自动补上。统一接口确实降低了接入成本，但调用方仍要知道哪些保证由网关补上，哪些需要自己声明。

成本也不能只看输入 token。原文让九个模型各按两种路线请求五次，八个模型的 forced tool 使用了更多 prompt tokens；九个模型中有六个因为输出更短，总成本反而更低。工具定义会占输入，模型也可能因此少写不少文本。选路线时，我更愿意看自己请求里的完整 usage，而不是假设“工具调用一定更贵”或“输入更少一定更便宜”。这和之前读 [PDF 表格提取教程](https://ntlx.github.io/articles/openrouter-pdf-table-extraction)时记下的账是同一种：按整条路线算，不按单个亮眼数字算。

![OpenRouter 原文数据表：json_schema 与 forced tool 的 prompt tokens 和每千次成本](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/structured-output-contract-source-token-cost-table.png)

## 标签问题可以概率化，但不能包办

如果输出只是“退款 / 换货 / 取消”这类标签，或者“是否需要人工”这种是/否判断，继续让 chat model 生成一段文本再解析，未必是最自然的接口。

Jev 这类 decision model 不写文本。它为给定选项打分，返回概率；`Noul` 返回“是”的概率，由调用方拿 cutoff 去决定多少请求升级给人。原文在这 24 条消息上比较了 Jev 和两个返回 strict schema 的 chat model，三个模型的两个标签都是 24/24，Jev 的成本约为 GPT-6 Luna 的一半。这个样本很小，不能当作普遍排名，但足够说明一种设计可能：有些判断需要的是概率接口，不是生成接口。

![OpenRouter 原文数据表：Jev 与两个 chat model 在标签任务上的正确率、成本和中位延迟](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/structured-output-contract-source-jev-comparison-table.png)

我在[《读 Jev：我开始把 Agent 的“大脑”拆成三层》](https://ntlx.github.io/articles/jev-programmable-ai)里已经讨论过确定性代码、窄决策模型和通用 LLM 的分工，这里不想重复。这次更值得注意的是它前面的边界：Decisions API 仍是 alpha，generic schema 允许 refusal，调用方不能假设每次都有完整答案。正常返回时，输出空间由 API 限定；异常返回时，调用方仍然要处理。

Jev 也不负责抽取订单号和商品，不擅长算术。像“退款超过 200 美元就转人工”这种规则，金额比较最好留在代码里，让 decision model 判断的是它擅长的语义部分。概率接进控制流之后，cutoff 本身也成了业务参数，需要用自己的标签和错误成本校准。

![机制图：decision model 返回概率，经 cutoff 分流到自动处理或人工复核](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/structured-output-contract-01-flowchart-decision-cutoff.png)

## 把校验留在系统里

我会把这些案例串成一套验收顺序：请求前、返回后和失败处理。

请求前，明确需要字段还是标签，选择对应路线；需要 strict schema 时带上 `require_parameters`，并记录模型与实际 provider。走 Claude strict tool 时确认 header。没有合适端点就让它失败，不要接受一个偷偷忽略 schema 的成功响应。

返回后，先看 `finish_reason`，再解析 JSON，再用 validator 检查 schema，最后检查业务规则。订单号属于谁、金额是否超过阈值、商品是否在订单里，这些问题不是 JSON Schema 能回答的。流式请求也要在结束后验证完整结果，因为 Response Healing 不会运行。它只修语法，不读 schema，不处理 tool arguments，也救不了被 token 上限截断的内容。

![机制图：finish_reason、JSON 解析、Schema 校验和业务规则四道验收闸门](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/structured-output-contract-02-flowchart-validation-gates.png)

失败处理要有明确去向：语法坏了可以 healing，schema 错了可以重试或换路线，业务语义不对要回到上下文和规则，涉及副作用时还要防止重复执行。错误越早变成显式状态，后面越容易恢复。

所以我现在不太愿意只问“哪个模型支持结构化输出”。更值得问的是：这次调用的契约由谁写、由哪个端点执行、在哪一步验证、失败后谁接住。JSON 合法只是起点。下游业务需要的是一个被完整执行过的契约，而不是一段看起来整齐的文本。

## 参考资料

- [OpenRouter：How to Get Structured Output from Any LLM](https://openrouter.ai/blog/tutorials/structured-output-llm/)（本文原始材料）
- [OpenRouter：Structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)
- [OpenRouter：Provider routing](https://openrouter.ai/docs/guides/routing/provider-selection)
- [OpenRouter：Response Healing](https://openrouter.ai/docs/guides/features/plugins/response-healing)
- [OpenRouter：Tool Calling Across Any Model](https://openrouter.ai/blog/tutorials/tool-calling/)
- [OpenRouter：Submit a Decisions request](https://openrouter.ai/docs/api/api-reference/alphadecisions/submit-a-decisions-request)
- [OpenRouter：Jev tutorial](https://openrouter.ai/docs/guides/community/jev-tutorial)
- [OpenRouter：Jev vs LLM](https://openrouter.ai/blog/tutorials/jev-vs-llm-when-to-use-each/)
- [OpenRouter：Agent framework schema handling](https://openrouter.ai/blog/insights/agent-frameworks-compared-tool-calling-schema-handling/)
- [TypeSafe：Confidence](https://docs.typesafe.ai/confidence)
- [TypeSafe：Primitives](https://docs.typesafe.ai/primitives)
- [TypeSafe：Models](https://docs.typesafe.ai/models)
- [多模型系统别先选框架，先分清谁负责什么](https://ntlx.github.io/articles/orchestration-routing-boundaries)
- [读 Jev：我开始把 Agent 的“大脑”拆成三层](https://ntlx.github.io/articles/jev-programmable-ai)
- [PDF 表格提取教程](https://ntlx.github.io/articles/openrouter-pdf-table-extraction)
