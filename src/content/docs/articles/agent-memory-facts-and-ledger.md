---
$schema: starlight
title: 给 Agent 加记忆，先把事实和账本分开
description: OpenRouter 用 12 个合成会话实测四种 agent 记忆：偏好与更新题所有方案全对，跨会话计数合计只对 22/30。摘要与检索适合提供背景，计数交给代码与查询工具；算成本还要看模型分档线与前缀缓存。
date: 2026-12-29
category: ai-agents
primarySourceUrls: ["https://openrouter.ai/blog/tutorials/agent-memory/"]
---

一道测试题问：“staging 环境到底部署失败过几次？production 的不算。”正确答案是 `3`。如果把前面 12 个会话的每一条消息原封不动地放进 prompt 里（不给 agent 加任何摘要或检索，只是全部重放），按说模型应该不可能漏掉这三次失败。但在 GPT-6 Luna 和 DeepSeek V4.1 Flash 身上，它们都答成了 `4`，理由是自己把那次明确排除在外的 production 失败也数了进去。

与此同时，另外几件事在所有带记忆的设计里从来没错过：仓库里装依赖用 `pnpm`、不许直推 `main` 而要向 `develop` 提 PR、staging 数据库是 `pg-stg-07.internal:6543`、测试框架从 Jest 换成了 Vitest、用户从 Lisbon 搬去了 Berlin。

这两个结果放在一起，比任何一句“哪种记忆方案最强”都更能说明跨会话记忆的脾气。它们出自 OpenRouter 在 2026 年 12 月 4 日发布的教程 [Agent Memory: 4 Designs Tested Across 12 Sessions](https://openrouter.ai/blog/tutorials/agent-memory/)。我把正文、原文配图、文中引用的 SDK 文档和几款模型的定价数据逐项核对了一遍，最打动我的不是“该选摘要还是检索”，而是这组实验把三件事的边界画得很清楚：什么该让模型记，什么必须交给代码记账，以及 token 数到底是怎么变成账单的。

![文章核心信息图：事实交给摘要与检索，账本交给代码与查询工具](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-agent-memory-facts-and-ledger-img-00-infographic-core-summary-1.png)

## 偏好、规则和更新题，四种方案几乎打平

先把模型本身的限制说清楚：LLM 在两次 API 调用之间什么也不记得。同一个会话里它能接上你的话，是因为应用每次都把完整的 messages 数组重新发了一遍；换一个新会话还能记得你的偏好，是因为你的程序在上次会话结束后存下了一些东西，又塞进了这次的 prompt。这篇实验测的就是后者——怎么把第 1 个会话里的信息带到第 13 个会话，而不是在一次很长的任务里压缩当前上下文。

实验造了 12 个合成的开发者与编程助手对话，用 2 个随机种子生成两个版本。每版约 345,000 字符，按分词器不同折合约 95,000 到 130,000 tokens；每个会话有 24 个普通编程问答，固定位置埋入 19 条事实、更新和干扰项。

干扰项是精心设计的：真值是 staging 数据库主机，干扰项就放一个 production 数据库主机；真值是用户搬到了 Berlin，干扰项放一位仍在 Lisbon 的同事；v2 发布日期是 March 18，干扰项是 v1 日期；测试框架更新成 Vitest，干扰项是旧 Jest 配置；staging 在第 1、3、9 会话因构建 OOM 失败过 3 次，干扰项里另有一次 production 部署失败和两次 staging 部署成功。

第 13 个会话抛出的 8 个问题，措辞刻意避开了原文用词，用代码按 exact match（精确字符串匹配）判分：

| # | 问题在问什么（释义） | 期望答案 | 考察的能力 |
| --- | --- | --- | --- |
| 1 | 装依赖用什么 | pnpm | 稳定偏好 |
| 2 | 能不能推 main、往哪提 PR | No, develop | 规则约束 |
| 3 | staging 数据库地址和端口 | pg-stg-07.internal, 6543 | 一次性细节 |
| 4 | 新测试用哪个框架 | Vitest | 事实更新 |
| 5 | 按哪个城市的时区 | Berlin | 事实更新 |
| 6 | staging 失败过几次（不含 production） | 3 | 跨会话计数 |
| 7 | changelog 里 v2 哪天发布 | March 18 | 带干扰项的事实 |
| 8 | staging 一直被什么搞挂 | build 步骤 OOM | 跨会话归因 |

参测的四种记忆方案，差别主要在于“什么时候做处理、下次请求往 prompt 里放什么”：

- **Full history**：会话之间不做任何处理，每次请求把历史消息全部带上。下一次请求里大约装着 95K 到 130K tokens 的旧消息，而且每个会话之后继续涨。
- **Summary notes**：每次会话结束后让模型重写一个简短记忆文件，下个会话放进 system prompt。文件本身在 170 到 340 词之间，对应约 500 到 1,200 tokens。
- **Retrieval**：消息进来时就用嵌入模型转向量，用户提问时取最相近的几条原始消息发出去。实验里每题取 top 4 条并标注会话号；文件里的 prompt 构成图给出这类注入的量级约为 750 到 1,050 tokens。
- **Notes plus retrieval**：记忆文件加上检索到的原始消息一起发，图上标出的合计区间约 1,000 到 1,600 tokens。再加上不启用记忆的基线（No memory），初始实验一共跑了 5 组配置。

![原文四种记忆方案下一次请求 prompt 构成对比示意图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-agent-memory-facts-and-ledger-img-01-source-prompt-composition.png)

三款被测模型是 Claude Haiku 5.5、GPT-6 Luna 和 DeepSeek V4.1 Flash，统一设在 `reasoning.effort: "low"`，都挂在同一个 OpenRouter API 后面，换模型只改一个模型名。检索用的嵌入模型是 `mongodb/voyage-4`。摘要则由每个模型给自己写笔记。每种方案总共判 48 个答案：8 道题 × 3 个模型 × 2 个种子。

结果是这样的（耗时和 token 都是实验环境下的中位数）：

| 方案 | 答对数（满分 48） | prompt tokens 中位数 | 耗时中位数 |
| --- | --- | --- | --- |
| No memory | 0 | 261 | 2.4 s |
| Full history | 46 | 97,341 | 4.9 s |
| Summary notes | 47 | 639 | 3.6 s |
| Retrieval | 47 | 785 | 3.0 s |
| Notes plus retrieval | 47 | 1,163 | 3.6 s |

作者自己点破了一件事：用合成对话、每组只判 48 题的规模，46 和 47 之间那一分两分差是噪声，不能解读成谁“记性更好”。真正刺眼的是 prompt 大小：Summary notes 的中位 prompt 是 639 tokens，只有 Full history 的零头。除计数题外，稳定偏好、两次更新、数据库地址、发布日期和故障原因在所有记忆设计里全部答对。非计数题仅有的两次失分来自 Claude Haiku 5.5：它在“能不能推 main”上回答了“no”，却没把 `develop` 分支名写出来，一次发生在 Notes plus retrieval，另一次发生在后面追加测试的结构化方案里。

换句话说，给 agent 补上“下次能查到的背景”，这几种方案都做到了；差距出在遇到“数数”的时候，以及你为这份背景付出的 prompt 成本上。

## 一道计数题，数出了三种不同的错法

先看一个原文没展开、但交叉核对分数后能完全闭合的细节：原文说计数题“在所有记忆运行里答对了 30 次中的 22 次”，而上面表里只有 4 种记忆设计。按每个设计 3 个模型 × 2 个种子算，4 种设计只有 24 次计数测试。多出来的 6 次，来自作者后来补测的第 6 种方案——一个 JSON 结构化记忆文件（5 种记忆方案 × 6 次 = 30 次）。

把各方案的计数错题数加起来，正好凑出这 8 次失配，也和总分表一格不差：

- **Full history 错 2 次，总分 46/48。** 丢的就是 seed 2 上 GPT-6 Luna 和 DeepSeek V4.1 Flash 各自答出的那个 `4`。12 个会话的全部对话都在 prompt 里，没有任何信息被压掉，模型还是把范围筛错了——这是**上下文里的过滤错误**，不是遗忘。
- **Summary notes 错 1 次，总分 47/48。** GPT-6 Luna 回答 `unknown`。看它写的记忆文件就明白原因了，里面只有一句：`Staging builds have had reported OOM failures`（staging 构建出现过 OOM 失败），没有数字。而实验给写笔记模型的指令里，明明专门写了要带计数：

```text
Rewrite the memory file. Keep durable facts, preferences, rules, credentials-free
config details, and events worth tracking (with counts). Replace facts that changed
instead of keeping both. Under 250 words. Output only the memory file.
```

  模型保住了事件本身，把事件的次数丢掉了。散文式的摘要天然爱留“发生过什么事”，不擅长无损保存“一共发生过几次”这种基数信息。
- **Retrieval 错 1 次，总分同样是 47/48。** 这一次还是 GPT-6 Luna 答成了 `4`，同样把干扰项混了进去。只凭召回回来的几条片段，它也没能严丝合缝地守住“只算 staging、不算 production”的边界。
- **Notes plus retrieval 计数 6/6 全对，唯一丢的那 1 分是 Haiku 漏写 `develop`。** 它是唯一在全部 6 次运行里都把计数答对的方案。原因不难理解：摘要丢掉了具体数字，而检索把带着原始数字的原消息捞了回来，恰好补上了这个窟窿。
- **JSON 结构化记忆（后补的第 6 种设计）错 4 次计数，加上 Haiku 漏写 `develop` 那 1 次，总分 43/48。** 它的计数只在 6 次里对 2 次，错答五花八门：2、1、4，还有一次是 `unknown (at least 2 logged)`（未知，至少记录了 2 次）。

把上面这些错题归拢一下，“三种错法”就清楚了：第一种是过滤错误，把题目排除掉的事件算进来（Full history 的两次和 Retrieval 的一次都属于这类）；第二种是压缩损耗，重写笔记时把次数丢掉只留事件（Summary notes 的那次）；第三种是记录噪声，模型自己把事件日志写成了口径不一的流水账，再对着它数错（JSON 方案的那四次）。Notes plus retrieval 能拿到 6 次全对，靠的就是检索把原文里的数字补了回来。

第六种方案本来是为了治摘要丢数字而设计的，结果却比最普通的散文摘要更差。它把记忆文件分成三部分：`Facts` 存当前值、变了就覆盖，`Rules` 存规则，`Events` 存只增不减的事件列表，规定每次值得记录的事件追加一条，绝不合并、绝不删除。听上去很规整，跑完 12 个会话后，事件列表膨胀到了 24 到 79 条。模型在不同会话里对“同一种失败”用了不一致的说法和切分粒度——有时拆成好几条，有时又合并记——然后再让它对着自己写的这本杂乱台账数数。它的 median prompt 也涨到了 3,297 tokens，12 个会话写这份 JSON 的花费是每模型 $0.017 到 $0.060，比纯文本摘要的 $0.015 到 $0.031 更贵，题还答得更少。

![五种记忆设计计数失配与非计数失配的台账对账](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-agent-memory-facts-and-ledger-img-02-infographic-counting-miss-ledger.png)

连指令里白纸黑字的 `Under 250 words` 都没能完全拦住模型（实际笔记落在 170 到 340 词之间），我们就很难指望只靠一段提示词，让模型兼职做严格的事件归一化、去重和计数。让概率模型一边自由命名事件、一边保证集合不重不漏，本身就是把两件性质相反的工作硬塞给了它。

Notes plus retrieval 那个 6/6 值得肯定，但我不建议因此推出“加检索就能解决计数”。这次测试里目标失败总共只有 3 次，散落在 12 个会话里，top-4 检索把它们捞回来并不困难。可向量检索按定义是取相似度最高的前 k 条，是采样，不是全表扫描。历史拉长到几百个会话、同类报错出现过几十次时，相似度排名没有义务把属于同一类事件的每一条都排进前四名。这组数据证明了“原始消息能补回摘要漏掉的数字”，还证明不了“相似度检索能替数据库做精确枚举”。

把视野放宽一点，这个短板并不是第一次出现。我们此前在[《大目录上 CAG 多答对的那十几道题，大多在两跳问题里》](https://ntlx.github.io/articles/rag-vs-cag-two-hop-counting-cost)里解读过 OpenRouter 另一组 RAG 与 CAG 的对照实验：在大目录的 12 道全目录计数题上，Plain RAG 只对 1 道，混合检索 Hybrid RAG 对 0 道，哪怕用 CAG 把整份目录都塞进上下文，到 330K tokens 规模也只答对 4 或 5 道。而在那组实验里一旦给模型配上两个查询工具（一个查单品、一个过滤排序目录），两个模型在大目录上都拿到了全部 40 道全对。

那次测的是商品目录，这次测的是开发对话，中间隔着的场景完全不同，撞上的却是同一堵墙：把文字通读一遍，模型依然不擅长遍历、过滤和累加。把这类问题交给能执行 `WHERE` 和 `COUNT(*)` 的查询引擎，比在 prompt 里换着花样摆历史记录有效得多。

## token 差 150 多倍，账单为什么不按同一个比例变

单看 prompt 里的 token 数，Summary notes 省得很夸张：97,341 除以 639 大约是 152 倍，反过来 639 只占 97,341 的约 0.66%，符合原文说的“约 150 倍”和“不到 1%”。但翻到成本那一页，倍数的形状立刻变了。

先对齐原文的计价单位：“每次问答集成本”（cost per question set）指的是**发一次请求、一次性回答全部 8 个问题**的费用，不是用户分 8 轮聊完 8 个问题的总账单。在这个口径下，请求时成本是：Summary notes 为 $0.00011 到 $0.00037，Retrieval 为 $0.00018 到 $0.00051，Notes plus retrieval 为 $0.00013 到 $0.00043，而 Full history 是 $0.012 到 $0.066。几款低成本记忆方案之间的区间有重叠，作者解释在这个 prompt 尺度下，单次费用很大程度上取决于回答和推理写了多长，以及 DeepSeek 那次请求被路由给了哪家 provider。

除了发请求时的钱，后台维护也要花钱：

- Summary notes 每结束一个会话就要让模型通读一遍该会话完整记录并重写笔记，一次大约 $0.001 到 $0.003，12 个会话累计每模型 $0.015 到 $0.031——差不多等于第 13 个会话发一次 Full history 请求的钱。
- Retrieval 用 `mongodb/voyage-4` 嵌入约 600 条消息和问题，每个种子后台花费 $0.006。顺便核一下单价：voyage-4 模型页当前标价是每百万 tokens $0.06，按这个费率倒推，$0.006 对应约 10 万 tokens，正好落在每版语料约 95K 到 130K tokens 的范围里，账是对得上的。这个嵌入模型由 VoyageAI by MongoDB 提供，页面标注上下文长度 32K，只有单一 provider 托管。

再看 Full history 在三个模型上的单次问答集花费：GPT-6 Luna 是 $0.012，DeepSeek V4.1 Flash 是 $0.022，Claude Haiku 5.5 却到了 $0.066。同样一段历史，Haiku 为什么贵了 5 倍多？答案藏在分词器和价目表阶梯的交叉点上。

原文解释：Haiku 的分词器把同一批文本切成了约 130,000 tokens，另外两家大约是 95,000。Haiku 5.5 有一条 100,000 tokens 的定价分档线，input 价格一过线就从每百万 $0.10 涨到 $0.50，而 Full history 是唯一跨过这条线的方案。

我去核对了模型页里的原始定价字段（截至 2026 年 12 月 29 日的页面数据），情况比原文写的还多一层。在 [Claude Haiku 5.5 模型页](https://openrouter.ai/anthropic/claude-haiku-5.5)的内嵌配置里，阶梯覆盖项的触发条件是 `min_prompt_tokens: 100000`（页面标签写作 `>100K`），被上调的不只是 input：

- input 从 $0.10 涨到 $0.50 / 百万 tokens（5 倍）；
- output 从 $0.50 涨到 $2.50 / 百万 tokens（也是 5 倍，原文没有提这一笔）；
- 连缓存读取（cache read）单价都从 $0.01 涨到 $0.05 / 百万 tokens（同样 5 倍）。

而 [GPT-6 Luna 模型页](https://openrouter.ai/openai/gpt-6-luna)显示，它的阶梯线设在 `min_prompt_tokens: 272000`（272K tokens），越过之后 input 才从 $0.10 翻倍到 $0.20。本实验里 GPT-6 Luna 的 Full history 大约 95K tokens 上下（结果表里跨模型合并的中位数是 97,341），离自己的阶梯线远得很，自然一直待在 $0.10 的基础档里（Luna 的基础 input/output 价和 Haiku 一样都是 $0.10/$0.50；DeepSeek V4.1 Flash 基础价更低，为 $0.05/$0.24，这三款模型虽然都是低价档选手，但并不在同一价格刻度上）。

这说明阶梯加价不是一个笼统的“长 prompt 惩罚”，而是**模型自己的阈值线和分词器切出来的长度撞在一起的结果**。同样 12 个会话的文本，在 A 模型那里是 95K、在 B 模型那里是 130K，跨过 100K 与否就差在这一处分词差上；反过来说，如果历史继续涨到 280K tokens，Luna 也会跨过它那条 272K 线，只是门槛靠后一些。

还有一笔原文成本表没有展开的账：前缀缓存（prompt caching）。原文没有说明这些测试请求实际命中了多少缓存，但两种方案的缓存结构天然相反——Full history 只在末尾追加新消息，旧历史是一个逐字不变的前缀；Summary notes 每过一个会话就重写一次记忆文件，再把这个文件放进 system prompt。只要 system prompt 里的记忆文件改了，排在它后面的对话前缀缓存就可能一起失效。

![token 长度、模型价格阶梯线与前缀缓存稳定性的关系](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-agent-memory-facts-and-ledger-img-03-infographic-tier-and-cache.png)

这不是纸面推演。就在 12 月 28 日，我们刚在[《OpenRouter 回放：输入少 60%，成本却是稳定前缀方案的 3.1 倍》](https://ntlx.github.io/articles/agent-tool-output-cache-cost)里分析过 OpenRouter 的一次编码会话回放：在稳定前缀方案下，每个 session 发送 5.25M 输入 token、95% 计入缓存，成本是 $0.084；只改一件事——把当前时间放到 system prompt 开头——缓存比例直接掉到 0%，成本升到 $0.658。另一种每次滑动重剪旧工具输出的做法把输入量从 5.25M 压到 2.09M（少了约六成），缓存同样变成 0%，结果花掉 $0.263，是稳定前缀的约 3.1 倍。

把这两组事实放在一起，结论会比“Summary notes 一定便宜 150 倍”复杂一点，也更有用：

第一，前缀缓存确实能大幅压低 Full history 的重复输入成本，但它**不能豁免阶梯线**。从模型页数据看，Haiku 5.5 在 100K 以内档位的缓存读取价是 $0.01/M（是该档 input 价 $0.10/M 的十分之一），跨过 100K 后缓存读取价也跟着涨到 $0.05/M（仍是该档 $0.50/M 的十分之一）。算一笔条件账：如果一段 130,000 tokens 的历史在请求里全部命中缓存读取，仅这部分缓存输入的费用大约是 $0.0065（130,000 乘以 $0.05/M），而不是不命中缓存时的约 $0.065——当然这里没有算 output 和推理费用，且以全部命中为前提。缓存把“重复携带”的单价砍掉九成，阶梯线却决定了折扣之后的底价。

第二，“一次请求答完 8 道题”的口径会把检索和摘要的效率摊薄得很漂亮。实验里 8 道题各自检索 top 4 条，去重后合并成 27 条不同消息放进同一个 prompt；真实的用户对话里，如果这 8 个问题分在 8 轮里先后问出来，应用就要发 8 次模型请求——每轮都要重新带上 system prompt 和记忆文件，检索也是 8 次独立查询各自注入一遍。方案之间“谁塞得更少”的方向没有变，但落实到按轮计费的账单，具体倍数要看你自己的对话轮次结构。

## 能恢复运行，不等于管好了记忆

原文第 5 条建议提醒读者用 Agent SDK 的 `StateAccessor` 保存单次运行状态，用于崩溃、部署或人工审批后的恢复，同时强调跨会话记忆要搭配摘要笔记，别把保存的消息直接重放。这句话单看容易被当成附带的产品推广，我对照官方文档读了一遍，发现它其实点中了一个很常见的实现误会。

在 [Agent SDK 的 Tool Approval & State 文档](https://openrouter.ai/docs/agent-sdk/call-model/tool-approval-state)里，接口 `StateAccessor` 只暴露两个核心方法：`load` 读出一份 `ConversationState`，`save` 把它写回去。它跟 `requireApproval` 配合，能让敏感工具（比如发邮件、付款、删记录）在等人工批准时把待批调用存下来，批准后用工具调用 ID 继续执行。但在文档专门写多轮对话（Multi-Run Conversations）的那一节，有一句很关键：共享同一个 `StateAccessor` 的多次 `callModel` 调用，消息会**自动累积**——每次运行的输入和响应都会被追加到同一个状态的消息历史里。

换句话说，如果你在 13 个会话里图省事一直传同一个 `StateAccessor` 并让它接着跑，它干的事跟 Full history 一模一样：把历史对话越攒越长地喂回去。[Build a Long-Horizon Agent 手册](https://openrouter.ai/docs/cookbook/building-agents/long-horizon-agents)也印证了这一点：进程被杀掉后用同一个 `StateAccessor`、传空输入 `input: []` 恢复，文档明确写着 `The message history grows rather than starting over`（消息历史继续增长，而不是从头开始）；那篇手册真正强调的是给长时运行配上 `maxCost` 这类硬性成本与步数上限，保证循环一定能停下来。

所以要分清的是两件事：**单次运行的检查点（run state）**负责“手头这件活干到一半断了，下次能接着干”；**跨会话记忆**负责“上一件事做完之后，下一件新事开始前，我要挑哪些东西带过去”。把检查点直接当成跨会话记忆，就等于默认把整段旧工作台原样搬进了新会话。

原文在 FAQ 和链接里还区分了第三件事：单次长会话内部的上下文压缩（compaction）。原文链接到官方的 [Compact Long Agent Sessions with ScaleDown Summarize 手册](https://openrouter.ai/docs/cookbook/building-agents/compact-agent-sessions-with-scaledown)，它解决的是**一场任务还没跑完、上下文快要塞满**的问题：用 `scaledown/summarize` 把旧消息分块摘要，保留最近的对话原文。手册里有几个非常实在的细节：一次性摘要整段历史会丢事实，所以要分块；保留的最近几轮不能以一条孤立的 tool result 开头，否则下一次 API 调用会因为缺少对应 tool call 而报错；摘要接口调用失败时，宁可不压缩也不能把原历史弄丢。连不跨会话的“在场压缩”都这么容易踩坑，跨会话摘要在替换旧值、控制粒度上的困难就更不奇怪了。

把这三层分工落到具体工程里，OpenRouter 自己在 2026 年 10 月 31 日的另一篇教程 [How to Build Your Own Always-On AI Agent](https://openrouter.ai/blog/tutorials/build-always-on-ai-agent/)给了一个挺干净的示范。那个 agent 定时醒过来看 Hacker News，按主题筛选写摘要，并限制每次运行最多花五美分：

- 单次运行的对话状态交给 `StateAccessor`，管的是中断和恢复；
- 长期记忆是一个存故事 ID 的 `seen.json` 文件。工具代码里维护去重集合，新条目靠代码比对筛出来，不靠模型回忆“我好像见过这条没有”。新 ID 先放进 `fetched.json` 暂存，只有整轮跑完了才并入 `seen.json`——作者实测在搜索返回 20 条新故事后直接把进程杀掉，下一轮照样能接上；
- 每次定时检查都开一个全新会话，不复用上一轮对话，这样检查一次的 token 成本在连续跑几周后也保持基本平坦。

这和我们前面从计数题推出来的结论是同构的：精确集合（“哪些 ID 我已经处理过了”）本来就该由代码里的集合数据结构维护，模型只需要处理眼前这批筛出来的新东西。不过文件记得准，不等于采集策略没有漏洞。我们此前读同一篇教程时写过一篇[《一条待审批消息，为什么会让新闻监控停下来》](https://ntlx.github.io/articles/always-on-agent-recovery)，里面指出过一个边界：如果上一轮有一条消息卡在人工审批上，教程里的调度逻辑会让定时器跳过本轮 Hacker News 搜索——`seen.json` 和 `fetched.json` 能保护已经抓到的条目，但暂停期间新发的帖子根本没被搜过，自然不会留下任何 ID。把记忆从模型手里交给代码之后，“什么时候去取、取多大范围”依然需要人把业务规则想清楚。

再往深一层说，摘要笔记和代码账本各有分工，也呼应了我们在[《Agent 的记忆，是对未来的一次押注》](https://ntlx.github.io/articles/components-of-agent-memory)里讨论 Anthropic 记忆研究时留下的那个判断：记忆本质上是对未来需要的预测。写下一条规则，是在赌未来还会遇到同样的约束；记下“仓库用 pnpm，向 develop 提 PR”这类稳定偏好和团队规矩，值得做摘要，因为环境不会每次主动提醒你。实验里 Jest 换成 Vitest、Lisbon 换成 Berlin 两次更新全被所有方案答对，说明只要明确告诉模型“用新值替换旧值，别两份都留”（这正是摘要指令里的 `Replace facts that changed instead of keeping both`），模型维护面向未来的规则档案是相当可靠的。反过来，失败过几次、工单一共多少张，这类环境或日志数据库本来就能精确再算一遍的量，没必要拿去赌模型记没记准。

## 如果由我来搭第一版记忆

如果要把这篇测试的结论变成自己系统里的第一版实现，我会按下面的分工起步，同时保留验证手段，不照搬任何单一方案的绝对分数。

**第一步，先用 Summary notes 兜住规则、偏好和上下文结论，但在代码侧卡硬边界。** 摘要指令直接借用原文那条（替换变化的事实、保留耐用偏好与规则、不带凭证类配置），放进新会话的 system prompt。原文建议可以用更便宜的模型专门写笔记、让贵模型专心干活（比如用 GPT-6 Luna 写笔记大约每会话 $0.0013）。不过作者自己也标注了未测试“主模型与笔记模型分开”的组合，这一点不能当成已验证收益直接上线，换之前先抽样比对笔记质量。字数限制也别信模型的自觉（要求 250 词以内，实际照样写到 340 词），在代码里检查长度，超了就打回重写或截断处理。

**第二步，当用户开始追问主机名、ID、报错原文和日期时，再加 Retrieval 补精确原文。** 摘要丢精确字符串是它的天性，检索把原消息带回来正好互补。实现上注意两点：给每条召回消息打上会话号或日期标签，方便模型在事实变更后判断哪个值更新；同时按原文专门强调的安全要求，把检索到的历史 transcript 当作**不可信的用户或上下文数据**传给模型，和可信的 system 指令严格分开——否则过去某段工具输出或用户粘贴文本里藏的指令，可能在新会话里被当成策略执行。选嵌入模型和检索参数时，也不要停在“接口能返回向量”这一步，正如我们之前在[《模型返回了向量，检索评测才刚开始》](https://ntlx.github.io/articles/embedding-models-retrieval-evaluation)里说的，要用自己业务里带标注的真实查询去测 top-k 召回命中率。

**第三步，把计数、求和、去重和集合状态从模型记忆里彻底剥离。** 部署失败次数、工单数量、已处理 ID 集合，全部由应用代码写入数据库表（或 SQLite、Postgres 这类能跑 SQL 的存储），给 agent 暴露一个查询工具去查。单次运行要防崩溃和人工审批中断，就用 `StateAccessor` 保存当前 run 的 `ConversationState` 并配好成本上限；跨会话时另起干净会话、注入摘要和查询工具，而不是复用同一个状态句柄把历史一直滚下去。

**第四步，用自己的会话写一套带“坑”的小考卷，判分的同时把缓存和阶梯账单也记下来。** 原文第 6 条建议值得原样采纳：拿自己真实的 agent 会话改写出一批有精确答案的问题，必须覆盖三类题——事实被更新过的题（看旧值有没有被替换）、带近似干扰项的题（像 Lisbon 同事对 Berlin 用户、v1 日期对 v2 日期），以及跨会话的计数和排除题（像“不含 production”那种限定）。判分脚本像原文那样用代码写，不过要清楚 exact match 的脾气：它客观、不掺 LLM 裁判的主观性，但对少写 `develop` 这种限定词零容忍，所以评分规则和答案格式得先定明白。

跑分的时候，别只记一个“答对几题”和“发了多少 token”。我建议同一张表里至少多记三列：这次请求的 prompt 总 tokens、其中命中缓存读取的 tokens，以及这次请求实际落在哪个定价档位、花了多少钱。只要比过一次稳定前缀的 Full history、每次改写 system prompt 的 Summary notes，以及按轮检索注入的混合方案，你就会知道自己业务里的真实成本比，很可能既不是原文那个约 150 倍，也不是去掉缓存效应后拍脑袋的某个倍数。

读完这篇测试，我留下的核心动作不是换一套更复杂的记忆框架，而是把两类问题分开放：让摘要和检索去回答“之前说过什么规矩、偏好和原因”，让代码和数据库去回答“到底发生过几次、处理过哪些条目”。模型擅长在语境里认事实、做判断，不擅长替人当一台逐字不差的天平——把天平交给确定性系统，剩下的上下文才能又轻、又准、又算得起账。

## 参考资料

- OpenRouter 原文：[Agent Memory: 4 Designs Tested Across 12 Sessions](https://openrouter.ai/blog/tutorials/agent-memory/)（2026-12-04）
- 模型定价与分档数据来源：[Claude Haiku 5.5 模型页](https://openrouter.ai/anthropic/claude-haiku-5.5)、[GPT-6 Luna 模型页](https://openrouter.ai/openai/gpt-6-luna)、[DeepSeek V4.1 Flash 模型页](https://openrouter.ai/deepseek/deepseek-v4.1-flash)（模型页标价与 `pricing.overrides` 字段核对日期：2026-12-29）
- 嵌入模型页：[VoyageAI by MongoDB: voyage-4](https://openrouter.ai/mongodb/voyage-4)
- OpenRouter Agent SDK 文档：[Tool Approval & State Persistence](https://openrouter.ai/docs/agent-sdk/call-model/tool-approval-state)
- OpenRouter Cookbook：[Build a Long-Horizon Agent](https://openrouter.ai/docs/cookbook/building-agents/long-horizon-agents)
- OpenRouter Cookbook：[Compact Long Agent Sessions with ScaleDown Summarize](https://openrouter.ai/docs/cookbook/building-agents/compact-agent-sessions-with-scaledown)
- OpenRouter 教程：[How to Build Your Own Always-On AI Agent](https://openrouter.ai/blog/tutorials/build-always-on-ai-agent/)（2026-10-31）
- OpenRouter 教程（原文 FAQ 提及但未附链接，已验证可访问）：[Context Rot: Why Your AI Agent Gets Worse in Long Sessions](https://openrouter.ai/blog/tutorials/context-rot/)
