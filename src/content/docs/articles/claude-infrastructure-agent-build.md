---
$schema: starlight
title: 第一天把依赖要齐：读一份企业 Agent 基础设施清单
description: 读 Anthropic 的基础设施清单，我把注意力从组件列表移到了时间轴：开工第一天并行提出跨团队依赖，快照、网关与可观测才来得及服务评测；网关统一不了业务口径，清单本身也需要随用例折旧。
date: 2027-01-01
category: ai-agents
tags: ["AI Agents", "MCP", "Agent Evaluation", "企业集成"]
primarySourceUrls: ["https://claude.com/resources/articles/dont-let-infrastructure-slow-down-your-agent-build"]
---

Anthropic 的 [Don't let infrastructure slow down your agent build](https://claude.com/resources/articles/dont-let-infrastructure-slow-down-your-agent-build) 附了一张时间轴图，我会先看这张，而不是先看架构图。原文图 1 把同一组依赖画成上下两条线：上一条里，原型数据、安全要求、数据访问、系统权限、运行时依次去找，等第一次评测跑起来，已经贴着发布截止线；下一条里，这些依赖在第一天同时提出，评测得以提前开始并反复迭代。这张图用一个排版说清了作者的立场：按他们的经验，拖住企业 Agent 的很少是 Agent 本身，更多是等待别的团队放行。

作者 Alexander Bricken 的样本不大，但方向一致。他问了 15 名前线部署工程师，14 人表示开工时 Agent 需要的基础设施还没就位；两个具体项目里，一个的数据访问花了约 5 个月，另一个的生产 MCP servers 花了约 2 个月。这两个数字是个案经历，不是平均工期。另一条旁证来自 Anthropic 对公开 API 上 998,481 条随机工具调用的分析：软件工程占接近一半，金融、销售、客服各只有几个百分点。这篇自主性测量报告也注明，分类由 Claude 完成，无法区分生产与评测调用，且按单次 tool call 抽样会让多步工作流占比偏高。即便带着这些口径限制，对比仍有解释力——软件团队本来就备齐了可读的代码、可跑的环境和能判对错的测试，多数业务部门得从零搭出等价物。

![文章核心信息图：第一天并行提出跨团队依赖、快照与评测闭环、网关与业务口径的边界，以及清单的适用条件](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-00-infographic-core-summary.png)

## 把等待排进启动日程

我之前在[《Agent 上线，谁替它签字？》](https://ntlx.github.io/articles/anthropic-fde-agent-signoff)里接过同一篇基础设施文，用来给签字责任链补刻度：谁有权放行、放行前要看什么证据。那篇关心的是责任，这篇更值得单独拿出来讲的是排期。

原文逐项展开六项基础设施：后端访问与容量、测试用例 schema 与数据接入、MCP 网关、Agent 运行时、可观测平台、评测 harness，另外还列了发布 CI/CD 流水线。照清单逐件开工，很容易又走回依次等待的老路。作者给的解法是把它拆成可并行认领的交付物，并在「第一周问什么」里落到九个具体问题：今天能不能在不碰生产的前提下读到真实数据、能否取生产数据；同一用例隔一周重跑，输入是否完全一致；从评测切到生产要不要改 Agent 本身；除了作者，别人能不能启动一次完整评测；有没有获批的部署位置与审过的网络策略；上周失败的用例能否打开 transcript 并说出是哪个版本跑出来的；专家知不知道要写多少用例、按什么格式、什么时候交；安全合规要求有没有落成文字；每个在线系统能承受多少 Agent 流量。

![原文图 1：顺序寻找依赖与第一天并行提出依赖的时间轴对照，右侧橙色虚线为发布截止线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-01-source-dependency-timeline.png)

容量容易留到上线前才查，它和第一条一样属于「第一天要问」的跨团队依赖。原文特别点出容量问题：内部系统多按人工点击的频率限流，人点鼠标没问题，却扛不住多个 Agent 并发调工具；建议先问清每个系统 owner 的连通性与限流、估算峰值负载，再在首次生产运行前做压测。责任划分也写得很直接：构建团队拥有评测 harness 与可观测平台，系统 owner 拥有各自系统前的 MCP server 与容量，安全与数据治理拥有访问和保留规则，业务拥有测试集与专家评审时间。把这张归属表贴到项目启动会上，比先讨论用哪个框架更能决定进度。

## 快照是标准答案，也是泄题口

原文图 2 把单次模型调用、工作流和 Agent 摆在一起，指出了测试对象怎么变：单次调用比输出，工作流按代码路径逐步比，Agent 要在多步之后核对系统最终状态与导致这一状态的步骤。图 4 接着给出业务侧最省力的答案来源——应付账款里每一条已关闭的异常单，都同时存着当时进来的材料和人工给出的处理决定；冻结一份带时间戳的副本，标准答案在 Agent 开工前就存在了，不必让运营团队凭记忆手工重建。

![原文图 2：单次模型调用、工作流与 Agent 的三层对比，Agent 必须提供工具、数据与最终状态校验](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-02-source-call-workflow-agent.png)

但快照同时带来一个容易被低估的工程约束。原文要求把每条用例的处理结果以及在那之后产生的记录藏起来，否则 Agent 会直接从系统字段里抄到答案；一次 FDE 合作里，评测数据含客户 PII，双方约定只在客户网络内处理。这两条合起来意味着快照不是一份导出文件，而是一条带访问控制和字段裁剪的派生数据管道：先要跟专家定下用例 schema（前五条临时凑的 schema 往往得推倒重来），再给业务一个获批的提交通道，让历史数据与手写用例落进同一套集合。

![原文图 4：有快照与无快照的四步对照，冻结历史决策让标准答案在 Agent 开工前就存在](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-03-source-snapshot-ground-truth.png)

起步规模没那么吓人。[评测方法](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)沿用的建议仍是 20 到 50 个来自真实失败的简单任务，并主张 grader 尽量评产出、不评工具调用顺序，以免测试过脆。难的是专家判断怎么出来：让应付账款团队一次性口述全部经验，他们会卡壳；把一张具体异常单和 Agent 的结论递过去，他们会立刻指出「这家供应商的小额溢付通常就是运费附加费」。原文把这句话放在「真实评测跑起来之后」的位置上——专家规则是从失败案例里长出来的，不是评审会前写好的文档。这些案例再经[自动化评测与 hillclimbing](https://claude.dev/blog/automating-eval-design-and-hillclimbing/)里的方法做单变量迭代：那篇的示例把 44 张工单拆成 30 张搜索集与 14 张留出集，最终在留出集上从 78.6% 升至 90.5%，成本约为原来的五分之一，同时明确要求把基础设施噪声与模型表现分开，且不得把失败内容直接贴进提示词。

我在[《Agent Engineering 的真门槛：把失败变成资产》](https://ntlx.github.io/articles/agent-engineering-production-learning-loop)里写过失败入库与回归的价值，这里补上的是它的物理承载：一份能复现、能藏答案、能随业务刷新版本的快照，加上一条命令跑完 trial、打分并把评分结果写回可观测平台的评测 harness。示例里 100 个用例各跑 5 次 trial 已是 500 次运行，靠工程师笔记本串行跑既慢也无法复现。

## 网关统一了路由和凭证，统一不了口径

原文图 5 画的是一条很干净的分流：Agent 运行时发出同名工具调用，MCP 网关按凭证决定这次去冻结快照还是生产系统，评测期间写入只记日志，生产写入需要审批。示例中的发票 Agent 要访问采购、发票、供应商主数据三个 MCP server；直连意味着各自一套凭证、一次安全评审和一份审计日志，换成网关后则是一个认证端点、按环境独立凭证、凭证放在 secrets vault 里由运行时启动时拉取，身份校验、逐工具授权、逐调用日志和路由都在同一处完成，同一套网关还能服务 Claude.ai 等公司内其他 AI 工具。

![原文图 5：Agent 运行时发出同名工具调用，MCP 网关按凭证分流到评测快照与生产系统](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-04-source-gateway-routing.png)

这一层放到更大的接入图景里看，价值会更清楚。[MCP 生产接入](https://claude.com/resources/articles/building-agents-that-reach-production-systems-with-mcp)把没有公共层时的局面称为 M×N 集成问题，并给出两组实测口径：在他们的测试中，tool search 倾向于把工具定义 token 削减 85% 以上，programmatic tool calling 在复杂多步流程里减少约 37% token 使用；[托管运行时](https://www.anthropic.com/engineering/managed-agents)用 vault 加代理让 harness 从不接触凭证，按需 provision 容器使 p50 TTFT 下降约 60%、p95 下降超过 90%。不过工具数量本身不是目标，[工具设计](https://www.anthropic.com/engineering/writing-tools-for-agents)的提醒是更多工具未必带来更好结果，应围绕高影响工作流做少数与评测任务匹配的工具。

这里要划一条边界。网关统一了入口、身份、凭证与路由，却没有统一业务含义，也没有替数据平台执行细粒度授权。我在[《对话式数据产品，先从业务口径开始》](https://ntlx.github.io/articles/sp-global-energy-conversational-data)里核对过：MCP 与 FastMCP 只统一连接与组合，指标口径要由领域专家按数据集组维护，权限仍须在数据平台落实。顺着这篇的示例推演，同一个「小额溢付」在应付账款流程里可能对应运费附加费，换到另一套业务流程就未必适用；网关能把这次调用准确送到正确的系统，却不会自动保证两个系统对同一个字段的理解一致。业务过程变了，冻结副本和用例都得跟着刷新，专家还要定期检查 grader 是否仍按正确方式打分。把「一条受治理的路由」误当成「一套统一的口径」，是照清单搭建时最容易出现的错位。

## 第 7 步要靠版本、留出集和人兜住

原文图 3 用 1 到 7 标出了闭环：已关闭案例进入用例 schema，评测 harness 搭配 Agent 配置在共享运行时启动 trial，工具调用经网关打到快照，transcript 存入可观测平台，专家评审后把新用例和规则修正带回下一轮。图 7 把后半段再推进一层：第二个 Agent 读 transcript，归纳常见失败并转成评测，再去改进第一个 Agent。

![原文图 3：生产就绪栈的 1 到 7 步闭环，专家反馈沿橙色箭头回到测试用例，底部标注安全合规要求覆盖每一环](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-05-source-production-stack.png)

![原文图 7：第二个 Agent 读取可观测平台中的 transcript，把常见失败转成评测并反哺第一个 Agent 的自改进闭环](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-06-source-self-improving-loop.png)

闭环能不能转，取决于可观测平台是否真的存得住证据。原文要求每次运行连同产生它的所有版本一起持久保存；一次排障里，Agent 的摘要只说「部分数据不可用」，翻开 trace 才发现取数工具每次调用都因输入 key 需要 trim 而失败，一行代码就修好了。工程师看不了业务对错，专家不读原始 JSON，所以评审页得把用例、Agent 答案、期望答案和完整轨迹放在同一页上（原文图 6 的界面原型就是这个用途）。这页同时受合规约束：transcript 包含 Agent 读过的一切，存哪里、谁能看、留多久要由合规决定，评审页得部署在企业内网，配单点登录与部署审批。

![原文图 6：可观测平台界面原型，左侧 run 得分与用例通过情况，右侧 EXC-20931 的推理轨迹与专家判批并列](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-claude-infrastructure-agent-build-img-07-source-observability-review.png)

自改进循环尤其需要刹车。原文明确要求留出一部分评测不进循环，用来分辨真实改进与过拟合；hillclimbing 那条「不要把失败内容贴进提示词」在此同样适用。我在[《给模型打的补丁，会过期》](https://ntlx.github.io/articles/unhobbling-agent-harnesses)里讨论过，harness 里每条结构都在押注某一代模型的缺口，模型换代后就会变成负担；企业基础设施里也有类似折旧：网关、快照、可观测和评测集能跨模型复用，但挂在具体 prompt 上的规则、以及按旧业务流程冻结的用例，都需要定期重审。发布前的回归评测与阈值门槛，正是给这条循环装上的档位。

## 清单该在什么时候缓一缓

作者自己留了退路：还在验证用例值不值得做时，用 mock 数据尽快拿出可演示的原型；任务是单次无工具调用、只处理静态文档，或追求低风险早期收益时，都不必一开始配齐这套设施。他还记了一次合作，客户上来就要求搭 Agent 平台基础设施，双方最后约定先挑几个真实用例，用它们来决定并验证平台工作。[FDE 交付流程](https://claude.com/resources/articles/how-anthropics-engineers-turn-ideas-into-ai-agents)里那句判断可以并排读：构建本身很少是最长杆，环境配置、系统访问、专家时间、范围界定和签核才是；一个企业或一个业务单元共用一套平台是可行的，每个用例各建一套则不可行。

即使用了 Claude Managed Agents，后端访问、测试案例与专家评审仍归企业自己协调。这条边界和第一张图其实在说同一件事：能外包的是 agent loop 与部分组件（自托管时沙箱仍在企业自己的基础设施上），不能外包的是跨团队排队。把依赖第一天同时提出来，同时用少量真实用例和 mock 原型验证价值，让长的等待与短的验证并行，大概才是这份清单最实用的读法。

## 参考资料

- Alexander Bricken，[Don't let infrastructure slow down your agent build（原文）](https://claude.com/resources/articles/dont-let-infrastructure-slow-down-your-agent-build)
- Anthropic Engineering，[Demystifying evals for AI agents（评测方法）](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- Lance Martin，[Automating eval design and hillclimbing with Claude（自动化评测与 hillclimbing）](https://claude.dev/blog/automating-eval-design-and-hillclimbing/)
- Ken A，[Writing effective tools for agents — with agents（工具设计）](https://www.anthropic.com/engineering/writing-tools-for-agents)
- Anthropic，[Building agents that reach production systems with MCP（MCP 生产接入）](https://claude.com/resources/articles/building-agents-that-reach-production-systems-with-mcp)
- Lance Martin、Gabe Cemaj、Michael Cohen，[Scaling Managed Agents: Decoupling the brain from the hands（托管运行时）](https://www.anthropic.com/engineering/managed-agents)
- Miles McCain 等，[Measuring AI agent autonomy in practice（自主性测量）](https://www.anthropic.com/research/measuring-agent-autonomy)
- Abby Sticha，[How Anthropic's engineers turn ideas into AI agents（FDE 交付流程）](https://claude.com/resources/articles/how-anthropics-engineers-turn-ideas-into-ai-agents)
