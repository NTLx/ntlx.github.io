---
$schema: starlight
title: "协议变薄，客户端变重：读 Philipp Schmid《Why I'm Bullish on MCP for 2027》"
description: Philipp Schmid 看多 2027 年的 MCP，列出 Code Mode、Skills、Events 和 Apps 四张牌。对照官方规范与采用数据核查后，我更关心的是：协议本身变无状态了，状态却都堆到了客户端身上。
date: 2026-12-28
category: ai-agents
tags: ["MCP", "AI Agents", "Agent Skills", "Context Engineering"]
primarySourceUrls: ["https://x.com/_philschmid/status/2125945282072297794"]
---

MCP 的 `2026-07-28` 版规范刚做了一件事：把有状态会话从协议里拿掉，让连接变成无状态。Philipp Schmid 在 11 月 26 日的长文 [Why I'm Bullish on MCP for 2027](https://x.com/_philschmid/status/2125945282072297794) 里，把这件事列为他看多 MCP 的证据之一。我在八月写过一篇[《MCP 2026-07-28 规范解读》](https://ntlx.github.io/articles/mcp-stateless-spec-review)，当时关注的也是无状态化怎么让 MCP server 更容易跑在云原生基础设施上。

但把 Philipp 这篇文章从头读完，再对照 MCP 官方规范和各家客户端文档看一遍，我注意到一个他没有明说的张力。

无状态化只发生在协议的连接层。Philipp 看好的四张新牌——Code Mode、Skills over MCP、MCP Events、MCP Apps——每一张都在往客户端这一侧塞状态：代码执行沙箱、带哈希校验的本地技能缓存、要持久保存并定期续订的事件游标、嵌在聊天窗口里的有状态 iframe。协议变薄了，客户端变重了。

这不是坏消息。恰恰相反，这是我认为 Philipp 方向判断大体成立、但论证重心放错了地方的原因。MCP 接下来真正值钱的部分，不在于它能在多少场景里替代命令行，而在于它开始把「工具调用之外的运行时问题」收进同一个协议；而代价是，「最强的 MCP client」不再是一个能发 HTTP 请求、拼 JSON schema 的薄壳，得是一套能管沙箱、权限、缓存、订阅和并发任务的运行时。

下面四张牌值得逐张拆开看。核查中我也发现原帖有几处数字和时效口径已经变化，放在一起谈，比单纯复述原文更能说明问题。

![协议变薄，客户端变重：MCP 四大扩展与客户端采用全景](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-mcp-bullish-2027-img-00-infographic-core-summary.webp)

## Code Mode 省的是上下文，但 MCP 真正给的是「凭证不进沙箱」

Philipp 批评传统 tool calling 的理由很直接：真实任务往往要连续调好几次工具，列出一堆工单，拿细节，查报错，写总结。每次工具往返，中间结果都得倒回模型上下文。跨两个 MCP server 做数据关联时，模型上下文被迫充当临时数据库。

Code Mode 的解法是把工具包进一个沙箱，让模型写一段脚本去串联调用，过滤、聚合、并发请求都在脚本里做，最后只把结果摘要返回给模型。这里的关键是类型契约：server 除了 `inputSchema` 还声明 `outputSchema`，客户端就能提前生成带类型的函数桩（typed stubs），工具直接返回 `structuredContent`，模型写代码之前就知道返回值长什么样。

![原文图示：2025 与 2027 年 MCP server 调用方式对比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-mcp-bullish-2027-img-01-comparison-mcp-2025-vs-2027.jpg)

方向我同意，Philipp 自己在另一篇讲 [Code Mode](https://www.philschmid.de/code-mode) 的文章里给的案例也说明它确实算账：Factory 把 Droid 1.0 切到 Code Mode 后，Terminal-Bench 4 准确率提升了 3.5 个百分点，模型支出降低了 15%。不过也得看到，他在同一篇文章里承认，很多现有 CLI 和 Agent Skills 是针对 bash 和人类可读文本设计的，直接搬进类型化代码执行环境并不好用。原帖把 OpenCode、Claude Code、Codex 等一串产品都归入默认采用 Code Mode 的行列，这更像是他对行业方向的概括；各家实际落地的编程化工具调用路径并不完全相同。

更重要的是，Code Mode 省上下文这件事，并不天然专属于 MCP。一段 JSON 只要能作为命令输出，写脚本调用 CLI 照样能在沙箱里过滤和关联。MCP 真正比 CLI 多出来的硬优势，Philipp 放在这一节后半段，我觉得反而该提到前面说：

1. **结构化的多模态返回。** 一次工具调用可以同时给代码返回 `structuredContent`，又给模型附上图片、音频或内嵌资源块，不用像命令行那样先把文件落到磁盘再拼路径。
2. **凭证留在客户端，不进沙箱。** CLI 和裸 `curl` 往往要求把 API key 放进环境变量或磁盘文件，模型写的代码一旦能读环境变量，密钥也就进了沙箱。MCP client 可以在沙箱外完成按用户的 OAuth 2.1 登录和细粒度工具授权，模型只调函数，碰不到原始凭证。

做过内部系统集成的人都明白第二条的分量。代码沙箱再隔离，只要密钥进了环境变量，prompt injection 就有办法把它读走。让授权发生在模型代码够不着的地方，这是协议级能力，不是换个 shell 语法就能补上的。

## Skills 搬进 MCP：版本同步解决了，信任边界变长了

Skills 和 CLI 曾经被视为杀死 MCP 的组合拳：工具调用靠 `SKILL.md` 按需读文件（渐进披露），动作靠本地命令行执行，不必把几十个工具定义一次性塞进提示词。Anthropic 官方给出的对照数据是，MCP 的 tool search 在多 server 场景下已能把工具定义占用的上下文削减超过 85%——这本身也是在回应「MCP 天生撑爆上下文」的旧批评。

Skills over MCP（扩展标识 `io.modelcontextprotocol/skills`，对应 [SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension)）的思路是：不要二选一，把 Skill 放进 MCP server 一起发。每个 skill 目录里的文件以 `skill://` 这类 URI 暴露为 MCP resource；连接时客户端调 `skills/list` 拿到 frontmatter 里的名字和简介，需要时再按需读取 `SKILL.md` 全文，或者按文件清单里的 SHA-256 摘要缓存到本地磁盘，文件哈希没变就不重新拉。

![原文图示：Skills 通过 skills/list 与 SHA-256 缓存接入 MCP](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-mcp-bullish-2027-img-02-framework-skills-bundled-mcp.jpg)

这里最值得说的不是「Skill 也能走协议了」，而是 **SHA-256 清单把版本同步变成了内容寻址问题**。我在 6 月写[《Claude Code 技能系统的设计哲学》](https://ntlx.github.io/articles/claude-code-skills-philosophy)时提过，给 Agent 写一个 `SKILL.md` 很容易，难的是让团队里几十个人、几十个仓库里的这份文件跟着工具一起更新。厂商在服务端改了 playbook，客户端发现摘要不一致就拉新版，这比手动 git pull 和拷贝文件夹靠谱得多。原帖说这件事时，Anthropic 的 Skills over MCP 刚进入 public beta；而按 [Anthropic 官方公告](https://claude.com/resources/articles/skills-over-mcp-tasks-and-more)的更新，**2026 年 12 月 18 日它已经 GA**：在 Claude 和 Claude Code 中可用，Pro、Max、Ultra 套餐默认开启，Team 和 Enterprise 默认关闭。

但我核对了 SEP-2640 的 Final 版正文，发现规范比 Philipp 画的理想流程谨慎得多，有三处细节值得写代码的人留意：

- **列表允许不完整。** 技能目录很大、按需动态生成或者不便枚举时，server 可以返回空的或部分的 `skills/list`。规范明确禁止 host 把空列表或部分列表当成「这台 server 没有 skill」的证明，因此 host 不能只靠启动时拉一次列表来建立完整目录。
- **不能凭 `skill://` 前缀认亲。** SEP 专门写了一句：host 不得仅因为资源 URI 带有 `skill://` scheme 就认定它是 skill，必须经由 `skills/list` 或 `skills/get` 返回的条目确认。这是一条防止 URI 命名被伪装的边界。
- **Team 与 Enterprise 默认关闭不是小事。** 因为服务端下发的 Skill 本质上是一段可执行的指令手册，厂商更新内容、哈希随之改变，客户端自动跟进。对个人用户这是省心的热更新，对企业租户则意味着「外部服务器可以在不经过代码仓库评审的情况下更新 agent 的行为指南」。默认关闭把这道决定权留给了企业管理员，很合理。

## Events：协议给了三种唤醒方式，平台先只接了最省事的一种

如果说前两项解决的是「调工具怎么省上下文、怎么同步经验」，MCP Events 解决的则是「agent 怎么不等用户开口就醒过来」。按 [MCP Events 官方文档](https://modelcontextprotocol.io/extensions/events/overview)，这块对应的 SEP-3415 本身已是 Final，扩展整体仍在 Beta 阶段。

Philipp 用凌晨 2 点的 P0 安全告警举例：server 上报事件，MCP client 在后台维护订阅、按游标断点续传、按 `eventId` 去重，收到事件后唤醒 agent 去查日志和上下文，先发一条排查摘要。协议设计了三种投递方式，对应三种部署现实：

- **Webhook（`events/subscribe`）**：客户端注册一个 HTTPS 回调地址，server 在有效期内往这里发签名 POST，适合远端常驻、用户不在线也要收事件的宿主。
- **Push（`events/stream`）**：客户端维持长连接，server 以 JSON-RPC 通知往下推，适合本地 stdio server 和一直开着的守护进程。
- **Poll（`events/poll`）**：客户端按服务端建议的间隔定时拉取，不需要公网地址、不需要保持长连接，服务端也不保存每个客户端的订阅状态，适合无状态/serverless 服务和简单本地工具。

![原文图示：MCP Events 订阅、签名推送与唤醒闭环](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-mcp-bullish-2027-img-03-flowchart-mcp-events-loop.jpg)

去对 [OpenAI 的 MCP Events 文档](https://developers.openai.com/plugins/build/mcp-events) 时，最让我觉得有嚼头的是这么一句：ChatGPT 当前支持 webhook 投递和回调验证，**不支持 polling、streaming，也不支持草案里的 `gap` 和 `terminated` 控制通知**。而且文档链接到的仍是 GitHub 上的 draft 规范，请求示例里回调地址写作 `delivery.url`，Philipp 文里的示例写作 `callbackUrl`。

这恰好印证了前面的主线：**协议列出了一整套菜单，但真正落地时，平台优先选把状态留在服务端、客户端只收消息的那一项。** Webhook 模式对客户端最友好——不用守长连接、不用自己跑定时轮询循环，收到 POST、验签、入队即可。

代价也都转嫁到了客户端的可靠性工程上。把 OpenAI 文档和官方 Events 指南里的要求放在一起看，一个敢半夜自动醒来的 agent，客户端至少得处理好五件事：

1. **回调地址不是填上就通。** OpenAI 在激活投递前会向回调地址发一次性短时 challenge，回显对了才算数；强制 HTTPS、校验域名解析出的 IP、拦截内网与本地地址、禁止跟随重定向，防的是订阅者借 server 之手攻击内网（SSRF）。
2. **断线恢复有边界，不能盲信游标。** 官方指南要求客户端持久化游标、重启后从上次位置恢复；但如果服务端已经跟不上游标，会返回 `truncated: true`，意思是这段历史没了，客户端必须改用工具重新查询权威状态。OpenAI 文档也提醒，不支持回放的事件类型返回 `cursor: null`，中断期间错过的消息协议救不回来。
3. **幂等与防自触发。** 事件可能乱序或重发（签名里带 `eventId` 和签名时间戳，每次重试要重新签名），所以写操作工具必须幂等。OpenAI 甚至专门要求测试一件事：agent 处理事件后在源系统里做的写操作，会不会又触发一个新事件，把自己推进死循环。
4. **payload 是不可信输入。** 邮件标题、工单正文、安全告警字段都可能藏着提示注入。官方文档直接要求把事件 payload 当作 tool result 同等级的不可信数据，进模型前先清洗或沙箱隔离，payload 里不许夹带「模型你该怎么做」的指令。
5. **唤醒之后落到哪条会话。** Philipp 提到 harness 可以把事件塞回原来的对话轨迹（比如接着排查那条故障线程），也可以每次告警新开一条隔离轨迹跑一段提示词或脚本。这个选择比传输协议本身更影响事故处理质量：塞回原线程能继承上下文，但也容易让旧偏见滚雪球；新开会话干净，却可能丢失前面已经做过的处置记录。

顺带一提，Anthropic 同一批宣布 GA 的 **Elicitation**（server 在工具调用中途弹表单或链接向用户要确认，比如删仓库前确认仓库名、跑破坏性 SQL 前确认成本）与 Events 正好是一对。Events 负责「该醒的时候把你叫醒」，Elicitation 负责「要做危险动作前先停下来问人」。只谈唤醒不谈停手，自动化越长越危险；这一点我在[《一个愿意替你修故障的 Agent，先得学会何时停手》](https://ntlx.github.io/articles/agent-proactive-action-user-control)里也谈过，协议层把确认动作标准化，比各家自己写弹窗逻辑好得多。

## MCP Apps 与「用 CLI 还是 MCP」：用户根本不是同一批人

MCP Apps（`io.modelcontextprotocol/ui`）想让 server 直接返回一段沙箱化的交互式 HTML（`text/html;profile=mcp-app`），在对话流里画一张可以筛选的延迟曲线，或者开一个发布看板，省得用户在四个浏览器标签页之间来回切。Google 的 [Antigravity 文档](https://antigravity.google/docs/mcp-apps/)确认它实现了这套开放规范，Slack 也宣布 [Slackbot 的 MCP client](https://slack.com/blog/news/slackbots-mcp-client) 正式 GA。

![原文图示：MCP Apps 在聊天中内嵌渲染 p95 延迟图表界面](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-mcp-bullish-2027-img-04-scene-mcp-app-sentry-chart.jpg)

但看 Antigravity 的具体实现，就能明白「统一 UI 协议」离「一次编写到处运行」还有多远。Antigravity 在开放规范之外叠了自己的私有扩展（`com.google.antigravity/ui`），用来支持侧边栏、整页视图和自定义文件查看器；它的限制也相当具体：每个视图对它的 server 同时发起的 `tools/call` 并发上限是 4，记在对话轨迹步骤上的持久化工具结果上限是 1 MiB（更大的数据集得让 iframe 自己去调 app-only 工具取），关闭视图时不会发 `ui/resource-teardown` 通知，应用必须自己及时保存编辑状态。iframe 是隔离沙箱、没有持久浏览器存储、CSP 默认拒绝——安全边界收得很紧，状态同步的活儿也就全留给了应用开发者。Slack 支持 MCP 客户端连接是一回事，各家宿主给不给同样的内嵌界面入口、给多大尺寸，又是另一回事。7 月我在对比 [Claude 与 ChatGPT 网页端接入 MCP 的体验](https://ntlx.github.io/articles/mcp-in-claude-and-chatgpt)时就发现，同一个协议在不同宿主里，光连接和授权 UI 就能差出一截，MCP Apps 只会把这种宿主差异放大到视觉层。

比 UI 争议更值得展开的是原帖开篇的一组增长数字。Philipp 把几家公司的数据摆在一起，读起来像「MCP 已经全面赢了 CLI」，逐一回查原文后，画面其实更有层次。

他提到 Linear 和 Notion 约一半 issue 和页面由 agent 创建，其中「约 240 万（2.4M）每周」的括号放在句子里，容易让人以为两家公司加起来或 MCP 渠道都有这个量。查 Linear 官方数据报告（[linear.app/data.md](https://linear.app/data.md)）可以看到，准确的数字是 2026 年 8 月 3 日当周「Agents & MCP」一类创建了 2,435k（约 243.5 万）个 issue，「People & integrations」创建了 2,481k（约 248.1 万）个，前者占合计的约 49.5%。这里有两个口径必须讲清：一是统计项叫 **Agents & MCP**，不是纯 MCP 调用；二是 Linear 另一篇[增长复盘](https://linear.app/now/sharing-growth-with-the-people-building-linear)说的「95% 付费工作区装了 agent、agent 创建占比从一年前的 3% 升到 50%」，是工作区安装和占比口径，跟 2,435k 不是同一个切片。

Notion 的官方文章（[The next era of Notion](https://www.notion.com/blog/the-next-era-of-notion)）则给了一组更有意思的比例：**Notion 内部 AI 用量今年增长 9 倍，而它的 MCP 流量今年增长约 60 倍**。同一篇文章说大约一半 Notion 页面已由 agent 创建。内部功能翻 9 倍、外部经 MCP 进来的流量涨 60 倍，说明真正把 Notion 撑成「上下文层」的，是别人家的 agent，不只是它自家的 agent。

再看「谁在用 CLI、谁在用 MCP」，[Neon 的公开 MCP 统计页](https://neon.com/mcp-server/stats)（页面数据更新至 2026 年 12 月 27 日）直接按客户端拆出了渠道占比（统计窗口为 11 月 26 日至 12 月 25 日，按各客户端使用账号计算）：

- Claude Code：62.6% 只用 CLI，9.7% 两者混用，27.7% 只用 MCP；
- Copilot CLI：93.0% 只用 CLI；
- OpenCode：47.8% 只用 CLI，22.2% 两者混用，30.0% 只用 MCP；
- Cursor：80.4% 只用 MCP，14.8% 只用 CLI，4.8% 两者混用；
- Codex：70.7% 只用 MCP，22.7% 只用 CLI，6.5% 两者混用；
- ChatGPT 与 Claude Desktop：100% 只用 MCP（CLI 占比 0.0%）。

同一个 Postgres 数据库摆在前面，终端里跑的 coding agent 还是以 CLI 为主（Claude Code 超过六成纯 CLI），而聊天桌面端和 IDE/GUI 类宿主几乎全走 MCP。原帖引用的「Neon 经 MCP 使用量周环比增长 14%」我在当前页面快照里没有找到对应数值，所以不用那个数字；上面这组当前可复核的占比已经能说明问题：**CLI 和 MCP 不是同一场仗里的输赢双方，它们的边界跟着宿主的交互形态和用户人群走。** Atlassian 的数据提供了人群侧的另一块拼图：官方称 Rovo MCP server 每个工作日处理超过 500 万次工具调用，其中 44% 的 MCP 用户不在软件团队，而且近三分之一的工具调用是写操作。产品经理和高管不会去终端里敲命令查工单，对他们来说，OAuth 授权完在对话框里直接读写，就是唯一自然的入口。

顺带把 Linear 那组很火的「接 coding agent 的团队每周 PR 从 21 涨到 65，没接的从 8 涨到 10」也放在上下文里看：Linear 报告自己写明，这些团队原本产出就更高、两组水平不能直接比，而且统计的是打开的 PR 不是合并的 PR。同一报告里我更在意的结论是另一句——**在 Linear 内花在客户请求、文档与项目规划上的时间几乎没变，AI 目前改变的更多是团队怎么执行，而不是决定做什么**；工程师花在创建和分拣 issue 上的时间从每人每月 24 分钟涨到了 28 分钟，Founder 群体从 40 分钟涨到 57 分钟。这组人均时长数据对比的是 2025 年 6 月到 2026 年 6 月（单位是分钟每人每月），它说明工具协议降低了 agent 写东西的摩擦，却没有替人把「该不该做」想清楚，协调工作反而更密了。

原帖在「What still needs work」里也承认了三块短板：server 只看到工具调用、看不到用户对话，不知道 agent 这次调它是想干什么（Philipp 提到传 `telemetry.intent` 元数据，或者像 [Cloudflare 那样在 API MCP server 里提供 `submit_feedback` 工具](https://developers.cloudflare.com/changelog/post/2026-11-23-agent-feedback/)，让 agent 把卡点和预期外结果主动报回来）；工具发现分散在好几个 registry，维护者得重复提交；以及前面已经谈过的安全面。这三件事恰好都说明，协议把「能调通」标准化之后，接下来难的是「调用意图、可观测性与发现」这套软性基础设施——就像分布式系统早期有了 RPC 框架，之后还得补链路追踪和服务发现一样。

## 「最强的 harness 也是 MCP server」：对一半，界线得画在窄接口上

Philipp 在结尾做了一个推演：2027 年最强的 agent harness 会有最强的 MCP client，而且 harness 自己也应该是一个 MCP server。子 agent 以 MCP Tasks 形式跑，共享的「swarm board」提供发布调查发现、认领任务的工具，任务完成或新消息到了就用 MCP Events 唤醒协调者或同伴 agent。

![原文图示：Harness 连接外部 MCP server 并自暴露协调服务](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-mcp-bullish-2027-img-05-framework-harness-mcp-server.jpg)

这个设想很顺：如果客户端运行时已经把 Tasks、Events、Skills 都用起来了，让一个 harness 把内部协调能力重新暴露成 MCP server，就能少发明一套私有 agent 互联协议。不过把 MCP 直接当多 agent 通信总线，边界在哪里需要想清楚。我在 [MCP、A2A、ACP 那篇文章](https://ntlx.github.io/articles/mcp-a2a-acp-not-a-multiple-choice)里区分过「agent 调工具/取上下文」和「agent 找另一个 agent 协作」两件事。Philipp 自己也给这个边界踩了刹车，原话值得引用：**「Good MCP servers expose tools for agents, not agents as tools.」** 他不赞成把整个 SaaS 包在一个 `ask_agent` 端点后面，因为那会把你本地 agent 已经掌握的上下文挡在外面，逼着两个 agent 隔着一层黑盒重新对话。日常 server 应该暴露干净的类型化工具和结构化数据，只有跨子 agent、跨团队或跨公司的长时协调，才适合「agent 即 MCP server」。

读这段时，我想到的是自己维护 [ServerFS MCP](https://github.com/NTLx/ServerFS_MCP) 时踩过的坑，之前也写成了[公开复盘](https://ntlx.github.io/articles/serverfs-mcp-development-retrospective)。两件事和这篇文章的主题直接相关：

第一，**任何「缓存」和「状态」都得以权威状态为准**。我最初坚持 ServerFS 不做文件副本、不做索引同步，每次读都直接打当前文件系统，就是不想出现「agent 看着昨天的快照改今天的文件」这种事。后来开放写权限时，靠的也是让 agent 带回读取时的 `revision`，文件变过就返回冲突，逼它重读再决定。放到 Events 和 Skills 上是一个道理：MCP Events 给 `cursor` 和 `truncated: true` 是好的，但前提是 harness 收到 `truncated: true` 后真的会去调工具重查权威状态，而不是拿半截事件流硬猜发生了什么。Skills 的 SHA-256 缓存能保证内容没被改过，保证不了服务端给的那份 playbook 本身适合当前任务——所以 SEP-2640 保留 `skills/get` 按需核对条目和摘要是必要的。

第二，**健康检查和可用状态经常不是一回事，窄接口失败明确比接口万能更重要**。ServerFS 更新容器后，tunnel 的 `/readyz` 照样返回 200 ready，手里攥着的却还是旧 MCP 容器的 session，只有等下一次真实调用才暴露。长期订阅类的 MCP Events（renewable TTL、断线重连、凭据过期撤销访问）一定会遇到同类问题：「连接还在」不代表「订阅还有效」。这也是为什么 ServerFS 最后宁可拆成 create、edit、delete 各自带失败条件的窄工具，也不做一个参数繁多的万能 `filesystem_operation`：Agent 猜错状态时，报错让它重试，远好过「尽量帮它办成」。Philipp 反对 `ask_agent` 黑盒，本质上也是这个道理。

## 结语：2027 年该看什么

把原文与 12 月 28 日能查到的官方规范、公告放在一起读完，我对 Philipp 的核心判断——2027 年最好的 harness 会赢在 MCP 集成上——是赞成的，但会把「MCP 集成」翻译得更具体一些。

它不等于在配置文件里多挂几个 server。Anthropic 文章给出的背景数字是 MCP 月 SDK 下载量已超 7 亿次、Claude 上 MCP connectors 超过 1 万个，接入密度早就不是瓶颈。接下来真正拉开差距的是客户端能不能把四件事管稳：Code Mode 沙箱里跑代码但密钥留在沙箱外，Skills 按哈希自动更新但企业有自己的准入开关，Events 在半夜把 agent 叫醒但游标断了会回查真相、payload 脏了不进上下文、动作落地前先确认，以及 MCP Apps 嵌进界面后不跟宿主的私有布局和状态限制打架。

反过来，终端里那一套 bash + CLI 不会因此退场。Neon 的数据已经摆明了，在重度终端用户手里，CLI 依然是最顺手的工具。2027 年如果只看「MCP 调用量涨了多少」来判输赢，会看错地方；更值得看的是谁家的客户端运行时能把无状态协议传来的这些状态，稳稳当当地接住。

## 参考资料

- [Philipp Schmid 原帖与 X 长文：Why I'm Bullish on MCP for 2027](https://x.com/_philschmid/status/2125945282072297794)
- [Philipp Schmid：Why Agents Are Soon Only Going to Have 1 Tool（Code Mode）](https://www.philschmid.de/code-mode)
- [Anthropic：Skills over MCP, Tasks, and more（含 2026-12-18 GA 更新）](https://claude.com/resources/articles/skills-over-mcp-tasks-and-more)
- [MCP 官方 SEP-2640：Skills 扩展规范](https://modelcontextprotocol.io/seps/2640-skills-extension)
- [MCP 官方扩展文档：Events overview](https://modelcontextprotocol.io/extensions/events/overview)
- [OpenAI Developers：MCP Events（ChatGPT 支持范围与安全要求）](https://developers.openai.com/plugins/build/mcp-events)
- [Google Antigravity Docs：MCP Apps](https://antigravity.google/docs/mcp-apps/)
- [Slack 官方博客：Slackbot's MCP Client](https://slack.com/blog/news/slackbots-mcp-client)
- [Linear 官方数据报告](https://linear.app/data.md)与[官方增长文章](https://linear.app/now/sharing-growth-with-the-people-building-linear)
- [Notion 官方博客：The next era of Notion](https://www.notion.com/blog/the-next-era-of-notion)
- [Atlassian 官方博客：Inside Rovo MCP usage](https://www.atlassian.com/blog/company-news/inside-rovo-mcp-usage)
- [Neon 官方统计页：MCP server stats](https://neon.com/mcp-server/stats)
- [Cloudflare Changelog：Send feedback from the Cloudflare CLI and MCP](https://developers.cloudflare.com/changelog/post/2026-11-23-agent-feedback/)
- 站内相关文章：[MCP 2026-07-28 规范解读](https://ntlx.github.io/articles/mcp-stateless-spec-review)、[从提示词到工具箱——Claude Code 技能系统的设计哲学](https://ntlx.github.io/articles/claude-code-skills-philosophy)、[一个愿意替你修故障的 Agent，先得学会何时停手](https://ntlx.github.io/articles/agent-proactive-action-user-control)、[当 MCP 遇上 Web 端](https://ntlx.github.io/articles/mcp-in-claude-and-chatgpt)、[MCP、A2A、ACP：这根本不是一道选择题](https://ntlx.github.io/articles/mcp-a2a-acp-not-a-multiple-choice)、[我为什么先把 ServerFS 做成永久只读，后来又开放了写权限](https://ntlx.github.io/articles/serverfs-mcp-development-retrospective)
