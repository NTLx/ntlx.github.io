---
$schema: starlight
title: 大目录上 CAG 多答对的那十几道题，大多在两跳问题里
description: OpenRouter 用同一套 40 道题对照 RAG 与 CAG：大目录下 CAG 多答对的题大多来自两跳，单事实题混合检索已打平，计数题两者都不行；成本取决于文档规模、价目表与缓存路由。
date: 2026-12-28
category: ai-models
primarySourceUrls: ["https://openrouter.ai/blog/insights/rag-vs-cag/"]
---

OpenRouter 的[这份 RAG 与 CAG 实测](https://openrouter.ai/blog/insights/rag-vs-cag/)给出了“CAG 更准、RAG 更便宜”的结论，更有用的是按目录规模、题型和路由拆开的几张表。实验把同一套 40 道题放到 80、600、3,000 个产品的目录上（约 9K、66K、330K tokens），CAG 在每个规模、两个模型上都最准。这里 CAG 指 Cache-Augmented Generation：把整份文档放进提示开头，靠缓存摊薄每次重复携带的成本。

但把题型分开后，“更准”出现的位置很集中。大目录上，16 道单事实题 Hybrid RAG 全部答对，CAG 是 16 或 15 道；12 道两跳题 Hybrid 只对 0 或 1 道，CAG 对 11 或 12 道；12 道全目录计数题，Plain RAG 对 1 道、Hybrid 0 道，CAG 也只有 4 或 5 道。CAG 相对 Hybrid 多答对的 14 到 16 道题里，有 10 到 12 道来自两跳。我读完后先记下的是这个拆分：它把“选哪个架构”改成了“你的问题主要是哪一类”。

![大目录上 CAG 与 RAG 的题型拆分、成本对照与按题型选型](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-openrouter-rag-vs-cag-img-00-infographic-core-summary.png)

## 两跳题卡在检索只有一次

原文那道例子很直白：问题问“Fjord Ridge 登山杖列在 Compatible with 第一位的背包质保几年”，答案在背包页上，问题本身却只出现了登山杖的名字。检索拿问题去搜，找到登山杖页；背包页没有被问题点名，在大目录里排在第 18 到第 799 位，从未被送进上下文。

Hybrid RAG 里的关键词一路只找包含问题原词的片段，问题没提背包，这条路同样缺少把它排到前面的依据。原文里 Hybrid 的两跳成绩是 0 到 1 道（满分 12）。所以两跳的缺口不在某一次排序不够准，而在检索只发生一次：模型没有机会用“登山杖”查到背包名，再进行第二次查询。作者给的对策也很直接——文档装得下就用 CAG，装不下就让 agent 能搜索多次。

## 按 SKU 找产品，向量检索本来就不擅长

另一类失败是精确代码。大目录上，Plain RAG 按产品名问的 8 道题全对，按 SKU 问的 8 道题全错；SKU 问题的正确页在 3,000 页里排到了大约第 690 到第 2,384 位。小目录没这么极端，80 个产品时正确页常常还在前 30，Plain RAG 答对 8 道 SKU 题里的 5 道。

原文的解释是，embedding 捕捉语义，而 CX-15350 这样的产品码几乎不携带语义。BM25 把每个 SKU 问题的正确页都排到了第一，Hybrid RAG 因此在每个目录规模都答对全部 16 道单事实题。这也解释了 Hybrid 的配置为什么是 15 个向量候选加 15 个关键词候选，再由 reranker 留下 5 页；RAG cookbook 同样建议先取 10–20 个候选，再重排到 3–5 个。

站内旧文[《RAG 最先要解决的，不是模型会不会答，而是证据有没有进场》](https://ntlx.github.io/articles/rag-embedding-evidence-routing)谈过证据有没有被送进上下文；这份实测把“怎么送”拆得更细：语义检索负责近义表达，关键词检索兜住产品码和编号，重排只负责最后的取舍。只做向量检索的 RAG，在这个测试里连单事实题都过不了关。

![为什么 BM25 能修好 SKU 查找却修不好两跳问题](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-openrouter-rag-vs-cag-img-01-infographic-two-retrieval-gaps.png)

## 计数题，上下文装得下也不等于能查

“2024 年首次售出的头灯有多少？”这类题依赖数百个页面。RAG 只送 5 页，天然做不到；CAG 把每一页都放进了提示，小目录答对全部 12 道计数题，大目录却掉到 4 或 5 道。DeepSeek 在三种路由设置下的计数成绩在 4 到 10 道之间，原文也提醒每种设置只跑了一次，无法判断路由是否造成差异。

换成带两个工具的模型跑同一批题，在大目录上，两个模型都答对了全部 40 道。一个工具按 SKU 或名称查产品，另一个过滤并排序目录。计数需要遍历、过滤和累加，这是查询引擎的工作，很难靠把文字通读一遍稳定完成。上下文再大，模型拿到的仍然是一段文本，而不是一张可以扫描并计数的表。

## CAG 的成本，贵在目录变大之后

小目录上 GPT-6 Luna 的 CAG 每千题 $0.13，和 Hybrid RAG 的 $0.13 打平；到 600 个产品，CAG 涨到 $0.92，Hybrid 仍是 $0.14；3,000 个产品时，CAG 是 $8.70 对 Hybrid 的 $0.14，相差约 62 倍。RAG 的成本几乎不动：每个 RAG 问题在各规模下都只发送 650 到 710 tokens，在 GPT-6 Luna 上 Plain RAG 和 Hybrid RAG 各规模每千题分别是 $0.15 和 $0.14。

GPT-6 Luna 的 CAG 成本从 66K 到 330K tokens 涨了约 9.5 倍，而目录 tokens 只涨了约 5 倍。原文给了一处解释：GPT-6 Luna 超过 272K tokens 后，输入和缓存价格都翻倍。缓存把重复部分的单价压低，却降不了整份目录的总价，价目表的阶梯还会在跨过阈值时再添一档。

把账摊到“答对一题”上，差距会小一些，但没有消失。以 GPT-6 Luna 的大目录准确率折算，CAG 每千个正确答案的成本仍约为 Hybrid RAG 的 34 倍。如果场景只有单事实题，Hybrid 已经 16/16，CAG 是 16 或 15，这个溢价几乎买不到准确率。

口径上还有两点值得记住：CAG 的每千题均价把第一次写缓存的那次请求算了进去（大目录上这一次请求花 $0.08），而 RAG 的数字不含一次性建 embedding 的成本——原文说整份目录做 embedding 不到 1 美分，所以这不改变上面的量级判断。另一个是 GPT-6 Luna 上文档不超过 66K tokens 时，CAG 每千题成本低于 $1，这是作者在文档小且不常变的场景下推荐 CAG 的成本依据。

## 同一份目录，换一种路由账单能差出一倍

DeepSeek V4.1 Flash 在默认路由下跑大目录的 CAG，每千题 $21.92，而 GPT-6 Luna 是 $8.70。差异的一部分来自缓存：DeepSeek 的请求被分到 11 个 provider，每个 provider 各自维护缓存，大目录只有 75% 的输入命中缓存；Luna 的请求全部发往 OpenAI，命中 97%。DeepSeek 还有 30 多个 provider endpoint，部分 provider 的缓存输入价格是别家的 10 倍以上。缓存读取价通常只有正常输入价的 0.1 到 0.5 倍（DeepSeek 是 0.1 倍读、1.0 倍写）。命中率从 97% 掉到 75%，能拿到的折扣就少了一大截。

默认的相关性判断方式在这里刚好失灵：OpenRouter 按请求的第一条 system（或 developer）消息和第一条非 system 消息来识别同一会话，而 CAG 的第一条非 system 消息就是每次都变的问题。没有 `session_id` 时，粘性路由还要等到检测到一次缓存命中后才激活。问题每次看起来都是新的，请求就散到了不同的 provider。

修法是每次请求都带同一个固定 `session_id`（最长 256 个字符，放请求体或 `x-session-id` 头）。原文的结果是：1 个 provider、97% 缓存、答对 38 道；总成本从 $21.92 降到 $15.85，降幅不到三成。lookup 题（28 道单事实加两跳）从 $20.16 降到 $6.31，约 3 倍；如果不计写缓存的第一次请求，lookup 题从 $18.02 降到 $2.69，约 7 倍。

总成本没有跟着降那么多，原因在计数题：DeepSeek 对每道计数题最长思考 3 分钟，思考按输出计费，缓存不会让输出变便宜。再进一步用 `sort:"price"` 选最便宜的 provider，lookup 题相对默认路由还能便宜 10 倍，到每千题 $1.97；但那次落到的是 fp4 版本，答对 30 道，低于只用 `session_id` 的 38 道。原文明确说只跑一次不足以断定是精度导致，并建议用 `quantizations` 过滤。对照 OpenRouter 的[量化实测](https://openrouter.ai/blog/insights/llm-quantization/)：Qwen3.8 27B 的 6 个 fp16、fp8、fp4 endpoint 在 240 个任务上得分在 98.3% 到 99.2% 之间，没有测出精度差异；同一精度下最贵 endpoint 的价格中位仍是最便宜的 1.72 倍。价格排序真正改变了什么，需要逐项核对，不能只看排序键。

![DeepSeek CAG 缓存只省输入、思考仍按输出计费的成本拆分](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-openrouter-rag-vs-cag-img-02-infographic-cache-output-cost.png)

读到这里，我想起站内今天发布的[那篇缓存回放](https://ntlx.github.io/articles/agent-tool-output-cache-cost)：Agent 的历史被反复改写会破坏前缀缓存，这里的整份目录则是一个超长的固定前缀。两者是同一机制的两面：缓存要求前缀逐字节不变，粘性路由要求请求落在同一个持有缓存的 provider 上，而且[粘性会话在空闲 60 分钟后过期](https://openrouter.ai/docs/guides/best-practices/prompt-caching)。代码里手动设置 `provider.order` 时，粘性路由不生效。CAG 看起来只是“把文档放进 prompt”，跑起来却带着一套缓存运维约束；放在第一条 system 消息里的时间戳，也会让前缀每轮看起来都是新的。我接触多模型网关时，对这类默认值格外敏感：同一份文档、同一个模型，路由方式不同，账单的差别不是小数。

## 我会怎么用这份结果

先把问题分成三类，再看架构：

- 单事实、术语、编号查找：用混合检索，embedding 加关键词再加 rerank。只做向量检索不够，这是这份实测里证据最直接的一条。
- 需要两页以上信息的两跳问题：文档能舒适放进上下文且很少变化，可以用 CAG；装不下就上能多次检索的 agent。
- 计数、全目录聚合、过滤排序：交给能直接查询数据的工具，不要指望 RAG 或更长的上下文。

然后再算账。CAG 的费用要按你自己的目录大小、问题里两跳题的比例和 provider 路由来算，不能用“每千题 $8.70”直接套；如果文档不超过 66K tokens，它在 GPT-6 Luna 上每千题低于 $1，这是比较舒服的区间。上线前检查响应里的 `cached_tokens`，确认缓存真的命中，比看宣传页上的折扣更有用。文档放在提示开头后要保持不变，任何插在前面的时间戳或临时状态都会让前缀失效。

最后是这份实测自身的边界。目录是合成的，每页同模板，作者自己说这让按产品码查找对 embedding 比对真实页面更难；每个设置只在两个模型上各跑一次，小差异应视为噪声。两个模型的上下文窗口都约 100 万 tokens，但计数题的准确率远早于这个上限就开始下降。能迁移的是大差距和机制，不是表格里每一格的具体数字；换到自己的题库上，仍然要按题型各测一遍。

## 参考资料

- [RAG vs CAG: We Measured Accuracy and Cost at 3 Sizes](https://openrouter.ai/blog/insights/rag-vs-cag/)（OpenRouter，2026-12-02）
- [Prompt Caching](https://openrouter.ai/docs/guides/best-practices/prompt-caching)（OpenRouter 文档）
- [The Cheapest Token Is a Cached One: Prompt Caching + Sticky Routing](https://openrouter.ai/blog/tutorials/prompt-caching-sticky-routing/)（OpenRouter 教程）
- [LLM Quantization: What fp8 and fp4 Do to Quality and Price](https://openrouter.ai/blog/insights/llm-quantization/)（OpenRouter，2026-11-11）
- [RAG with Embeddings & Rerank](https://openrouter.ai/docs/cookbook/evaluate-and-optimize/rag)（OpenRouter cookbook）
- [Provider Selection](https://openrouter.ai/docs/guides/routing/provider-selection)（OpenRouter 文档）
