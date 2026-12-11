---
$schema: starlight
title: 一百个 Agent 都编译通过，剩下的问题更贵
description: Lovable 自测每天约一百万个 sandbox，把 Vite 重写成 Rust 后内存降到三分之一到八分之一。这套工程量指向的是一条按信号强弱排列的验证链：编译、预览、轨迹回放、有人付钱，越往后越贵。
date: 2026-12-11
category: ai-coding
primarySourceUrls: ["https://latent.space/p/lovable/"]
---

Latent Space 给这期节目写的导语里有一句话，比节目本身传播得更广：

> Give 100 coding agents the same problem and you can throw out every answer that fails to compile. What if all 100 pass?

一百个 agent 同时解一个问题，编译不过的直接扔掉。这个策略很干净，问题是：如果一百个全通过了呢？

设问来自主持人，不是 Lovable CTO Fabian Hedin 的原话。Fabian 在节目里给出的版本更朴素：只要你能验证自己在做什么，就可以开始并行扩展；验证信号很差的时候，并行和长时程都会变成噪音。差别在于，主持人把问题停在“编译通过之后怎么办”，而 Fabian 的回答把整个产品的工程量指向了那个“之后”。

这场访谈连同它链接的几篇 Lovable 工程博客放在一起读，会看到一件对不上的事。这家公司对外卖的说法是“最后一件软件”（the last piece of software），Fabian 解释为“我写的最后一件软件，之后它会把其他软件都写出来”。但被反复重写的不是生成器，是一套验证与运行的基础设施。这些设施可以按验证信号的强弱排成一条链，从最便宜的一端走到最贵的一端。

![验证链：越往后越贵](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-lovable-last-piece-of-software-img-00-infographic-core-summary.png)

## 那笔没人算的内存账

Lovable 的 preview 不是静态页面。它是一个跑着你应用的开发服务器，支持热更新。底下的引擎是 Vite——行业标准，本身没什么问题。问题出在规模上。

按官方博客的说法，他们每天要启动大约一百万个 sandbox，每个 sandbox 对应一个 preview，不停地创建和销毁。而每个 Vite 实例都会带一个 JavaScript 运行时、往项目里装一套工具链，还要占住一大块内存。一个开发者在一台笔记本上跑 Vite，占几百兆还是几 GB，基本无所谓。乘上一百万，这笔账就换了性质。

于是团队里一个工程师提出：把 Vite 用 Rust 重写。Fabian 的第一反应是去翻 Vite 的源码，跟他说先等等。一周之后，这个人拿出了能跑的版本。

重写出来的东西内部叫 OJ（Orange Juice），是一个 Rust 单二进制。它读你已有的 `vite.config.ts`，通过一层兼容桥运行真实的 Vite 插件，把一个 Node.js 应用驱动的 Rust 打包器，改成了从文件监听到 websocket 全部用 Rust。官方公布的对照数据里，一万个组件的合成项目上，OJ 冷启动 1.2 秒，Vite 4.9 秒；内存约 115MB 对超过 1.5GB。两个真实开源项目不改配置直接跑：Excalidraw 是 0.8 秒对 2.3 秒、288MB 对 2.4GB；Twenty 这个约一万五千模块的 CRM 前端是 10.2 秒对 11.3 秒、1.5GB 对 4.9GB。

官方自己在博客里承认了一处口径差：Vite 的冷启动数字包含了 `vite-plugin-checker`，那个插件会在后台 worker 里跑 `tsc`，把类型错误覆盖到浏览器上；OJ 暂时不支持它，所以跳过。也就是说，速度对比不是完全同口径，官方并没有把这一点藏起来。

但官方强调的重点不是速度，是内存：

> the number I care about the most is memory and it is what decides how many previews can run at once: OJ serves these apps on a third to an eighth of Vite's memory.

这段话把工程目标说清楚了。冷启动快，让单个 preview 感觉即时；内存低，才决定同一台机器能同时开多少个 preview。在一个每天创建和销毁一百万个 sandbox 的系统里，后者才是硬约束。

生产环境的实测数据也印证了这个方向：从打开 preview 到应用可用，中位数从 17.4 秒降到 8.0 秒；sandbox 的获取时间从 14.5 秒降到 3.0 秒；dev server 进程本身的内存，比 node/Vite 少大约 6.5 倍。这些数字全部来自 Lovable 自己的披露，没有第三方复现——这是一条需要记住的边界。

## 重写之所以可行，是因为它可验证

这里有一个值得问的问题：为什么“重写 Vite”这样一个听起来荒谬的决定，能在一个星期里变成能跑的版本？

Fabian 在节目里给出的理由是：它是一个 build tool，是一个编译器。只要输入和输出对得上，你就是对的。听起来轻，但它点出了重写可行性的来源——这个系统有一个可以比较的接口。你不需要说服任何人它“更好”，只需要让同一份配置、同一批应用，跑出同样的结果。

这个条件在软件系统里并不普遍。改写一个推荐系统，你很难说清“输出对得上”是什么意思；改写一个审批流程，正确性分布在组织里，不在代码里。但 build tool 的输出是文件，是可复现的产物。OJ 的兼容性承诺之所以能写成一句硬话——“your app runs unchanged”——正是因为这条链的尽头有一个确定的比对点。

作者 Rafael Amorim 在自己的博客里写得更直白：他做这件事的起点不是 Lovable，而是自己工作时的挫败感。他在另一个仓库里看着 agent 一遍遍跑 `vite build`，每个构建进程都占着几 GB 内存；后来用多个 agent 在不同 worktree 里并行干活，机器开始大量使用 swap。他想解决的是这个。他也老老实实写了这个项目的状态：experimental，README 还写着 use at your own risk。

还有一个细节藏在持久化缓存的讨论里，它最能说明“验证不是免费的”。有些 Vite 插件不只是转换文件，还会在内存里留下状态。零运行时 CSS-in-JS 的 wyw-in-js 会把组件的样式抽出来存在一张内存表里，并追加一个指向虚拟 `.wyw-in-js.css` 的 import，由插件自己的 load hook 提供服务。如果你只缓存转换后的代码，不重跑 transform，那么热重启之后代码仍然 import 那个虚拟样式表，但插件的表是空的，每一个 import 都 404，应用根本挂不起来。

修复办法是只对这类模块重新跑 transform：缓存命中时检查它是否 import 了一个磁盘上不存在的路径，这正好是“插件提供的虚拟模块”的特征，如果是，就重跑这个模块的 transform 把插件状态填回去。其余绝大多数模块照常走缓存。这不是一个漂亮的抽象，而是一条被真实应用教出来的规则。

## fork 一台正在运行的计算机

OJ 解决的是“每个 preview 该占多少资源”。下一个问题是：agent 试了一条路，发现不对，怎么退回去？

只保存源码文件不够。正在运行的进程、内存状态、数据库，都得留住。Lovable 的做法是让 sandbox 变成有状态的：把整台机器的内存、CPU 状态和磁盘做 checkpoint，需要时再恢复。这套底层能力后来有了名字，叫 Camille，用来 fork 和合并整台正在运行的计算机。

有了它，很多功能才成立。Drafts 就是最直接的一个：你可以把整个应用连同数据库复制一份，想复制多少次都行，每个 draft 有自己的对话和 preview，接受之前不会有任何东西上线。这听起来像“多开几个标签页”，但底层是在复制一个可运行的现场，而不是复制一堆文本。

对 agent 来说，这件事的意义更大。Fabian 在节目里描述的系统里，agent 之间可以互相通信，计算机可以被 fork，任务可以并行——一百个 agent 解同一个问题，各自探索不同的方案，最后合并回一个结果。他同时给了这个能力的前提条件：**只要你验证得了，就可以扩展出去**。如果没有信号，并行只会放大噪音。

## 轨迹只分支，不合并

到这里，“验证”还停留在“看结果”。Lovable 的 Chats 架构把验证往深处推了一步：他们要能回答“agent 当时到底看到了什么”。

![Chats 把 workspace 级任务分发给项目 builder，两个方向都是 ACP 通知](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-lovable-last-piece-of-software-img-01-framework-chats-fanout.png)


他们把每个 agent 的对话记成一条轨迹（trajectory）：只追加、不可修改的事件日志，每个事件只带一个指向父事件的指针。这个设计直接照着 Git 来：顺着 parent 链往回走就是完整历史，命名的 head 指向每条线的最新位置。好处是 fork 几乎免费——在任意一个 iteration 边界上新建一个 head，第一个事件记下 fork 点作为 parent，新的轨迹就继承了之前所有事件，一个 event 都不用复制。

![fork 是一次 head 重定位：第一个事件记下 fork 点作为 parent](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-lovable-last-piece-of-software-img-02-flowchart-trajectory-fork.png)


他们刻意没做的一件事是合并。官方写得很清楚：两条 agent 历史合并的语义不清楚，把两股独立的思考、工具调用和结果交错在一起，“到底是什么意思”没人能定义。所以轨迹只分支，agent 之间共享结果靠消息传递，不靠 merge。

这个选择背后是一个很实用的判断：**验证之所以可能，是因为你能重放**。他们用事件日志而不是状态快照，原因就是快照会把你锁在“对话”的某一种表示里，而日志允许每个消费者推导出自己的版本——builder 的 prompt、浏览器的渲染、一次评测的重放，全部从同一批事件生成。压缩（compaction）也不是删掉历史，而是写成一对 PromptCompactionStart / PromptCompactionEnd 事件，摘要本身跑在一条旁支轨迹上，再由 agent 在下一个边界“承认”进自己的历史。

规模上，这不是一个小系统：官方说工作日常态下每天大约追加 5 亿个事件，覆盖约 260 万次用户轮次。

而它最漂亮的一个副产品是“可丢弃的进程”。在任意 iteration 边界停下来，轨迹里已经有了下一次迭代需要的全部信息，进程可以直接退出，不写 AgentDone，那个还没闭合的 agent 块本身就是“还有活要接着干”的信号，再由控制面发一条唤醒继续。sandbox 和 agent 进程是分开的，agent 死了就从仓库重建。官方的说法是：agent 进程是可丢弃的，工作留在轨迹里和 git 里。

![draining 节点在迭代边界 suspend，新部署节点用同一 trajectory resume](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-lovable-last-piece-of-software-img-03-flowchart-suspend-resume.png)


这一点回答了长跑 agent 才会碰到的问题：验证的对象不是进程，而是那条可以重放的历史。

## 他们反过来把 harness 做薄了

如果只读到这里，很容易得出一个结论：harness 越厚越好，制度越完整越可靠。我在[《你不是模型，你就是 Harness》](https://ntlx.github.io/articles/agent-harness-glossary)里写过同一个模型换个 harness 判若两人，也在[长跑 agent 那篇](https://ntlx.github.io/articles/anthropic-long-running-agent-harness)里写过它需要像交接班一样可靠的制度。这个方向没错，但并不是所有问题都要用这一种回答。

Fabian 在节目里给出的是反方向的经验。他说，尤其是在 harness 这一层，他们最后**把 harness 做薄了很多**（de-harnessing a lot）。理由很实际：他们要在不同模型之间来回切换，而为一个模型精心优化过的 harness，到了下一代或另一个模型家族，那些工作可能整个作废。所以他们花了很多力气让自己的系统能快速适配任何一个模型，围着模型去调整，而不是过度去 steer 模型。

这段话和 Anton 在官方博客里的回述，讲的是同一段经历的两个版本。早期 Lovable 想为“未来的模型”造系统，工程师 Mårten Wiman 做了一个很复杂的异步设计，agent 可以创建任务、派给子 agent。结果是：约束更少的 agent 会陷进技术兔子洞，出错，而且没有可预期的完成时间。给它们更多自由，反而让产品更不可靠。他们的处理方式是删掉几乎全部 agent 代码，退回“一个用户请求对应一条相对可预测的工具链”。

2024 年他们用不了原生 tool calling，只能让模型用 `<lov-write>` 这样的 XML 标签包住代码，事后再解析。听起来很土，但它有一个好处：步骤可预期，结果可检查。

现在 Fabian 给的建议是“build for what works today”。常被读成保守，但在这篇材料的上下文里，它更像一个成本判断：为一台还不存在的机器优化 harness，收益不确定，而把今天的智能接进一个能验证的系统里，收益是确定的。

所以 harness 的厚薄不是价值观问题。Anthropic 那条路线把制度做厚，回答的是“长跑怎么不跑散”；Lovable 这条路线把 harness 做薄、把不变的东西（轨迹、计算机状态、真实的业务信号）做厚，回答的是“换模型之后这套还成立吗”。两者在问不同的问题。

## 最贵的一层：有人愿意付钱

前面几层验证，都能被机器执行：编译、类型检查、preview 能打开、轨迹能重放。但 Fabian 说得很清楚，这些都不是一个生意。

> the business is, uh, are you actually providing value for, for your users? And verifying that I would say is quite a hard problem actually.

他给的数据是：80% 的用户来 Lovable 是为了给别人创造价值、并以某种方式变现。当他们要做这件事时，“捕获代码里的构建错误”是不够的——一个没有报错的页面，可能根本没人愿意为它付钱。

这解释了为什么 Lovable 的产品线在往“业务能力”上长：支付、analytics、自动 A/B 测试，再到营销、销售外联、客服 agent。这些功能表面上看是“增长工具”，但在这个框架里，它们是验证链里最贵的那一层——它们提供的是“这个东西有没有用”的信号。我在[《Lovable 把获客接回了产品迭代》](https://ntlx.github.io/articles/lovable-growth-tools)里关注的是同一批工具把获客反馈带回产品；换个角度看，它们也是把最贵的那层验证信号接进迭代回路。而且这一层的信号天然慢：Fabian 自己说过，对做业务的人来说，测试可能是“客户有没有真的付钱”，那比跑一遍 TypeScript 要花长得多的时间。

还有一个更底层的数字能说明他们为什么在意“卡住”这件事。官方另一篇博客里提到，早期卡住的用户离开平台的概率是 4 倍。对一个非程序员来说，卡住意味着已经走进了一片自己不熟悉的区域，没有“手动补一下”的退路。所以他们的目标不是“代码正确”，而是“人没有卡住”。每天大约有 20 万个项目被创建；一个应用没做出来，往往不是因为编译报错，而是因为人放弃了。

![技术用户绕开卡点继续推进，非技术用户在同一处停下并放弃](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-lovable-last-piece-of-software-img-04-comparison-persona-stuck.png)


为了让“卡住”可被机器识别，他们用 LLM judge 去判断一段对话是不是在原地打转——连着几条消息问同一件事、抱怨实现、或者在一个本来会继续的会话里放弃。识别出来以后，一部分交给 Lovable Stack Overflow（一个按问题-解法组织的知识库），早期版本把卡住率降了 5%、发布率提高了 2%。

## 让 agent 自己报告卡在哪

验证链里还有一类失败，机器看不见，人也不知道：agent 被工具本身卡住了。

Lovable 的做法有点反常。他们给 agent 加了一个 `vent` 工具——让 agent 在被工具、文档或平台行为实质拖慢时，用自由文本把它说出来，直接发进 Slack 的 `#agent-vents` 频道。作者的形容是：如果这个 agent 是个普通员工，它大概早就在抱怨工作条件了。

![vent--send_feedback 的触发条件：工具、文档、平台行为造成实质拖慢](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-lovable-last-piece-of-software-img-05-framework-vent-tool.png)


结果比预想的更有用。大约 20% 的消息值得一个可合并的 PR，自动 PR 的假阳性率大约 50%，但分诊成本低，最终每天大约有 10 个修复被合并，没有一行代码是人写的——人只负责审查和合并。更意外的是，vent 的数量峰值和平台故障相关，有些情况下比他们其他的自动告警更早触发。

最好笑也最能说明问题的一条：某个 agent 在几分钟内从同一个项目连发了 43 条 vent，起因是它意识到自己误报了，想撤回，但没有“撤回 vent”的工具，于是用它发了一条新的 vent 来解释，形成了道歉死循环，最后第 43 条元 vent 促成了一个自动 PR——限制每个 agent 每条消息最多发一条 vent。

这个插曲暴露了一个设计上的问题：验证不只发生在“结果对不对”这层，也发生在“系统有没有给出正确的表达渠道”。agent 没有撤回按钮，就只能用仅有的通道反复说话；这不是模型不够聪明，而是工具的可表达性有缺口。

这一篇博客里还有一条经验更该记住，是关于维护知识库的。用 AI 频繁自动更新知识文件，会退化成 AI slop；而且知识会过期——一条关于某个 React 包的解法，下个季度包升级了就悄悄变成错的。他们的做法是随机抽掉条目做持续的 A/B，效果差或为负的删掉。这和“记住更多”是相反的方向：验证系统也需要清理。

## 剩下的是跟人打交道

节目最后，主持人问下一个基础设施层面的“白鲸”是什么。Fabian 的回答是：软件这一层已经解决了，下一个是业务本身。比如注册公司——爱沙尼亚有一个不错的 API，他们可能会在那里做点什么。但这类事情的关键是，它们没法只靠写代码解决，得跟人打交道。

这场访谈读到最后一问，Fabian 的回答把话题推到了别处。“最后一件软件”是一个关于生成的 slogan，估值 130 亿美元、年化收入 6 亿美元、7000 万项目、每月 10 亿次访问，这些数字都在支持这个叙事。但它的工程量并不集中在“生成”上。OJ 为了把每个 preview 的内存从 GB 压到百兆级；Camille 为了能 fork 一台正在运行的机器；trajectory 为了让每条 agent 历史可以重放；vent 工具为了把“卡住”变成一个可收集的信号；增长工具为了把“有没有人付钱”接回产品迭代。这些都在做同一件事：把一个能被检验的世界搭起来。

而验证的每一层都比上一层更贵、更慢、更接近现实。编译通过是免费的那一层，一百个 agent 都通过，也只是刚刚走完了最便宜的一段。难的部分是后面那些没法用 `tsc` 跑出来的：有人愿不愿意用，用了以后愿不愿意留下，留下以后愿不愿意付钱。这些没法被一个更快的编译器替代。

“给 agent 注册一家公司”听起来像个笑话，但它指出了同一个方向的下一个边界：验证链的尽头不在代码里，在现实世界里。那里没有可以重放的轨迹，也没有可以 fork 的现场。

## 参考资料

- [Inside Lovable: Engineering the $13B Vibe Coding Machine — Latent Space × Syntax.fm Special](https://latent.space/p/lovable/)（节目页，2026-12-10）
- [Faster previews, soon powered by OJ](https://lovable.dev/blog/faster-previews-oj)（Lovable 官方技术博客，2026-09-15）
- [Introducing oj: your Rust native replacement for Vite](https://rapha.land/introducing-oj/)（Rafael Amorim，2026-08-24）
- [How we built Lovable, and why we keep rebuilding it](https://lovable.dev/blog/how-we-built-lovable-and-why-we-keep-rebuilding-it)（Anton Osika，2026-11-04）
- [Inside Chats: How Lovable's Agents Work Together](https://lovable.dev/blog/how-lovable-agents-work-together)（Lovable 官方技术博客，2026-09-24）
- [We Gave Our Agent a Vent Tool](https://lovable.dev/blog/we-gave-our-agent-a-vent-tool)（Lovable 官方技术博客，2026-05-21）
- [Now you can explore any idea in parallel without touching what's live](https://lovable.dev/blog/introducing-drafts)（Lovable 官方公告，2026-11-16）
