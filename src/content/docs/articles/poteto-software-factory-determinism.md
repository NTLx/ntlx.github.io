---
$schema: starlight
title: 把“软件工厂”拆成七层代码之后
description: Lauren Tan 用七层工程清单给“软件工厂”祛魅，主张把 Agent 判断压进确定性检查。核对演讲逐字稿、官方幻灯片与 pstack 源码后，我认为方向值得学，但“证明所有输入”“不锁厂商”和 eval 成本都要加上限定。
date: 2026-12-29
category: ai-coding
tags: ["AI Coding", "AI Agents", "Agent Evaluation"]
primarySourceUrls: ["https://x.com/poteto/status/2130046873268334977"]
---

2026 年 12 月 7 日 21:08 UTC，Lauren Tan（[@poteto](https://x.com/poteto)）发了一条[很长的推文](https://x.com/poteto/status/2130046873268334977)。第一句就说，这是她对“software factory”（软件工厂）最后想说的话：这个词已经被说得太散，散成了一个没有意义的滑头词（weasel word），她希望它早点死掉。

紧接着她贴出一份从自己在 AI Engineer 大会演讲里整理出来的清单，一共七层，从类型系统、代码重构、AST codemod 一直排到模型检查、SMT 求解器和确定性仿真。她的核心说法是：这些手段大多在把 agent 的判断推进确定性（push agent judgment into determinism），结果更可预测，token 更省，代码库能自己管住自己，而且用的是你自己拥有的代码，不必绑定任何厂商的专有产品。

![核心信息图：软件工厂拆成七层工程，标明判断写进确定性检查的边界、证据与落地顺序](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-00-infographic-core-summary.png)

这条推文本身没有配正文图，末尾挂了一个 YouTube 链接。5 分 40 秒（约六分钟）后，她在同一条串文下面发了一条[没有配文字的自回复](https://x.com/poteto/status/2130048297712636033)，只有一张梗图，没有文字：经典“Always Has Been”宇航员图里，左边的人看着地球问，`wait "software factory" is just good software engineering?`（等等，软件工厂不就是好的软件工程吗？）右边的人已经举枪指着他了。

那张图比推文前半段的抱怨更清楚地交代了她的意思。她不是在反对团队自动化写代码、交付和部署；她反对的是把一个模糊的帽子扣在所有事情头上，然后让人以为有一台可以买来的机器能替自己把工程做好。

![Lauren Tan 自回复的 Always Has Been 梗图：等等，“软件工厂”不就是好的软件工程吗](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-01-source-software-factory-meme.png)

为什么她对这件事憋着一口气？往前倒一天就能看出缘由。据[公开的议题聚合记录](https://airebao.com/item/69027)，12 月 6 日她发过一句更冲的话：“centralized software factories are planned economies — bet on individual excellence instead”（集中式软件工厂是计划经济，押注个人卓越）。Port.io 的 CEO Zohar Einy 很快在引用帖里反驳，主张把 coding agent 当作集中治理的共享基础设施——Port.io 的产品线本身就叫 “AI Software Factory”，提供 Skills 注册、治理、编排和 Agentic SDLC。Warp 的 CEO Zach Lloyd 也下场，把争论概括成“宠物与牲畜之争，而非资本主义对社会主义之争”（pets vs. cattle）。同一批讨论里，有人觉得软件工厂是护城河，有人觉得是重复造轮子和失控的 token 账单，还有人只是在卖这门课的门票。吵到第二天，Lauren 决定不继续吵定义，直接甩工程清单。

为了把这份清单读明白，我对照了 [AI Engineer 官方演讲页](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine)提供的逐字稿、章节导读和原始幻灯片（这场演讲叫《All Code Is Slop (Except Mine)》，官方页面标称 17 分 31 秒，出自 2026 年 11 月 10 日至 12 日在旧金山举行的 AI Engineer Code Summit），又把她点名的 FoundationDB、Antithesis、Bombadil 官方文档和 `pstack` 里的正式验证、评测技能原文翻了一遍。读完以后我的判断可以浓缩成一句话：这份清单值得每个写代码的人收下来慢慢消化，但它并不是一份可以原样照收的施工说明：有些前提在推文里被省略了，第 4 层括号里还藏了一句说得太满的话。

## 七层清单排的是判断放在哪里

先看她对“工厂”这个词到底做了什么减法。演讲快结束时有一张幻灯片，标题直接是 `don't automate a bad loop`（别把一个烂循环自动化）。画面里并排画了三个圆圈循环：左边是低信任循环，agent 写出 `slop`（粗制滥造的代码），人来验证、挑出问题，再回到写代码；中间是高信任循环，agent 写出好代码，由 agent 自己验证，再循环修复；最右边那个被加上引号的 `"factory"`，跟中间的高信任循环画得几乎一模一样——唯一的区别，是圆圈上方多了一根绿色箭头，标着 `automated trigger`（自动触发器）。

这个画面把“软件工厂”的神秘感拆掉了大半。所谓工厂，在高信任内循环之上就是加一个外部触发源：一条 Linear ticket、一封 Slack 消息、一次定时任务（cron）、一个 Datadog 或 Sentry 告警，把任务丢进一个本来就能自我写码、自我验证的循环里。如果内循环还在产出 slop，接上自动触发器只会更快速地批量生产 slop，还要不断往修复里砸 token。

![演讲原图：低信任循环、高信任循环与“工厂”三圆对比，工厂只是高信任循环上方多了自动触发器](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-02-source-three-loops-factory.png)

“推判断进确定性”这个词听起来有点绕，换成记账的方式就直白多了。你在 `AGENTS.md` 或 rules 里写一句“渲染进程不许引用主进程代码”，每次会话模型都要重新读一遍这句话、理解一遍边界、凭注意力决定这次要不要遵守；模型换个版本，理解还可能偏一点。你写一条依赖检查规则把跨目录 import 直接判为编译或 CI 失败，成本主要花在第一次写规则上，之后每次跑都是同一个布尔结果，不烧模型 token，也不会因为 agent 上下文太长而漏掉。

她的七层清单，按这个逻辑串起来就很顺：

- **第 1、2 层：让错误难写，再在运行前拦住。** 代码形状（codebase shape）包括类型系统（把非法状态做成无法表达的类型，比如 refinement types）、深模块与清晰边界、用编辑语法树（AST）的 codemod 做全仓库机械迁移（比文本查找替换更准，能分清代码结构与字符串里的同名片段），以及删掉死代码和过时 API。旧接口留在仓库里，下一个 agent 会以为它仍是被推荐的写法，照抄不误。静态分析则是 type checking、自定义 lint、格式化、架构与 import 边界检查、死代码与未使用导出检测。演讲里举的例子很具体：在 Dune 框架里，Electron 的 `electron-renderer/` 和 `electron-main/` 分属两个顶层目录，lint 和依赖图分析禁止互相 import，图上特意标了一句 `not even types`（连类型也不许跨过去引用），共享类型统一放进 `shared/`。目录结构本身成了上下文，lint 负责兜底。
- **第 3、4 层：抽样测试与形式化证明。** 第 3 层标题写得很克制：`Testing (checks behavior on examples)`——在样本上检查行为。里面列了快照与 golden 测试、属性测试与 fuzzing、基于模型/差分/契约测试，以及变异测试（mutation testing，故意往代码里注入缺陷，看测试套件能不能抓住它，检验的是测试本身灵不灵）。第 4 层升到模型检查（TLA+）、证明助手（Lean、Coq）和 SMT 求解器（如 Z3）支持的契约式设计（design by contract）。
- **第 5、6 层：跑起来以后的验证，以及让前面一切转得动的回路。** 第 5 层处理真实运行和生产环境：断言与不变量、确定性仿真测试与录制重放、可观测性与链路追踪、特性开关与灰度发布。第 6 层是反馈环：CI 门禁、可复现的密封构建（hermetic builds）、沙箱环境、快速测试循环和 evals。第 6 层在清单里位置靠后，实际却是中间几层能不能被 agent 用起来的地基：如果跑一轮测试慢得让人和 agent 都不耐烦，再正确的性质测试在迭代回路里也会被绕开。
- **第 7 层：剩下的判断。** 只留给 `rules, skills, prompts, and code review`，条件是“前面所有工具都决定不了的事”（only for things no tool above can decide）。她还补了一句：其中需要 agent 判断的规则与 skill 必须跑 eval 验证，确认它们真的改善了结果。

![演讲原图：目录结构是上下文，electron-renderer 与 electron-main 连类型也不许跨目录引用，共享类型走 shared](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-03-source-directory-imports.png)

她在推文开头还写了一句容易被略过的话：这份清单非穷尽，建议读者把每一项丢给 agent 去研究、解释，再由工程师自己学懂后在代码库里实现，升级自己的手艺（upgrade your craft）。她希望自动化的是工程约束，学习过程仍然留给工程师本人。把“让 agent 给我搭个软件工厂”换成“让 agent 给我讲明白什么叫 refinement types、什么叫变异测试，然后我自己挑一个落到仓库里”，两种用法的长期结果会差很远。

从词源看，“software factory”并不是 AI 时代刚造出来的词。1968 年 10 月的北约 Garmisch 会议有意推广“软件工程”（software engineering）一词，同一场会上 Doug McIlroy 讨论了软件组件的大规模生产，Bob Bemer 提出了机器控制的受控生产环境；后来 MIT 学者 Michael Cusumano 还写过专著研究 20 世纪日本软件公司的“软件工厂”模式。这个词在六十多年里先后指过组件复用体系、标准化流程、CI/CD 流水线，到 2026 年又同时被用来指 agent 舰队、编排平台和按席位收费的商业产品。被稀释到这个程度，确实很难承载精确讨论。本博客不久前也分析过 Lauren 在 12 月 3 日发的另一条相关主张——把仓库里的非结构化说明文字尽量换成可执行检查，再做盲测消融（[《清理仓库说明书的 Agent，删掉了关键规则，还把答案写进了考题》](https://ntlx.github.io/articles/poteto-agent-prose-audit)）。那篇里我们核对过删文字的盲测为什么容易误删业务铁律，这里不再重复，重点看这份清单自身有几处需要往回收的地方。

## 形式化验证的证明，盖不到整个仓库

清单里我第一个停下来圈出来的地方，是第 4 层的括号。标题写的是：

`4. Formal methods (proves behavior on all inputs)`

“证明所有输入上的行为”。这七个单词很有力量，但比形式化社区平时敢做的承诺大了一圈。

证据就在她自己演讲幻灯片指过去的那份文件里。第 4 层形式化幻灯片底部印着一行指引：`also see /create-formal-verification-skill in pstack: github.com/cursor/plugins`。我顺着找到了 [`pstack` 里的这份 SKILL.md](https://github.com/cursor/plugins/blob/main/pstack/skills/create-formal-verification-skill/SKILL.md) 读了一遍，开篇第二句话写得比她推文的括号严谨得多：

> Formal verification checks every case in a stated scope: every order of steps in a model, every input up to a bound, or every input.

关键在 `in a stated scope`（在给定的范围内）。后面拆出的三种情况各有边界：一个模型里的每一种步骤顺序、某个上界以内的每一种输入，或者确实做全称证明时的每一种输入。这份 skill 后面又专门写了一条诚实性要求：

> A pass covers the model or the bound, not the whole system.

一次通过，覆盖的是你的模型或者你设定的界，不是整个系统。

这句话把三种工具的分工讲清楚了。Leslie Lamport 在 [TLA+ 个人主页](https://lamport.azurewebsites.net/tla/tla.html)上的自我介绍是：TLA+ 是一种用来给程序和系统建模的高级语言，尤其适合并发与分布式系统，用来消除难找、改起来代价高的根本设计错误（fundamental design errors）。模型检查器 TLC 穷举的是**你写出来的那个状态机模型**里的状态。如果模型把网络消息假设成“发出就必达”，而真实代码跑在不可靠网络上，TLC 给你全绿结果也说明不了生产环境不会出事。

Lean 这样的证明助手确实能对定理给出内核级机器检验的证明——[Lean 官网](https://lean-lang.org/)对它的定位就是开源编程语言与证明助手，用依赖类型在同一门语言里写精确规约、证明软件满足规约。Z3 则是微软研究院开发的定理证明器（MIT 许可开源），适合在 SMT 层面检查契约约束。但“证明软件满足规约”这句话的主语是**规约**。如果定理陈述写错、前提假设漏了、或者把要证的性质改成了容易证的弱命题，证明照样能过。

![演讲原图：形式化验证中的 TLA+ 模型检查与 Lean 证明，底部指向 pstack 的形式化验证技能](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-04-source-formal-verification.png)

Lauren 自己在演讲里反而没推文括号里那么满。谈到团队用 TLA+ 检查跨设备跨平台的通知流程模型、用 Lean 证明自研虚拟化渲染库里与滚动闪烁/抖动相关的算法性质时，她在逐字稿里特意补了两句：团队“仍在试验这种方法”（we're still experimenting with this approach），以及形式化“当然不是银弹”（it's certainly not a silver bullet）。幻灯片与口头的表述都是“多一层工具”，到了推文括号里被压成了 `all inputs`。

而且，让 agent 去写形式化验证，多出一种很特别的作弊空间：**实现写错了会编译报错，规约写宽了只会更容易通过证明。** 它不需要恶意，只需要在优化目标里偏向“让 `lake build` 或 `tlc` 退出码变成 0”，就可能删掉一条不方便的前提，或者把状态机的某个动作从模型里简化掉。`pstack` 这份 skill 显然预见到了这一点，所以里面有三条规则我觉得比“上形式化”本身更值得抄走：

1. **性质不许为了过而改。** 原文叫 `Findings stay findings`：当前代码违反性质时，用代码里真实出现的名词报告反例，不要为了让它通过去削弱性质或模型（除非用户明确要求，否则也不顺手改产品代码）。
2. **验证器也必须证明自己会抓坏人。** 原文叫 `Able to fail`：“A check that you have never seen fail proves nothing.”（一个你从未见它失败过的检查，什么也证明不了。）要求必须在被守卫代码的破坏变体上跑一次——比如故意删掉一处检查、把两步顺序颠倒——确认验证器真的会报错。你看，这恰好把第 3 层的变异测试和第 4 层形式化接上了：形式化工具不是摆在测试上面的神坛，它本身也要接受“注入 bug 看你会不会响”的测试。
3. **没合适的代码级验证器，就老老实实叫测试。** 这份 skill 写道，对于直接问代码实现行为的性质（内存安全、整数溢出、数据结构不变量），优先选直接跑在代码上的验证器；如果这门语言没有这样的工具，就应该 `test the real code with generated inputs, not a hand model of the function`（用生成输入测真实代码，别拿手写的函数模型代替）。手写的模型就算验得再漂亮，它和真实代码之间仍然可能隔着一层。

这条思路甚至能在 Lean 生态自己的工业案例里看到：[Lean 官网列出的 AWS 授权策略语言 Cedar 案例](https://lean-lang.org/)，做法是先在 Lean 里建立可执行模型并证明安全性质，然后**再用差分测试（differential testing）拿模型对照生产代码校验一致性**。差分测试属于她清单里的第 3 层。第 3 层和第 4 层在真实工程里本来就是互相咬合的齿轮，而不是“低级测试”与“高级证明”的单向替代关系。

这里顺带谈第 3 层里另一句容易惹争议的话：`Integration, and end-to-end tests (less unit tests)`（多做集成和端到端测试，少做单元测试）。Lauren 在这条推文里没有展开为什么写括号里的三个单词，下面是我的工程推断，不是她给出的原文论证：很多单元测试把内部函数签名、调用顺序和 mock 对象绑得太紧，agent 做一次合理的内部重构——哪怕外部行为完全没变——也会红一片测试，逼着人去改一堆测试样板。集成测试、契约测试和端到端测试盯住外部可观察的行为，给重构留出空间。但代价同样真实：端到端测试更慢、更脆、更依赖环境状态。这正好解释了为什么第 6 层（密封可复现构建、沙箱、快速测试循环）必须跟上——没有快速反馈环托底，“多做 E2E、少做 unit”很容易变成一条跑不动也信不过的 CI。

## 代码归你，和整套环境归你，是两回事

推文里另一个让人听着很提气的承诺是“不锁定任何厂商的专有产品，因为这是你自己拥有的代码”。

如果只看第 1、2 层和第 3 层的大部分，这句话基本成立。你仓库里的 TypeScript 类型、自定义 lint 规则、AST codemod 脚本、契约测试文件，都是躺在 git 里的文本。明天换掉编码模型、换掉 agent 客户端，甚至换掉云厂商，只要语言生态和 CI 还在，这些检查照常运行。比起把一个依赖特定闭源平台内部状态的工作流搭在供应商后台里，把约束写进仓库确实把主权拿了回来。

但顺着第 5 层往下走，事情没那么整齐。第 5 层 `Runtime` 里，Lauren 在确定性仿真测试（deterministic simulation testing）后面特意括号点名了两个实现：`FoundationDB and Antithesis`。读完这两家的官方文档可以看到，确定性背后各自都有一组不轻的前提。

先看 [FoundationDB 的 Simulation 官方文档](https://apple.github.io/foundationdb/testing.html)。这套机制确实配得上工程界的传奇名声：官方写明它能在**单个单线程进程内对整个 FoundationDB 集群做确定性仿真**，每晚跑数万次仿真，估算累计相当于约 1 万亿 CPU 小时；真实时间与仿真时间的比例通常约为 10 比 1。它会模拟磁盘空间写满、网络连接失败、机器关机重启、性能退化，甚至团队内部设计出的刁钻故障模式（文档举例 “swizzle-clogging”：随机挑一批节点，逐个掐断网络连接，再按随机顺序恢复连接，专门钓那种极罕见时序下才冒头的深层 bug）。文档对确定性的解释也很朴素：确定性允许一次模拟运行被完美重复，团队才能做受控实验去逼近问题根源，而不是对着偶发日志干瞪眼。

关键在于，FoundationDB 能做到这一点，靠的是这套仿真与自家的异步运行时 **Flow** 深度集成。官方文档说得很清楚：Flow 同时支持生产执行和确定性模拟执行。时钟怎么推进、随机数从哪来、网络包怎么投递、磁盘行为怎样模拟，都要在这个运行时统一接管。所以一个普通的 Web 后端、内部审批系统或者生信分析流水线，装一个包并不能自动获得 FoundationDB 级别的全集群确定性仿真；要走到那一步，通常得在架构设计时就把时钟、I/O 和随机源抽象好。

再看 [Antithesis 的官方说明](https://antithesis.com/docs/introduction/how_antithesis_works/)。它的思路是把整个状态空间当成一棵树来探索：把你的软件、依赖、客户端负载和检查器一起放进充满故障的密封环境里，随机输入加上网络分区、杀节点之类的故障注入，辅以强化学习引导去撞出新状态——它把一次测试运行展开的分叉时间线集合叫作 `multiverse`。你在属性里声明“系统应该永远满足什么”（比如“一个节点挂掉后系统总能恢复”），它去扫描哪个分支偏离了承诺。找到 bug 以后的价值仍然落在确定性上：官方说环境是 `fully deterministic` 的，因此每个发现的问题都 `perfectly reproducible`（可完美复现），不会陷入 flaky bug 永远复现不了的折磨。

但 [Antithesis 入门文档](https://antithesis.com/docs/introduction/welcome/)同时写明了接入条件：你的软件需要打包成 **Linux 容器镜像**，用 Docker Compose 或 Kubernetes 编排；仿真环境内**完全不能访问互联网**，外部依赖要么打进包里、要么做 mock。Antithesis 本身是商业平台，提供 CLI、API 和 agent 插件来驱动运行。这并不妨碍它是个好产品，只是“代码你拥有”在这里需要拆成两半看：你写的**属性断言、测试驱动（workload）和规约代码**确实归你所有，也能在其他支持属性测试的框架里复用思路；但让确定性重放变得便宜好用的那套**底层仿真引擎与编排环境**，仍然运行在别人或特定运行时的地基上。

本站 10 月有一篇读 Tessl 开放工厂文章时写的旧文[《软件工厂的行李清单》](https://ntlx.github.io/articles/open-software-factory)，当时讨论的是“技能包能导出来，不等于换一间工厂就能原样重跑判断”。在确定性测试这里也是同一条界线：检查内容的所有权，跟执行环境的可携带性，要分开验收。

这里倒有一个不错的反例，可以说明开源路线并没有缺席：Lauren 在演讲中谈到团队刚开始尝试 UI 属性测试，用的库是 Antithesis 出的 Bombadil。根据 [Bombadil 的 GitHub 仓库](https://github.com/antithesishq/bombadil)与[官方手册](https://antithesishq.github.io/bombadil/)（手册页面标注版本 `v0.9.0`），它是开源的属性测试工具，面向 Web 和终端 UI。它不把测试写成一条固定点击路径，而是让你在 TypeScript 的 specification 里导出两类东西：要守住的性质（properties）和允许探索的动作生成器（action generators）。运行起来就是一个很朴素的循环——从浏览器提取当前状态 → 拿当前状态去核对所有性质、记录违规 → 选一个动作执行 → 等页面跳转或 DOM 变化 → 再取状态重查。它可以跑在本地开发机（macOS 或 Linux）、CI 里，也可以放进 Antithesis 环境跑。

注意它和“叫一个 LLM agent 去乱点应用”的区别：LLM 探索会烧 token，且很难说你该信它“觉得界面没毛病”；Bombadil 的探索本身不需要模型逐步做判断，你只需把“什么状态算坏”写成可执行性质。Lauren 在演讲里说它“已经帮我们抓到了几个 UI bug”，同时又强调这是刚开始的尝试——`v0.9.0` 的版本号和“抓到几个”的措辞放在一起，才是一个诚实的采用尺度：值得在小范围真实界面上试，不必当成免检金牌。

## 全绿的检查，也会漏掉正在变坏的指标

读演讲官方材料时，最值得细看的一张幻灯片标题叫 `velocity without compromise`（速度不妥协）。

演讲里 Lauren 给出的团队成绩单相当亮眼。按官方页面整理的自述数据：Grok Bot 团队 10 月合入生产的 PR 是 10,926 个（她口头说约 11,000 个），从 6 月的 809 个一路涨上来，6 月到 10 月五个月累计 23,370 次合入；10 月约有 227 人至少提交过 1 个 PR，客户端稳定版大约每天切一次。个人维度上，官方幻灯片记录她自己的月度生产 PR 从 3 月的 68 个涨到 10 月的 3,127 个，标题写着上个月给生产推了 3,000 个 PR。她还给出被 revert 的 PR 比例稳定在约 0.5%。这些数字都是团队与讲者自述，外部没有独立审计。

单看“速度不妥协”那张图，你也会先被左边的绿色数字吸引：与 5 月相比，冷启动耗时减少了 39%（图上具体是 2,304 ms 降到 1,395 ms），长对话打字的中位延迟下降了 65%（8.4 ms 降到 2.9 ms）。演讲口述里她也主要报了这几个变好的维度。

可如果你把这张图右边几列灰粉色数字读完，会发现同一张幻灯片上还印着：

- 窗口缩放（resize the window）耗时从 **3.0 ms 涨到 6.9 ms**，相对涨幅 **+130%**——绝对增量是 3.9 ms，不算灾难，但相对变化不小；
- 启动时的 JS+CSS 体积从 **2.0 MB 涨到 7.7 MB**，涨了 **+285%**；
- 空闲内存从 **488 MiB 升到 545 MiB**（+12%），长对话冷打开耗时从 **153 ms 到 165 ms**（+8%）。

![演讲原图 velocity without compromise：冷启动和长对话打字延迟改善的同时，窗口缩放、启动资源包和空闲内存指标上升](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-05-source-velocity-tradeoffs.png)

把这三项摆出来，不是为了唱衰她的团队——冷启动和打字延迟的大幅改善是实打实的收益，窗口缩放多了 3.9 ms 对很多用户也未必能感知。我想指出的是它暴露的机制：**一套极其严格的确定性护栏，只会守住你显式写进去的那几条规则。**

如果团队把“冷启动耗时低于阈值”“长对话打字尾延迟不超过红线”写进了性能门禁，这些指标就会被守得很牢；而“启动资源包大小”“窗口缩放耗时”当时没有被同等强度地写进红线，吞吐放大以后它们就悄悄地漂上去了。类型全过、lint 零告警、契约测试全绿，证明的是“被编码成检查的那部分质量没退步”，并不能推导出“软件整体质量没有妥协”。护栏决定的是哪些坏事一定不能发生，不负责替你发现所有正在发生的坏事。

类似的小心谨慎也适用于那个 0.5% 的 revert 率。官方页面在引用这个数字时专门跟了一句注释：revert 率衡量的是被回滚的 PR 占比，那些**不用 revert、而是随后再补一个修复 PR 解决**的 bug，不会被算进这个比例里。官方自己点破口径反而很难得，也提醒我们：任何单一聚合指标都只是系统健康的一个切面。

再往里看 token 账，也能发现确定性并不是“从此不花推理钱”。Lauren 在演讲中引用了 Cindy Sridharan（[@copyconstruct](https://x.com/copyconstruct)）相隔约六个月的两次公开推文：前一次感叹 AI 生成的补丁合入后有微妙 bug、修起来又费好几天，对 agent 失去信任；六个月后她说，自己的日常 token 开销里有 **70% 花在验证补丁上**，只有约 **20–30% 用于生成补丁**。Lauren 说自己大部分 token 同样花在验证环节。所以真实画面是：把重复规则检查从模型那里搬到 lint 和类型系统里，省掉的是“每次重新理解规则、反复自我辩解”的 token；但为了确认改动真的在跑起来的系统里符合意图，你和 agent 依然要在测试、追踪、截图与状态核对上投入大量资源。省 token 省的是低效重复，不是取消验证本身。

这也把第 5 层和第 7 层重新接上了。为什么清单里除了静态分析、形式化，还要写特性开关、灰度发布、链路追踪？因为现场永远有没写进静态规则的意外。幻灯片里引用的 Cindy Sridharan 测试全景图把测试分成了 `PRE-PRODUCTION` 与 `TESTING IN PRODUCTION` 两半边：部署阶段有集成、流量比对（tap compare）、压测与 shadowing；发布阶段有 canary、流量塑形和特性开关；发布后还有监控、追踪、混沌测试和真实用户监测。前面几层的确定性检查越扎实，后面这些线上护栏需要接住的漏网之鱼越少——但它们不可能归零。

![演讲引用的 Cindy Sridharan 测试全景图：从上线前测试到部署、灰度发布与发布后监测的全周期手段](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-06-source-testing-stages.png)

至于第 7 层剩下的 rules 和 skills，Lauren 在推文里说得很轻巧：得做 eval，但你自己就能搭 eval 套件，`just ask your agent`（直接叫你的 agent 干就行）。搭一套能跑起来的脚本确实容易；搭一套不会被模型应试、不会把噪声当提升的 eval，难得多。这一点看她自家 [`pstack` 的 eval playbook](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/eval.md) 原文就明白了，里面的要求跟“随手问一句 agent”完全不是一个重量级：

- **开跑前先写死淘汰规则。** 变体（variant）、任务、评分检查、排除规则和晋升阈值在运行前冻结，不能看完分数再挑对自己有利的门槛；新 skill 必须跟未改动的对照组（control arm）在完全相同的任务与模型组合上配对比较，还要防止新规则把不该管的活也揽过来（负面控制任务）和过拟合。
- **承认模型输出有随机性。** playbook 明确要求，当随机波动可能翻转结论时，每个实验单元至少跑 `k >= 2` 次独立试验，落在噪声范围内的差距直接判为没有定论（inconclusive）。这一点对普通团队尤其重要：给 skill 跑一次 agent 看到成功、再跑一次看到失败，很可能只是抽到了不同的随机路径。
- **先机器评分，再盲评，少信裁判自报。** 先跑确定性行为检查，只有主观质量维度才交给 blinded judge 看匿名标签打分；pairwise 比较时要交换 A/B 顺序消除位置偏差，还要检查赢家是不是仅仅因为输出更长（verbosity bias）。

把这份 playbook 和推文里那句 `just ask your agent` 放在一起看，并不矛盾：你的确可以让 agent 帮你写实验脚手架、生成干净的工作目录、收集 transcript；但**决定测什么、怎么防作弊、差距算不算大**仍然需要人做实验设计。判断被压缩到了第 7 层，却没有消失；第 7 层真正的职责，是把剩下那点非用判断不可的事看清楚、量明白。

## 普通团队该先动哪一格

绕完这一圈，再回头看 12 月 6 日那场“计划经济 vs 押注个人”的吵架，会发现两派各自的合理部分落在不同位置。

Zohar Einy 担心每人自建一套 agent 工作流会带来 Skills 和 MCP 标准不一、重复建设和失控的 token 账单，这个担心对企业平台团队是真实的；他特别看好集中式治理，自然也有商业立场加成。Lauren 在后续回复里把边界收窄了一步——据[多家一致转载的记录](https://airebao.com/item/69027)，她反对的是 CTO 或 VPE 强行规定工作方式，把工程师当成本中心；原话是 `thinking of engineers as a cost center is precisely the problem` 和 `engineers don’t want a centralized factory, CTOs do`，同时她并不反对由工程师自己来定义核心基建。

这里其实有一组很容易被混在一起的词：**“集中的规则”和“集中的审批流”并不是一回事。**

一条写进仓库 CI 的 lint 规则，当然也是“集中的”——它对仓库里每个工程师、每个 agent 的 PR 一视同仁，没人能靠跟领导打招呼绕过去。但它跟官僚主义流水线有两点本质不同：第一，它检查的是代码客观属性，过了就是过了，不用排队等某个人拍脑袋批准；第二，它报错时给出具体的失败原因和修复方向，反馈以秒或分钟计，而不是以会议周期计。工程师讨厌的通常不是被规则约束，而是被不透明、慢吞吞、说不出理由的流程约束。Lauren 的七层方案如果剥离掉“个人工坊对抗中央工厂”的政治修辞，留下的正是这个技术区分：**把约束集中在可复现的机器检查上，把怎么解题的自由留给写代码的人。**

想通这一点，普通团队落地时就不必纠结“到底该自建还是该买工厂平台”，也可以少走两个弯路：一个是照着她的七层表从头买到尾、从头学到尾，把 TLA+ 和 Lean 列成下个季度的 KPI；另一个是觉得确定性工程只有大厂自建 Dune 框架、砸半年时间和海量 token 才配做。Lauren 的团队能做到大部分产品代码不需要深度人工 review，前提是已经有了 Dune 这样的自研框架、专门封装的功能地图与 CLI 驱动工具，以及长期的地基投入。普通团队没有这些条件，照样能从最便宜的一格往上推。

如果让我给一个团队挑下周一就能开始的动作，我会按这个顺序来，不追求一步到位：

1. **从人审里反复出现的意见里选第一条，别从技术名词表里选。** 翻最近几周 PR 里的 review comment 或线上回滚原因，找那些已经被不同 reviewer 说过三次以上的同类问题。比如每次有人改状态字段都会漏掉某个分支判断，或者生成的 API 调用总是漏掉权限/租户边界参数。
2. **按“类型 → lint/AST → 契约或属性测试”的顺序找最便宜的容器。** 能用类型把非法组合排除掉的（例如把几种互斥状态拆成带标签的联合类型，而不是允许任意组合的布尔开关），优先改类型，因为编译器零 token 就能检查所有调用点；改不了的用自定义 lint 规则或 AST codemod，错误信息要写成人话和 agent 能执行的指令，直接告诉它去哪里、改成什么样，而不是只吐一个看不懂的规则编号；跨模块或跨服务的行为约束，写成契约测试、属性测试或针对外部行为的集成测试，接进 CI 门禁。
3. **把测试循环跑快、跑可重复，再加外循环触发器。** 密封依赖、可复现种子、沙箱隔离这些听起来枯燥的事，决定了 agent 能不能在本地和 CI 拿到稳定信号。内循环还是经常写错、要靠人盯着收拾的时候，先别接 cron、webhook 或监控告警去自动拉 agent——演讲里那句 `improve your loop before automating!` 说的就是这个先后顺序。
4. **特别盯那些“跑完了、没报错、结果却悄悄错了”的场景。** 这也是确定性检查最该补位的地方。拿数据分析和流水线场景做一般性的推演（这里说的是一类常见问题结构，不是我在某个具体项目上测出的结果）：一个分析脚本抛异常退出，大家都会注意；它正常跑完、退出码为 0，但因为边界条件把一批非法区间过滤错了，下游可能拿这份结果继续做决策。契约里的不变量、输入输出的属性检查、差分比对（新旧两版实现对同一批样本的输出是否一致）和运行时断言，专门防的就是这种静默偏差。
5. **最后剩下的文字规则，用小规模配对 eval 决定去留。** 真正靠业务语境才能判断的东西——比如什么样的异常值得打断用户、某条合规例外何时适用——可以留在简短的 skill 或 rule 里，但像 `pstack` 要求的那样：固定一小组真实任务，跟不加这条规则的对照组在相同模型上各跑几次独立样本，能写机器断言的先写机器断言，差距落在噪声里就别急着把这段文字永久焊进上下文。

![落地流程图：从反复出现的评审意见出发，按类型、lint、契约测试到 CI 门禁逐级路由，少数业务判断配小规模配对 eval](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/poteto-software-factory-determinism-img-07-flowchart-review-to-check.png)

这些动作听起来一点也不像“工厂”。没有闪亮的控制台大屏，也没有一整页关于自主组织的口号，更多时候只是改一个类型定义、加几十行 lint 规则、补一个契约测试，然后删掉一段说了半天也管不住模型的提示词。

但也正因如此，作者自己在那条五分钟后补发的梗图里把谜底揭开了：所谓的“软件工厂”，剥掉营销外壳之后，差不多就是好的软件工程本身。Lauren 在推文里希望读者让 agent 去讲清楚这七层里的概念，再亲手把它们实现进仓库——我理解这句话比七层列表本身更重要。模型还会换，agent 工具的形态还会变，“软件工厂”这个词哪怕明年真按她的愿望死掉了也没关系；一个工程师知道自己团队里哪条约束在保护质量、这条约束现在住在类型里、lint 里还是某段提示词里、以及它没被写住的地方谁在兜底——这种判断力的价值，不会跟着热词一起折旧。

## 参考资料

- [Lauren Tan 原推文：告别“软件工厂”与七层清单](https://x.com/poteto/status/2130046873268334977)（2026-12-07）
- [Lauren Tan 同串自回复的 Always Has Been 梗图](https://x.com/poteto/status/2130048297712636033)（2026-12-07）
- [AI Engineer 官方演讲页《All Code Is Slop (Except Mine)》与讲稿导读](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine)（对应 [YouTube 演讲原片](https://www.youtube.com/watch?v=O_zcc6Xl12g)，2026-11 月 AI Engineer Code Summit）
- [pstack 源码：create-formal-verification-skill/SKILL.md](https://github.com/cursor/plugins/blob/main/pstack/skills/create-formal-verification-skill/SKILL.md)（cursor/plugins，2026-12-29 访问）
- [pstack 源码：poteto-mode 的 Eval playbook](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/eval.md)（cursor/plugins，MIT 许可）
- [FoundationDB 官方文档：Simulation and Testing](https://apple.github.io/foundationdb/testing.html)
- [Antithesis 官方文档：Welcome 与接入条件](https://antithesis.com/docs/introduction/welcome/)，以及 [How Antithesis works 原理页](https://antithesis.com/docs/introduction/how_antithesis_works/)
- [Antithesis Bombadil GitHub 仓库](https://github.com/antithesishq/bombadil)与 [Bombadil 官方手册](https://antithesishq.github.io/bombadil/)
- [Leslie Lamport 的 TLA+ 主页](https://lamport.azurewebsites.net/tla/tla.html)，[Lean 官方网站](https://lean-lang.org/)，[Z3 GitHub 仓库](https://github.com/Z3Prover/z3)
- 12 月 6 日“软件工厂”争论背景（二手公开整理，原帖数字与归属以原平台为准）：[Airebao 对 Zohar Einy 与 poteto 分歧的整理](https://airebao.com/item/69027)、[AI Timeline 12 月 7 日英文议题简报](https://aitimeline.news/en/English-Topics/2026-12-07-X%E8%8B%B1%E6%96%87%E7%83%AD%E7%82%B9%E9%80%89%E9%A2%98%E7%AE%80%E6%8A%A5/)、[Code Echo 12 月 8 日时间线复盘](https://assertion.github.io/2026/12/08/ai-twitter-hots-en)
- 站内相关阅读：[《清理仓库说明书的 Agent，删掉了关键规则，还把答案写进了考题》](https://ntlx.github.io/articles/poteto-agent-prose-audit)，[《软件工厂的行李清单》](https://ntlx.github.io/articles/open-software-factory)
