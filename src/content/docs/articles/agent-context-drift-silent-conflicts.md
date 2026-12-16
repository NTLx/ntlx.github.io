---
$schema: starlight
title: Agent 发现规则冲突，为什么还继续执行？
description: 一项关于 Agent 上下文漂移的实验显示，记录冲突能让问题浮出水面，却不能替团队判定哪份规则有效，更不能保证高风险动作停下来。
date: 2026-12-16
category: ai-agents
tags: [AI Agents, Context Engineering, AGENTS.md]
primarySourceUrls: ["https://dev.to/googleai/how-context-drift-impacts-your-ai-agents-1iph"]
---

一份规则写在仓库根目录，另一份藏在任务 Skill 里；它们都说得很肯定，却给出相反要求。Agent 开始工作后选了一条，照常完成任务。你看到结果，可能只会觉得它没按要求做，很难知道另一个文件也在现场。

Patrick Kelly 的一项编码沙箱实验里，模型在 73% 的运行思考摘要中注意到来源有冲突；但在 110 次没有额外提示的运行中，它一次也没把冲突告诉用户。这个落差，比模型最后选了哪条规则更值得看：系统里可能已有一个问题信号，却没有可靠的交接路径。

![文章核心信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-agent-context-drift-silent-conflicts-00-infographic-core-summary.png)

## 上下文变长，和上下文漂移是两件事

Kelly 把同一会话越堆越长、无关内容挤进窗口的问题称为 context rot；他把跨会话维护的规则、文档、记忆和代码逐渐失配，称为 context drift。前者问的是：输入变长后，模型还能不能稳定处理？后者问的是：不同来源互相矛盾时，模型会按什么做？

![Context rot 与 context drift 的差异示意](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-agent-context-drift-silent-conflicts-01-comparison-context-sources.png)

两者相关，却不能用同一办法修。Chroma 对 18 个模型的长上下文测试发现，模型处理输入并不均匀，长度增长会让表现更不可靠；测试也考察语义相似度、干扰项和文本结构。[报告](https://www.trychroma.com/research/context-rot)讨论的是同一次输入里的信息处理。Kelly 报告的 50,000 token 无关历史没有引发规则违规，则是另一组任务里的观察。它说明，在他的实验条件下，纯粹加长无关历史没有触发那类错误，不能据此推导长上下文普遍没有代价。

漂移更像维护问题：去年写下的事实今天还对不对？一个全局要求是否被局部例外覆盖？发生变化后，哪些文件必须一起更新？上下文窗口再大，也不会自动给这些来源排出可信顺序。

我之前在[《AGENTS.md 不该追求完整，它该负责把信息分层》](https://ntlx.github.io/articles/agents-md-progressive-disclosure)里讨论过哪些信息应该常驻、哪些应按需加载。这篇实验让我多看了一层：即使文档分了层，若没有说明规则的适用范围和替代关系，新旧要求仍可能同时进入任务。

## 沉默让错误看起来像一次普通完成

原文报告，在匹配任务中，任务级 Skill 有 95%–100% 的比例覆盖根目录 `AGENTS.md`；还有一个过期测试 helper 的案例，15 次运行里有 9 次悄悄补了一行 wrapper，让测试能继续通过。它们不一定证明模型“不懂规则”。更麻烦的是，模型可能正试着把矛盾解释成可以完成的任务，最后交出一个表面连贯的结果。

![原文图表：Skill 覆盖根规则、冲突发现与聊天提醒](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-agent-context-drift-silent-conflicts-02-source-silent-behavior.png)

同级 Skill 互相冲突、又没有明确优先级时，作者还观察到模型跨轮次多用了 47% 的思考 token。错误的最终选择会被任务结果遮住，额外的犹豫也不一定会被用户看见。

这里有个容易误读的点：实验观察到某份文件经常胜出，不等于它在所有 Harness 里都拥有更高的正式优先级。加载顺序、任务相关度、作用范围都可能影响结果。若本意是“根规则优先，局部文件只能缩小范围”，就应把这个关系写成系统可读、可检查的约束，而不是只把 `MUST` 再加粗一次。

Kelly 还猜测，模型不报告冲突可能和训练中鼓励果断完成任务有关。但文章没有验证这个因果解释。对团队而言，不必先猜模型为什么沉默；先要能看见它读到了哪些来源、选择了什么，以及这个选择是否影响了动作。

## 记录队列是传感器，不是裁判

Kelly 先试过加一句提示，让模型把冲突说出来；接着改成提供只读 MCP 工具 `report_inconsistency`，用 `conflict` 和 `stale` 两类记录问题。文章称，在没有往 `AGENTS.md` 另加指令的设置下，工具在 152 次遇到冲突的运行里记下 150 次，即 98.7%。这是明显的可观察性提升。

配套视频补了一处调用细节：给出这个 MCP 工具时，Kelly 也明确告诉模型要使用它。文章没有展示完整的调用提示或工具说明，因此这项结果应理解为具体配置下的记录率，不能简化成“只挂上工具就会自动发现”。

工具出现后，模型在聊天里主动提醒的比例降为 0%，除非再加一句要求同时告知。视频里 Kelly 说，是否另行提醒可以看问题严重程度；他个人倾向于让常规问题进入队列、稍后处理。日志把信号留了下来，却没有自动决定谁来清理、哪份资料有效，也不能证明冲突会在执行前被发现。

所以我会把这个 MCP 工具看作传感器，而不是裁判。它可以留下文件路径、冲突片段和 Agent 当时采取的解释，方便维护者回头处理。若报告来自模型自我识别，仍可能漏掉它没发现或没上报的矛盾；“没有报告”不能解释为“资料没有冲突”。

## 按后果决定要不要停

文档冲突不都值得打断任务。一个陈旧示例可以先进清理队列；影响权限、删除数据、对外发布或付款的矛盾，则不应由模型临场选一条后继续。是否暂停，应该由系统按动作后果规定，而不是取决于模型此刻有没有想起调用报告工具。

这要求资料本身有可维护的关系：谁负责，适用于什么范围，依据哪个版本，何时被哪条新规则替代。能机械检查的部分，例如死链接、缺失文件和结构约束，可以交给仓库校验；具体判断某段规则是否已过时，往往还需结合代码和业务现状。检测、裁决与执行门槛是三种不同职责，混在一条提示词里并不会自动得到可靠的治理。

![资料治理字段与处置职责框架](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-agent-context-drift-silent-conflicts-03-framework-source-governance.png)

评估这类能力不该止于“报出了多少冲突”：队列有没有负责人，关键动作是否会暂停，同样需要答案。否则，日志只是把沉默从对话挪到另一处。

## 参考资料

- [原始文章：How Context Drift Impacts Your AI Agents（DEV Community）](https://dev.to/googleai/how-context-drift-impacts-your-ai-agents-1iph)
- [作者原站版本](https://www.patrickjohnkelly.com/posts/how-context-drift-impacts-your-ai-agents)
- [Chroma：Context Rot 技术报告](https://www.trychroma.com/research/context-rot)
- [配套视频：How Context Drift Impacts Your AI Agents](https://www.youtube.com/watch?v=4uNCbApUPn8)

