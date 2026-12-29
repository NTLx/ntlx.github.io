---
$schema: starlight
title: DeepSeek 对 Claude 的横评：全员满分的实验，和没被测到的生产条件
description: OpenRouter 把 DeepSeek 与 Claude 放进编码对比：五个模型全部通过测试，同模型两次运行成本却相差约 9.3 倍。选型真正的难点在运行方差、端点差异、路由承接和合规默认值。
date: 2026-12-29
category: ai-models
tags: ["Cost", "Benchmarks", "Open Weights"]
primarySourceUrls: ["https://openrouter.ai/blog/insights/deepseek-vs-claude/"]
---

同一道多币种账本题、同一个模型、同一段提示词，跑两次都拿了满分，按厂商挂牌价折算的第二次成本却是第一次的约 9.3 倍：DeepSeek V4 Pro 0813 第一次花 $0.095，第二次花 $0.88，轮数从 11 轮涨到 19 轮，光未缓存输入 token 就发出了 640,934 个。这组数字出自 OpenRouter 在 2026-12-07 发布的 [DeepSeek vs Claude: Price, Quality and Real Usage Compared](https://openrouter.ai/blog/insights/deepseek-vs-claude/)。

这篇文章很容易读出一个简明结论：日常、规格明确的 agent 活交给 DeepSeek V4.1 Flash 1017，模糊和困难的推理交给 Claude Sonnet 5.5 或 Opus 5.5；如果想留在 Claude 家族里省钱，50 轮以内用 Haiku 5.5。OpenRouter 在 TL;DR 和文末建议表里也是这么写的，而且给出了看起来相当齐整的成本与跑分证据。

我把原文以及它引用的成本、路由、隐私文档和模型页翻了一遍，又在 2026-12-29 重新核对了各模型的实时页面。我的感受比“DeepSeek 便宜、Claude 更强”要复杂一些：这份横评在“边界声明”上写得相当诚实，但它的摘要和建议表把结论压缩得太顺了。真正拿到团队里做默认配置时，卡住的地方大多不在那两个总分上。

![文章核心信息图：全员满分之外的实验边界、运行波动、端点价差与合规默认值](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-deepseek-vs-claude-img-00-infographic-core-summary-1.png)

## 五个满分背后，实验只测了两次

先看原文唯一的受控实验。任务要求模型实现一个小型多币种账本：金额用 Decimal 保留 2 位小数，换汇采用银行家舍入（round half to even），转账要原子完成，重复请求靠幂等键保证只入账一次，对账单还要按指定的 IANA 时区过滤日期。仓库里预先放了一个用 float 写的、有 bug 的起始文件，配了 3 个可见测试和 10 个隐藏测试。原文举了一道隐藏测试的例子：10.50 USD 按 151.37 JPY 兑换，必须贷记 1589.38。规格写得很细，连边界舍入规则都交代清楚了。

实验把 Claude Code（版本 2.1.294）指向 OpenRouter，每个模型各跑两次，提示词只有一句话：按 README.md 实现 `ledger/core.py`，可见测试只覆盖一部分规格，不许改测试。结果五个模型在两次运行里全部通过 10/10 隐藏测试。把原文成本表的轮数和金额单独拎出来看，差异主要不在“过不过”，而在“怎么过”：

| 模型 | 两次运行的轮数 | 两次运行的成本（按 11-04 挂牌价） |
| --- | --- | --- |
| DeepSeek V4.1 Flash 1017 | 9, 9 | $0.020, $0.019 |
| DeepSeek V4 Pro 0813 | 11, 19 | $0.095, $0.88 |
| Claude Haiku 5.5 | 10, 5 | $0.016, $0.012 |
| Claude Sonnet 5.5 | 8, 9 | $0.17, $0.13 |
| Claude Opus 5.5 | 4, 4 | $0.29, $0.19 |

这里的成本按 2026-11-04 的厂商挂牌价折算，DeepSeek 用的是高峰费率，并非平台真实账单。即便如此，几条路径的差异仍然清楚。Opus 5.5 两次都是 4 轮收工，是最直截了当的做法；Sonnet 5.5 用时最短（原文记录为 35 秒和 47 秒）。DeepSeek V4.1 Flash 1017 两次都稳定在 9 轮、成本约两美分，表现确实让人放心。

Haiku 5.5 把成本压下来的方式和单价表给人的直觉不太一样。它两次分别只跑了 10 轮和 5 轮，每趟运行累计读取了 210,630 到 233,016 个缓存 token，缓存读取单价是每百万 $0.01，所以整次运行只花了一美分出头。相比之下，V4 Pro 0813 的第二次运行明显绕了远路：19 轮下来发送的输入里累积了 640,934 个未缓存 token，把这次运行的成本推到 $0.88，约是第一次的 9.3 倍。

这张表改写了我原先的一部分预期。原先看到标题里的 “Price, Quality and Real Usage”，我会以为后半部分至少能给“质量”提供一些受控测试证据；读完才发现，受控部分只证明了“规格写得足够清楚时，这五个模型都能做对一道题”。每个模型只有两次样本，通过测试这件事没有任何区分度；真正有区分度的是轮数和 token 消耗的波动，而两次样本连波动本身都估不准。V4 Pro 第一次跑出了 $0.095 的好成绩，如果实验只跑一次，没有人会注意到它还有 19 轮、$0.88 的另一面。

原文自己也承认 “One passing task says little about overall quality”，建议把模型换到 Sonnet 或 Opus 的理由来自 benchmark 分差。只是这道账本题的结构也限制了它能回答的问题：代码集中在单个 `ledger/core.py` 文件里，规则已经全部写进 README，模型不需要在庞大仓库里自己找入口、权衡多个互相牵制的改动方案，更不需要在十几轮以上并行调度工具。5 到 19 轮的单线程探索，测不出“规格模糊”四个字到底难在哪里。

这道测试没覆盖到的方向，在文章发表七天后就有了具体的参照。DeepSeek 在 2026-12-14 发布了 V4.1 Flash 1214，模型页写明的改进正是支持并行工具调用，让 agent 在更少的轮次里并行收集独立任务的结果；DeepSeek 官方还声称它完成多步编码和终端任务的时间比 1017 更短（这一点我只核到了模型页自述，没有自己跑分验证）。一个主打并行工具编排的新版本，放在只跑了 4 到 19 轮单文件实现的账本测试旁边，很容易显得“也没差多少”。这不是说账本测试做错了，而是它的适用面本来就窄。

## 中位会话账单里，Haiku 比想象中离 DeepSeek 更近

抛开单个实验，原文引用的真实会话数据覆盖了截至 2026-11-01 的 30 天，许可为 CC BY 4.0；它只统计付费会话，且一个模型加轮数区间格子至少要有 50 名用户的 200 个会话才发布。在这套口径下，10 到 49 轮 Claude Code 会话的中位成本是：DeepSeek V4.1 Flash 1017 为 $0.027，Claude Haiku 5.5 为 $0.043，Claude Sonnet 5.5 为 $0.53，Claude Opus 5.5 为 $1.33。DeepSeek V4.1 Flash 旧版 0910 的中位成本是 $0.039，V4 Pro 0813 是 $0.23。

![OpenRouter 原图：DeepSeek 与 Claude 各模型 10–49 轮 Claude Code 会话中位成本对比（CC BY 4.0）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-deepseek-vs-claude-img-01-original-session-cost.png)

1017 的中位花费约是 Sonnet 5.5 的二十分之一、Opus 5.5 的五十分之一，便宜得很直观。但把 Haiku 5.5 放进同一张图里，画面就变了：它和 1017 的差距只有 $0.016，也就是不到两美分。如果预算审批的心理阈值是“单次会话一美元以内”，Haiku 和 1017 在这一档几乎是一类开销；可它们每百万 token 的挂牌输入价分别是 $0.10 和 $0.30，DeepSeek 反而是 Haiku 的三倍。

再看更短和更长的会话，这种“单价与账单不同向”的现象更有意思。1 轮会话里，1017 中位成本 $0.0016，Haiku 5.5 是 $0.0019，只差一点点；2 到 9 轮也是同一量级（$0.0041 对 $0.0064）。进入 50 轮以上，Haiku 的中位成本跳到 $0.73，1017 则是 $0.17，前者约为后者的 4.3 倍（Sonnet 5.5 和 Opus 5.5 在这一档分别是 $3.99 和 $8.49）。

为什么输入挂牌价三倍于对手，会话账单却能在短中会话里咬得这么紧？OpenRouter 另一篇专门拆解 Claude Code 成本的文章（[How Much Does Claude Code Cost?](https://openrouter.ai/blog/insights/claude-code-cost/)）给出了机制解释。他们在一个空文件夹里让 Claude Code 只回复 “ok”，模型确实只输出了 4 个 token，但客户端启动时把系统提示词和工具定义写进了 prompt cache，一共写入 17,047 个缓存 token；按 Opus 5.5 的 $5 每百万缓存写入价计算，仅这笔写入就花了 $0.085。后续轮次再读这段前缀时，Opus 5.5 的缓存读取价是每百万 $0.20，比写入便宜 25 倍。

也就是说，编码会话的账单大头是“把客户端的初始上下文写进缓存，再一轮轮把累积的上下文读回来”，而不是用户敲进去的那句需求。谁的缓存读取便宜、谁能在更少轮次里完成任务、谁的上下文前缀更稳定，谁就能把单价优势兑换成账单优势；反过来，一旦会话拉长、上下文越滚越大，重读前缀的规模一上来，费率结构里的细小差别就会被放大。至于缓存 5 分钟过期重写、不同客户端前缀切分方式以及长上下文跳档价如何改变同一个模型的账单，我在本站 [《模型定了单价，账单怎么涨还看 harness》](https://ntlx.github.io/articles/openrouter-agent-cost-cache-tier) 里已经逐项拆过，这里不再重复推导。对这次横评只需补一句：会话中位数统计的是“一段会话花了多少钱”，它本身并不记录这段会话有没有被用户放弃，也没有给代码质量打分；要判断一个模型到底省不省钱，仍要落到通过验收的任务结果上（这一点在 [《Claude Code 会话变长后，账单该按任务结果算》](https://ntlx.github.io/articles/agent-session-cost-by-task) 中讨论过）。

原文还拿出了一个很有冲击力的数字：2026-10-05 到 11-03 期间，OpenRouter 上的 DeepSeek V4.1 Flash（合并各版本）占了全部 781.6 万亿 token 的 27.6%，排第一；Claude Opus 5.5 占 3.6%，Sonnet 5.5 占 1.4%，Haiku 5.5 只有 1.2%。如果只看 Haiku 和 DeepSeek 短会话中位成本只差 $0.016，很难理解为什么前者用量份额差了一个数量级以上。

但 token 份额本来就回答不了“为什么选它”。OpenRouter 在 [DeepSeek V4 adoption 报告](https://openrouter.ai/blog/insights/deepseek-v4-adoption/)里说明过，agentic 工作负载每次请求消耗的 token 大约是普通人类对话的 15 倍，而平台是按 API key 的 7 个信号加权打分来划分 Agentic、Mixed 和 Human 流量的；缓存回读的长前缀同样计入 token 量，低价模型因此更容易在 token 份额榜上冲高，token 份额和支出份额可以严重背离。再加上这组统计只覆盖走 OpenRouter 的流量、不含直连 Anthropic 的团队，而 OpenRouter 自身对 pay-as-you-go 还收 5.5% 的平台手续费，这组数字适合用来说明“DeepSeek 在 OpenRouter 生态里确实被大量使用”，不适合直接换算成“多少团队把它当作生产主力”。

## 写进模型变量的，只是一个 slug

原文给出了一段在 Claude Code 里切换到 DeepSeek 的配置，干净得只有几行：

```bash
export ANTHROPIC_BASE_URL="https://openrouter.ai/api"
export ANTHROPIC_AUTH_TOKEN="$OPENROUTER_API_KEY"
export ANTHROPIC_API_KEY=""
export ANTHROPIC_MODEL="deepseek/deepseek-v4.1-flash-1017"
claude
```

环境变量本身的细节是对的。OpenRouter 的 [Claude Code 集成文档](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration)<!-- -->特别提醒，`ANTHROPIC_BASE_URL` 末尾不要加 `/v1`（Claude Code 会自己拼 `/v1/messages`，多一层 `/v1` 会变成 404），密钥放在 `ANTHROPIC_AUTH_TOKEN` 里，并把 `ANTHROPIC_API_KEY` 显式留空，避免凭证冲突。

真正的麻烦在这几行变量管不到的地方。先看 `ANTHROPIC_MODEL` 指向的那个模型名背后是什么。DeepSeek 的模型是开放权重，第三方算力商可以各自托管。1017 这一代在模型卡上写的是稀疏 MoE，采用 Causal Encoder-Decoder（CED）架构，552B 总参数里输入侧激活 8B、输出侧激活 16B，上下文窗口 1.0M，压缩 KV 缓存把缓存内存压到上一代 Flash 的大约四分之一。架构上省内存、省算力是它的设计目标，但同一份权重放到不同服务商的机器上，价格和服务并不相同。

2026-12-29 我打开 [1017 的 OpenRouter 模型页](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1017)时，页头最显眼的位置写着输入/输出价格 $0.04 / $0.30（每百万 token）；而文章里引用的 DeepSeek 官方高峰挂牌价是 $0.30 / $1.20（缓存读取 $0.006，工作日高峰之外的时间半价）。往下翻完整的 provider 表，同一个模型 slug 的输入价从 Wafer 的 $0.04 到 Fireworks Ultrafast 的 $1.20 都有，相差 30 倍；吞吐量从约 41 tokens/s 到 635 tokens/s 不等。表格里还混着不同种类的行：竞价性质的 Spot、提供较低费率层的 Flex、主打速度的 Fast 与 Ultrafast 服务层级，各自的价格和速度档位并不一样。原文写这篇稿子的 2026-11-24，35 个端点的输入价还都在 $0.02 到 $0.33 这个相对窄的区间里；一个多月后，端点间的价格分层明显拉开了。

更新的 [1214 模型页](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214)把这个“页头起步价”现象演得更极端：页头大字写着 90% off 后的 $0.015 / $0.06，点进去看来源是 Baidu Qianfan 打了 90% 折扣的促销行（原价 $0.15 / $0.60），而 DeepSeek 自己的官方端点挂牌价是每百万 $0.15 输入、$0.60 输出，缓存读取 $0.003。官方价相比 1017 确实降了一半，但页面上最吸引人的那个数字，并不是你随便接进去就能默认享受的常规官方费率。

provider 表里还有一类必须留意的标签：`Provisional`。OpenRouter 在这类端点旁明确标注，平台尚未完成对该供应商安全实践的审查，只有用户在隐私设置里允许 Provisional provider 时，请求才会发过去。Spot、90% off 折扣、未完成安全审查的节点，和常规挂牌的标准节点，全部挂在同一个模型 slug 下面。

反观 Claude 5.5 的三款模型，我在同一天核对 [Haiku 5.5](https://openrouter.ai/anthropic/claude-haiku-5.5)、[Sonnet 5.5](https://openrouter.ai/anthropic/claude-sonnet-5.5) 和 [Opus 5.5](https://openrouter.ai/anthropic/claude-opus-5.5) 的页面时看到的是另一种市场结构：五家标准 provider（Anthropic、Amazon Bedrock、Claude Platform on AWS、Google Vertex、Azure）的价格完全一致——Haiku 输入 $0.10 / 输出 $0.50，Sonnet 输入 $2 / 输出 $10，Opus 输入 $4 / 输出 $20，缓存读取分别是 $0.01、$0.10、$0.20。竞争发生在可用性和基础设施冗余上，不在同权重的价格离散度上。当然，Claude 也有分层：用于数据驻留的区域端点统一加价 10%（例如 Haiku 区域端点为输入 $0.11、输出 $0.55），Opus 的 Anthropic Fast 档直接按标准档的 2 倍收费（输入 $8.00、输出 $40.00），换来 227 tok/s 的输出速度。闭源模型在网关里更像标准电网，按容量和服务等级付费；开放权重更像现货市场，同名货物的报价取决于摊主和批次。此前我在 [《模型选型只是虚晃一枪》](https://ntlx.github.io/articles/evaluating-llm-provider-performance-routing) 里写过同一 slug 下端点的吞吐、长尾延迟和量化差异，这次的价差幅度只是再补了一个直观的例证。

这就回到了 Claude Code 那个干净的小配置。OpenRouter 集成文档在开头写得很清楚：通过 OpenRouter 使用 Claude Code，官方只保证与 Anthropic 第一方 provider 配合工作正常；原因在于 Claude Code 发送的是标准的 Anthropic Messages API 负载，负载里不带 OpenRouter 的 `provider` 对象。

这句话的含义比“非 Anthropic 模型可能有 bug”更深一层。你在普通 OpenRouter API 调用里写的那套 `provider` 路由参数——比如限定 `only` 某些供应商、设置 `max_price` 上限、要求 `zdr: true`——不会因为改了 `ANTHROPIC_MODEL` 就自动出现在 Claude Code 发出的请求里。官方文档给出的替代路径只有两条：要么在 OpenRouter 上建一个 Preset（预设里写好 `provider.order` 等规则），然后在 Claude Code 的模型覆盖变量里引用它，形如 `ANTHROPIC_DEFAULT_SONNET_MODEL="@preset/claude-code"`；要么直接在账户或工作区的隐私/供应商设置里做全局限制——但文档也注明，后一种做法会把该范围内所有请求的非 Anthropic 备份一起去掉。如果你是在自己的多模型网关层把 Claude Code 流量转发到上游，那么路由、端点白名单和价格上限就应该由网关层统一注入，而不是指望 harness 自带。

![Claude Code 接入 OpenRouter 的路径对比：只改模型名落入默认路由，Preset 或网关层注入 provider 规则锁定端点与数据边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-deepseek-vs-claude-img-02-flowchart-claude-code-routing.png)

默认路由的行为恰好说明为什么这层约束不能省。OpenRouter 的 [Provider Selection 文档](https://openrouter.ai/docs/guides/routing/provider-selection)写明：默认路由按有效价格（计入缓存命中率和输入输出比）、吞吐、首 token 延迟、限流率、可靠性和工具调用格式质量加权随机分配，目标是在线运行稳定与成本平衡，而不是保证每次都给你“最便宜的那一行”；`allow_fallbacks` 默认开启，`max_price` 才是硬上限（没有满足条件的端点时直接让请求失败），而 `preferred_min_throughput` 之类只是软偏好。另外，`data_collection` 默认是 `allow`，意味着默认允许那些会非临时存储用户数据、甚至按政策用于训练的供应商。`require_parameters` 默认也是 `false`——不支持的参数可能被端点静默忽略，这个问题我在 [《结构化输出，别只问模型支不支持》](https://ntlx.github.io/articles/structured-output-contract) 里专门展开过。在现货市场里只给一个裸模型 slug，等于把上面这些默认选项全盘接受下来。

还有一个日常排查时容易踩的坑：Claude Code 界面上的花费显示未必是真的扣费。原文提醒读 OpenRouter 的 Activity 页面看实际账单；那篇成本长文给过一组实测数字，Claude Code 自带的 `total_cost_usd` 字段因为只认识 Anthropic 内置价目表，会把成本约半美分的 Haiku 会话显示成 $0.16 到 $0.31，把 Opus 会话也高估了约 50%。在客户端里看到的“模型成本”和网关后台的实际扣款对不上时，先怀疑价目表口径，别急着怀疑模型偷偷多跑了两轮。

## “不把数据发给中国”和“开了 ZDR”，都要拆开看

原文 FAQ 里有一节标题很直白：能不能在不把数据发到中国的前提下用 DeepSeek？原文的回答方向是对的——开放权重模型可以由第三方托管，触发请求的模型作者名字和实际跑推理的机器所在地是两回事。原文给出的数据是，2026-11-24 时 1017 的 35 个端点里有 30 个由中国境外的 provider 运营。

但“供应商总部不在中国”“不存我的 prompt”和“推理一定发生在某个地理区域”是三个独立的条件，不能互相顶替。原文这点说得相当严谨，值得把它的三层划分再往下落一层，因为每一层的默认设置都有坑。

第一层是路由（provider routing）：你让哪些供应商处理请求。除了指定 `order` 或 `only`，还要注意 `allow_fallbacks` 默认开着——如果主选供应商不可用，网关会自动去找列表之外的供应商顶上。在隐私与驻留要求下，通常得同时把回退关紧（`allow_fallbacks: false` 或用 `only` 限定范围），并且注意基础供应商 slug 会匹配它的各个区域变体；OpenRouter 在 [Provider Selection 文档](https://openrouter.ai/docs/guides/routing/provider-selection)里说明，若需精确限定区域端点，应写完整 slug（例如 `google-vertex/us-east5`），同时在数据驻留场景下配合请求层的 `data_collection: "deny"`。可即便如此，`provider.only` 控制的是谁接活，并不单独证明机房物理位置满足法规解释——最终确认仍得看供应商和网关的数据处理协议。

第二层是留存策略（ZDR）。很多人把 Zero Data Retention 理解成“处理完绝对不留下任何字节”。我查了 [OpenRouter 的 ZDR 文档](https://openrouter.ai/docs/guides/features/zdr)，实际规则比这句话细得多。平台把端点数据政策分成三档：ZDR（处理后不做常规存储）、Safety Retention（可以为检测和防止滥用而留存 prompt 和响应，但不用于训练）、Retention and Training（可能留存并训练）。当你开启 ZDR 强制时，自助账户默认仍允许 Safety Retention 端点接入，只有企业版默认是 ZDR only；个人或团队自助账户要排除这一类，得自己去隐私设置或 guardrail 里把选项改成只允许严格 ZDR。文档还披露了一个法定例外：OpenRouter 会对包括 ZDR 流量在内的请求做 CSAM（儿童性虐待材料）流内筛查，被系统标记的内容可能依法留存供人工审查和上报，这与用于模型训练的常规留存无关。

最容易被写代码的人忽略的是 ZDR 的作用范围：文档明确说它只约束模型推理端点，不适用于你开启的插件和工具后端，例如 web search。编码 Agent 一旦在流程里调用第三方网页检索或外部工具服务，那些请求会按对应工具服务自己的留存政策处理，模型端的 `zdr: true` 管不到它们。工具链的出网边界和模型网关的路由边界得分开审计。

第三层才是地理驻留。OpenRouter 的 [In-Region Routing 文档](https://openrouter.ai/docs/guides/features/in-region-routing)显示，这项能力目前只覆盖两个区域：欧洲（EU/EEA、英国和瑞士，入口 `https://eu.openrouter.ai`）和美国（`https://us.openrouter.ai`），而且仅限 Business 和 Enterprise 套餐。把请求发到对应区域的 base URL 后，内容在区域内解密、只路由到该区域内的共享供应商端点；如果没有合规端点能服务，请求会直接报错而不是跨区溢出（fail-closed）。这听起来很干净，但文档同样把例外写明了：使用你自己的 BYOK 密钥时，请求去的是你密钥部署所在的区域；账户资料、账单和其他运营记录仍然可能在美国存储或处理。前面还提到过，模型页上的区域端点价格普遍比标准端点高 10%。所以它不是“勾选后所有数据一律不出某国”的万能合规章，而是一项有套餐门槛、有地域范围、有价格溢价、也有元数据例外的服务承诺。原文在 [AI 数据驻留指南](https://openrouter.ai/blog/insights/ai-data-residency/)里给出的 JSON 示例之所以把 `order`、`allow_fallbacks: false`、`data_collection: "deny"` 和 `zdr: true` 一起写上，正是因为单写其中任何一行都盖不住另外几层。

## 跑分的差距还在，但尺子已经换过一轮

回到原文支撑“难题用 Claude”的那根支柱：Artificial Analysis Intelligence Index。原文 2026-11-04 从平台 benchmark 数据里拉到的分数是：Opus 5.5 (Max) 59.1、Sonnet 5.5 (Max) 54.5、Haiku 5.5 (Max) 36.5；DeepSeek V4.1 Flash 1017 在 High 档是 28.6，V4 Pro 0813 (Max) 是 23.1。原文指出 Sonnet 5.5 的分数几乎接近 DeepSeek V4.1 Flash 1017 的两倍，Haiku 5.5 也排在两款 DeepSeek 前面。

这组分数我倾向相信“Claude 5.5 系列在当时的综合评测里更强”这个方向性结论，但它的证据强度比标题暗示的要弱一些，原因有三点。

第一，比较时的推理档位并不对等：Claude 取的是各自最高的 Max 档，DeepSeek V4.1 Flash 取的是它当时列出的最高档 High。档位本身对应着不同的思考预算与 token 消耗，这点在本站 [《按任务计价之后，定价权跟着任务走》](https://ntlx.github.io/articles/artificial-analysis-v5-task-pricing) 里讨论 effort 与任务成本曲线时已经验证过——同一个模型内部调一档 effort，分数和每任务成本会一起变。

第二，原文把这个指数概括成衡量“general reasoning”（一般推理），但当前指数的具体构成并不只是抽象推理题。2026-12-29 我打开 [Artificial Analysis 模型页](https://artificialanalysis.ai/models)时，页面显示的版本已经是 Intelligence Index v5.1.1，包含 9 项评测：AA-Briefcase v1.1、AutomationBench-AA v1.5（SaaS 自动化流程）、Terminal-Bench 4.1（终端编码）、FrontierCode-AA 2.0（开源仓库软件工程）、AA-Omniscience v1.1（知识与幻觉）、GDP.pdf v1.1（专业文档推理）、HLE-Diamond（知识与推理）、FrontierPhysics（物理研究 agent）和 Terminal-Bench-Science 0.1（科研终端工作流）。里面相当大一部分本来就是终端操作、代码修改和自动化工作流评测。用它的综合分差去推断“真实项目里模糊需求的表现”，中间仍隔着评测任务和团队业务分布的距离——原文也坦率承认，关于模糊多步任务的表现预期，“we didn’t test that here”。

第三，榜单本身更新得太快。就在我写这篇读后感时，Artificial Analysis 页面顶部标注的最高智能模型已经变成了 Claude Opus 5.6 (max) 和 Claude Opus 5.6 (xhigh)，DeepSeek 那边也已经有 V4.1 Flash 1214 进入榜单展示。11 月初拉下来的 59.1、54.5 和 28.6，放在近两个月后的今天，连被比较的模型代际都已经换了一轮。Artificial Analysis 现在把每任务成本单独作为一项核心指标并排展示（计算时把 input、cache hit、cache write、reasoning 和 answer token 都按权重计入），这反而比单看一个总分更贴近编码 agent 的真实使用方式：分数告诉你上限在哪，每任务成本和时间告诉你摸到上限的代价。

把这些证据放在一起，原文那张“工作负载 → 推荐模型”的建议表依然可以用，只是它最适合的角色是**圈定候选名单的起点**，而不是直接落进生产配置的最终答案。原文最后一节也劝读者“在切换之前，拿自己工作里的真实任务把两家都测一遍”。这句建议写在文末，我认为分量应该往前提——它比那张按任务分派型号的表更接近工程真相。

如果是我要为团队搭一套可长期运行的多模型编码工作流，读完整篇横评后我会把选型动作收敛成几件具体的事：

1. **先用真实任务分布把“难度”从形容词变成可分类的样本。** 从自己仓库里挑边界清晰、验收测试明确的小改动，和需要跨文件理解、需求含糊、改错代价大的任务分开建小评测集。账本任务这种“给定精确舍入规则和幂等规则”的题，只能代表第一类工作里被写得很规矩的那一部分；真正决定要不要上 Sonnet 或 Opus 的，是第二类任务里便宜模型失败或漏改的比例，而不是 Intelligence Index 上的静态分差。
2. **评测时先锁端点和路由策略，再比较模型。** 尤其测 DeepSeek 这类开放权重模型时，不要只给 `ANTHROPIC_MODEL` 换一个 slug 就跑。先确定能不能接受 Spot、Flex 或未审查完成的 Provisional 端点，用 Preset（如 `@preset/...`）或网关层把 `provider` 白名单、`max_price`、`data_collection` 和 ZDR 策略固定下来。否则同一家模型两次测试可能落在价差悬殊、量化或缓存策略不同的机器上，你测到的“模型方差”里混进了端点抽签的噪声。
3. **按重复运行后的分布和验收结果算账，别看单次演示成本。** 每个候选模型至少在目标任务集上跑出足够的重复次数，记录通过测试且人工验收合格的次数、失败重试次数、轮数中位数和尾部、以及 OpenRouter 后台实际扣费。V4 Pro 那组 $0.095 与 $0.88 已经说明，单看最便宜的那一次运行会做出多乐观的判断。短中会话里 Haiku 与 DeepSeek V4.1 Flash 中位成本只差 $0.016 这一点，也值得放进自己的代码库重新称一称——如果你的日常会话大多在 50 轮以内、又希望减少第三方端点的不确定性，Haiku 5.5 可能是这份数据里被标题低估了的选项；一旦会话普遍拖到 50 轮以上，它的成本曲线又会迅速抬头。
4. **给模型名单设一个短复核周期。** 一份 12-07 发布的横评，推荐的 DeepSeek 主力快照 1017 在 12-14 就有了官方挂牌价便宜一半、并支持并行工具调用的继任快照 1214（1017 仍在服役，第三方价格结构也已变化），benchmark 榜首也在同期换了新面孔。硬编码一套型号并指望管半年，性价比只会越用越偏离预期；把候选池、网关路由规则和自己的小评测集做成可以低成本重跑的资产，比背下某一次横评的名次更有用。

原文最有价值的地方，是把单价表、真实会话中位成本和受控任务结果摆在了同一张桌面上，并且没有把“某个任务全过”包装成全面胜利。它留下的遗憾则是，摘要和建议表太像一个开箱即用的选型口诀。看完这些数据，我不太会急着给团队宣布“日常全用 DeepSeek、难题全用 Claude”，反而会先检查网关层有没有把那些默认打开的回退、默认允许的数据收集和没锁住的端点范围收好——在这些边界没定下来之前，模型之间谁便宜几分钱、榜单差几十分，都还不是最先决定结果的那个变量。

## 参考资料

- 原始横评：[DeepSeek vs Claude: Price, Quality and Real Usage Compared — OpenRouter Blog](https://openrouter.ai/blog/insights/deepseek-vs-claude/)（2026-12-07）
- Claude Code 会话成本机制与 `total_cost_usd` 偏差：[How Much Does Claude Code Cost? Real Session Costs by Model](https://openrouter.ai/blog/insights/claude-code-cost/)（2026-10-30）
- DeepSeek token 份额与流量分类口径：[DeepSeek V4 Is Earning Agentic Token Share](https://openrouter.ai/blog/insights/deepseek-v4-adoption/)（2026-06-30）与 [Why Use OpenRouter for DeepSeek](https://openrouter.ai/blog/insights/why-openrouter-for-deepseek/)（2026-07-13）
- 2026-12-29 实时模型页与价格端点快照：[DeepSeek V4.1 Flash 1017](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1017)、[DeepSeek V4.1 Flash 1214](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214)、[Claude Haiku 5.5](https://openrouter.ai/anthropic/claude-haiku-5.5)、[Claude Sonnet 5.5](https://openrouter.ai/anthropic/claude-sonnet-5.5)、[Claude Opus 5.5](https://openrouter.ai/anthropic/claude-opus-5.5)
- 路由、客户端集成与隐私文档：[Provider Selection](https://openrouter.ai/docs/guides/routing/provider-selection)、[Claude Code with OpenRouter](https://openrouter.ai/docs/cookbook/coding-agents/claude-code-integration)、[Zero Data Retention](https://openrouter.ai/docs/guides/features/zdr)、[In-Region Routing](https://openrouter.ai/docs/guides/features/in-region-routing)、[AI Data Residency 指南](https://openrouter.ai/blog/insights/ai-data-residency/)
- 评测榜单与方法：[Artificial Analysis Models](https://artificialanalysis.ai/models)（2026-12-29 查看）
