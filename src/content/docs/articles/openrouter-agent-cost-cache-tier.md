---
$schema: starlight
title: 模型定了单价，账单怎么涨还看 harness
description: OpenRouter 成本榜显示换模型可差约 55 倍，同模型跨 Agent 也能差约 4 倍。结合缓存费率、长上下文分档与 Ori 配置证据，看 harness 怎样改写会话账单。
date: 2026-12-29
updated: 2026-12-29
category: ai-coding
primarySourceUrls: ["https://openrouter.ai/blog/insights/ai-coding-agents/"]
---

同样用 Claude Haiku 5.5 跑一段 10 到 49 轮的会话，在 Hermes Agent 里的中位花费是 $0.029，在 Kilo Code 里是 $0.118。两个中位数放在一起除，差出 4.07 倍。

这组数字出自 OpenRouter 在 12 月 4 日发表的 [AI Coding Agents Ranked by Real Usage and Cost](https://openrouter.ai/blog/insights/ai-coding-agents/)。有意思的是，原文自己的结论几乎与这个 4 倍无关。它的 TL;DR 写的是：想降低编码会话成本，换模型远比换 Agent 管用——在 Claude Code 里把 Claude Opus 5.5 换成 GPT-6 Luna，10 到 49 轮会话的中位成本从 $1.331 掉到 $0.024，便宜约 55 倍；而固定模型时，Hermes Agent、Codex 和 Kilo Code 相对 Claude Code 的中位成本系数只有 0.90、1.08 和 1.26。

原文统计的是 2026 年 10 月 4 日到 11 月 2 日这 30 天的流量。我在 12 月 29 日把原文表格逐项重算了一遍，又拉取当天的 models API、缓存文档和数据集接口说明做了核对。我的读后判断是：原文把“模型单价对账单的影响大”证明得很扎实，但“harness 对成本影响小”这个推论被中位数、单价表和轮数分桶一起美化了。对真正要给团队选工具的人来说，被抹平的那部分恰恰是账单失控的地方。


![模型定单价，harness 影响账单结构：核心判断、证据与边界总览](https://gcore.jsdelivr.net/gh/NTLx/Pic@1f04ae7989ff4f482733ca75bbad134563295dd0/wechat-articles/2026-12-29-openrouter-agent-cost-cache-tier-codex-img-00-infographic-core-summary.png)

## 先认下原文算对的那笔账

OpenRouter 这次同时排了两样东西：开发者把多少 token 跑在哪些 CLI agent 上，以及这些会话花多少钱。先看用量榜：Claude Code 在专用编码 Agent 里排第一，30 天跑了 44.69 万亿（trillion）tokens，占全部 CLI-agent token 的 22.3%，比上一个 30 天增长 74%。放到全部 CLI agent 里，排在它前面的只有 Hermes Agent 这个通用 Agent，52.54 万亿 tokens，占 26.3%，但 Hermes 官方定位是带跨会话记忆、40 多个工具和浏览器自动化能力的全能助手，它的 token 不能全算作写代码。两者加起来吃掉了 CLI 流量的 48.6%。专用编码 Agent 的第二到第七名依次是 Kilo Code（23.59T）、pi（16.58T）、Codex（13.20T）、Cline（11.13T，环比下降 37%，是前 10 个 CLI agent 里唯一负增长的）、omp（9.35T）和 OpenHands（2.91T）。

![OpenRouter 原图：30 天 CLI agent token 量排名与环比（CC BY 4.0）](https://gcore.jsdelivr.net/gh/NTLx/Pic@1f04ae7989ff4f482733ca75bbad134563295dd0/wechat-articles/2026-12-29-openrouter-agent-cost-cache-tier-codex-img-01-original-cli-token-volume.png)

成本这边，原文的核心证据确实是硬碰硬的：模型标价差摆在那里。在 10 到 49 轮的会话里，Claude Code 配 GPT-6 Luna 中位只要 $0.024，换到 Claude Opus 5.5 变成 $1.331；拉长到 50 轮以上，Claude Opus 5.5 的中位成本在 Claude Code 是 $8.489、Hermes Agent 是 $8.402、Kilo Code 是 $8.977，而 GPT-6 Luna 在四个 Agent 里全部守在 $0.200 到 $0.262 之间。两个模型的价差有一个数量级以上，不管套在哪家的外壳上，账单都差出一个数量级。

所以如果有人正准备把日常编码模型从贵价旗舰换到便宜的新模型，这篇文章给了一个很够分量的理由。问题出在下一步推论：原文由“换模型差 55 倍、换 Agent 只差 0.90 到 1.26 倍”推出“优先挑模型，Agent 换个顺手的就行”。这一步只在特定统计口径下成立。

## 中位数相近，不代表你那一行相近

把原文那张 10 个模型 × 4 个 Agent 的成本表逐行重算“最贵除以最便宜”，画面就没有 FAQ 里那么整齐了。10 行里确实有 9 行的最高与最低相差不到 2 倍，比值的中位数约为 1.51 倍——原文“换 Agent 通常改不了两倍以内”的说法，在这批中位数上基本站得住。但只要落到具体模型上，分布立刻拉出尾巴：GPT-6 Luna 那行最高最低只差 1.48 倍，Claude Haiku 5.5 那行却差出 4.07 倍；即便拿 Kilo Code 跟原文的主角 Claude Code 比，Haiku 上也是 $0.118 对 $0.043，差 2.74 倍。

![OpenRouter 原图：同模型下四个 Agent 的 10–49 轮会话中位成本（对数轴，CC BY 4.0）](https://gcore.jsdelivr.net/gh/NTLx/Pic@1f04ae7989ff4f482733ca75bbad134563295dd0/wechat-articles/2026-12-29-openrouter-agent-cost-cache-tier-codex-img-02-original-session-cost-by-model.png)

比极值更重要的是排名顺序本身不稳定。如果不同 harness 只是系统提示词长短不同、各自多收一笔固定的“管理费”，那么一个 Agent 在便宜模型上省钱，换个贵模型也应该大致保持同一个省钱系数。原文表格给出的却是交叉换位：

- Codex 在两个 GLM 模型上是四家里最便宜的（GLM 5.3 Flash 为 $0.025，Claude Code 为 $0.038；GLM 5.3 为 $0.152，Claude Code 为 $0.219），原文也承认这一点。
- 到了 Claude Opus 5.5，Codex 反过来成了四家里最贵的，$2.364 对 Claude Code 的 $1.331 和 Hermes Agent 的 $1.327，高出 Claude Code 约 1.78 倍。
- 在 Gemini 4 Argon 上，Hermes Agent 的中位成本是 $0.806，Claude Code 是 $1.246，两者相差 1.55 倍，也不符合“同模型各家差不多”的直觉。

汇总系数（Hermes 0.90、Codex 1.08、Kilo 1.26）掩盖了“哪个模型配哪个 harness”的交互项。一个平均下来只有 0.90 倍的外壳，在你最常用的那个具体模型上完全可能更贵。换句话说，0.90 和 1.26 回答的是“这批被抽中的会话放在一起谁更便宜”，而不是“你选的这个模型在这套外壳下会花多少钱”。

## 同一个模型，账单为什么会分叉

原文在成本表里给每个模型只列了两个单价：每百万输入 token 多少钱、每百万输出 token 多少钱。只要翻到 OpenRouter 自己的 models API（我查询的日期是 12 月 29 日），就能看到一个编码会话真实面对的计费科目远不止这两项。

以 Claude Opus 5.5 为例，API 返回的普通输入价是每百万 $4，输出价 $20；但缓存读取价只有 $0.20，相当于普通输入的二十分之一（0.05 倍），5 分钟 TTL 的缓存写入价是 $5，1 小时 TTL 的缓存写入价则是 $8。输入 token 从“重新付全价”变成“命中缓存”，单价差的是 20 倍；而如果前缀没保住、需要反复写缓存，缓存写入本身又按基础输入价的 1.25 倍收费。

做一个纯示意性的静态演算（这不是 OpenRouter 公布的分项实测）：假设某类会话累计送入模型的输入量固定为 1,000 万 tokens，先不计缓存写入和输出费用，全部按 12 月 29 日 API 的 Opus 5.5 单价折算。若一半输入按全价、一半命中缓存，输入侧费用是 5M×$4 加 5M×$0.2，等于 $21；若缓存命中比例从一半提高到九成，费用变成 1M×$4 加 9M×$0.2，只要 $5.8。总 token 量一个字没变，光缓存命中比例这一项就让输入费用差了约 3.62 倍。

为什么同一个模型在不同 harness 里会有不同的命中比例？OpenRouter 的 [Prompt Caching 官方文档](https://openrouter.ai/docs/features/prompt-caching)把机制写得很具体：

- Anthropic 模型不像 OpenAI 那样完全自动缓存。OpenRouter 支持在请求顶层放一个 `cache_control` 让系统自动前移缓存断点，也支持手动放断点（显式断点最多 4 个）；如果某个客户端根本没有正确发出缓存断点，那它就一直在付全价输入。
- 默认缓存 TTL 只有 5 分钟。编码 Agent 跑一次大型测试套件、编译或等待外部服务，很容易跨过这 5 分钟；缓存过期后再发同样的前缀，就要重新付一次 1.25 倍的写入价。文档给长会话开的药方是显式设 1 小时 TTL，但代价是写入价从 1.25 倍涨到 2 倍。
- OpenAI 这边也并非免费缓存。文档写明 GPT-5.6 及以后模型连自动缓存写入都要按输入价的 1.25 倍收费（最低 1024 tokens 起缓存）；Claude 5.5 系列最低可缓存长度则是 512 tokens。
- 路由也会打断缓存。OpenRouter 支持用 `session_id`（未传时也可回退用 `prompt_cache_key`）指定显式会话键；不传这些显式键时，默认把第一条 system（或 developer）消息和第一条非 system 消息做哈希来识别会话。只靠默认消息哈希识别会话时，sticky routing 要等首次缓存命中后才会激活。只要这两条开场消息有变化——比如编码 Agent 爱在系统提示或首条指令里塞进当前 git status、目录列表或时间戳——路由哈希就变了。官方文档明确建议把动态变化的内容往后放，保持消息数组前段稳定。

这些机制单独任何一条都不稀奇。本站刚发过一篇 [OpenRouter 的 Agent 历史裁剪回放](https://ntlx.github.io/articles/agent-tool-output-cache-cost)，那篇回放实验里每次请求滑动重剪旧工具输出，输入 token 明明少了 60%，账单却变成稳定前缀方案的 3.1 倍，原因正是缓存前缀被破坏。把那个结论挪到这次榜单上，含义更进了一步：中位会话成本 $0.118 和 $0.029 之间的差距，未必是谁家的模型更贵，也可能是两套外壳把同一段上下文切成了完全不同的缓存命中形态。公开数据没有给出每个 cell 的缓存命中率，所以 Kilo 的 4 倍具体由哪几项构成，我们只能列为待检验的解释，不能替它下定论；但缓存费率结构完全有能力装下这种量级的差异。

![缓存 TTL 与前缀稳定机制：连续命中与超 5 分钟过期的账单分叉](https://gcore.jsdelivr.net/gh/NTLx/Pic@1f04ae7989ff4f482733ca75bbad134563295dd0/wechat-articles/2026-12-29-openrouter-agent-cost-cache-tier-codex-img-03-flowchart-cache-ttl-rewrite.png)

还有一条原文完全没提的价格规则：按上下文长度跳档。12 月 29 日的 models API 里，Claude Haiku 5.5 的基础输入价是 $0.10、缓存读取是 $0.01，但它的 `pricing.overrides` 字段写着当 prompt 达到 10 万 tokens 时，输入价变成 $0.50（基础价的 5 倍），缓存读取也变成 $0.05。GPT-6 Luna 也有类似分档，prompt 达到 27.2 万 tokens 后输入价从 $0.10 翻到 $0.20。而 session-cost 数据集按什么分桶？按对话轮数分：1 轮、2 到 9 轮、10 到 49 轮、50 轮以上。同样落在 10 到 49 轮桶里的两段会话，有人只改了三个小函数，有人一口气读进大量代码文件、把单请求 prompt 推过 10 万 tokens 档位，却会被放进同一个桶里，最后只报一个美元中位数。轮数根本挡不住上下文体积触发的价格跳档。

## 连“固定 Agent 只换模型”都不是干净实验

原文的方法论暗含一个物理学式的理想实验：控制变量。比模型时固定 Agent，比 Agent 时固定模型。可我顺着原文末尾推荐的 Ori Harness 去查官方资料，发现连 OpenRouter 自家工具都不遵守这个控制变量假设。

OpenRouter 在 8 月 4 日的 [Ori Harness 公告](https://openrouter.ai/blog/announcements/ori-harness/)里坦白写过：手动把 Claude Code 接到 OpenRouter 需要配一长串环境变量，其中 `ENABLE_TOOL_SEARCH` 开启后能省下近一半的系统提示词 token。同一篇公告接着写，关掉工具搜索时，Claude 会用更多 token、更多轮数去完成同一个任务，而且更爱调用 Todo 工具。直接影响跨模型对比的是下一句：大多数开放模型目前根本不支持 tool search，所以 `ori claude` 会检测你传的 `--model` 参数，自动切换成适合该模型的设置（公告里对应的动作还包括切换 `CLAUDE_CODE_SIMPLE_SYSTEM_PROMPT` 等环境变量）。

于是，你在 `ori claude` 里把 `--model` 从 Anthropic 模型换成一个开放模型时，模型变了，harness 的系统提示词体积、工具加载方式和后续行为路径也跟着变了。账单上多出来的钱，既可能来自模型单价，也可能来自工具搜索被关掉后多出来的轮次和 token。反过来，对比两个 Agent 跑同一个模型时，它们给模型喂的工具定义、系统提示和缓存断点策略同样各不相同。模型和 harness 在工程上本来就是一对组合，此前我读 Vivek Trivedy 那篇讲 harness 解剖的文章（见本站笔记 [Not the Model, You're the Harness](https://ntlx.github.io/articles/not-the-model-youre-the-harness)）时，重点是同一模型换 harness 会让基准能力表现变化；这次 OpenRouter 的账单数据补上的是另一面——组合差异同样会改写成本，而且每个 harness 还可以针对特定模型做专门的适配。Codex 在 GLM 上最便宜、在 Opus 上最贵，更值得按“针对模型的配置与协议适配差异”去逐项检验，而不是简化成一个恒定的 Agent 成本系数。

再退一步，就算两个 Agent 跑同一模型、花的是同一档会话的钱，也不等于办成了一件事。session-cost 数据集的文档写得很清楚：session 由各个 app 自己定义，平台绝不跨 app 合并 session，指标是每个会话美元花费的中位数，而且不评代码质量。一个 Agent 把会话切得更碎，或者用户中途放弃的任务也算一个短会话，都可能让它的“单会话中位成本”变好看。成本该挂在完成并通过验收的任务上，这一点我在 [Claude Code 会话变长后，账单该按任务结果算](https://ntlx.github.io/articles/agent-session-cost-by-task)里已经展开过；这份新报告提供的跨 harness 数据虽然更细，依然没有跨出“每会话中位数”这把尺子。

## 采用榜和数据本身也要打几层折看

原文把 30 天 token 量当成“开发者最依赖谁”的代理指标。先承认它合理的部分：Claude Code 在专用编码 Agent 里第一、Kilo Code 是第一名之外的领先替代、pi 和 Codex 都在增长，这些采用方向有价值。但 token 总量不是用户数，更不是工作量。

原文自己交代过，token 计数是 prompt 加 completion token，而每轮请求都会把之前的对话和文件上下文重新发一遍。换句话说，命中缓存后被重新读取的那部分前缀 token，同样算进了一个 Agent 的 30 天 token 量。看表里第 6 名和第 4 名最直观：omp 的 30 天请求数是 62.4M，只有 Codex 190.2M 的约三分之一；可 omp 平均每个请求带 150k tokens，Codex 只有 69k，结果 omp 的 token 总量做到 9.35T，约为 Codex 13.20T 的七成（0.71 倍）。我用总量除以请求数复算，omp 约为 149.8k、Claude Code 约为 112.6k，跟原文标的 150k 和 113k 吻合。一个喜欢往请求里塞大上下文的工具，天然能刷出更高的 token 份额；缓存越便宜，这种“用重读前缀堆出 token 量”的现象就越明显。

成本数据的覆盖面也比榜单窄得多。OpenRouter 榜单窗口里一共追踪到 83 个 CLI agent（原文特意提到 OpenCode 没出现在这 83 个里），但有公开会话成本数据的只有 4 个：Claude Code、Codex、Hermes Agent 和 Kilo Code。专用编码榜的前七里，pi、Cline、omp、OpenHands 四家都没有成本中位数，Hermes Agent 作为通用 Agent 反而拥有四者中最广的模型覆盖，有 121 个模型发布了成本数据（Claude Code 有 44 个模型有数据，Codex 23 个，Kilo Code 22 个）。数据集的抽样过滤也很严格：只看付费流量、排除 BYOK 和封禁用户、每个用户最多算 5 个会话，一个 cell 至少要凑够 50 个用户的 200 个会话才发布，30 天窗口截至 11 月 1 日共发布了 627 个 cell，成本里还不含 web search 或文件工具的收费。这套做法保护了隐私，也划清了口径，但代价是它代表不了用订阅跑 Claude Code 的人，也代表不了自带 key 的重度定制玩家。

我在 12 月 29 日实测时还发现一处可复现性变化。原文在“How we ranked them”里给了一个可以直接查询的接口地址（[app-rankings 数据集接口](https://openrouter.ai/api/v1/datasets/app-rankings?subcategory=cli-agent)），让人自己拉数据验证；但当天我用不带凭证的请求去访问 app-rankings 和 session-cost 两个接口，拿到的都是 HTTP 401，错误信息为 `No cookie auth credentials found`。现在的 [session-cost API 文档](https://openrouter.ai/docs/api/api-reference/datasets/cost-per-session-by-harness-and-model)也已把 `Authorization` 的 Bearer token 标为必填项。更关键的是，文档承诺返回的本来也只有 `median_session_cost_usd` 这类按 cell 聚合的中位数，不开放单会话行——所以即便带 token 拉下来，也只能核对中位数快照，没法自己把某个 cell 拆成缓存命中率和轮次分布。

价格本身也不是静止常数。原文 11 月 3 日列出的 GLM 5.3 Flash 单价是输入 $0.03、输出 $0.08；到 12 月 29 日 models API 的 `z-ai/glm-5.3-flash` 主条目已变成 $0.075 / $0.25（另有半价左右的 batch 等条目）。Gemini 4 Argon 也是类似情况：标准条目当前是 $4 / $20，而原文表里写的 $2 / $10 与当前 `:batch` 批量条目的价格一致。这倒不是说原文抄错了价——它标注的是 11 月 3 日的快照——而是提醒我们：连价格表都会随时间、批次条目和具体 endpoint 变动，把某天的会话成本中位数背成长期选型结论，风险很大。

## 我会怎么用这份报告做选型

原文末尾有一句很诚恳的话：用量和成本数据告诉你别人在跑什么，不能告诉你哪个模型在你的代码上干得最好，最好的做法是拿自己仓库里的真实任务去测两三个候选模型。我同意这句话，只是觉得既然 OpenRouter 已经把工具链做到了 `ori` 一条命令切 `--model`（当前文档里 `ori <agent>` 形式的命令已有 18 个可直接启动对应 agent，另加配置命令 `ori dsh`，比 8 月公告时的 4 个扩了不少；不过 `ori harness setup` 写全局配置仍只支持 Codex、Claude、Cursor、Droid 和 Pi 五个），那测试时就不该只换模型字符串、只看月底账单总数。

结合这次查到的计费规则，我在自己的工作流里会把选型测试收敛成几件具体的小事：

1. 把候选组合按“模型 × harness 配置”来测，而不是默认 harness 是常量。至少记录是否开了工具搜索、系统提示词大概多大、是否启用了顶层 `cache_control` 或显式断点、是否传了稳定的 `session_id`（OpenRouter 支持请求体 `session_id` 或 `x-session-id` 头，传了之后首次成功请求就会激活 sticky routing）。迁移配置也要留心边界——Ori 文档写明 `ori harness migrate` 不会迁移 hooks、permissions、subagents 等配置，换 harness 从来不是只换个模型后端。
2. 测试期间主动看每次响应的缓存明细，而不是只看总 token。响应 `usage.prompt_tokens_details` 里有 `cached_tokens` 和 `cache_write_tokens`，配合 `/api/v1/generation` 接口能查到单次实际费用。把这些数加总，就能分清钱到底是花在全价新输入、缓存写入重试、缓存读取还是输出 token 上。
3. 针对两个最常见的隐形坑做对照：一是跑长耗时测试或编译后超过 5 分钟再发下一轮，看缓存是否过期重写（必要时对比 1h TTL 的写入溢价是否划算）；二是把动态环境信息从系统提示词开头挪到后面的用户消息里，再观察缓存命中率有没有回升。如果常用模型有 10 万或 27.2 万 tokens 的分档价，再单独记一下请求 prompt 长度的分布，别只看平均轮数。
4. 最后按“通过测试和人工验收的任务花了多少钱、返工了几次”来比较候选组合，顺便把你实际用到的工具搜索、文件工具或 web search 等额外收费一起算进去。

我平时在做多模型接入和 MCP 相关系统时，也常看到团队把“接入了同一个模型”当成“成本和行为可预期”的同义词。这份 OpenRouter 报告最有价值的地方，是它第一次把真实付费流量的跨 harness 中位会话成本摆到了台面上，而且大方附上了 CC BY 4.0 许可的原始快照；它最需要读者补上的地方，则是别把那张按轮数汇总的中位数表，当成绕开自己仓库实测的捷径。模型标价决定了每百万 token 的名义单价，而缓存命中、缓存写入和上下文长度档位这些把单价变成具体扣款的变量，很大程度上由套在模型外面的那层 harness 决定。

## 参考资料

- 原始文章：[AI Coding Agents Ranked by Real Usage and Cost — OpenRouter Blog](https://openrouter.ai/blog/insights/ai-coding-agents/)（2026-12-04）
- 成本数据集说明：[Cost per session by harness and model — OpenRouter Docs](https://openrouter.ai/docs/api/api-reference/datasets/cost-per-session-by-harness-and-model)
- 模型价格与缓存/分档价格接口：[OpenRouter Models API](https://openrouter.ai/api/v1/models)（2026-12-29 查询）
- 缓存与路由规则：[Prompt Caching — OpenRouter Docs](https://openrouter.ai/docs/features/prompt-caching)
- Ori Harness 参考资料：[Ori Harness 发布公告（2026-08-04）](https://openrouter.ai/blog/announcements/ori-harness/) 与 [Ori Harness 当前使用文档](https://openrouter.ai/docs/guides/ori/harness)
- 编码工具接入背景：[How to Use OpenRouter With Any Coding Agent or AI Tool](https://openrouter.ai/blog/tutorials/any-coding-agent/) 与 [OpenRouter Rankings](https://openrouter.ai/rankings)
- 站内相关笔记：[OpenRouter 回放：输入少 60%，成本却是稳定前缀方案的 3.1 倍](https://ntlx.github.io/articles/agent-tool-output-cache-cost)、[Claude Code 会话变长后，账单该按任务结果算](https://ntlx.github.io/articles/agent-session-cost-by-task)、[Not the Model, You're the Harness](https://ntlx.github.io/articles/not-the-model-youre-the-harness)
