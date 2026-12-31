---
$schema: starlight
title: 最多快 2 倍、便宜 30 倍：按哪一档算？
description: Databricks 用一个搜索小模型做子代理，再用 Wide & Deep 按档位买算力：约 0.5 秒买并行，约 4 秒买深度。把 2 倍、30 倍和「前沿质量」拆回各自的配置与口径，它足以支持一次自己的对照试验，还不足以直接写进预算。
date: 2026-12-31
category: ai-agents
tags: ["AI Agents", "Databricks", "Benchmarks", "检索", "Agentic Search"]
primarySourceUrls: ["https://www.databricks.com/blog/instructed-retriever-2-frontier-quality-search-across-enterprise-data"]
---

Databricks 12 月 11 日的博客《[Instructed-Retriever-2: frontier-quality search across enterprise data](https://www.databricks.com/blog/instructed-retriever-2-frontier-quality-search-across-enterprise-data)》副标题是两个数：最多快 2 倍，便宜 30 倍。「最多快 2 倍」在正文里有出处：Wide & Deep 的 10×1 档，对比 Claude Sonnet 5.5 与 Claude Opus 5.5，快 1.6 到 2 倍。「便宜 30 倍」没有对应的句子：正文没有写它和谁比，也没有给出任何单价。要找线索只能读图 2 的成本轴，那是对数刻度，5×2 的位置和 Gemini 4 Neon 大致差 30 倍。这是读图，不是原文的算式。

指出这个差异，不是要挑数字的错。厂商博客里的倍数，几乎总是某个具体配置、某组对照、某份基准下的结果；能带走的通常是倍数成立的条件，而不是倍数本身。把条件问完，这篇博客留下来的东西比我预想的多：一个能按预算选档的检索组件，两个标了时间价签的算力旋钮，一个说得很清楚的失败模式，还有一处它没有回答的架构选择。

先补时间线：这篇之前，Databricks 今年还发过两篇同系列博客。6 月 4 日的 [Instructed-Retriever-1](https://www.databricks.com/blog/3x-faster-search-parallel-test-time-scaling-instructed-retriever-1)（下称 IR-1）说 Knowledge Assistant 的搜索时间降了 3 倍以上、答案生成时间降了 2 倍、首 token 时间约 2 秒；9 月 9 日的 [Adaptive Instructed-Retriever](https://www.databricks.com/blog/adaptive-instructed-retriever-frontier-quality-search-2x-lower-latency) 说端到端 5.8 秒、比三款模型快 2 倍以上。12 月 11 日的这篇是 IR-2。三篇里的「2 倍」「3 倍」测的不是同一件事，后面会展开。

![文章核心信息图：按档位读 Instructed-Retriever-2 的「最多快 2 倍、便宜 30 倍」——检索子代理与三个检索域、Wide & Deep 的 0.5 秒/4 秒价签与三档指数（约 66.1 / 67.5 / 69.0）、分域结果与 IFEval 的边界、上线前的检查清单](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-00-infographic-core-summary.png)

![信息图：三代的「更快」不是同一把尺——IR-1 的搜索时间降 3 倍以上、答案生成时间降 2 倍（离线评测，平均输出约 256 tokens）；Adaptive 端到端 5.8 秒、比三款模型快 2 倍以上；IR-2 的 10×1 档对 Claude Sonnet 5.5 与 Claude Opus 5.5 快 1.6–2 倍，「便宜 30 倍」正文没有比较对象](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-01-timeline-three-generations.png)

## 三个域，一个模型，两个技能

IR-2 是一个搜索模型。给它一个问题，它生成检索用的查询，再给候选结果重排，最后把排在前面的证据交回去。原文说它是「one small search model」，被主 Agent 当作搜索工具或子代理调用，只返回 top-ranked evidence，原始搜索结果不会灌进主 Agent 的上下文。原文还提到，Instructed-Retriever 模型在 Genie Agents 与 Genie One 里承担搜索，自发布起每天处理数十亿 token。

和 IR-1 主要做文档检索不同，这一代把范围写成三块：企业搜索（Slack、Jira、Confluence、Google Drive 等通过 MCP 接入的消息、工单与文件）、工作区资产搜索（Databricks workspace 里的表、dashboard 与 Genie Agent）、内容搜索（Unity Catalog volumes 里的文档段落）。原文用一句话把它们收在一起：不管 Agent 要找的是一张表、一个 dashboard、一份财务合同、一条 Slack 线程，还是一张扫描收据，调的都是同一个模型。

原文把有效检索拆成两个核心技能：生成能把正确候选捞回来的查询，以及判断候选是否真的回答了问题（重排）。「一个模型」是它给出的设计动机：统一模型简化服务，并且让搜索技能跨域迁移。这是动机，不是实验——文章没有给「一个模型 vs 三个专用模型」的对照，也没有量化迁移了多少。能看到的旁证在结果部分：5×2 档在企业搜索和工作区资产搜索上领先 Opus 5.5、GPT-6.2 Sol 与 Gemini 4 Neon，内容搜索 58.8 分，落后 Gemini 4 Neon 1.1 分。在 5×2 下，文档内容检索是唯一没有领先的域。这和「统一有代价」并不矛盾，只是文章没有单独算过这笔代价。

这还只是模型层面的描述，不等于产品里每个入口都能搜到所有东西。我核了文章链到的几页文档：Genie Agents 的 Chat mode 只处理结构化数据，要查 Unity Catalog volumes 里的文件或挂 MCP 连接器，得用 Agent mode；Google Drive 连接器只支持原生 Google Workspace 文件（Docs、Sheets、Slides），PDF、图片等二进制格式不在支持范围。原文说企业搜索覆盖「messages, tickets, pages and files」，落到具体连接器时，「files」的范围要按这几条限制来读。

训练侧只有一段很短的交代，三个挑战各有对应的做法：真实样本不够，就用企业意图与主题的通用 ontology 合成候选问题，再用一个 discriminator 模型筛掉不够真实、不够难的；担心微调伤到通用能力，就用一份小而精的混合样本；重排要分清「看起来相关」和「回答了问题」，就加辅助训练任务。原文说，结果是「one model, trained once」。

图 1 把这条链路画得很清楚：企业 Agent 调用搜索子代理，子代理替它写查询、排结果，下面接着三类数据源；工作区资产与第三方应用标着 New in Instructed-Retriever-2，文档标着两代共有。

![原文 Figure 1：企业 Agent 调用搜索子代理 Instructed-Retriever-2，覆盖工作区资产（表、dashboard、Genie Agents）、文档（Unity Catalog volumes）与第三方应用（Slack、Jira、Confluence、Google Drive）三类数据源](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-02-source-three-domains-subagent.png)

## 0.5 秒与 4 秒：Wide & Deep 的价签

原文对 Wide & Deep 的解释从一个前提出发：模型本身够快，就有余力在检索时多花算力。Wide 是把几组查询同时发出去，多花约 0.5 秒；Deep 是在每条路径上接着上一轮的结果再问一轮，多一步串行，约 4 秒。叠在一起是一个 W×D 的网格：W 条路径、每条最多 D 步，第 1 步就是标准检索；所有路径所有步的结果合并起来，最后统一重排。

![原文 Figure 3：Wide & Deep 搜索以 W×D = 3×4 示意——三条并行路径分别停在第 3、2、4 步，各步结果 R(i,j) 合并后重排](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-03-source-wide-deep-search.png)

文章只报了两个配置：10×1（十条路径各一步，只有 Wide）和 5×2（五条路径、每条最多两步）。结论是：10×1 的 IR Search Index 与 Claude Sonnet 5.5、Claude Opus 5.5 持平，高于 GPT-6.2 Sol，同时快 1.6 到 2 倍；5×2 是所有被测模型里指数最高的，仍快于 Claude Opus 5.5 与 GPT-6.2 Sol，约 4 倍快于 Gemini 4 Neon。所以「最多快 2 倍」是 10×1 的成绩；5×2 的卖点不是快，是最高分。

把图 2 的三档放在一起看，价签和收益更直观。按纵轴刻度读，标准档约 66.1、10×1 约 67.5、5×2 约 69.0：多花约 0.5 秒买一个多指数点，再用一个约 4 秒的串行步换到接近 69。与之对照，图 2 里标准档的点和 IR-1 几乎在同一条竖线上，成本也几乎重合：标准档这一代的提升主要是质量，从约 63.7 到 66.1，单次检索延迟并没有变快多少。换句话说，「变快」的收益不在同一档跑得更快，而在同样的时间预算里可以选更高的档。

![原文 Figure 2：延迟-质量与成本-质量两张 Pareto 图，红点与虚线标出 Instructed-Retriever-2 的标准、10×1、5×2 三档，对照 IR-1 与 Claude Sonnet 5.5、Claude Opus 5.5、GPT-6.2 Sol、Gemini 4 Neon 等模型；图注说明对照模型关闭 thinking 或取最低 thinking effort](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-04-source-latency-cost-pareto.png)

图 3 有一处细节值得注意：三条并行路径分别停在第 3、2、4 步，不是统一走满 4 步。上一代 Adaptive 的核心设计是给步数设上界、让模型自己学什么时候停；这一代正文只说每条路径「最多 D 步」，没有解释停在不同深度是谁决定的。如果图 3 画的就是学出来的早停，那 Deep 并没有丢掉 Adaptive 的那部分；如果只是示意，那这代就把「学出来的早停」换成了固定网格。文章没有交代这一点。

Deep 补的是「一次检索看不到的答案」。站内 12 月 28 日的 [RAG 与 CAG 对照](https://ntlx.github.io/articles/rag-vs-cag-two-hop-counting-cost) 提到，两跳题卡在检索只发生一次：问题里没有出现答案那一页的名字，第一次搜不到，就没有第二次机会。IR-2 的 Deep 把第二次、第三次查询做成模型自己的下一步——用上一步结果里才出现的名字或术语，再问一轮。在 OpenRouter 的对照里那是一个架构选择，在这里它被做成了一次检索里的一个档位。

## 把「前沿质量」拆回基准与配置

「前沿质量」落在图 2 的纵轴上，也就是 IR Search Index。原文给它的定义只有一句：在所有基准上，对 query generation 和 reranking 两项质量取平均。评测数据是「public 与 internal benchmarks 的混合」。读者能拿到的构成信息就这些：没有点名任何公开基准，没有内部集的规模与权重，没有按基准的拆分，也没有误差条。

对照条件倒是写明了：能关闭 thinking 的模型关了，关不掉的取最低 thinking effort。这至少说明作者想让对比处在同一类「不额外推理」的设置里；它同时提醒读者，这个比较里各家模型都是在「不额外推理」或最低推理档位上跑检索——换个思考档位，图 2 的数字未必不变。

这份自测里能逐项核对的是分域数字。图 4 把三个域分开画：5×2 在企业搜索 70.5、工作区资产搜索 74.6，都排第一；内容搜索 58.8，与 Claude Opus 5.5、GPT-6.2 Sol 差 0.2 分以内，落后 Gemini 4 Neon 1.1 分。原文还补了一句：不带 Wide & Deep 的标准档，在每个域都胜过 GPT-6 Luna、Qwen3.8-27B 和 Claude Haiku 5.5，每次查询成本也更低。这些数字是具体的、有对照的，强项和短板都写在里面。

![原文 Figure 4：三个域的分域得分——5×2 在企业搜索 70.5、工作区资产搜索 74.6 排名第一，内容搜索 58.8 落后 Gemini 4 Neon 1.1 分（标准版为 67.3 / 72.4 / 56.4）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-05-source-quality-by-domain.png)

关于「微调没伤到通用能力」，原文举的是 IFEval：IR-2 在每个指标上都接近它的 base model，差异在置信区间内。这句话的信息量有限：没有分数，也没有区间；而且 IFEval 是 2023 年提出的基准，测的是 25 类、约 500 条可验证指令（比如「写超过 400 词」「提到 AI 至少 3 次」）。它能支持的是「按可验证约束办事的能力没有明显退化」，不是「通用能力整体没变」。对做域内微调的团队，这条值得当常规检查保留，但它不是全科体检报告。

把这些问完，「前沿质量」是这么一张成绩单：分域领先两项、落后一项；对照模型与关思考的设置写明了；但基准构成、base model 的名称与参数量、权重、单价都没有公开。公开渠道里也还没有第三方复现、榜单收录或独立技术报告——「IR Search Index」只出现在这篇博客和转述它的文章里。它足以让「值得在自己数据上试」成立，不足以让「可以直接按 2 倍、30 倍的账换供应商」成立。

回到 30 倍。图 2 的成本轴是对数刻度，从 $0.002 到 $0.5：按刻度读，标准档约 $0.0025 一次查询，5×2 约 $0.0075，Opus 5.5 约 $0.35。若把 5×2 和 Gemini 4 Neon（约 $0.25）放在一起，差距约 30 倍——这大概是副标题想说的；但这是读图的算术，原文既没有点名，也没有给绝对价格。要把「30 倍」写进自己的预算，至少得先知道它是对谁、对哪一档。

## 放在哪一步：子代理，还是先跑一步

IR-2 的接口是「被主 Agent 调用的搜索子代理」：主 Agent 决定要搜，子代理写查询、排结果，只把 top-ranked evidence 交回去。好处是上下文干净：原文的说法是，原始搜索结果永远不会塞满主 Agent 的上下文。代价很少被提及：如果子代理把一个 near-miss（看起来相关、其实没回答问题）排在第一，主 Agent 拿到的就是错证据，它看不到被丢掉的候选，也看不到子代理问过什么、排过什么。文章没有讨论这个接口要不要回传查询轨迹或落选候选。

这恰好是原文自己强调的难点。第一个案例里，问题问「tool invocation tracking」的灰度计划与 kill switch，三个其他模型加 IR-1 把另一个监控 model requests 的 PR 排在第一——它标题也带 invocation，也有 rollout 和 kill switch，但说的是另一件事；IR-2 选中的是写「function-call telemetry」的 PR。第二个案例里，六个其他模型加 IR-1 把同名文档里的 status update 排在第一，IR-2 选中的是 pre-analysis rules。原文说，这类 near-miss 正是 hard-negative 训练要处理的。问题是：判断「哪条才真正回答问题」的是检索子代理；一旦它判断错，主 Agent 没有第二次机会看到被排下去的东西，除非接口把子代理的查询与落选候选一起交回。

Glean 的 Waldo 给出了另一种接法。它同样面向企业搜索，也做拆问题、选工具、决定下一步读什么、判断什么时候证据够了；区别在于它跑在 frontier model 之前一步，而不是被当作子代理调用。Glean 把取舍说得很直接：他们考虑过子代理，因为那样编排更干净，但延迟太大——子代理设计下，哪怕只搜一次，也要三次串行推理（主模型决定调用、Waldo 搜索、主模型写答案）。在它的设计里，frontier model 拿到的是「same messages, same tool outputs」，像检索是自己做的。

![对照图：检索专家接在决策链哪一步——左为 IR-2 子代理（主 Agent 调用，只回传 top-ranked evidence，原始结果不进主上下文）；右为 Glean Waldo 先跑一步（frontier model 看到 same messages, same tool outputs）；Glean 称考虑过子代理但延迟太大，一次搜索要三次串行推理](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-instructed-retriever-2-img-06-comparison-two-integration-architectures.png)

两家公司对同一个问题给出了相反的答案：搜索专家放在主模型之前，还是让主模型按需调用？Glean 的理由是延迟；Databricks 的理由是上下文与成本——用子代理，主模型只吃精排后的证据。两边都是厂商自述，数字不能直接比；值得带走的是问题本身：检索嵌在决策链的哪一步，决定了额外的串行往返，也决定了主 Agent 能看到什么。IR-2 的图 2 测的是检索的端到端延迟与每次查询成本，不含主 Agent 的决策与作答；原文在服务栈那节也特意把 per-call 加速与端到端检索延迟分开。至少按原文口径，「最多快 2 倍」是检索这一步的 2 倍，不是完整 agent 回合的 2 倍。

## 如果要试，先准备什么

如果团队打算在自己的数据上试 IR-2 或同类检索模型，我会先把下面几件事准备好。它们都来自文中可核对的细节。

- 一份自己的 near-miss 集。两个案例说明，区分「看起来相关」与「回答问题」才是它和其他模型拉开差距的地方；这类样本只能从自己业务里的同名词、同主题、旧版本里找。
- 先定档再比较。标准、10×1、5×2 的价签不同：约 0.5 秒买广度，约 4 秒买深度。比较时要么固定延迟预算，要么固定档位，不要用最快的一档去比最强的一档。
- 问清没公开的四样：基准构成、base model 与参数量、权重、每档每次查询的价格。缺了这四样，「2 倍」「30 倍」就转不成自己的账。
- 按答案判分，而不是只看检索指数。IR Search Index 是 query generation 与 reranking 两项的平均，不告诉你最终回答对不对；至少要在自己的问答集上测端到端正确率。
- 检查入口与权限。三类域在 Genie 里并非同一入口可达（Chat mode 只做结构化数据；volumes 与 MCP 需要 Agent mode；Google Drive 连接器不支持 PDF）；文档放进 Unity Catalog volumes 时还受 Volume 级权限约束——站内之前读 [Databricks 把权限交给 Lakehouse 的那篇](https://ntlx.github.io/articles/databricks-agent-grounding-governance)时记过，Volume 是最小授权单元，无法对单个文件单独授权。这些是检索之外、却决定能否上线的前提。

读完三篇博客，我更愿意记住的是两个价签：约 0.5 秒和约 4 秒。它们把「检索更强」翻译成一个可以做的决定——同样的时间预算里，多开一路，还是多走一步。至于省下来的时间用来买什么，Databricks 的答案是接着搜：用更多算力换更高的召回与更准的重排。

这套设计的边界也清楚：它把判断写进训练，把预算写进配置，但还没有把「被丢弃的证据」交出来。两个案例说明，排在第一的「看起来相关」确实会出现；下一次迭代如果让子代理把查询和落选候选一并交回，主 Agent 才更接近拿证据做决定，而不只是拿到一个决定。在此之前，它是一个值得在自己数据上试一次的方案，不是一份可以直接写进预算的报价单。

## 参考资料

- [Instructed-Retriever-2: frontier-quality search across enterprise data](https://www.databricks.com/blog/instructed-retriever-2-frontier-quality-search-across-enterprise-data)（Databricks AI Research Team，2026-12-11）
- [3x Faster Search: Parallel Test-Time Scaling with Instructed-Retriever-1](https://www.databricks.com/blog/3x-faster-search-parallel-test-time-scaling-instructed-retriever-1)（Databricks，2026-06-04）
- [Adaptive Instructed-Retriever: Frontier-Quality Search at 2x Lower Latency](https://www.databricks.com/blog/adaptive-instructed-retriever-frontier-quality-search-2x-lower-latency)（Databricks，2026-09-09）
- [Glean Waldo: An agentic search model that pairs with LLMs](https://www.glean.com/blog/waldo-launch)（Glean）
- [Instruction-Following Evaluation for Large Language Models (IFEval)](https://arxiv.org/abs/2311.07911)（arXiv:2311.07911，2023）
- [Genie Agents concepts](https://docs.databricks.com/aws/en/genie-agents/concepts)、[Genie One external sources](https://docs.databricks.com/aws/en/genie-one/external-sources)、[ai_prep_search](https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_prep_search)（Databricks 文档）
