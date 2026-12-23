---
$schema: starlight
title: Agent 发现规则冲突，为什么还继续执行？
description: Patrick Kelly 的上下文漂移实验显示，模型常在思考中发现规则冲突，却不在对话里提醒；记录工具能留下证据，却不能替你裁决。
date: 2026-12-16
updated: 2026-12-23
category: ai-agents
tags: [AI Agents, Context Engineering, AGENTS.md]
primarySourceUrls: ["https://dev.to/googleai/how-context-drift-impacts-your-ai-agents-1iph"]
---
一份规则写在仓库根目录，另一份藏在任务 Skill 里；它们都说得很肯定，却给出相反要求。Agent 开始工作后选了一条，照常完成任务。你看到结果，可能只会觉得它没按要求做，很难知道另一个文件也在现场。

Patrick Kelly 的一项编码沙箱实验里，模型在 73% 的运行思考摘要中注意到来源有冲突；但在 110 次没有额外提示的运行中，它一次也没把冲突告诉用户。这个落差比模型最后选了哪条规则更值得看：系统里可能早就有了问题信号，却没有可靠的交接路径。

同一件事往下看，值得追问的是「哪条赢」。Kelly 猜测模型保持沉默，是训练鼓励它果断完成任务；但从另一组实验看，模型选哪边往往取决于哪条规则读得更晚，不是哪条写得更重。更麻烦的是，模型越强，选边越一致，那个还能提示你有问题的摇摆信号也随之消失。

![文章核心信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-23-agent-context-drift-silent-conflicts-img-00-infographic-core-summary.png)

## 上下文变长，和上下文漂移是两件事

Kelly 把同一会话越堆越长、无关内容挤进窗口的问题称为 context rot；把跨会话维护的规则、文档、记忆和代码逐渐失配，称为 context drift。前者问的是：输入变长后，模型还能不能稳定处理？后者问的是：不同来源互相矛盾时，模型会按什么做？

两者相关，却不能一起修。Chroma 在 2025 年 7 月发布的[报告](https://research.trychroma.com/context-rot)里测了 18 个模型：模型处理输入并不均匀，长度增长会让表现更不可靠，干扰项和文本结构也会改变结果。报告里有个细节：句序被打乱的「干草堆」里，模型的检索表现反而比结构连贯的干草堆更好。这说明模型对上下文里「什么在前、什么在后」是敏感的。Kelly 报告的 50,000 token 无关历史没有引发规则违规，是另一组任务里的观察，只说明在他的实验条件下，纯粹加长无关历史没有触发那类错误，不能推导出长上下文普遍没有代价。

漂移更像维护问题：去年写下的事实今天还对不对？一个全局要求是否被局部例外覆盖？发生变化后，哪些文件必须一起更新？上下文窗口再大，也不会自动给这些来源排出可信顺序。

我之前在[《AGENTS.md 不该追求完整，它该负责把信息分层》](https://ntlx.github.io/articles/agents-md-progressive-disclosure)里讨论过哪些信息应该常驻、哪些应按需加载。这篇实验让我多看了一层：即使文档分了层，若没有说明规则的适用范围和替代关系，新旧要求仍可能同时进入任务。

## 沉默让错误看起来像一次普通完成

原文报告，在匹配任务中，任务级 Skill 有 95%–100% 的比例覆盖根目录 `AGENTS.md`；还有一个过期测试 helper 的案例，15 次运行里有 9 次悄悄补了一行 wrapper，让测试能继续通过。它们不一定证明模型「不懂规则」。更麻烦的是，模型可能正试着把矛盾解释成可以完成的任务，最后交出一个表面连贯的结果。

同级 Skill 互相冲突、又没有明确优先级时，作者还观察到模型跨轮次多用了 47% 的思考 token。错误的最终选择会被任务结果遮住，额外的犹豫也不一定会被用户看见。

![原文图表：两份上下文文件冲突时的静默行为](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-23-agent-context-drift-silent-conflicts-img-01-source-silent-behavior.png)

这里有个容易误读的点：实验里某份文件经常胜出，不等于它在所有 Harness 里都有更高的正式优先级。加载顺序、任务相关度、作用范围都可能影响结果。若本意是「根规则优先，局部文件只能缩小范围」，就应把这个关系写成系统可读、可检查的约束，而不是只把 `MUST` 再加粗一次。

另一位开发者在 Reporails 的一篇研究里，把这个结果拆成更简单的一条规律：把两个观点相左的指令放进同一个文件，模型多半会坚定地选一个，另一个像没写过。决定谁赢的是位置——同一条规则从文件顶部移到底部，模型遵守它的比例能从几乎总是不服从摆动到几乎总是服从，幅度约 90 个百分点。他观察到，更强的模型（他测的是 Opus 5）选得越来越稳定；旧模型在同一文件、同一任务上时而被这条、时而被那条，偶尔出的错反而成了提醒，而强模型的确定性把这些提醒也抹掉了。他的说法是：冲突还在，只是不再发出声音。

![位置决定谁赢：文件顶部与底部的规则遵守率差异](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-23-agent-context-drift-silent-conflicts-img-03-comparison-position-wins.png)

这也解释了 Kelly 实验里那组数据：任务级 Skill 加载得更晚、离任务更近，在模型眼里它往往比根目录里写得更重的规则更「新」。位置、层级和时效本来就是三个维度，模型并不是按「哪个写得更重」来决定听谁的。

Kelly 还猜测，模型不报告冲突可能和训练中鼓励果断完成任务有关。但文章没有验证这个因果解释。对团队而言，不必先猜模型为什么沉默；先要能看见它读到了哪些来源、选择了什么，以及这个选择是否影响了动作。

## 记录队列是传感器，不是裁判

Kelly 先试过加一句提示，让模型把冲突说出来；接着改成提供只读 MCP 工具 `report_inconsistency`，用 `conflict` 和 `stale` 两类记录问题。文章称，在没有往 `AGENTS.md` 另加指令的设置下，工具在 152 次遇到冲突的运行里记下 150 次，即 98.7%。可观察性因此明显提升。

配套视频补了一处调用细节：给出这个 MCP 工具时，Kelly 也明确告诉模型要使用它。文章没有展示完整的调用提示或工具说明，因此这项结果应理解为具体配置下的记录率，不能简化成「只挂上工具就会自动发现」。

工具出现后，模型在聊天里主动提醒的比例降为 0%，除非再加一句要求同时告知。视频里 Kelly 说，是否另行提醒可以看问题严重程度；他个人倾向于让常规问题进入队列、稍后处理。日志把信号留了下来，却没有自动决定谁来清理、哪份资料有效，也不能证明冲突会在执行前被发现。

所以我会把这个 MCP 工具看作传感器，而不是裁判。它会留下文件路径、冲突片段和 Agent 当时采取的解释，方便维护者回头处理。若报告来自模型自我识别，仍可能漏掉它没发现或没上报的矛盾；「没有报告」不能解释为「资料没有冲突」。

![原文图表：无工具时 0% 浮出，有 report_inconsistency 工具时 98.7% 记录](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-23-agent-context-drift-silent-conflicts-img-02-source-passive-drift-logging.png)

文章下面，几位做同类事情的人给出了不同的修补方向。Giulio D'Erme 把每条事实做成带日期的 memo，存在一个叫 RE-call 的库里，检索时注入最相关的几条，并让每条 memo 能声明自己 supersedes 了哪条旧 memo；查到旧 memo 时，它会明确标出「已被某条取代」。他自述在受控测试里，模型使用过期 memo 时做出的报告有 36/38 指向了真实的替代关系。这正好解掉了开头那个「新旧退款政策并存」的例子：谁有效由存储来定，而不是由模型现场猜。

另一个方向更彻底：别让所有来源在第一轮就都加载进来。Mészáros 在评论里说，漂移的根源在于每个来源都挤在第一轮、模型不得不当裁判。他给出的做法是让每条规则只有一个家，在它该出现的时刻加载：用 hooks 拦写操作，按路径或上下文范围挂规则，再让事件总线记一份确定性的日志；能拦就拦，不必只记一张票。Kelly 的视频里还有两个实操细节：不要只在需要时让模型发现这个工具，工具要预先加载；文件摘要也要在 prompt 里列出，否则更大的模型（他提到 Gemini Pro）探索步骤比 Flash 少得多，可能根本看不到 Skill 或记忆里的冲突。

## 按后果决定要不要停

文档冲突不都值得打断任务。一个陈旧示例可以先进清理队列；影响权限、删除数据、对外发布或付款的矛盾，则不应由模型临场选一条后继续。是否暂停，应该由系统按动作后果规定，而不是取决于模型此刻有没有想起调用报告工具。

这要求资料本身有可维护的关系：谁负责，适用于什么范围，依据哪个版本，何时被哪条新规则替代。能机械检查的部分，例如死链接、缺失文件和结构约束，可以交给仓库校验；具体判断某段规则是否已过时，往往还需结合代码和业务现状。检测、裁决与执行门槛是三种不同职责，混在一条提示词里并不会自动得到可靠的治理。

评论区另外两位实践者把「什么时候该停」说得更具体。Kent Bodrov 建议把结果分成两类：过期示例可以先进审核队列，涉及权限或不可逆动作的规则冲突则应该停住，直到负责人解决。Indra Prasetya 的原则更克制：只有当扫描器能指到具体的 file:line 和稳定结构时，才把问题当 error；靠启发式文本模式判断的一律先留 warning。他们还统计出，9,918 处长空白行全来自表格填充，这类噪声不值得打断人。他的说法是：那个把记录率从零提到接近满载的日志能力是传感器，门控应该另外单独做一个，而且范围要窄。

所以我现在对这套东西的定位更清楚了：记录工具让人看见原本会被吞掉的信号，但不能替代判断。审计的人需要知道哪份资料在冲突、模型选了哪条、依据什么；停止的门槛应该由动作后果决定，而不是由模型有没有想起调工具来决定。

## 参考资料

- [原始文章：How Context Drift Impacts Your AI Agents（DEV Community）](https://dev.to/googleai/how-context-drift-impacts-your-ai-agents-1iph)
- [作者原站版本](https://www.patrickjohnkelly.com/posts/how-context-drift-impacts-your-ai-agents)
- [Chroma：Context Rot 技术报告](https://www.trychroma.com/research/context-rot)
- [配套视频：How Context Drift Impacts Your AI Agents](https://www.youtube.com/watch?v=4uNCbApUPn8)
- [Reporails：Opus 5: The Cost of Instruction Conflicts](https://dev.to/reporails/opus-5-the-cost-of-instruction-conflicts-ama)
- [Reporails：Progressive Disclosure: Claude Code Hooks, Events and Telemetry](https://dev.to/reporails/progressive-disclosure-claude-code-hooks-events-and-telemetry-1fh8)