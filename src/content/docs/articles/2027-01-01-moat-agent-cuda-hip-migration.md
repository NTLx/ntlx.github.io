---
title: 'Agent 怎么嵌进一条真正的迁移流水线——以及"开了多少 PR"为什么不能当答案'
description: '解读 AMD MOAT 项目公开的五角色 Agent 迁移流水线与六个月运行数据，并结合 LinearB、Purdue 的行业基线，讨论"用 PR 数和合并数衡量 Agent 产出"这一方法论本身的边界。'
category: "ai-agents"
tags: ["AI Agents", "CUDA", "ROCm", "代码迁移", "工程效能"]
date: 2027-01-01
draft: false
---

六个月前，AMD 启动了一个叫 MOAT（Migration Orchestration via Automated Translation）的项目，用 AI coding agent 把开源 CUDA 项目搬到 HIP/ROCm 上。上个月，这个项目的负责人 Jeff Daily 在 AMD 官方博客上把过程和数据都摊开写了出来：587 个候选仓库，179 个被 fork，127 个完成移植，119 个开出了上游 PR，38 个被合并或落地。[1]

这组数字很适合拿来回答两个一直说不清楚的问题。第一，"让 agent 参与大型代码迁移"具体应该怎么设计流程，谁拍板、谁兜底；第二，当我们说"用 PR 和合并数衡量 agent 的产出"时，这句话到底在衡量什么，又漏掉了什么。MOAT 把第一个问题回答得相当具体，第二个问题它其实没有正面回答——但恰恰是它留下的空白，加上另外两组行业数据，能把"合并率"这把尺子的刻度看得更清楚。

## 一条流水线，五个角色，三道闸门

MOAT 的流程由五个角色组成：Intake 负责审查许可证、查重复，给出"值不值得移植"的建议，但没有拍板权；Planner 读构建系统和 CUDA 接口，写出 plan.md；Porter 在 fork 出来的 moat-port 分支里动手实现并构建；Reviewer 审查 diff，可以打回给 Porter；Validator 在真实的 AMD GPU 上跑项目自身的测试，把结果和具体的 commit 绑定。[2]

这个分工模式本身不算新鲜——"规划-执行-审查"式的职责拆解，在行业里已经被反复验证，Planner 不兼任实现、机械化质量关卡加上工程师拥有关键决策的最终否决权，是不少团队的共识做法。[9][10] MOAT 的特别之处在于两点：一是它把"验证"做成了三道必须逐一通过的硬件闸门——wave64（64 线程宽 wavefront，覆盖 GCN 和 CDNA1-4）、wave32（32 线程宽，覆盖 RDNA 系列和 CDNA5/MI450）、Windows 平台，缺一个端口不算完成；二是人工决策的边界写得很细：要不要采纳一个项目、许可证是否过关、要不要搁置、能不能豁免某个验证门禁、以及任何在上游仓库上可见的动作，全部由人决定。agent 可以写 PR 描述并自证，但开 PR 之前必须有人在 AMD 的 fork 里读过、批准过。[3][4]

还有一个细节值得记一笔：wave64 这道闸门被称为"抓到最多 bug 的关卡"，但测试结果只对测试当时的那个具体 commit 有效——代码一旦变更就得重新验证，这意味着"完成"其实是个会随代码变化而失效的动态状态，而不是一次性盖章。[3]

维护者那边也留了退出机制：评论或开一个 opt-out issue 就能让 MOAT 停手，一旦触发，工具层会在三处强制执行——仓库从候选列表移除、不能被重新采纳、不会再收到 PR。每个项目 MOAT 最多发一个上游 PR，不会按计划自动追发后续消息，每条给维护者的回复都是人工的单独决定。[5]

这套治理结构里有一处始终没有展开的地方：五个角色之间具体怎么交接、是否由同一个大模型在不同 prompt 下扮演不同角色、每个角色各自消耗多少 token 和时间，AMD 没有按角色拆分披露——素材里能找到的只是官方给出的一个总量：整个项目累计消耗约 1.11 亿 agent token，并未说明这个总量在五个角色之间是怎么分配的，也没有给出"角色失败率"或"角色返工率"这类更细的数据。换句话说，流程设计的骨架是公开的，但骨架内部怎么运转，仍是黑箱。

## 把"开了多少 PR"拆成两件事

现在看第二个问题。MOAT 六个月的完整漏斗是这样的：587 个候选仓库经过筛查，174 个不是移植目标、84 个已经支持 AMD、32 个已被别人移植、31 个因依赖项尚待 AMD 支持而未追踪，剩下的进入 179 个 fork；179 个 fork 里 127 个完成构建并通过自身测试（其中 105 个同时在两种 wavefront 宽度和 Windows 上通过）；PR 这一侧，119 个开出、38 个合并或落地、77 个仍处于 open 状态、4 个被关闭未合并。[6]

这里有一个容易被滑过去的地方："合并或落地"是合并的口径，不等于全部被接受——77 个仍然 open，4 个被关闭，说明"开了多少 PR"和"最终合并了多少"之间有相当大一块尚未定型的比例。38/119≈31.9% 这个数字，只是 2026 年 11 月 30 日这一个时间切片上的快照，不是稳定值，更不是"最终合并率"——MOAT 原文完全没有披露每个 PR 从开出到合并或关闭的中位耗时，而这恰恰是判断"合并率高低"含义时的关键维度。[6][7]

MOAT 博客里挑出来的六个"亮点案例"——COLMAP、ALIEN、k2、TornadoVM、IBM aihwkit、PyTorch3D——全部是正面或至少"维护者积极回应"的案例：COLMAP 的维护者经过多轮审查、把修复发回 AMD fork、保留每个 commit 落地；ALIEN 要求先完成一轮代码重组才合并；TornadoVM 经两位维护者批准（其中一人在真实硬件上测试过）才合并原生 HIP 后端；IBM aihwkit 因为没有 AMD 硬件可测，选择不合并而是让用户去 AMD fork。[8]但 119 个已开 PR 里只挑出 6-8 个讲细节，其余一百多个 PR（尤其是仍 open 或已 closed 的）缺乏同等篇幅的具体叙述，这是一处明显的幸存者偏差：无法判断"维护者积极配合"是常态还是个例。

另一组数据提供了合并率之外的产出维度："失败也是工作量"：agent 一共跑了 6257 次构建命令，1992 次失败，相当于平均每个完成端口对应约 16 次构建失败；跑了 6411 次测试命令，1760 次以错误退出；构建总耗时约 146 小时，测试总耗时约 299 小时。[6]如果只看"开了多少 PR、合并了多少"，这部分真实的工作量和试错成本会被完全遮蔽——而这恰恰是判断一个 agent 流水线是否"高效"时同样重要的信息。

## 合并率这把尺子，刻度对不对

MOAT 自己没有正面讨论"合并率是否适合衡量 agent 产出"这个方法论问题，但另外两组 2026 年的数据提供了外部参照系。

LinearB《2026 工程基准报告》分析了约 4800 个工程团队、42 个国家的 810 万条 PR：按 30 天内合并率统计，无 AI 参与的 PR 合并率为 84.5%，AI 深度参与（人类主导但 AI 大幅参与）的 PR 合并率只有 32.7%；AI 辅助 PR 的 P75 行数（400+ 行）约是无 AI 参与 PR（157 行）的 2.5 倍；AI 辅助 PR 被 pick up 审查的等待时间是无 AI 参与 PR 的 4.6 倍（全自主 agent 生成的 PR 是 5.3 倍），但一旦有人开始审查，速度反而更快。[C1]这组数据来自使用 LinearB 产品的团队样本，存在选择偏差（更倾向已经在做工程度量的团队）；而且报告把"AI 参与"判定建立在 git 信号和工具集成识别上，官方承认可能漏判，如果漏判，真实差距可能更大而非更小。

Purdue 大学一篇大规模实证研究分析了 2260 条性能相关 PR（1130 条 agent 自主提交 + 1130 条人类提交，覆盖至 2026 年 6 月）：agent 提交的 PR 合并率显著低于人类（54.4% vs. 73.3%，卡方检验显著）；但合并后，agent PR 的中位合并耗时更短（4.99 小时 vs. 19.16 小时）；agent PR 改动行数、提交次数的中位数均高于人类（新增+删除行数中位数 130.5 vs. 81.0，提交次数中位数 3 vs. 2）。[C2]这项研究的样本限定在"性能优化类"PR，且限定于 AIDev 数据集覆盖的、star 数≥100 的公开仓库和截至 2026 年 6 月被识别的五种 agent，不能代表所有类型 PR 或私有仓库；论文也明确声明这是"关联性而非因果性"的观察研究。同一篇研究还发现，agent 提交的 PR 中，验证证据以"静态推理"为主（51.4%）多于人类（39.3%），人类更依赖"基准测试"证据（57.2% vs. agent 的 46.1%）；但 agent 一方基准测试使用率随时间上升，到 2026 Q2 已追平人类（60.1% vs. 58.7%）；两组中，报告了验证证据的 PR 里，约只有一半（50.9% agent / 52.4% 人类）给出了可提取的量化性能指标。[C3]这项研究明确声明是对 PR 文本/描述里"声称"的验证行为的分类，并未实际复现实验验证其真实性；论文作者也承认无法排除"agent 学会了模仿人类基准报告的措辞格式，而非真正做了同等严谨的测量"这种可能。

把三个数字摆在一起看：MOAT 38/119≈31.9%，Purdue 的 agent 合并率 54.4%，LinearB 的 AI 深度参与合并率 32.7%。三者场景、项目成熟度、审查强度都不同——LinearB 统计的是全行业各类型 PR 的合并率，Purdue 研究限定在"性能优化类"PR，MOAT 做的是"CUDA→HIP 硬件移植类"PR——直接并列对比只能做"数量级参考"，不能做严格的同口径比较。另外，2026 年还有几篇同类研究仅核验到标题和摘要层级，其中一篇（关于 agent 是否像人类一样写 IaC 代码）给出的结论方向与前两者相反，称"静默 agent"PR 整体合并率反而高于人类（87.4% vs 78.9%），但同仓库内比较时却低 4 个百分点。这说明"agent PR 合并率是否低于人类"这一结论本身会因 PR 类型、是否区分"静默 agent"而产生不同甚至相反的结果，不能一概而论。[C4]

## 这篇稿子还留着几个问题

在进入视觉设计和质量门禁环节之前，有以下几点需要特别说明，它们都不是格式问题，而是实质性的证据边界：

1. **"合并率"是否适合作为衡量迁移类 agent 产出的核心指标，MOAT 原文未明确讨论，是本次素材里最大的分析空白。** MOAT 博客只呈现正面结果（127 完成、38 合并），缺少 77 个仍 open 的 PR 的平均等待时长、维护者给出的具体拒绝/搁置理由分布，以及每个 PR 从开出到合并/关闭的中位耗时——而后者正是外部研究（LinearB、Purdue）用来说明"合并率高低"含义的关键维度。
2. **MOAT 展示的六个"亮点案例"均为正面或维护者积极回应的案例，存在明显的幸存者偏差。** 119 个已开 PR 里只挑出 6-8 个讲细节，其余一百多个缺乏同等篇幅的具体叙述，无法判断"维护者积极配合"是常态还是个例。
3. **"Agent 嵌入流程"的具体执行细节仍是黑箱**：五个角色（Intake/Planner/Porter/Reviewer/Validator）之间如何交接、是否为同一个大模型在不同 prompt 下扮演不同角色、每个角色消耗的具体 token/时间占比，原文均未披露；官方披露的是整个项目的 token 总量（约 1.11 亿），未按角色拆分。
4. **行业基准数据（LinearB、Purdue）与 MOAT 案例不是同一类任务**，场景、项目成熟度、审查强度均不同，三个数字只能做数量级参考，不能做严格的同口径比较，行文中已做注明，但读者仍需留意不要把这当作精确对比。
5. **"77 个仍 open 的 PR 最终会不会合并"是一个随时间变化的未知数**，MOAT 给出的只是 2026-11-30 这一时间点的快照；目前素材只能支持"六个月时点的阶段性合并率"这一表述，不能外推到"最终"合并率。
6. **C4 组的几篇 arXiv 论文仅核验到标题和摘要层级**，尤其其中一篇给出了与主流结论方向相反的数字，如果后续需要展开讨论"合并率高低"的结论，建议在正式定稿前针对这几篇再做一轮全文核验，目前只能作为"存在争议、不止一种结论"的佐证，不能作为确定数字引用。
7. **MOAT 文章本身带有 AMD 官方立场和营销目的**（文末声明由 AI coding agent 起草、作者编辑），其正面案例、治理声明（如"每个 PR 都经人工审批"）均为自述，没有第三方（如维护者一侧、独立审计）的交叉验证来源，行文中已注明信息来源的单边性。

---

![MOAT 封面示意：机器人代表 agent 把 CUDA 项目经由 PR 齿轮链转化为 ROCm 项目](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/moat-cuda-hip-cover.png)

![MOAT 五角色流水线与六个月漏斗数据示意](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/moat-pipeline-infographic.png)

---

**引用来源**
[1][2][3][4][5][6][7][8] ROCm Blogs, "Porting 100+ CUDA Projects to ROCm with AI Agents", Jeff Daily, 2026-12-11, https://rocm.blogs.amd.com/software-tools-optimization/moat-agent-ports/README.html
[9] emergentmind.com, "Planner–Executor–Reviewer Pipeline"，检索于 2027-01-01
[10] hackersandwizards.dev "Factory roles and pipeline"（2026-10-28）；YosorTV/claude-agent-workflow（GitHub）
[C1] LinearB，《2026 Engineering Benchmarks Report》, Jamie Birss, 2026-10-23, https://linearb.io/library/engineering-benchmarks-and-research/ai-coding-adoption-statistics
[C2][C3] Huiyun Peng et al. (Purdue University), "How Do Coding Agents Optimize Software and Report Performance Validation? A Large-Scale Empirical Study of Open-Source Pull Requests", https://arxiv.org/html/2610.03969v1
[C4] 多篇 2026 年 arXiv 预印本（仅核验标题/摘要）：Where Do AI Coding Agents Fail?（arXiv 2601.15195）；An Empirical Analysis of Developer and Agentic Pull Requests（arXiv 2601.18749）；Do AI Coding Agents Write Infrastructure as Code Like Humans?（arXiv 2610.34613）；AI Agent Pull Requests on GitHub: Frequency, Structure, and Merge Conflict Rates（arXiv 2607.04697）
