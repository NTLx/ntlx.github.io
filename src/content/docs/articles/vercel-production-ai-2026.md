---
$schema: starlight
title: token 份额 62%，支出份额三成：Vercel 年报里的四把尺子
description: Vercel 2026 年报里，开放权重占 62% token 与约三成估算支出，agent 按两种口径分别占 30% 和 89% 支出。把 token、牌价、请求次数与团队广度四把尺子分开后，才能看清钱、托管与模型寿命的真实流向。
date: 2026-12-30
category: ai-industry
tags: ["Open Weights", "Cost", "AI Agents", "Agent Evaluation"]
primarySourceUrls: ["https://vercel.com/blog/the-state-of-production-ai-in-2026"]
---

先看三个在转述里经常被混在一起的年报数字：开放权重模型拿下 62% 的 token；中国开放权重模型每 1 美元支出中有 96 美分流向美国公司；agent 驱动了 89% 的支出。如果据此推断“中国开源已经占领企业 AI，而且大部分活都是机器人在干”，就会得出三个偏差很大的采购结论。

这三个数字出自 Vercel 在 2026 年 12 月 9 日发布的 [The State of Production AI in 2026](https://vercel.com/blog/the-state-of-production-ai-in-2026)，作者 Amelia Charles 和 Eric Dodds。报告统计的是 2025-12-01 到 2026-11-30 之间 Vercel AI Gateway 付费团队的匿名聚合流量。在窗口内，平台 token 需求增长超过 30 倍。需求本身涨得足够快，所以各家实验室都在增长，但增长的结构和分母各不相同。

读这份年报，最容易掉进去的坑不是信错了某个数字，而是把四把不同的尺子当成了同一把：token 量、按公开标价估算的支出、请求次数、团队采用广度。四把尺子量的是四件不同的事。把它拆开后，这份报告最值钱的结论才会浮出来——模型层正在按月折旧，而权重、托管、合规与评测能力之间的利润分配，跟模型排行榜呈现的画面并不一样。

![四把尺子读懂 Vercel 2026 生产 AI 年报：核心数据、价值链流向与判断总览](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-00-infographic-core-summary.png)

## 先分清四把尺子：62% 的 token 不等于 62% 的客户

先把年报方法学里最容易被跳过的三句话摆到桌面上。

第一句关于 token：年报的 token 计数同时包含输入、输出、推理 token 以及缓存输入（cached input）。第二句关于支出（Spend）：每个请求按“实际服务该请求的供应商公开标价”估算金额，包含自带密钥（BYOK）的团队，它是牌价估算值，不是账单数据。第三句关于模型范围：主章节只统计语言模型，图像、视频和评估类模型只在自己的小节里单独计算。

这意味着“支出”既不对应厂商的真实到手收入，也不对应客户财务部门的实付账单。大客户私下折扣、限时推介价、补贴促销，以及缓存命中到底按哪一档费率折算（年报文字没有展开说明），都会让牌价份额偏离真实现金流。

在这个前提下看开放权重的曲线，数字本身没问题，但曲线形状比“一路高歌猛进”复杂得多。2025 年 12 月开放权重占 token 的 7%（内嵌图表精确值为 6.87%），到 11 月为 62%（精确值 62.28%，对应支出份额 30.74%，图上线标约 31%）。中间并不是单调上升：2 月约 14.39%，3 月回落到 7.88%；6 月到 39.17%，7 月过半到 52.28%，9 月冲到峰值 75.51%，随后 10 月回到约 63%，11 月停在 62%。

![Vercel 官方原图：开放权重月度 token 与支出份额走势（11 月 token 62%、支出约 31%）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-01-open-weight-tokens-spend.png)

还有两个细节值得单独标出来。其一，62.28% 里中国开放权重模型占 56.97%，美国和其它开放权重占 5.31%。部分中文转述把标题直接写成“中国开源模型占 62%”，等于把美及其它开放的 5.31% 也算到了中国模型头上。其二，这个历史序列本身被修订过。Vercel 在 10 月指数里明确写过，open-weight 分类跟随当前更宽的模型目录标签（a broader definition than in earlier reports）：同一批月份在 10 月报和年报里的份额对不上——6 月从 34.4% 修订为 39.17%，9 月从 71.5% 修订为 75.51%。开放权重份额不是实验室里的物理常数，目录标签怎么贴、后来新增哪些模型，都会改写过去。

再看团队广度这把尺子。11 月只有约四分之一的团队用过开放权重模型；在这部分团队里，又只有超过五分之二把至少一半 token 发给开放权重。把原文那张分档表完整读出来，分层比总量更清楚：

- 月 token 不足 1000 万的团队，开放权重只占 9.3% token 和 2.0% 支出，只有 7.9% 的这类团队把至少四分之一流量放在开放权重上。
- 月 token 超过 10B（100 亿）的超大团队，开放权重占 63.7% token 和 33.6% 支出；把至少四分之一流量放在开放权重的团队比例为 36.8%。

也就是说，“62% 的 token”主要由少数超大团队的超大上下文负载贡献，远不是所有团队都已经迁移到了开放模型。LLM Gateway 的年报提供了另一个参照，不过客户口径与 Vercel 不同：它在 12 月 28 日更新的 [2026 使用年报](https://llmgateway.io/blog/state-of-ai-usage-2026)里给出了 12 月 1–27 日的数据，开放权重占 68% 的可分类 token，却只对应 21% 的可分类请求。原文据此推算，平均每个开放权重请求携带的 token 约为专有请求的 8 倍。token 份额高，一大块来自单次请求的上下文长度，而不是调用次数或客户数。

这张表把四把尺子的区别收在一起，后面几节反复会用到：

| 尺子 | 年报里对应的口径 | 它回答不了什么 |
| --- | --- | --- |
| token 量 | 含缓存输入的输入/输出/推理 token | 实际调用几次、多少团队在用、实付多少钱 |
| 牌价估算支出 | 按服务供应商公开标价折算，含 BYOK | 厂商实际到手收入、折扣后实付账单 |
| 请求次数 | 一次模型调用记一次（剔除评估模型需看具体章节） | 单次请求耗多少上下文、创造多少价值 |
| 团队广度 | 当月有付费请求的团队占比 | 每个团队把多少核心负载押了上去 |

顺带说一句我自己做的一个粗算。原表给了每档的开放权重 token 份额和支出份额，如果把各档当成整体，用 `((1-S_open)/(1-T_open)) / (S_open/T_open)` 推一个“闭源每 token 均价相当于开放多少”的比值，在 10M–100M、100M–1B、1B–10B 三档分别约为 6.4 倍、6.3 倍、7.4 倍，在 `<10M` 档约为 5.0 倍，在 `>10B` 档约为 3.5 倍。这听起来比正文写的“中位团队闭源每 token 成本约为开放权重的 3 倍”大不少。两者不必矛盾：按档位加总份额推出来的比值不是中位团队个体比值的均值，大团队更集中的模型搭配、第三方托管和缓存结构都会把汇总比值往高推。这个粗算说明的恰恰是：在牌价口径下，不同团队的“开放/闭源价差”并不是一个统一的倍数，照搬一个平均倍数做预算测算很容易失真。

## 权重是开放的，收钱的生意正在分层

年报里另一个被广泛引用的说法是“中国模型跑在美式基础设施上”：从 2025 年 12 月到今年 9 月，中国实验室贡献的模型占了开放权重 token 的约九成；但到 11 月，这些中国开放权重模型每 1 美元支出中，有 96 美分流向总部设在美国的推理托管商，承载超过五分之四的 token。而在去年 12 月，美国总部托管商服务的 token 份额还不到十分之一。图注还补了一个时间差：美国托管商在 7 月就先拿下了支出份额多数，比它们在 token 量上过半早了三个月。

![Vercel 官方原图：中国开放权重月度支出按承接托管方分配的华夫图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-02-chinese-open-hosts.png)

支出份额先过半、token 份额晚三个月过半，说明美国托管商承接的那部分负载平均每 token 更贵（模型组合更高档，或单位上下文收费更高），所以它们按金额算的增长比按 token 数算更快。这一点原文和图注是站得住的。问题出在顺着往下推的两步延伸。

第一步延伸是把 96 美分理解成“全部服务器都在美国”或“钱完全没流回模型研发方”。年报里 Host location 的定义写得很清楚：供应商总部所在地。总部在美国不等于机房在美国，更不自动等于数据合规已经满足。另一方面，The New Stack 在 [96 cents of every dollar 专题报道](https://thenewstack.io/vercel-us-inference-chinese-models/)里向 Vercel 核实了两件事：报告统计的是推理请求支出，推理托管商向中国模型开发者支付的授权费或许可分成并不计入这一口径；美国总部托管商的数量从 1 月的 8 家增加到了 11 月的 23 家。同一篇报道还给出两个重要限定——Vercel 承认无法区分份额增长中多少来自客户主动选美国供应商、多少来自网关的自动路由；中国实验室自有 API 承载的中国开源 token 份额从 9 月的 74.8% 降到了 11 月的 14.9%。

第二步延伸更隐蔽，也更有意思：把“模型实验室份额”和“托管商份额”当成同一笔钱在不同公司之间的互斥切分。年报说 Z.ai 和 Moonshot 的合计支出份额从不到 2% 升到了 25%，这个数字出现在按模型所属实验室归类的支出图表里；而 96 美分出现在按承接推理的托管商归类的图表里。同一笔请求，在“谁研发了这个模型”的账里记在 Moonshot 名下，在“谁提供推理服务并收钱”的账里记在一家美国托管商名下。两个指标衡量的是价值链上两个不同的位置，不构成零和矛盾。中国实验室自建的直连 API 份额被压缩（74.8% 到 14.9%），与美国托管商推理费上涨，是同一件事的两面。

买家为什么愿意多付钱走美国托管商？原文给出的解释是合规控制，而我在核对 Vercel 自己的合规产品和定价文档后，觉得这篇报告把“合规”说得有点像免费附加值，实际它是明码标价的产品分层。

一层是零数据保留（ZDR）。Vercel 在 11 月 23 日发布的 [Audited ZDR 公告](https://vercel.com/blog/introducing-audited-zdr-on-ai-gateway)里承认，光靠合同承诺 ZDR 不够——提示词可能留在调试日志、崩溃转储，或者限流故障切换时落到非 ZDR 端点。所以它推出的机制是由独立安全公司实测供应商源码、配置和线上流量，并公开署名审计报告，空窗期用带唯一不可索引 URL 的金丝雀（canary）请求探测是否有外发抓取。启动合作的托管商正是 Baseten、Modal、Wafer——三家都在承接开放权重推理。但边界也要看清：公告发布时这三家只是“已开始审计”，具体审计机构名称未披露；公告自己也写了 canary 的局限，无法发现写入磁盘但从未被读取的数据。到 12 月 8 日原定交报告的节点后，各家审计报告是否已按期公开，我没有查到可核实的公开确认。

另一层是区域推理（regional inference）。按 Vercel [区域推理文档](https://vercel.com/docs/ai-gateway/security-and-compliance/regional-inference)（12 月 16 日更新），锁定 `us`/`eu`/`au`/`jp` 区域后，若供应商无法满足该区域要求，请求直接报 HTTP 400 失败而绝不跨区重试。成本并不为零：单次请求 pin 区域网关本身不加价，但供应商区域定价可能更高（透传加价，例如 EU 加 10%）；团队级 pin 收每千次请求 0.10 美元的附加费；使用区域内端点接收和解密的 regional hosting 另收推理费用的 5%。还有两条容易漏掉的限制：AI Gateway 自带的网页搜索工具（Perplexity、Exa、Parallel）不受区域 pin 约束，查询内容仍可能离开区域；文档明确写了区域设置本身不等于满足 GDPR 合规。

Vercel CEO Guillermo Rauch 在年报发布八天后的 [Technically Speaking 访谈](https://technically.dev/podcast/why-ai-agents-break)（12 月 17 日播出，以下引文均核自官方公开逐字稿）里，把这件事说得更直白。他把 Gateway 的定位概括为优先提供可靠的推理、ZDR 与美欧本地推理，然后直接说：“There are cheaper ways of getting tokens…”，客户把数据当知识产权和护城河保护，而“there's certain games that we're deciding not to play”（有些游戏我们决定不玩）——那些补贴价、免费层换数据的低价游戏，Gateway 选择不参与。这句话很重要：96 美分里有客户真实合规意愿的部分，但也有一部分是 Gateway 自身的商业定位筛出来的客户结构，并不是全行业的自然分布。同一期访谈里他还举了个运维侧的例子：前一天看 Claude 推理供应商数据，有一家当天 uptime 大约只有 70%（他口头查看到的估计值），所以 Gateway 把 Claude 请求分散到四个不同供应商；多数模型供应商很难给出稳定延迟保证，首 token 延迟波动大，Gateway 会动态降低表现差的 GPU 供应商优先级。这也是“托管商为什么能卖出溢价”的工程底牌：企业买的不只是显卡，还有多供应商容灾和路由治理。

开放权重这边还有两个常被误读的事实，分别关乎时间窗口和许可证。

先看 Amazon Ergo。年报把 Ergo 放在“2027 年观察点”的第一条里，写它 12 月 1 日发布，首周成了第七广泛采用的开放权重模型（图注精确到窗口：12 月 1–7 日，覆盖 9% 使用开放权重的团队，排在它前面的六款全是 DeepSeek 和 GLM 系列的中国模型）。这里的时间线是：年报统计窗口在 11 月 30 日就截止了，Ergo 是窗口结束后的第二天发布的。所以 Ergo 的首周成绩是一个窗口外的补充观察，它不可能解释报告里“美国开放权重份额从 9 月不足 1% 涨到 11 月约 9%”的那段年内增长。中国实验室每季度发布的开放权重模型数量仍是美国的 3–6 倍，9% 的反弹能否站住，还得看后续几个月的持续负载。

看 Ergo 本身反而更能证明原文的另一个判断——芯片和云厂商有动力资助开放模型，因为模型采用会拉动自家算力需求。按 [Amazon Ergo 官方模型卡](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0.html)，它是 Amazon Frontier Model Research 做的 MoE 模型，总参 1.1T、每 token 激活 55B、1M 上下文，但只支持纯文本输入输出（官方明确写明不能读图片或图表）；Bedrock 全球推理标价为每百万输入 1.00 美元、输出 3.00 美元，跑在 AWS 自研 Trainium3 上标称 400+ token/s。芯片与云厂商下场做开放权重，商业逻辑很直接：给自己的硬件栈和云算力找高吞吐负载。而且按 Amazon 自己的对标表，Ergo 在 DeepSWE（74.2 对 77.9）和 Terminal-Bench 4.0（46.2 对 63.3）上仍落后于中国的 Kimi K3.1 Pro，“美产第一”不等于“开放权重第一”。

再看许可证。“开放权重”（open weight）只表示权重公开可下载，不等于可以无条件拿去开公有云模型服务赚钱。Kimi K3 和 Amazon Ergo 不约而同地在各自许可证里划了一条相同的线：经营 MaaS（模型即服务）业务且任意连续 12 个月营收超过 2000 万美元（$20M），商业使用前必须与模型方另签协议（依据：[Kimi K3 LICENSE](https://raw.githubusercontent.com/MoonshotAI/Kimi-K3/main/LICENSE) 与 [Amazon Ergo LICENSE](https://huggingface.co/Amazon-FMR/Ergo/raw/main/LICENSE.md)；Kimi K3 另有面向超大规模消费产品的品牌标注条款——月活用户超 1 亿或月营收超 2000 万美元需显著展示 Kimi K3 字样，内部使用和官方/认证伙伴渠道有豁免）。这条款直接改变了托管生意的权利边界：权重公开是在邀请开发者和内部团队使用，同时在向大型托管转售商保留收费谈判权。

那模型研发方自己赚到钱了吗？至少从公开财务数据看，收入涨得猛，但远没到躺赚的程度。月之暗面的旗舰 Kimi K3（7 月 16 日发布，总参 2.8T、激活 104B）国际 API 每百万输入 3.00 美元（缓存命中 0.30 美元）、输出 15.00 美元——这个输出价高于 Sonnet 5 的 10 美元，跟 Sonnet 4.6 的 15 美元持平。Z.ai 和 Moonshot 合计 25% 的支出份额里，既有便宜走量模型，也有定价不低的旗舰模型贡献。智谱（Z.AI，港股 2513）的 [2026 年上半年中报（港交所 PDF）](https://www.hkexnews.hk/listedco/listconews/sehk/2026/0831/2026083101539.pdf)则给出了更硬的账本：上半年收入 9.539 亿元人民币（同比 +399.7%），其中开放平台及 API 收入 8.252 亿元（同比 +2735.7%，占比 86.5%），但 API 毛利率只有 24.6%，期内亏损 20.72 亿元（中期未经审计数据）。再叠加路透报道过的地缘政策不确定性（例如美方官员曾放风考虑贸易限制，相关指控遭企业否认，托管分成谈判也未落定，见[人民网转载报道](https://english.people.com.cn/n3/2026/0901/c90000-20494495.html)），“买家要权重但偏好美国托管商供货”就不只是技术合规问题，也是供应链风险对冲。托管商赚推理毛利；模型方在赚授权与生态议价权的同时，仍承担高额的研发和算力成本，比“谁通吃谁”更接近真实的产业结构。

## 单价、缓存和 tokenizer：模型更便宜，为什么账单不一定降

年报里对预算决策最直接有用的一组数据，是“同一批付费团队”从去年 12 月到今年 11 月的变化。月 token 超 10 亿的大团队，中位请求量增加了约 40%，花费大致持平；月 token 不足 1000 万的小团队，中位请求量涨到 6 倍，花费涨到 5 倍。两个群体都在用更多的 AI，大团队却基本把边际成本压住了。

原文给出的解释本身非常克制，而且我认为这是整篇最值得划重点的一句话：“Portfolio breadth provided alternatives, but it was reallocating production workloads that got high-consumption teams more tokens without higher spend.”——候选模型变多只是给了你替代选项，真正让大团队“加量不加价”的是把生产负载重新分配到了便宜模型上。

两组数字把这个差距摆得很清楚。大团队中位使用 21 个不同模型（横跨 6 个实验室），所选模型平均标价约为每百万输出 token 4.36 美元，其中 45.4% 走第三方托管（最低用量档只有 5.6%）；小团队中位只用 2 个模型（集中在 1 个实验室），平均标价 8.57 美元，接近大团队的两倍。支出最高的 1% 团队，中位使用模型数到了 24 个。

![Vercel 官方宽屏原图：按团队月 token 规模划分的模型组合、托管占比与平均标价](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-03-team-portfolio-price.png)

但“会挑很多模型”和“能安全切过去”之间隔着一套评测与工程能力。大团队付得起这套固定成本：先把任务跑在旧模型上攒下验收基线，新模型出来后用小流量灰度验证，再把稳定负载切过去。小团队如果把精力花在追每一款新模型上，很可能只是不断付学习和集成的学费。所以真正的规模优势不是“知道更多模型名字”，而是有一套低成本的评测与切换流水线。

同时，牌价表上的“单价下降”离实际成本下降之间，至少隔着三层容易被忽略的换算系数。

第一层是 tokenizer 变更。原文举的例子很典型：Sonnet 5 每百万输出 10 美元，比 Sonnet 4.6 的 15 美元低了约三分之一（约 33%）。但我核对 Anthropic 官方定价页与模型文档时发现两个附加事实：一是官方注明 Sonnet 5 的新 tokenizer 对同样文本会产生约 1.0–1.35 倍的 token——输出单价便宜了 33%，但同样文本的 token 数最多可能变成 1.35 倍，按文本实际算出的节省就会明显缩水；二是 Sonnet 5 的 2 美元输入、10 美元输出本来只是推介价，原计划 9 月 1 日涨到每百万输入 3 美元、输出 15 美元，后来官方在 8 月 10 日的 changelog 里宣布输入 2 美元、输出 10 美元的价格永久转为正式标准价。也就是说，“模型标价”不仅随技术迭代变化，还随厂商的价格政策调整，挂牌价从来不是一条只降不升的直线。

第二层是分时和缓存费率。原文举的 DeepSeek V4.1 Flash 输出价 1.20 美元，我查了 [DeepSeek 官方价格页](https://api-docs.deepseek.com/quick_start/pricing)：它是 9 月 10 日发布的（时间点正好卡在开放权重份额 9 月冲顶之前），1.20 美元是工作日特定时段的高峰输出价，低谷时段（含周末和节假日）输出价是 0.60 美元；缓存命中输入更是低至每百万 0.003（低谷）到 0.006 美元（高峰）。拿高峰输出牌价去估一个 86% 输入走缓存的 agent 负载，算出来的成本结构跟真实调用差得很远。关于缓存费率、缓存写入溢价、前缀稳定性和 harness 切分方式怎样放大账单，我在本站 [《模型定了单价，账单怎么涨还看 harness》](https://ntlx.github.io/articles/openrouter-agent-cost-cache-tier)里对照 OpenRouter 数据逐项拆过；那篇是从会话成本角度拆机制，Vercel 这篇则从宏观份额角度提醒我们：把牌价支出当实付账单，会系统性误判模型的贵贱。

第三层是运行轮数与失败重试本身。模型单价低，不代表完成一件事走的轮数少。这一点在 OpenRouter 另一份 DeepSeek 与 Claude 的对比里表现得很直接：同样拿到满分的两次运行，轮数和未缓存输入量不同，成本可以差出好几倍，具体推导见我写的 [《DeepSeek 对 Claude 的横评：全员满分的实验，和没被测到的生产条件》](https://ntlx.github.io/articles/deepseek-vs-claude-beyond-passing-tests)。Vercel 年报的平均标价（4.36 对 8.57 美元）统计的是模型目录价格，同样没有计入“不同模型完成同一任务需要多少轮、失败几次”的方差。

还有一个新鲜度提醒：这篇年报统计截止于 11 月 30 日，而到 12 月 30 日我查 Anthropic 官方模型列表时，报告里作为正反例出现的 Sonnet 5 和 Sonnet 4.6 已经双双被标为 Active (legacy)——官方在 12 月 22 日已经发了新的 Sonnet 5.6，价格同为输入 2 美元、输出 10 美元。也就是说，11 月还是统计窗口主角的型号，在窗口截止后不到一个月的新一轮发布里就退成了历史型号。

## 89% 的 Agent 和三成请求的 Jev：测量方法怎样制造宏大数字

另一个抓眼球的大数字是“agent 驱动近九成支出”。这个数字有相当大的水分吗？倒不必说是造假，它的两个口径都公开写明了，只是大多数人引用时只拿了那个更大的。

严格口径叫 identified agents，只统计客户端自己声明是 agent 的请求——主要是 fx、Pi、Codex、Claude Code 这类编程外壳，以及用 AI SDK 或 eve 搭建的产品型 agent。11 月它们占约八分之一请求和 30% 支出。Vercel 自己也说这只是一个下限（the floor）。宽松口径叫 agent-shaped，因为大多数请求通过开发者库发出、不表明身份，Vercel 就按行为形状估算：长输入、上下文复用、频繁模型调用、短输出。这一类在 11 月占到约三分之二请求和 89% 支出。

![Vercel 官方原图：Agent-shaped 与 Identified agents 支出份额两条曲线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-04-agent-spend-definitions.png)

30% 和 89% 说的是两种不同定义，不是同一个测量误差范围内的上下限。更值得注意的是图注里一句正文没展开的话：“Agent figures exclude the three largest teams.” 也就是说，连 89% 都是剔除最大三家团队之后算出来的；为什么要剔除、这三家团队的流量形状如何，正文没有解释。而 agent-shaped 的四个特征只给了文字描述，没有公开阈值、分类器权重或混淆矩阵。从工程上看，一次多轮 RAG 问答、一次大文档摘要、一次批量代码审查，也完全满足“输入很长、前缀反复命中缓存、调用频繁、输出不长”这四个特征。把它们算进 agent-shaped 有其合理性（都反映了上下文密集型调用），但要据此推断“自主规划与工具循环的 agent 贡献了 89% 预算”，证据链就拉长了一大截。

横向对比另外两个平台的年报，更能看清“方向可信、具体百分比高度依赖定义”。不同网关客户群不同，绝对值不能直接当行业均值互相替换，放进同一张表对比反而最能说明问题：

| 平台与来源 | agent 流量的测量口径 | 11 月窗口附近的核心份额 |
| --- | --- | --- |
| Vercel AI Gateway（年报） | 自报身份 identified vs 行为形状 agent-shaped | 30% 支出（约 1/8 请求）vs 89% 支出（约 2/3 请求） |
| OpenRouter（[State of AI 2026](https://openrouter.ai/state-of-ai/2026)） | 按 API key 行为分类识别 agent | 79% token、54% 支出、21% 请求 |
| LLM Gateway（[2026 使用年报](https://llmgateway.io/blog/state-of-ai-usage-2026)） | 只把客户端自报为 coding agent 的算入 | 7% 请求、59% token |

三家都指向同一个结构性事实——agent 或编码循环在消耗海量上下文，并在支出金额上占很大比重；但只要测量方法从“自报身份”换成“行为形状”，份额就会成倍变化。引用 89% 的时候，老老实实带上“Vercel 按行为形状估算、剔除最大三家团队”的定语，比把它当成精确行业普查诚实得多。

不过，agent 的单位经济特征确实跟人类对话拉开了本质差距，这部分有具体图表支撑，我认为比 89% 这个数更有解释力。

Vercel 的对比图显示：在典型配置下，agent 每活跃小时发起的调用次数是聊天应用的 4.2 倍，单次输入长度是 3.5 倍，但每次输出反而只有聊天应用的 0.4 倍，折算下来每活跃小时支出是聊天的 3.3 倍。最关键的是缓存结构：典型 agent 会话中 86% 的输入是缓存上下文（cached context），聊天应用只有 12%。agent 的经济模型是“长前缀反复回读 + 高频工具往返 + 少量增量决策”——谁的前缀稳定、缓存命中率高、缓存读取便宜，谁的上下文循环成本就压得住。

![Vercel 官方宽屏原图：Agent 与聊天应用每活跃小时调用、输入、输出与支出倍数对比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-05-agent-vs-chat-economics.png)

更有意思的是，连这么会“自我循环”的 agent，作息仍然围着人类转。11 月 agent 周末日均请求量比工作日少约三分之一；按美国太平洋时间计，流量峰值出现在周四上午（约为平均小时的 1.6 倍），而聊天应用峰值在周六下午（2.7 倍，注意两个面板各自按自己的均值归一化）。原文的解释我完全赞同：“Agents don't need weekends, but the people who give them tasks and review the results still do.” 机器不需要周末，但派活的人和验收结果的人需要。

这一点在 Magicare AI CTO Adam Moisa 的原话里能找到具体的比例感。他在引言里给出的数字是：公司从 7 月合并 43 个 PR 涨到 11 月合并超过 2000 个 PR（覆盖 19 个应用、增长近 47 倍），随后补充：其中由他们基于 eve 自研的工程 agent Gus 直接完成的合并是 150 次，而且 Gus 的工作方式是自动领 bug 报告、开 PR，然后发出审批卡片让人来点。43 到 2000 多听着像机器接管了研发，拆开看，150 次由 Gus 合并，绝大多数合并仍然离不开人或其它流程；人类点审批卡片的速度，就是这条流水线的节拍器。

Rauch 在那场 12 月 17 日的访谈里也给了对应的工程注脚，解释了为什么“单 token 便宜”救不了“完成任务贵”。他提到，一个跑了 10 小时的 agent 会话如果在第 11 个小时（临门一脚时）失败，重试成本极高，所以底层需要持久日志（durable journal）从检查点恢复，而不是从头重跑；同时平台监测到 DeepSeek 模型调用量增长很快，但在工具调用方式上存在一些特定失败模式，需要平台侧去适配和修复。把这两点跟年报 2027 观察点的第三条放在一起读就顺了：未来决定多少工作能被经济地自动化，不是模型输出每百万 token 降到几美分，而是“正确完成同一件任务的总成本”——里面装着重试、多 agent 协调和人工复核。

年报里还有一个比 89% 更容易误导外行的新数字，藏在“新模型形态”那一节：“Evaluation models（评估模型）”从 8 月的 0 请求涨到 11 月约占平台请求的三成（图表精确值合计 31.88%）。很多人第一反应是“模型自我评测已经占掉三分之一算力了”。把图表数据、模型价格和 Vercel 最新文档对起来看，故事完全不是这样。

先看出身。这个品类的主力是一款叫 Jev 的模型（TypeSafe AI 出品），9 月 15 日才以 early access 形式发布，9 月 16 日刚上线 Vercel AI Gateway——8 月请求为 0 不是因为它当时没人要，而是这个产品当时根本还不存在。上线后它爬坡极快：11 月单 Jev 一款就占了全部 Gateway 请求的 29.82%（其它评估模型只有 2.06%，Jev 占所有评估请求的 93.54%）。而且图表 12 是把 Jev、其它评估模型和“其余所有模型”放在一起画成满格堆叠条形的——但前面说过，年报主章节的语言模型份额统计明确把评估模型排除了。换句话说，同一个平台在不同章节用了不同的请求分母。

再看它卖的是什么、卖多少钱。按 Vercel 12 月 4 日更新的 [官方文档](https://vercel.com/docs/ai-gateway/modalities/evaluation)，这类模型已经改名为 decision models（决策模型），evaluation models 成了旧称。它不写文章也不写代码，而是输入一段共享状态（state）和一组类型化问题——布尔判断、选项或打分——直接输出选项、分数和概率分布，给路由、护栏、重试/停止决策或下一步工具选择用。它的标准价格是每百万输入 token 0.042 美元，输出完全免费（0 美元），因为它的输出根本不含生成文本。

一旦理解这个定价和输出结构，31.88% 的请求份额就不再神秘了：把 Jev 塞进应用的每一次分支判断里，每次发极短输入、拿回一个概率分布，调用次数自然会快速膨胀；但这类请求几乎不产生输出 token，单次成本又极低，**请求次数份额高，不等于算力消耗大，也不等于花掉的钱多**。TypeSafe 官方 [Jev 定价说明](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost)和 [发布博客](https://typesafe.ai/blog/introducing-system-one-models-and-jev)把输出免费写得很清楚（官方自报的速度与成本倍数虽高，但官方也注明测试工作流由自家团队构建、存在乐观上界假设）。至于实际判断准不准，第三方小样本测试给了个冷水参照：虎嗅/硅星人用 50 道中文客服判断题实测，Jev 准确率约 64%–65.2%，平均响应 0.73–0.75 秒，50 道题成本约 0.002 美元（[虎嗅实测文章](https://www.huxiu.com/article/4892583.html)）。50 道题的样本量很小，不能当成普遍准确率定论；但它提醒了一个朴素道理：schema 保证返回类型不报错，跟答案判得对，是两码事。而评估这类判别式模型能不能进生产，同样得回到企业自己的任务集上测。

## 模型按月折旧，验收账本留下来

如果把年报里几条看似分散的线索合在一起，我认为它真正画出的是一个“模型寿命极短、模型忠诚度极低”的市场。

先看供给侧的淘汰速度。全年共有 421 个新模型在 AI Gateway 上线投入生产；约四分之三的既有模型在同系列继任者发布后的一个月内，支出份额至少掉一半。到 11 月，65% 的请求流向发布不到三个月的模型，而上年 12 月这个比例只有约四分之一。需求侧同样不留情面：在截至 11 月仍活跃的最老一批团队里，只有约二十分之一（4.9%）还把第一个使用的模型当主力，64.2% 已经把主力模型换到了另一家实验室（另外 30.9% 留在原实验室但换了型号）。当然，这统计的是“活到 11 月还在用的老团队”，本身带存活者偏差；但即便只看活下来的这批人，首模型留存率也只剩 4.9%。

![Vercel 官方原图：入驻时长不同的团队中首个模型留存与同室/换室比例](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-vercel-production-ai-2026-img-06-first-model-retention.png)

Google 在 11 月的表现，是把“新团队首选份额”和“整体份额”混为一谈的最佳教材。原文写 Google 在 11 月拿到 31% 新付费团队的首选，为全年最高，措辞是“seeming to follow the release of Gemini 4”（似乎是跟随 Gemini 4 的发布而来——原文刻意用了推测语气）。Vercel 据此把“The case for Google”列为 2027 观察点，看好 Google 同时掌握算力（TPU）、信息入口（Search 等）和工具生态（Workspace 等）。这个长期判断有合理成分，Google 在 Q3 财报信里自报的生态数字也确实强：Gemini App 用户达 10 亿，第一方模型 API 处理近 320 亿 token/分钟（环比 +40%），Google Cloud 收入同比增长 103%，Ironwood TPU 已经 GA（数字见 [Alphabet Q3 2026 财报 CEO 信](https://blog.google/company-news/inside-google/message-ceo/alphabet-earnings-q3-2026/)）。

但落到 2026 年这份年报里，Google 模型本身的份额并不是上升故事：它在 Gateway 的整体支出份额从 14% 降到了 8%（虽然绝对支出额增长了 7.5 倍）；新团队首选 31% 也建立在剔除 11 月下旬一周异常激增新团队之后的口径上。更关键的是 Google 内部也在上演“两个市场”：按官方图表注释，Gemini 4 家族贡献了 Google 11 月支出的约三分之一，而 Flash 和 Flash Lite 两个便宜系列仍处理着 Google 约七成的 token。最强的新旗舰负责吸引新客户、承接难任务，真正走量的还是轻量系列。

再看 Gemini 4 家族自己的发布节奏，更能体会“模型按月折旧”是什么意思。Gemini 4 不是 11 月某一天发布的单一模型，而是一串密集上市的型号：Argon 在 10 月 13 日正式 GA，Carbon 11 月 10 日 GA，Hydrogen 11 月 12 日推出，Neon 11 月 18 日推出。Argon 的推介输出价是每百万 10 美元，11 月 30 日推介期结束后标准输出价恢复 20 美元——结果 12 月 1 日官方 changelog 就宣布 Argon 弃用，12 月 15 日起在 AI Studio 里不可选并自动路由到 Carbon（见 [Gemini API changelog](https://ai.google.dev/gemini-api/docs/changelog)）。从 GA 到宣布弃用，前后大约两个月。拿“押中某个特定版本号”当年度战略，窗口期就是这么短。

但这不等于说所有模型都是快消品。年报里有一组很容易被标题党忽略的长寿数据：有五款模型在至少半年时间里守住了全平台每美元支出中至少 1 美分的份额——Haiku 4.5、Sonnet 4.6、Opus 4.6、Gemini 3 Flash 和 Gemini 3.1 Pro Preview。其中 Haiku 4.5 在 52 周里有 48 周支出占比超过 1%，Sonnet 4.6 在统计到的 41 周里周周达标（41/41 周）；新一代型号里 Sonnet 5 在观察到的 22 周中有 21 周达标，开放权重这边的 Kimi K3 在 20 周里有 19 周达标（Haiku 4.5 官方价格每百万输入 1 美元、输出 5 美元，Opus 4.6 为输入 5 美元、输出 25 美元，定位差异很清晰）。

为什么有的型号一个月就腰斩，有的能稳坐近一年？原文给了一个很准确的工程概念：workload-model fit（负载与模型的匹配）。对于最难的探索性问题，团队愿意为最新、最强的推理能力付钱，所以追着每次前沿升级换；对于已经跑顺的生产负载（尤其是规则清晰的常规任务），一旦找到一款稳定达标的模型，换模型就有真金白银的切换成本——你得重新验证质量、重调提示词、检查工具调用兼容性。新模型必须在质量、成本或速度上给出足够大的净收益，才付得起这笔切换费。Haiku 4.5 的 48/52 周和 Kimi K3 的 19/20 周说明，开放权重模型只要真找到了自己的生产坑位，同样能拿到不输给闭源旗舰的留存寿命。

这就回到了年报 2027 年第五条观察点，也是我认为全篇对读者最有长期价值的一段：Vercel 写，支出前 1% 的团队中位使用 24 个模型，而几乎所有公司都能买到跟竞争对手相同的大多数模型，“通用智能正在快速商品化”。它给出的判断是，企业持久的优势会越来越来自跨模型保存下来的知识、评测集和工作历史。Mercor 工程 VP Arty Vohmincevs 在引言里说得直接：“every company will need to build its own evals for its use cases”——每家公司的“好”标准得由自己定，用来决定部署哪组模型组合。

这个判断跟我自己过去一年在本站记录的多条线索是汇合的。之前读 Fireworks 的开放模型真实工作评测时，我专门写过一篇 [《开放模型追上了多少真实工作，取决于怎么算一次成功》](https://ntlx.github.io/articles/sii-open-models-real-work-eval)：榜单分数、每 token 标价和真实交付成功之间隔着工具配置、验收口径和人工复核成本。Vercel 这份年报从流量侧看到了同一枚硬币的另一面——当你使用的模型库每月都在换掉一批型号时，你能持续带走并复用的核心资产，是那套能告诉你“这个新模型在我的活上到底能不能替旧模型”的私有评测和失败记录。Rauch 在访谈里强调的一个判断也是这个意思：数据就是智能、就是知识产权、就是你的护城河（“data is intelligence… intellectual property… your moat”）。模型权重可以下载，别人家的模型份额可以引用，你仓库里积累的验收用例和失败账单不会随别家的发布会贬值。

落实到具体工作上，如果团队正在管理模型网关、预算或者模型选型，我认为从这份年报能直接拿走三条可执行的核对动作，比争论“开放权重会不会取代闭源”有用得多：

1. **改内部用量看板的指标名，把口径写进表头。** 把 token 量拆成非缓存输入、缓存命中输入和输出/推理 token 分别展示；凡是按公开牌价折算出来的金额，字段名就写“牌价估算金额”而不是“账单”，内部再叠加一层基于缓存命中率和时段价格的实付折算。单看 token 份额去判断“哪个模型成了生产主力”，很容易被缓存上下文放大的数字带偏。
2. **在路由配置里把“模型作者”和“服务托管商”拆成两个独立维度做审计。** 接一款中国开放权重模型时，分别核查：模型许可证有没有 MaaS 营收或用户量附加条款、实际承接请求的托管商是谁、网关当前路由规则是手动指定还是自动负载分配、数据是否做了区域 pin 和 ZDR（用了哪个档位的 ZDR，审计报告是否已公开）、链路里调用的搜索等工具是否也在区域约束内。Vercel 自己都分不清增长里主动选择和自动路由的比例，企业更不能让自己的网关默认设置替业务做了合规决定。
3. **把追新模型的预算，挪一部分去养自己的验收集和检查点恢复机制。** 421 款新模型每年上线、七成多老型号一个月份额腰斩的环境里，追逐每次发布会既费钱也攒不下复利。真正划算的投入是维护一个覆盖核心业务路径的私有评测集（包含历史失败案例和人工返工记录），让每次新模型或更便宜模型上线时，能用自动化测试快速量出它在自家任务上的“正确完成成本”——如果切过去省的钱盖不住评测和返工成本，就留在那个已经跑了 48 周的成熟型号上。

开放权重确实赢得了上下文吞吐量的多数，前沿实验室也确实还握着非超大团队九成以上的牌价支出。这两件事同时为真，是因为生产 AI 早就不是一个单一的赛场了。看懂报告的第一步是分清它用的是哪把尺子；往后做选型的本事，则是在尺子不断换的时候，自己手里始终有一套可复算的账本。

## 参考资料

- [Vercel 2026 生产 AI 年报原文](https://vercel.com/blog/the-state-of-production-ai-in-2026)（Amelia Charles、Eric Dodds；主写作对象）
- [Vercel AI Gateway 数据方法说明与团队分布](https://vercel.com/ai-gateway/leaderboards/about)（滚动 90 天样本分布与代表性声明）
- [Vercel 公开 Leaderboard 与导出说明](https://vercel.com/docs/ai-gateway/leaderboards)（CC BY 4.0 数据接口口径）
- [Vercel 2026 年 10 月 AI Gateway 指数](https://vercel.com/blog/ai-gateway-production-index-october-2026)（open-weight 目录标签口径修订说明）
- [Vercel Audited Zero Data Retention 公告](https://vercel.com/blog/introducing-audited-zdr-on-ai-gateway)（ZDR 独立审计机制与启动合作方）
- [Vercel AI Gateway 区域推理文档](https://vercel.com/docs/ai-gateway/security-and-compliance/regional-inference)（区域锁定、费率与工具限制）
- [Vercel 决策模型（原评估模型）文档](https://vercel.com/docs/ai-gateway/modalities/evaluation)（evaluation models 更名为 decision models 的说明）
- [Amazon Ergo 官方模型卡](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0.html) 与 [Ergo 许可证原文](https://huggingface.co/Amazon-FMR/Ergo/raw/main/LICENSE.md)
- [Anthropic 官方定价页](https://platform.claude.com/docs/en/about-claude/pricing) 与 [Sonnet 5 发布公告](https://www.anthropic.com/news/claude-sonnet-5)
- [DeepSeek V4.1 Flash 官方定价说明](https://api-docs.deepseek.com/quick_start/pricing)
- [Moonshot Kimi K3 官方博客](https://www.kimi.ai/blog/kimi-k3) 与 [Kimi K3 许可证原文](https://raw.githubusercontent.com/MoonshotAI/Kimi-K3/main/LICENSE)
- [Z.AI 2026 年上半年业绩公告（港交所 PDF）](https://www.hkexnews.hk/listedco/listconews/sehk/2026/0831/2026083101539.pdf)
- [TypeSafe AI 官方发布博客](https://typesafe.ai/blog/introducing-system-one-models-and-jev) 与 [Jev 定价 FAQ](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost)
- [Gemini API 官方更新日志](https://ai.google.dev/gemini-api/docs/changelog) 与 [Alphabet 2026 Q3 财报 CEO 信](https://blog.google/company-news/inside-google/message-ceo/alphabet-earnings-q3-2026/)
- [The New Stack：96 cents of every dollar 专题](https://thenewstack.io/vercel-us-inference-chinese-models/) 与 [The New Stack 中美模型与网关对比评论](https://thenewstack.io/trace-act-chinese-open-weight/)
- [OpenRouter State of AI 2026](https://openrouter.ai/state-of-ai/2026) 与 [LLM Gateway 2026 使用年报](https://llmgateway.io/blog/state-of-ai-usage-2026)
- [Technically Speaking 第 8 期：The AI is smart enough. So why doesn't it work?（含公开逐字稿）](https://technically.dev/podcast/why-ai-agents-break)（嘉宾 Guillermo Rauch）
- [Vercel 官方 X 公告帖（含 30 秒模型支出流图视频）](https://x.com/vercel/status/2130724192014459174)
- [虎嗅/硅星人：Jev 中文客服判断题实测](https://www.huxiu.com/article/4892583.html)
- 站内相关阅读：[《模型定了单价，账单怎么涨还看 harness》](https://ntlx.github.io/articles/openrouter-agent-cost-cache-tier)、[《DeepSeek 对 Claude 的横评：全员满分的实验，和没被测到的生产条件》](https://ntlx.github.io/articles/deepseek-vs-claude-beyond-passing-tests)、[《开放模型追上了多少真实工作，取决于怎么算一次成功》](https://ntlx.github.io/articles/sii-open-models-real-work-eval)
