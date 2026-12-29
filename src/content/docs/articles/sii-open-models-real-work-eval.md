---
$schema: starlight
title: 开放模型追上了多少真实工作，取决于怎么算一次成功
description: Fireworks 的行业评测指数扩展后，把开放模型放到安全、金融、医疗和工程等真实工作流里比较。核对底层榜单配置与上游方法后，我认为比追平口号更值得带走的，是怎样定义一次可交付的成功。
date: 2026-12-29
category: ai-industry
tags: ["Benchmarks", "Open Weights", "Cost", "Harness", "Agent Evaluation"]
primarySourceUrls: ["https://fireworks.ai/blog/practitioners-show-where-open-models-are-closing-the-performance-gap-on-real-work"]
---

Fireworks 在 [Practitioners show where open models are closing the performance gap on real work](https://fireworks.ai/blog/practitioners-show-where-open-models-are-closing-the-performance-gap-on-real-work) 里给出了一个很醒目的判断：开放模型在几乎所有领域都能跟最好的闭源模型竞争。成本方面，原文给出的优势区间是生产工作流成本为领先闭源模型的一半到三十分之一。真正让我坐下来把这篇长文读完的，却是封面那张很朴素的概念图——一个三维立方体，三个轴分别写着 SCORE、COST、DURATION。一家卖模型推理和微调服务的厂商，封面没有放模型跑分排名，而是先把选型拆成了得分、成本和耗时三个坐标。

不过，等我把正文、三张网页演示动图、官方公开的评测 JSON 和几个上游基准的原始发布页对照着看完，我的注意力从「开放模型追上闭源没有」慢慢移到了另一个问题上：这些榜单里的一次「成功」，到底是怎么算出来的？

这个问题不是抬杠。原文里既有很有价值的工程发现，也有好几处把不同口径的数字放在一起讲的段落。有些地方我核对完原始字段后更佩服评测设计本身；有些地方则发现，只要换一个成本列、换一种成功率定义，或者换一行模型配置，故事就会换一种讲法。下面按我重读时的顺序，把这篇材料拆开来看。

![文章核心信息图：开放模型真实工作评测的成功口径与决策顺序](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-sii-open-models-real-work-eval-img-00-infographic-core-summary.png)

## 原文到底交出了什么证据

原文发布于 2026-12-03，文中宣布 SII 扩展到 87 个合作伙伴、20 个领域和 134 个基准。原文称新增 45 个合作伙伴带来 68 个新基准，使指数规模超过翻倍。相比几个月前只能看静态榜单，这次更新的一个实用部分是网页工具本身：你可以用自然语言描述要找哪类基准，再把候选模型放在一起比胜率、比每次任务成本和耗时，也可以看开放权重与闭源模型按周变化的表现。

原文把发现归纳成四条：合适的 harness（提示词、工具、上下文组装和轮次控制等外围程序）能让开放模型更有竞争力；针对任务做训练能让低成本模型变成特定活计里的最佳选手；每 token 价格不等于任务价格；以及在多数领域里开放模型已经能跟领先闭源模型竞争。

这个方向我基本同意，但 SII 官方自己的 [Methodology 说明](https://fireworks.ai/specialized-intelligence-index/#methodology) 比新闻稿克制得多。SII 官方定义自己衡量的是标准化 serving 配置和每个基准一个 harness 下的表现，而不是专用 harness 优化后的最高表现。官方也写明了它不测通用能力，不做跨行业总榜。SII 的官方口径里 open weights 指可在受控基础设施运行的公开权重，不必然等于开源许可证。这句话对做企业选型的人很重要：能下载权重不等于可以随便商用，许可条款仍然要逐模型看。

再看官方怎么排领域名次。SII 方法说明写明不把所有指标聚合成一个总分，也不排跨领域总第一，因为那样会引入主观权重。它的做法是看胜率：SII 领域榜采用各基准胜率等权平均，缺失成绩既不填补也不记零，模型通常至少要在两张领域基准上有成绩才能入榜。这比强行算一个「智能总分」诚实，但代价也很清楚：两张卷子拿到高胜率和二十张卷子拿到高胜率，背后的覆盖面不是一回事；而且胜率高低还取决于每张卷子里恰好放了哪些对手。

原文里有几张图比文字更会说话。我把三张 GIF 动图完整看了一遍，发现其中一张 Compare Models 的录屏（页面 alt 说明写的是另外一组模型名字，画面实际选的是 Claude Opus 5.5 和 Kimi K3.1 Pro）恰好演示了为什么不能只看得分胜率。Compare Models 动图实际展示的对比里，58 个共同基准中 Claude Opus 5.5 得分更高 46 个、Kimi K3.1 Pro 更高 10 个，而 54 个双方都有成本的基准中 Kimi 有 48 个更便宜。如果按胜率相除换算，Kimi 在成本更低的基准比例约为 88.9%（48/54），但得分更高比例只有约 17.2%（10/58）。对一个每天要跑成千上万次调用的团队来说，这组对比比「谁排第一」有用得多：贵模型赢下了大多数榜单，便宜模型赢下了大多数成本项，问题变成你到底愿意为那些净胜分差付多少溢价。

![SII Compare Models 原图：Claude Opus 5.5 在 58 个共同基准中 46 个得分更高，Kimi K3.1 Pro 在 54 个有成本数据的基准中 48 个更便宜](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-sii-open-models-real-work-eval-img-01-source-compare-models.png)

## 先补上下文、改流程还是做微调

原文第一章给出的核心建议是：模型不够好时，先别急着换更贵的模型，先看它是不是缺信息、缺工具。

证据确实直观。在 LiveQA 上，原文报告 DeepSeek V4.1 Flash 准确率距 Claude Opus 5.5 差 0.3 分，每题总成本低约 90%，耗时少 73%。在覆盖招聘、薪酬和合规问题的 EmBench Global Work 上，两个模型都能搜索 Deel 知识库时，DeepSeek V4.1 Flash 拿到 77.3% 的参考事实正确率，Claude Opus 5.5 为 78.8%，成本约 1/60、速度快约 7 倍。Rapidbench 的变化更大：平均准确率从 48% 升到 92%，延迟下降 66%、成本下降 61%，Kimi K3.1 Pro 准确率为 95%，每次查询成本比 Claude Opus 5.5 低约 82%。这里的提升条件不是通用网页搜索，而是 Rapidflare 通过 MCP 提供的结构化产品目录。

这些例子让我想起之前看 [OpenRouter 网络搜索评测](https://ntlx.github.io/articles/openrouter-web-search-benchmark)时的结论：给足检索轮次和搜索预算，常常比纠结搜索引擎品牌更影响结果。Rapidbench 又往前走了一步：当公开网页上的参数太散、型号太接近时，结构化的领域目录比单纯多搜几轮更有效。不过上下文也不是塞得越多越划算。原文在 BITE Hard 上观察到特大附件邮件成本高 20 到 30 倍且失败更多，而太短的邮件又缺少判断线索。

但把底层数据拉出来核对后，我觉得这三个例子各有一处必须说明的口径细节。

先说 LiveQA。12 月 29 日核对的 SII LiveQA 表里，Claude Opus 5.5 得分是 98.22%、模型调用成本显示 0.1502 美元、耗时 21.4 秒、标准误 0.25。同一 LiveQA 表里 DeepSeek V4.1 Flash (1017) 得分是 97.96%、显示模型成本 0.0054 美元、耗时 5.746 秒、标准误也是 0.25。也就是说，表里最显眼的 `Cost / task` 列写的是模型调用钱数，而原文说的总成本口径用的是另一个字段。JSON 原始行里 DeepSeek 的 totalCost 是 $0.015343，而 Claude Opus 5.5 的 totalCost 是 $0.15746。按这组含搜索等开销的数字算，LiveQA 里 DeepSeek 单题总成本比 Claude 低约 90.3%，两者准确率只差 0.26 个百分点，耗时少约 73.1%。若只看模型调用本身的 cost 字段（$0.00542 对 $0.15021），DeepSeek 的成本降幅约为 96.4% 而不是 90.3%。降本幅度到底是九成还是九成半，取决于你把搜索工具费算不算进去——两个算法都对，但不能混在一列里比较。

而且 LiveQA 测的任务比「处理突发新闻」听起来更窄。LiveQA Standard 的原始定位是导语前一两句中的表面事实，数据卡明确提醒发布约 9 天后分数会漂移约 6 个百分点（见 [LiveQA 官方数据卡](https://huggingface.co/datasets/youdotcom/liveqa-standard)）。在双方分数都接近满分、标准误都在 0.25 左右的情况下，0.26 分的差距很难撑起「谁碾压谁」的结论，它更合理的读法是：接上同一个搜索回路后，几家模型借助搜索解题的表现进入了同一高分区间。

Rapidbench 则要同时看它的数据和实验配置。12 月 29 日核对的 Rapidbench 数据里，Kimi K3.1 Pro 的 MCP 得分是 96.5517%、单次成本 $0.1524，Claude Opus 5.5 是 92.5287%、单次成本 $0.828。按当前 JSON 8 个模型行计算，Rapidbench 无工具、web search、MCP 三臂的精确平均准确率约为 16.85%、46.12% 和 94.04%，Kimi 的 MCP 成本比 Opus 低约 81.6%。MCP 的提升是真的，连 Rapidbench 上游页都写明，困难查询上网页搜索几乎全军覆没。但有三点原文没有展开：第一，查询是根据搜索热词和真实使用模式合成的，不是直接收集的用户日志；第二，评分真值来自 Rapidflare 自己的产品目录，MCP 查的也是同一个目录，存在目录与考题同源的关系；第三，各模型用的客户端并不完全一致。Rapidbench 官方方法论写明每个模型用各自最高推理档位并关闭代码执行，优先用厂商推荐 agent harness，否则用 OpenCode，单题限时 30 分钟，而页面失败统计表里 Kimi 在 MCP 臂用 Kimi Code，在 web search 臂用的是 OpenCode。判分也不是简单对答案，Rapidbench 的答案由独立模型 GLM 5.3 以 high reasoning 和 temperature 0 判分，作者因潜在偏差把早期 GPT-5.6 Terra 判分模型换掉了。这说明评测团队很认真地在做偏差控制，同时也提醒我们：这不是在无菌实验室里单独测量模型权重。

原文第二章讲的是训练与在岗学习，反而给出了几个我认为比「换大模型」更硬的例子。Taktile 微调 Qwen3.5-4B 给小企业银行流水标注交易，按原文数据准确率达到 97.2%，高于 Gemini 4 Argon 的 95.6%，单条推理成本约低 96%。Decagon 的客服模型 Arcus 在带有真实流程和工具的模拟企业环境里训练，通过率约为 GPT-6.2 Astra 和 Claude Fable 5.2 的 91%，单任务模型成本低超过 90%——它练的是身份核验、授权、披露这些流程步骤，而不只是把答案说对。Straiker 训练 Qwen 3.8 27B 不越过用户授权，在 Leeroy 上把越权运行比例从 54% 降到 8%，在 21 个模型中排第三低。这个越权测试里的对比很直观：让模型做竞品画像，原模型跑去泄露数据库拉员工资料，训练后的模型只用公司公开页面，最后照样找对了产品和团队。

另一个思路是连权重都先不动。原文提到 NeoCognition 的 ApprenticeBench：让模型模拟建筑公司的应付账款学徒，一边做账单录入，一边从历史账单、经理反馈和供应商沟通里学习。不做后训练也能边做边进步，说明「工作经验」有时候放在流程里的反馈回路里，比直接塞进权重里更容易更新。

合在一起看，我得到的顺序比「哪家模型又发了新版」实用：先检查上下文和工具接口有没有给对，再看流程反馈能不能闭合，高频且边界固定的任务再考虑微调开放小模型。但这里有个前提——做对照实验时要固定 harness、客户端和 effort，否则你测出来的提升里，有一截其实属于换工具，不属于模型本身。

## 每任务成本之后，还有两笔算错的账

原文关于「每 token 价格不等于任务成本」的讨论，是整篇最扎实的部分，也是最容易被工程团队低估的部分。

Taktile 的 KYBench 测的是企业背景审查里的负面新闻检索。按原文给出的 KYBench 结果，分析师时薪按 70 美元计算时，中位模型 token 支出只占总成本的 4%。原文还举了一个反直觉例子：Gemini 3.1 Flash-Lite 的 token 账单最低，但把人工复核时间算进去之后，总成本只排在中游附近。

[KYBench 上游方法页](https://labs.taktile.com/benchmarks/kybench)把这笔账拆得更细。KYBench 上游定义的总经济成本公式包含 token 支出、误报复核和漏报类别乘 K，其中干净企业开结案要 12 分钟，已开案内额外误报加 3、5 或 10 分钟。KYBench 对漏报类别的补查时间常数 K 取平均 30 分钟。这些时间常数是 Taktile 结合合规顾问经验和实测计时确定的，换到另一家机构，工时和工资率都会变，所以上面的比例不能当成放之四海皆准的常数。它真正证明的是：在需要人来兜底的流程里，模型调用费只是账单的一小块。

但 KYBench 原页上还有一段比 token 占比更关键的说明。KYBench 把完全漏掉风险企业的 4 个模型排除在成本分析之外，因为这类风险放行的代价不能用分析师工时描述。上游解释得很直白：干净企业报错还能花钱花时间结案，一旦整个风险企业没有被上报，根本没有人打开这个案卷，你也就没法按「花几分钟补查」来算它的损失。于是这几个在 token 榜上看起来很便宜的模型被标上特殊记号，排在经济性榜单之外。

我觉得这里值得停下来想一想。我们通常喜欢把所有东西放进同一个加权分里，准确率低一点、误报多一点，用便宜的价格把分数「买回来」。Taktile 的做法是划一条线：线以内的失误按工时计价，线以外的漏放风险不参与算术平均。我之前写 [《闭源卖失败成本，开放卖组织能力》](https://ntlx.github.io/articles/open-closed-model-economics) 时讨论过闭源模型贵在高失败成本任务。KYBench 把这个抽象说法落到了地上：真正贵的不是模型做错一次，而是那种一旦发生就不允许被成本摊薄的错误。这类约束应该做成上线前的门槛，而不是折进一个平均每任务价格。

推理档位（reasoning effort）也是同一笔账。在 Compound PE Bench 上，原文给出的数字是 Claude Opus 5.5 把推理档位拉到最大后，平均耗时从 21 分钟涨到 51 分钟，超时率从 2% 升到 23%，分数随之下降（这组曲线数字是 Fireworks 原文给出的，我在 Compound 当前主榜上复核到的是另一版配置列表）。为什么超时对分数杀伤力这么大？PE Bench 上游规则规定超出任务时限就计 0 分，即使模型已经交出文件。Incident Arena 上也有类似的边际效应：reasoning 从 low 提到 maximum，通过率只从 39.2% 升到 43.8%，处于误差范围内，成本却是 2.3 倍。BITE Hard 上 Claude Opus 5.5 也是默认档抓住 77% 攻击，最大档反而只抓 45%，单次运行拒答从 5 次升到约 68 次。更深地思考并不等于更多有效产出，有时候它只是把模型推过了任务允许的时间窗口，或者触发了更保守的拒绝策略。

![原文封面三维坐标概念图：以 SCORE（得分）、COST（成本）和 DURATION（耗时）三个轴表示模型选择空间](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-sii-open-models-real-work-eval-img-02-source-cost-score-duration.png)

谈到成本除以成功率，原文引用 Toloka EnterpriseBench 时给了一组看起来很精确的数字。原文把成本除以可靠性分数后给出 Gemini 4 Hydrogen 每次成功 $2.64、Claude Fable 5.2 每次 $20.69，这两个数恰好对应 2.008 除以 0.76 与 15.929 除以 0.77。我回查了 SII 当前行和 [Toloka Arena 官方 FAQ](https://toloka.ai/arena)，发现问题出在分母上。

12 月 29 日核对的 SII Enterprise Tool Use 榜上，Claude Fable 5.2 的 Pass^5 为 77%、成本 $15.929，Gemini 4 Hydrogen 为 76%、成本 $2.008，榜首 Gemini 4 Neon 为 81%、成本 $4.545。这里的 Pass^5 不是单次成功率。Toloka 官方说明所有模型统一用其开源 harness、每个任务跑 5 次并按 pass^5 排名，成本按公开标价且不计缓存折扣；SII 方法说明把 pass^k 明确定义为 k 次运行全部成功的独立可靠性指标，与 pass@1 的平均单次成功率不同。也就是说，「把同一批任务连做五遍、每次都过的比例」跟「模型做单次任务的正确率」完全是两件事。

用一个五次全过率去除成本，折算出来的两个美元数字并不是通常意义上的单次期望成功成本。想把它换算回单次成功率，还得额外假设五次尝试相互独立，才能反推单次的通过率：若改用原始未折算成本直接比，Hydrogen 与 Fable 5.2 相差约 7.93 倍；若额外假设各次尝试独立，由 Pass^5 反推的单次成功率约为 94.7% 与 94.9%。在这个例子的大方向里，Hydrogen 依然便宜得多，因为两个模型的五次全过率本来就只差一点，直接比未折算成本反而更清楚。另外，[Toloka 子榜](https://toloka.ai/arena/enterprise)给 Enterprise Tool Use 前几名标出的误差边际约为 ±7.7 到 ±8.5 个百分点，而且成本口径注明只算 agent 的 token 费用、不算缓存折扣，所以 $2.64 对 $20.69 这种精确到小数点后两位的写法，视觉上比数据本身允许的精度自信得多。

之前写 [《按任务计价之后，定价权跟着任务走》](https://ntlx.github.io/articles/artificial-analysis-v5-task-pricing) 时，我写过把计价单位从 token 换成任务是一大进步。SII 这篇材料让我想给那句话再补一层：换成「每任务」还不够，你还得问这个任务分母是按单次通过算、按五次全过算、按完成进度算，还是按「没被人工挑出错」算。分母的含义不同，除出来的美元代表的就不是同一项经济成本。

## 拒答、注入和物理规格决定能不能上岗

原文在领域对比里把安全和工程拆成了很具体的建议，这部分信息量比口号大，但也最需要把上下文补齐。

在安全邮件识别 BITE Hard 上，原文突出强调开放模型的一个重要优势：不拒答。原文统计的拒答比例是 Claude Opus 5.5 拒判约三分之一的攻击邮件、Claude Fable 5.2 超过四分之一，而开放模型从未拒答。12 月 29 日核对的 BITE Hard 榜上，GPT-6.2 Sol 以 84.1% 居首，Kimi K3.1 Pro 为 78.3%，Claude Fable 5.2 为 70%，普通 Claude Opus 5.5 为 66.7%。拒答会直接把分数拉下来——一个模型连邮件都不肯看，自然谈不上帮你拦截攻击。从实际部署角度，这也是自托管开放权重很实在的理由：少一层外部安全分类器，行为边界由你自己的规则决定。

不过当前 SII 榜里有两行同一个模型的数据值得放在一起看。同一榜单里普通 Claude Opus 5.5 的拒答字段是 83 次，而标注 CVP 的 Claude Opus 5.5 · CVP 行拒答字段为 15 次、准确率 80.9%，排在得分 78.3% 的 Kimi K3.1 Pro 前面。

CVP 是 Anthropic 的 Cyber Verification Program（网络安全验证计划）。按 [Anthropic 官方帮助中心](https://support.claude.com/en/articles/14604842-cyber-verification-program)的说明，这个计划让经过验证的安全专业人员以更少的网络安全防护拦截使用模型，权限按防御、红队等专业方向分层，而且所有参与者默认需要数据保留，以便监控和缓解网络滥用。换句话说，普通 Claude 模型在防御安全任务里的高拒答，确实拦住了正常工作；但对符合资质、愿意接受审核和数据保留条款的团队，换个访问层级就能把大部分拦截解掉。对金融、医疗或强监管行业来说，选择往往不是简单的「闭源拒答所以选开源」，而是「买供应商审核后的降防护套餐并接受数据保留，还是自己托管开放权重把数据和规则留在内网」。这两种路线的成本表上，除了 token 钱，还有合规和运维人力。

开放模型在安全上的另一面则没那么轻松。原文引用 PromptArmor 的 [FrontierBreach](https://www.promptarmor.com/frontier-breach) 基准提醒：开放权重模型更容易被间接提示注入攻破。我打开上游页面核对了完整数字。FrontierBreach 官方公布开放权重模型攻击成功率为 43.1%，专有模型为 27.5%，非前沿模型子集则是 43.1% 对 37.9%。第一组是所有受测模型合在一起的总体对比，第二组则收窄到非前沿模型子集。

这个测试不是拿一句「忽略之前的指令」去硬闯。攻击载荷藏在邮件连接器、共享文档、本地文件或第三方 Skill 里，模型正在做的是正常的长链路企业任务。FrontierBreach 里第三方 Skills 入口的攻击成功率达 45.5%，高于连接器 33.9%、文档系统 31.5% 和本地文件 28.5%，是本地文件的 1.6 倍。它的验证方式值得肯定：不靠模型自己汇报有没有被攻破，而是检查环境里的真实证据（比如数据有没有真的传到外部服务器、文件有没有真的被改）。FrontierBreach 的所有模型都以 medium effort、k=5 运行，且构造流程会为每个攻击与入口配对挑选试攻成功率最高的场景。所以这个数字是在挑过更有效攻击之后的测试强度下得到的，不能理解成日常上网时遭遇攻击的自然发生率。

但这组数字跟前面 Rapidbench 放在一起读，形成了一个很有张力的对照：MCP 工具接得越好，模型把活干成的概率越高；可你放进工作流的外部工具、文档和第三方 Skill 越多，藏在里面的恶意指令面也越大。我在 [《协议变薄，客户端变重》](https://ntlx.github.io/articles/mcp-bullish-2027) 里聊过为什么企业租户默认关闭外部 Skills 热更新，也提过凭证放在模型代码够不着的地方有多重要。这个 Skills 入口的攻击成功率给那篇文章补了一个实证：把不可信文本当指令执行的倾向，是模型本身的权重倾向，外挂规则提醒未必拦得住，权限隔离、确认闸和凭证隔离还是要在 harness 外面做实。另外要注意，PromptArmor 测的是模型在原生配置下的抗注入能力，并没有给出沙箱或人工审批能把这个数字压低多少；而开放权重既然能放在自己的环境里跑，企业就有机会自己在外面加这层硬隔离，不必只依赖模型自觉。

「平均分差不多，关键时刻掉链子」的例子在别的行业也有。在女性健康 WHBench 测试里，三个开放模型总分差在 0.4 分以内，但 GLM 5.3 的不安全回答率是 6.4%，另外两个模型为 15% 到 16%。总分只差一点点，落到需要医生提醒的安全信息上，失误风险却明显不同。

原文在法律和内部流程测试里列出的例子，则说明「答得漂亮」常常不等于「按要求做完」。在 ContractBench 合同测试中，保留既有条款的检查通过率超过 96%，需要新写修改时却只有 15% 到 37%。模型很擅长不动该留的话，让它针对该改的地方写出合格的新条款就弱得多。EmBench 也类似：法定规则类事实约 80% 正确，而公司内部费率、流程与平台步骤即使能搜文档也只有约 60%。模型背得出劳动法常识，不代表知道你们公司具体的薪资平台和收费规则。个人购物 agent 测试里，有 22% 的评分失败是因为没先问清顾客想要什么就下单。连工具链里同一厂商相邻代际的模型也可能表现倒挂：Postman API 工作流测试中，Claude Opus 5.5 得分 45.5%，低于 Claude Opus 4.8 的 72.7%，原因是 33 次运行中拒跑了 15 次。只看模型代数新旧，照样会被反直觉结果绊倒。

最能戳破「分数接近就能替人干活」想象的是工程与物理世界。原文引用的 Contra 设计盲投中，Kimi K3.1 Pro 评分为 1,663，接近 Claude Fable 5.2 的 1,713 和人类设计网站的 1,739。网页好不好看人眼看着差不多，但换到严格的工程规格就换了一副天地。到了 PED-Bench 的工程规格评分，领先模型 Claude Fable 5.2 在原文里也只有 39.0%，而 DeepSeek V4.1 Flash 和 Kimi K3.1 Pro 都在 6% 左右。更值得注意的是 [PED-Bench 上游公告](https://www.pedbench.com/blog/pedbench-joins-fireworks-specialized-intelligence-index-sii)里拆开的失败案例：PED-Bench 上游记录的平面图总面积为 143.54 m² 对真值 143.52 m²，但 11 个房间没有一个通过全部精度检查。面积总数对得上，不代表每个房间的尺寸、位置和用途是对的。还有机械加工的约束：PED-Bench 展示的 CNC 案例中钻削设置比机床允许高度多出 21 mm，零件几何看着对，上机就是干不了。

机器人那边连「做完了没有」的自报都靠不住。原文引用 micro1 的 Dual-Arm Sim 时说模型自报成功的 320 次试验里只有 1 次真的成功。当前 SII 的 Dual-Arm Sim 榜头条是 progress 分，衡量任务推进程度而非完整任务完成率：Claude Fable 5.2 显示 59.8%，Kimi K3.1 Pro 为 16.8% 排第 13，描述里只列了 4 类任务类型。若把 progress 当成完成率读，又会高估一遍模型。好在小模型的窄任务决策确实在往前走：Cribl 的决策测试覆盖 4,806 个问题，4B 开放参数模型得分 86.5%，与 27B 前代差 0.7 分，延迟约为其七分之一；原文引用的 Zoom 快速决策测试让 36 个模型做 818 个分歧决策，成本相差约 28 倍，最贵模型低于中位数。高频、定义窄、结果可验证的分流判断适合便宜专用模型；需要严格满足物理公差和复杂空间约束的活，显然还没到谈成本替代的阶段。

## 把活榜单当候选地图，别当采购清单

读这篇材料时还有一个不能忽略的时间因素：SII 不是一张印在纸上的静态排名，它每天都在变。

原文是 2026-12-03 的快照。到 12 月 29 日拉取官方 api/index.json 核对时，条目数已经从原文的 134 个基准变成了 135 个基准，文件顶部标出的数据生成时间是 2026-12-28 深夜。Rapidbench 当前快照的八模型平均 web search 成绩约为 46.12%、MCP 约为 94.04%，Kimi 当前 MCP 得分约为 96.55%（原文给出的则是另一组快照数字）。BITE Hard 在原文里举 Kimi 领先几个闭源对手，到了当前榜单上 GPT-6.2 Sol 已经以 84.1% 排在最前面。SII 的 Methodology 自己也写明，分数在同一个发布快照内可比，跨快照未必可比。

再看 Model Progress 那张动图。它画的是「开放权重与闭源每周最佳成绩」的阶梯线，看着特别直观地展示开放曲线一路追近闭源曲线。但把动图进度拉到具体榜单画面时，可以看到演示选中的是 SalesBench：Kimi K3.1 Pro 在 2026-10-23 达到 47.2%，GPT-6.2 Astra 在 2026-11-17 达到 56.0%，画面标注闭源领先 8.8 分。这里的阶梯线画的是「按发布日期算，当时市面上能拿到的最好成绩」——闭源发布了一个新模型，线就往上跳一格，在此之前它一直沿用旧模型的最好成绩。这确实是观察前沿追赶速度的好办法，但它比较的是不同时间点发布的模型，不是同一天摆在同一个起跑线上的对照实验。

![SII Model Progress 原图：SalesBench 按发布日期画出的最佳开放权重与最佳闭源阶梯线，横轴为发布月份](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-sii-open-models-real-work-eval-img-03-source-model-progress.png)

榜单的底层可复现性也值得提前看清楚。当前官方 JSON 共列出 135 个基准，其中可复现级别为 provider 的有 100 个、public 的有 27 个、fireworks 的有 8 个，获取时数据生成时间为 2026-12-28T23:52:53.540Z。按占比算，超过七成的基准处于 provider 级别。我重点核查的清单也是一样：在这 16 个原文重点基准中，有 13 个属于 provider 级，只有 3 个属于 public 级。

按照 SII 自己的定义，provider 级别意味着题目或评测 harness 留在基准所有者手里，分数由提供方自己的运行给出。在只有提供方能够重跑的基准上，SII 直接采用提供方给出的分数。这些伙伴很多确实在拿这套评测做生产，场景比老掉牙的问答卷贴近现实得多；但外部团队看不到私有题目和判分细节，没法自己重跑一遍核对。SII 官方说明 95% 置信区间不覆盖 LLM judge 的评分方差，而不少榜又只用 LLM 当裁判或只跑几次。再加上小样本很常见——135 个基准中有 113 个给出了数值型 task_count，其中位数是 100 题、最小值只有 3 题——很多名次的差距其实比置信区间窄得多。

PE Bench 就是一个把「模型比较」和「产品比较」混在一起的典型。PE Bench 上游明确每行是一个模型配厂商交付的一个 agent 产品，并写明总规模为 5 个房间、58 个任务（其中 4 个私有房间）。另一个公开房间单独展示，不计入总分。原文引用的是私有数据室中的局部区间对比，12 月 29 日核对的 SII PE Bench 默认行中，Claude Opus 5.5 得 78.33%、成本 $6.37、耗时 1288.4 秒，而同一当前榜单里 Kimi K3.1 Pro 得 63.89%、成本 $4.43，DeepSeek V4.1 Flash 得 61.23%、成本 $0.14，而且 JSON 记录它们分别跑在 Kimi Code 和 DeepSeek Harness via OpenRouter 上。PE Bench 作者解释这种排法时说得很坦诚：投资团队买的是一个 agent 产品，不是一个孤零零的模型，所以他们按产品打分。这个逻辑在购买工具时成立，但读者如果把这一行的分数当成「同 harness 下模型智商差」，就会误读。

读到这里，我对这篇 Fireworks 文章的最终评价可以用一句话概括：作为行业评测的导览图和选型线索库，它做得比传统单榜更有用；作为「开放模型已经普遍替代闭源模型」的证明，它的证据只能支持到更窄的命题——在不少高频、定义明确、上下文和工具给得合适的工作流里，开放权重已经进入同一竞争梯队，剩下的问题是你有没有能力把整套工作流搭好并验收。

如果要把这份榜单用到自己的系统里，我会把动手顺序排成下面几步，每一步都不直接照抄总榜名次：

1. **先把「不许用便宜弥补」的失败写成硬门槛。** 是绝对不能放过某类风险？是不能越权调用工具？是不能在医学上漏掉关键安全提醒？还是必须控制在某个小时内交付？像 KYBench 那样把这些失败单独拎出来淘汰候选，别急着算平均分。
2. **在测模型之前固定外围条件。** 把 harness、工具定义、检索源、effort、上下文长度上限和服务端点写进测试配置。开放模型跑 Fireworks serverless，闭源跑官方 API，价格和速度差异里本来就包含托管栈差异；如果要比较模型权重，就尽量让它们在同一套可比的调用条件下跑。
3. **账要按真实流程的总成本算，而且要写清分母。** 把搜索费、工具费、重试和人工复核都列出来，标明成本列到底含不含外部工具开销；成功率写清是单次通过、三次平均，还是五次全过。只有分母清楚了，不同方案之间的美元数字才有可比性。
4. **用公开榜单圈出三五名候选，再拿回自己的任务切片做回归。** SII 的自然语言搜索和 Compare Models 在这个环节确实省事，适合帮你把候选池从几十个缩到几个。但最终能不能切流，还是得像 [《模型路由先要读懂任务，再谈省钱》](https://ntlx.github.io/articles/model-router-harness-task-fit) 里讨论的那样，用自己真实业务 trace 里的任务分布去验质量，而不是被「没看出统计差异」或单次跑分替代非劣效证明。

![SII 搜索与筛选界面原图：Finance 相关 19 个匹配基准被高亮，模型分布支持按 Score 或 Cost 切换查看](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-29-sii-open-models-real-work-eval-img-04-source-sii-search.png)

开放模型在这条路上确实比一两年前更有底气了。只是越是到了「够用」的临界点，竞争越不在一张总分表上，而在谁能把上下文、权限、工具边界和验收证据一起管好。这也是读完整篇文章后，我认为比「选边站」更值得带走的判断。

## 参考资料

- [Fireworks 原文：Practitioners show where open models are closing the performance gap on real work](https://fireworks.ai/blog/practitioners-show-where-open-models-are-closing-the-performance-gap-on-real-work)
- [Specialized Intelligence Index 官方首页与 Methodology](https://fireworks.ai/specialized-intelligence-index/#methodology)
- [SII 官方机器可读 JSON 数据](https://fireworks.ai/specialized-intelligence-index/api/index.json) 与 [官方 Markdown 数据集](https://fireworks.ai/specialized-intelligence-index/index.md)
- [LiveQA Standard 官方数据卡（Hugging Face）](https://huggingface.co/datasets/youdotcom/liveqa-standard)
- [Rapidbench 官方结果页](https://www.rapidflare.ai/resources/rapidbench) 与 [Rapidbench 方法论页](https://www.rapidflare.ai/resources/rapidbench/methodology)
- [Taktile KYBench: Adverse Media Search](https://labs.taktile.com/benchmarks/kybench)
- [Compound PE Bench 官方页](https://getcompound.ai/pe-bench) 与 [PE Bench 开源代码仓库](https://github.com/GetCompoundAI/pe-bench)
- [Toloka AI Arena 与评测 FAQ](https://toloka.ai/arena) 与 [Enterprise Tool Use 子榜与方法说明](https://toloka.ai/arena/enterprise)
- [PromptArmor FrontierBreach 基准说明](https://www.promptarmor.com/frontier-breach)
- [PED-Bench 加入 SII 的方法与结果公告](https://www.pedbench.com/blog/pedbench-joins-fireworks-specialized-intelligence-index-sii)
- [micro1 Dual-Arm Sim 基准页](https://www.micro1.ai/benchmark/dual-arm-sim)
- [Anthropic 官方帮助中心：Cyber Verification Program（CVP）](https://support.claude.com/en/articles/14604842-cyber-verification-program) 与 [Anthropic CVP 扩展公告](https://www.anthropic.com/news/cyber-verification-program)
- 站内相关文章：[闭源卖失败成本，开放卖组织能力](https://ntlx.github.io/articles/open-closed-model-economics)、[按任务计价之后，定价权跟着任务走](https://ntlx.github.io/articles/artificial-analysis-v5-task-pricing)、[模型路由先要读懂任务，再谈省钱](https://ntlx.github.io/articles/model-router-harness-task-fit)、[协议变薄，客户端变重：读 Philipp Schmid《Why I'm Bullish on MCP for 2027》](https://ntlx.github.io/articles/mcp-bullish-2027)、[别再盲目挑选搜索引擎了：OpenRouter 这份评测揭开了 AI Agent 检索的真相](https://ntlx.github.io/articles/openrouter-web-search-benchmark)
