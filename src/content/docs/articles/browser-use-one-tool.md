---
$schema: starlight
title: 32 个助手，50 分钟，删掉 16 个
description: "browser-use 1.0 把 24 个浏览器工具换成一个 python 工具。比\"少即是多\"更可用的做法，是先跑 7 个真实任务、读轨迹、删掉没人调用的助手；被删掉的其实是框架替模型提前做好的决定。"
date: 2026-12-11
category: ai-agents
primarySourceUrls: ["https://browser-use.com/posts/browser-use-1-0"]
---

2026 年 4 月 16 日，Browser Use 的 Gregor 提交了一个叫 `harnesless` 的侧项目，404 行 Python。一个 daemon 维持着到 Chrome 的单条 CDP websocket，模型写 Python，`cdp("Domain.method", ...)` 能触达 Chrome 能做的任何事。

第一版还是带了 32 个助手函数，包括他们原有的 indexed-DOM 工具：`get_dom`、`click_element`、`type_in`。Gregor 拿它跑了 7 个真实任务——Upwork、X、Google Flights、Hacker News、Netflix，外加一个 iPhone 对比。

模型一次都没调用这些助手。

50 分钟后的一次提交写着原因：每次 DOM 交互都走了 `js()` 加一个现写的 selector，从没走 indexed-DOM 助手。那一次改动了 16 个函数出去、4 个进来，32 变成 20。

这个侧项目后来成了 browser-use 1.0 的起点。到 2026 年 11 月 10 日，这个库把 24 个浏览器动作换成 1 个主工具 `python`：一个持久 REPL，browser-harness 的助手和裸 `cdp()` 已经预导入。官方 release 说一共删了 136,905 行、加了 29,601 行，跨 554 个文件，178 个 Python 文件缩成 43 个。

![文章核心信息图：工具数从 9 涨到 29 再落到 3，库规模回到八成缩减](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-browser-use-one-tool-img-00-infographic-core-summary.webp)

## 两张 bench 表，回答的不是同一个问题

原文开头给的是：同样三个模型，在 BU Bench v2.1 上比 0.x 高 14 到 33 分，成本低 2.7 到 5.2 倍。作者紧接着自己加了限定：这覆盖整个 release、每个模型只跑了一次，而且默认模型、浏览器、步数上限都变了，所以工具改动不能独占这份涨幅。

更完整的一张表在官方 release 里。BU Bench v2，60 个任务各跑 3 次，2026 年 11 月 9 日，云浏览器：

| agent | 分数 [95% CI] | 美元/任务 | 秒/任务 |
|---|---|---|---|
| browser-use 1.0（`mode='ultrafast'`） | 62.5 [58.3, 66.5] | 0.070 | 650 |
| Browser Use Pi（同一窗口） | 56.3 [50.2, 62.4] | 0.082 | 743 |

这一组看着也赢。但那个窗口撞上了 OpenAI 故障：Pi 的 180 次运行里丢了 18 次给 provider error，1.0 只丢了 1 次——它自己 14 次失败中的 13 次，被一次重试救回来了。把 provider error 排除后再做配对差，分数只高 1.1 分，置信区间是 −3.2 到 +5.7，跨过零；成本低 0.013 美元/任务，时间少 114 秒/任务。release 自己的结论是 "Same quality, cheaper and faster."

这两个数字说的是不同的事。14 到 33 分，比的是菜单时代的 0.x 和代码时代的 1.0。配对后的 +1.1，比的是 1.0 和 Pi，而 Pi 本身已经是让模型写代码的那类 agent。分水岭在从菜单改成代码这一步；跨过分水岭之后，两个走代码的 agent 质量差已经落在噪声里，剩下的差别是钱和时间。

同一个道理，[清单帮你挑论文，论文才告诉你成不成立](https://ntlx.github.io/articles/top-100-papers-attention-vs-evidence) 里也谈过：排名靠前量的是注意力，不是证据。这张表至少带了置信区间和样本量，问题出在别处——只看 62.5 和 56.3 这两个数，会漏掉它们各自到底在跟谁比。

## 菜单为什么会自己变长

他们最早的修法很朴素。2024 年 10 月 31 日第一个 commit，8 个文件、670 行、10 个动作。之后每个 bug 都变成一个新动作：`click` 打不开下拉框，就给它单独两个动作；要滚到某句话，就加 `scroll_to_text`；Google Sheets 给了六个。到 2025 年 6 月的 0.3.3，模型在 29 个里挑。29 个里 6 个是 Google Sheets 动作。

每个动作要付两次账。它的 schema 坐在每一次 prompt 里；而页面需要菜单没有的东西时，agent 就停住了，因为菜单是它触碰浏览器的唯一方式。他们在 2025 年 8 月从 Playwright 换到了裸 CDP，还加了 JavaScript 工具，但到 2026 年 10 月，库里仍然有 24 个动作。

这套做法能撑两年，是因为它看起来一直在进步：每个新动作都对应一个真实修复。问题在于，它把"这个页面需要怎么操作"的判断，提前挪到了框架作者手里，并且冻在发布那一刻。模型每次拿到的是作者几周前想好的选项，不是它自己看页面后能写出的程序。

![原文图表：工具数随版本先升后降，9 → 29 → 24 → 3](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-browser-use-one-tool-img-01-source-tools-per-release.png)

## 规则：读一遍改写不出来，才留

那个侧项目之后，他们定了一条很短的规则：只有当模型读一遍代码后改写不出来，才保留这个助手。

这条规则让一部分助手活了下来。核心仍长到 2,176 行，helpers 文件里有 26 个。作者也纠正了一个常被搞混的时间线：库一直到 11 月才删掉那 24 个动作，harness 先证明了概念，库晚几个月才跟上——不是同一天发生的。

这次缩小的幅度也不只看"工具数量从 24 降到 3"。同一份图表里的库规模显示，Python 行数从 launch 时的 1,574，涨到 0.13.14 的 67,599，再跌到 1.0 的 13,738；hello world 从 7 行、14 行回到 3 行。到 1.0 时约八成 Python 代码消失了，和 release 标题里那句 "80% of the library deleted" 对得上。

那 136,905 行是另一件事：它横跨 554 个文件，统计的是整个 release 的删减总量，比"Python 代码缩了八成"的范围大。原文没有交代它由哪些部分构成，所以我不会把它换算成"库小了八成"，两个数字并列出现时也应当分开读。

## 轨迹里的长尾，比标题数字薄

更能说明问题的是那 199 条轨迹。2026 年 11 月 13 日一次 BU Bench v2.1 运行，统计到 12,976 次代码调用、约 47 个不同的 CDP 命令。出现最多的前五个，恰好是助手已经包住的；图表里列出的前三个是 `Accessibility.getFullAXTree` 126 次，`DOM.getBoxModel` 107 次，`Input.dispatchMouseEvent` 54 次。

剩下"没人设计过"的那批，出现次数很小：`Network.enable` 8 次，`Page.stopLoading` 6 次，`Network.getResponseBody` 3 次，后面三个各 1 次。所以这张图不能读成"长尾占大头"。它证明的是长尾客观存在——有些任务会走到作者事先没设想的路径上——但分布的重量仍在前几项。

![原文图表：199 条轨迹里 CDP 命令的分布，长尾出现次数只有个位数](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-browser-use-one-tool-img-02-source-cdp-command-tail.png)

要看清"开放式行动空间"，可以看一条具体轨迹。有个任务要去交易所统计页取两年的每日数据，页面加载卡死。agent 调 `Page.stopLoading`，看到 body 是空的，然后把卡住的脚本屏蔽掉、重新加载，这次 1.3 秒就回来了。接着它读了站点自己的 JavaScript，找到表格背后的 JSONP endpoint，按每批 30 个去取 730 个日期；有 30 个超时，它只重试那 30 个。整条任务在 3 分 33 秒时收尾，拿到 4,720 行、judge 分 0.92。

这里没有哪一步是预先写好的动作。是模型先诊断"页面为什么空"，再决定绕过页面直取数据，最后只补失败的那部分。换回菜单式的框架，这个任务多半会卡在"没有对应动作"上。

![原文图表：交易所任务单条轨迹的时间线，卡死、屏蔽脚本、找 JSONP、只重试失败的 30 个](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-browser-use-one-tool-img-03-source-trace-exchange-task.png)

## 删掉的是提前做好的决定

把两件事放一起看：菜单越修越长，是因为每次都想在发布前替模型决定好"这个页面该怎么动"；1.0 把这些决定从发布前挪回了运行时。他们自己的图注写得很直白：framework 在作者时间被冻结，harness 在运行时被塑形。

这就是我读完后最主要的判断——这次 release 删的不是 24 个工具，而是框架替模型提前做好的那一批决定。工具数量只是它的可见结果。

这个判断也解释了那个"缺函数就自己补"的机制。harness 里同时给了 agent 普通的 Read/Edit/Write 和 CDP 访问权限，所以它缺 `upload_file()` 时做了任何写代码的人都会做的事：grep `helpers.py`、加这个函数、重跑，文件从 192 行变成 199 行。作者的说法是，它不是在从零写新程序，只是在补那一个缺失的函数，就像修一个缺失的 import。同样地，一个广告库任务里，它把 `Animation.setPlaybackRate` 设成 100，让弹窗不再耗时间，收集到 140 个 ID，再把速率恢复成 1 并打印一句"restored animation rate"。没人给它写过这条清理规则。

这种自由带有成本。release 明确写了一句话：这不是沙箱。助手文件会被 agent 改写，这意味着同一个任务可能走出不同的代码路径、留下不同的 helper 文件。对要做重放、审计、可复现的生产管线来说，这是真实的代价，而原文谈的主要是自由这一面。

## 有一格，工具仍然赢

不是所有事都适合让模型自己写。验证码就是一个反例。在 staging 的 Ultrafast agent 上，一段解释验证码的 prose prompt 在 hCaptcha 上 0 比 3；而专门的 `solve_captcha` 工具 6 比 6。作者说这是单 vendor 的小测试，并解释工具为什么赢：它用一条页面够不到的自定义 CDP 命令，翻转了浏览器内部的 solver 开关。

所以他们给出的规则很短：agent 已经有的原语，写 prose 让它自己用；没有的，就造工具。这条规则比"删掉所有工具"更准确——它问的是"这件事能不能从模型已有的通道做到"，而不是"工具的数量应不应该少"。

## 搬到远程工具，会掉一半

这套做法能成立，靠一个前提：本地有一个通用、有特权的通道。CDP 能触达 Chrome 能做的任何事，模型写几行代码就能组合出新能力。远程的 MCP 工具没有这个等价物——HTTP API 就是唯一入口，schema 就是接口本身。你不能让模型"绕过"一个远程服务的接口去直连它的数据库。

能搬的是那条方法：跑几个真实任务、读轨迹、统计哪些助手真被调用、删掉没人用的。原文最后给的建议就是这个：记录你自己的 agent 实际调用了哪些助手，然后删掉其余的。这条方法对任何 agent 框架都成立。

![迁移边界：开放底层可以删助手，远程接口的 schema 就是唯一的门](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-browser-use-one-tool-img-04-framework-remote-tool-boundary.webp)

不能整体搬的，是"让模型绕过 schema 直连底层"。它要求底层本身是开放、可组合、且对 agent 有权限的。我维护 MCP 服务时也碰到过同一种张力：工具太少，模型绕不开；工具太多，schema 挤满 prompt、还把它的判断提前锁死。browser-use 的答案只对第一类问题有效——当底层开放时，少给工具是安全的；底层不开放时，工具就是唯一的门。

## 怎么试，以及怎么读它

`uv add browser-use`，设 `BROWSER_USE_API_KEY`，或者用 `llm=` 传入自己的模型，hello world 就是三行。所有依赖被精确 pin、lockfile 进仓库，代价是跟别的 pin 冲突时装不进去。

至于读数：把 33 分当成"1.0 无敌"会读错。它比的是菜单时代；配对后跟同类代码 agent 的差距落在噪声里。更值得拿去用的是那次 7 个任务、50 分钟的实测——它换来的答案落在"哪些助手还活着"上，而不是一个更小的工具数字。工具数量很容易被人盯着改，助手有没有被调用，才是能在你自己仓库里复现的检验。

菜单最贵的地方不是它有 24 项。是这 24 项都在你发布之前，由别人替模型想好了。

## 参考资料

- [browser-use 1.0: Why We Replaced 24 Agent Tools With One](https://browser-use.com/posts/browser-use-1-0)（Magnus Müller，2026-11-20）
- [browser-use 1.0.0 release notes](https://github.com/browser-use/browser-use/releases/tag/1.0.0)（BU Bench v2 表格、配对区间、默认值与供应链策略）
- [The Bitter Lesson of Agent Harnesses](https://browser-use.com/posts/bitter-lesson-agent-harnesses)（四文件 harness、自愈循环、作者时间冻结 vs 运行时塑形）
- [Closer to the Metal: Leaving Playwright for CDP](https://browser-use.com/posts/playwright-to-cdp)（Playwright 的 node relay 与三处状态漂移）
- [The Bitter Lesson of Browser Agents](https://browser-use.com/posts/bitter-lesson-browser-agents)（从预定义 state/action 到复用成熟 coding harness）
- [让浏览器 Agent 点完提交以后](https://ntlx.github.io/articles/browser-agent-completion)（结果核验：点到按钮与记录真正保存之间的距离）
- [读 OpenRouter 工具调用评测指南：把"通过"读准确](https://ntlx.github.io/articles/tool-calling-correctness)（把"通过"拆成不同层次来读）
