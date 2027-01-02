---
$schema: starlight
title: Databricks 的软件工厂：五个部件与三道仍由人签字的闸门
description: Databricks 自报 700+ 个软件工厂上月合并 46,000 个 PR。五个新功能其实是一条重复生产回路的五个部件；最扎实的是工作流对顺序与验证的约束，授权预算、合并、规则修改仍是人的闸门，人的注意力、成本与记忆有效性也还缺账本。
date: 2027-01-02
category: ai-agents
tags: ["AI Agents", "Multi-Agent", "Harness", "Software Factory"]
primarySourceUrls: ["https://www.databricks.com/blog/how-databricks-runs-700-software-factories-omnigent"]
---

Databricks 在 2026 年 12 月 17 日的博客里先划了一组界线：一条提示让任务完成一次；自动化在事件发生或定时触发时把同一任务再做一次；工厂跑的则是整条线：找到活、做完、检查、交给一个人批准，并从之前的反馈里持续改进。按这个定义，工厂和自动化的差别不只在规模，而在重复运行之间能不能把每一步检查住、把经验留下来。

同文给出的数字是：Databricks 在 Omnigent 上建了 700+ 个软件工厂，上月合并 46,000 个 PR；同时发布五个用于搭建自有工厂的新功能：orchestration tools、automations、workflows、Kanban boards 与 cross-harness memory。这些数字由 Databricks 自报，没有给出分母、成本或统计口径；比起这个体量，文章里更耐读的是那张“工厂怎么运行”的图纸：谁触发、谁拆活、谁执行、哪一步必须停下来验证、谁能决定合并、教训留在谁手里。

把五个功能放回这条回路里，它们各自防着一类坏结果；把人的位置单独标出来，会看到三道仍要签字的闸门；而顺着原文的数字往下问，还有三笔账没有算清：人的注意力、推理成本与返工，以及记忆和规则到底有多可靠。

![文章核心信息图：Databricks 软件工厂的五个部件、三道人工闸门与三笔未算清的账](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-00-infographic-core-summary.png)

## 一条回路，五个部件

原文对工厂运行顺序的描述并不复杂。起点是人：工程师设定方向与优先级、授予访问与预算、批准要上线的东西，并跟踪和引导并行的 session；agent 需要决定时会问人。每个任务由一个 orchestrator session 拆成子任务，交给各自拥有 harness 和 sandbox 的 worker；这些 session 可以跑在笔记本、dev box 或 sandbox 上，sandbox 还能用自定义镜像预先装好依赖。工作可由时间表，或 Jira 工单、Slack 消息、PagerDuty 告警等事件触发；步骤被编码成 workflow，让 agent 每次走同样的步骤，不能跳过验证或即兴改计划。执行之前，agent 读取记忆和仓库上下文；执行之后，把学到的东西写回一份跨 harness 传递的记忆。

这五件事正好对应五个新功能：automations 管触发，orchestration tools 管跨 harness 的派工与隔离，workflows 管步骤与验证，Kanban boards 管全局视图，cross-harness memory 管读写与学习。原文有一句话把这些功能的来历说清楚了：meta-harness 的能力——跨 harness 组合多 agent、从 intake 触发、让一致的工作流每次执行同样步骤、在一个视图里管理数百个 session、建立跨 harness 的持续自改进回路——正是构建工厂的核心原料。换句话说，Databricks 把工厂建在 harness 之上的编排层，没有把它塞进某个 agent 内部。官方 FAQ 给 Omnigent 的定义也是“位于 harness 之上的编排层”。

![Databricks 原文架构图：人、触发、编排、工作流、合并闸门与记忆上下文层](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-01-source-factory-architecture.png)

不过，官方对 meta-harness 的说明页补了两条限制：独立的 session 不会自动共享彼此读过的东西；不同 harness 集成在审批处理、fork 历史等能力上仍有差别，统一接口抹不掉这些差别，也不等于提供操作系统级沙箱。能跨 harness 协调，不等于所有能力都被拉平。

## 先看工作形状，再选协作方式

原文没有把“多 agent”当成一种固定设计：它列出 Databricks 内部用过的三种协调模式，各配了一个例子。orchestrator-worker 用来拆解超出单个上下文窗口的工作：orchestrator 持有计划（通常由前沿模型驱动），把任务拆成隔离单元交给拥有干净上下文的 worker，并验证输出；迁移工厂用它把大规模迁移变成数百个小型、可审查的 PR。fan-out 在隔离工作区里用不同模型跑 N 个独立尝试，再用确定性信号打分；性能工程工厂用它让优化候选与基线基准赛跑，只给可复现的收益开 PR。long-lived specialists 用于需要积累状态和一致执行的任务：一个定时的 build-watcher 绑定在单个持久 session 上，跟踪过去的 CI 失败和代码归属，把坏掉的构建直接路由给负责的 agent。

![三种协调模式对照：orchestrator-worker、fan-out、long-lived specialists，按任务形状选择](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-02-infographic-coordination-patterns.png)

支撑这些模式的是 orchestration tools：一个 agent 可以用任意 harness 或模型启动新 session，每个各有自己的 git worktree 或 sandbox，不会互相覆盖改动；它可以把任务同时交给多个 worker，在某个 worker 完成时立即收结果；每个 worker 有成本预算，花超之前会请求你的批准。每个 worker 本身都是一个 Omnigent session，所以可以打开 transcript 引导它；也可以在 prompt 里 @-mention 任何 session，让 agent 去读它的最近历史或发消息。原文的例子是：Claude Code 的 orchestrator 接起一个坏掉的构建，@-mention build-watcher 拉来近期 CI 失败的记录，然后让 Codex 和 Claude Code 各在一个 sandbox 里并行试修，保留通过测试的那个修复，最后由你决定合并什么。

![Omnigent 对话示例：用 @-mention 让 orchestrator 拉起两个 worker 并行试修](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-03-source-orchestrator-mention.png)

这也让我想到站内写过的多 agent 共享消息板（[《消息板省得掉中转，省不掉隔离和验收》](https://ntlx.github.io/articles/agent-swarms-shared-board)）：省掉中转是一件事，隔离和验收是另一件事。Databricks 的三种模式不在通信拓扑上做文章，而是按任务的形状来选——要不要拆开超出窗口的工作、有没有确定性的打分信号、需不需要跨任务积累状态；共同点是每个 worker 有独立的工作区和上下文，结果要过验证。

原文没有报告这套东西的运行成本。Anthropic 在官方文章和文档里写得很直接：在等价任务上，多 agent 系统通常消耗单 agent 方案 3 到 10 倍的 token，并且因为总算力增加，总耗时往往更长；截至 2027-01-02 的官方文档里，Claude Code 的 Agent Teams 是实验性功能且默认关闭，文档还建议先确认更轻的方案够不够用。把两边并排看，Databricks 的三种模式更适合当作按任务形状选型的参考，不能当作“agent 越多越好”的证明。

## 把顺序和验证写进工作流

原文里给出了具体失败经过和改法的，是 workflow 这一节。问题说得很直接：用同样的任务提示 agent，不总能得到同样的结果；它可能跳过一步、调换顺序，或者在验证之前停下。迁移工厂就遇到过这件事：在把流程编码成 workflow 之前，agent 自己决定下一个迁移什么、执行哪些步骤，结果是乱序迁移、跳过验证，worker 互相踩对方正在改的代码。

改法是把迁移保存为 Omnigent workflow：目标要等上游依赖都通过才能迁移，由依赖图决定下一个目标，每个目标在各自的 git worktree 里跑一段小流程。四步依次是：Migrate，由 worker 改写目标；Build and test，只有在构建与测试脚本通过时才结束，失败时 recovery agent 获得固定次数的重试，次数用尽则该步失败；Review，在 worker 处理反馈期间保持打开，PR 被批准时关闭；Merge，由人类工程师批准。每一步都能在 Tasks 标签页和 workflow 图上看到，也可以展开查看输入、agent 做了什么、输出和运行时间，用来排查与改进流程。

![Databricks 原文迁移工作流示意图：依赖图决定下一个目标，每个目标跑四步工作流，合并由人类工程师批准](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-04-source-migration-workflow.png)

![Omnigent 工作流步骤截图：每一步的输入与运行状态可见](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-05-source-workflow-inspection.png)

这是全文对我最有说服力的一节。它没有停在“给 agent 更多提醒”，而是把顺序与验证从提示词里拿出来，写进一条绕不开的流程。站内[《把“软件工厂”拆成七层代码之后》](https://ntlx.github.io/articles/poteto-software-factory-determinism)介绍过 Lauren Tan 的七层清单：把 agent 的判断尽量推进确定性的代码检查，从类型、lint 到测试与求解器。Databricks 做的是流程层的同类动作：规定什么时候跑哪一步、哪一步不过就不能往下走。两者互补，也各有边界：workflow 能保证“验证这一步一定会跑”，但验证本身够不够强，仍取决于构建与测试脚本抓住了什么；把弱测试跑得再准时，也不会变成强验证。

另外两个功能处理重复运行的另一面。automations 让 agent 按时间表或事件启动；运行算力可以选在别处，所以合上笔记本后仍能继续。每次运行可以续一个已有的 session，或起一个隔离 session，事件触发之后有实时的视图，也可以追问。原文的例子是：PR 一打开，automation 分别触发 Codex agent 与 Claude Code agent 做评审，避免只吃一个模型的盲区；两边发现合并成 PR 评论与建议修复，工程师带着这些上下文开始 review，再决定是否合并。Kanban boards 把每个 session 变成一张卡片，卡片按 session 的实际运行状态自动跨列移动；工程师能从看板分诊，在侧栏打开 transcript 引导 agent，也可以直接从看板启动新 session。原文顺带提到，以前团队为了盯多个 agent，会自己 vibe-code 一个看板；没人持续更新，它就会过期。这个细节很真实。

![Databricks 原文 Automations 模板截图：Jira、Slack、GitHub、Linear、PagerDuty、Google Calendar 等触发来源](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-06-source-automations-templates.png)

![Databricks 原文 Kanban 看板截图：每个 session 是一张卡片，按运行状态自动跨列移动](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-02-databricks-700-software-factories-img-07-source-kanban-board.png)

## 跨过 harness 的记忆，才谈得上学习

跨 harness 记忆要解的是一处断裂：一个 harness 拿不到另一个 harness 里发生的事，学习就无法汇总。Claude Code 和 Codex 各自保留自己的记忆，换一个 harness 跑，前一个学到的教训就丢了。原文的表述是 “Omnigent memory belongs to the user, not the harness”：不论在哪个 harness、哪个模型、跑在哪里，每个 session 启动时读同一份记忆，并且可以写回；这份 cross-harness memory 建立在 Agent Bricks memory 之上。

机制上，记忆实时捕获偏好，夜间的 dreaming 任务在后台回放、压缩和重组记忆；写入以不可变历史版本化，团队可以追踪改动，必要时回滚。性能工厂用它跑两个循环：内循环里，agent 在提出改动前先查该服务的过去尝试（跨所有 harness 的 session），避免重试已经失败的思路；外循环里，工厂复盘结果、按主题分组，起草对 prompts、rules 和 policies 的修改，依据包括 benchmark 变化、验证抓到的内容、哪些 PR 被合并或关闭；这些修改经人批准后，下一轮才会采用。

站内那篇[《软件工厂的行李清单》](https://ntlx.github.io/articles/open-software-factory)从 Tessl 的文章里问过：能不能把学到的东西从工厂带走。“记忆属于用户而不属于 harness”是对所有权问题的一个直接回答；配上版本化历史与回滚，至少留下了审计与迁移的接口。但原文给出的“记忆把 pass rate 提高到无状态运行的 3 倍、token 少 31%、速度快 26%”来自内部 benchmark；MemCurrent 的研究博文给出了同组数字，并交代了那个内部记忆基准的底细——最终是 114 个测试用例、29 个用户和 2,233 条历史会话（无记忆 22.3%，MemCurrent 68.4%）。样本不算大，评测也不是独立的，所以这组数字可以作为方向参考，外推要慢。另外，截至 2027-01-02，开源版文档里的 memory 工具默认关闭，要在服务端的特性开关里加入 memory 才会打开，也没有独立的 memory 文档页；“记忆属于用户”目前更接近一个设计原则，开源用户要真正用上还需要自己配置。

## 三道仍由人签字的闸门，三笔没算清的账

把整篇原文合起来看，人的位置比标题给人的印象更靠前，而且可以归成三道闸门。第一道在工作开始前：工程师设定方向与优先级、授予访问与预算；每个 worker 的成本预算在花更多之前也要请求批准。第二道在合并：workflow 的 Merge 步骤明确写着“人类工程师批准”，FAQ 也确认工程师批准工厂交付的东西，agent 缺少权限或需要决定时会问人。第三道在规则修改：外循环起草的对 prompts、rules、policies 的修改，要经人批准，下一轮才采用。即使是 PR 评审的 automation，最后的“是否合并”仍回到工程师手里。把这些放在一起看，Databricks 描述的并不是“关灯工厂”，它把不可逆的决定明确留在人这边。

但人的闸门同时意味着人的注意力，这正是原文没有计量的第一笔账。reliability factory 的“最近十天合并的 650+ 个 PR 里 92% 在没有额外人工迭代的情况下合并”，说的是它们合并没有再经历额外的迭代轮次；workflow 里的 Merge 仍要人类工程师批准，FAQ 也说工程师批准上线的东西。两者并不矛盾，但这个数字很容易被读成“没人管”。审查、批准、分诊这些动作花掉多少时间，原文没有给；当一个月是这个数量级的 PR 时，这不会是一个可以忽略的项。站内[《多 agent 团队的时间账：λ、setup 期与审查容量》](https://ntlx.github.io/articles/anthropic-scaling-agents)从 Anthropic 的报告里也落到相近的位置：多 agent 团队的规模最后会撞在审查容量上。

第二笔是成本。这个月度高产数字没有分母，没有每个合并 PR 的推理成本，也没有被关闭、回退或返工的比例；按 700 家工厂摊，平均每家上月不到 66 个 PR（46,000 ÷ 700），这个平均值背后各厂的大小与活跃程度也未知。Databricks 在一篇关于 AI 账单的访谈里说过，他们用四招把单位成本最多降低 90%，团队产出接近翻倍；产出和成本需要分开记账。Anthropic 对多 agent 的成本提醒同样适用：数倍的 token 与可能更长的总耗时，最后都要摊进每个合并 PR 的成本里。

第三笔是记忆与规则的有效性。内部 benchmark 的样本规模给出了方向，但不足以证明放到别的团队也成立；“准确地根因定位并修复 65% 的告警问题”里的“准确”没有说明如何验证，“自主解决 58% 的升级工单，并把 24 小时解决率从 27% 提高到 70%”没有给时间段与对照基线；外循环要人批准规则修改，也说明工厂的“学习”本身仍然需要治理与审计。

如果读完想照着自己搭，还有一层现状要分清：开源与托管并不等同。开源版在 v0.25.0（2026-12-09）正式提供 Workflows 与 session task lists，事件触发在 v0.22.0（2026-11-13）加入；但截至 2027-01-02，开源版 memory 工具默认关闭，触发模板靠轮询、不接收 webhook，automation 最短间隔 10 分钟、每次运行最多启动 10 个 session、上一次运行最多按六小时计为运行中；Databricks 托管版仍是 Beta，不支持自定义 Python 策略，Databricks Sandbox 主机也不能自带模型 API key。博文里的五个功能，有些已经落地，有些要按文档的实际状态去核对。

## 留在闸门前的是什么

回到开头。把这篇博文当作产品发布来读，那些自报数字可以一眼带过；把它当作一张工厂图纸来读，五个部件的位置比数字更耐用：触发解决工作来了由谁开始，编排解决多个 worker 怎么不互相覆盖，工作流解决同样的步骤与验证能不能每次执行，看板解决几百个 session 里哪一件卡住了，跨 harness 记忆解决上一次学到的东西这一次还在不在。它们要守住的，是重复运行里的过程承诺。

站内前一天那篇读 AMD MOAT 的文章已经拆过“开了多少 PR、合并了多少”这把尺子的刻度（[《Agent 怎么嵌进一条真正的迁移流水线——以及“开了多少 PR”为什么不能当答案》](https://ntlx.github.io/articles/2027-01-01-moat-agent-cuda-hip-migration)）；这篇材料补的是另一面：当 PR 的数量真的由一条工厂线生产出来，值得继续追问的是闸门在产量放大后还守不守得住，以及人的注意力、成本与记忆有效性这三笔账什么时候能被认真记下来。答不出这三笔账，这个产量数字就只是好看，却还没被解释清楚。

---

## 参考资料

- [How Databricks runs 700+ software factories on Omnigent](https://www.databricks.com/blog/how-databricks-runs-700-software-factories-omnigent)（Databricks 博客，2026-12-17，本文原始来源）
- [Introducing Agent Memory on Databricks](https://www.databricks.com/blog/introducing-agent-memory-databricks)（Databricks 博客，2026-10-20）
- [MemCurrent: Designing Persistent Memory for Production Agents](https://www.databricks.com/blog/memcurrent-designing-persistent-memory-production-agents)（Databricks AI Research，2026-10-20）
- [Introducing Omnigent: A Meta-Harness to Combine, Control and Share Your Agents](https://www.databricks.com/blog/introducing-omnigent-meta-harness-combine-control-and-share-your-agents)（Databricks 博客，2026-06-13）
- [The AI bill is coming](https://www.databricks.com/blog/ai-bill-coming)（Databricks 博客，2026-10-22）
- [Omnigent](https://omnigent.ai/) 及其文档：[Automations](https://omnigent.ai/docs/automate/automations)、[Triggers](https://omnigent.ai/docs/automate/triggers)、[Built-in tools](https://omnigent.ai/docs/build/builtin-tools)、[What is a meta-harness?](https://omnigent.ai/answers/meta-harness)、[Releases](https://omnigent.ai/releases)
- [Agent meta-harness (Omnigent) — Databricks 托管文档](https://docs.databricks.com/aws/en/omnigent/)
- [Orchestrate teams of Claude Code sessions](https://code.claude.com/docs/en/agent-teams)（Anthropic 文档，2027-01-02 查阅）
- [Multi-agent systems: When to use them](https://claude.com/resources/articles/building-multi-agent-systems-when-and-how-to-use-them)（Anthropic，2026-01-23）
