---
$schema: starlight
title: 一场不能暂停的对话，正在改写 AI 软件的底层结构
description: 读 Kwindla 关于实时语音的访谈，并对照基准仓库、RCS 规范和 Apriel Voice 模型卡：不可暂停的主回路已成共识，分歧在模型内外分工与跨厂商上下文标准。
date: 2026-12-30
category: ai-agents
tags: ["AI Agents", "Voice AI", "Pipecat", "Context Engineering", "Open Weights"]
primarySourceUrls: ["https://latent.space/p/dailygram/"]
---

在 Anthropic 公开发布 Claude Code 的活动现场，Kwindla Hultman Kramer 坐在台下使用 Claude Code。屏幕停住，显示 `Compacting`，他没法继续输入。按他在节目里的回忆，自己当时冒出来的念头是：什么？我们在语音 agent 里做异步非阻塞的上下文压缩，已经做了一年半了。

编码助手卡顿一下做上下文压缩，用户最多觉得手边一顿。电话里的 agent 如果在句子中间停下来处理内部状态，另一端面对的就是一片死寂，接电话的人随时会挂掉。

Latent Space 的节目页面用一个特别朴素的场景来介绍这期 2026 年 12 月 29 日发布、时长 76 分钟的播客：你问会议 concierge 接下来该去听哪场，它找到了对的场次和房间号，可从你问完到它开口，中间隔了多久的静默？这期视频封面上的英文标题更直接：*Beyond the Keyboard*，超越键盘。

嘉宾 Kwindla 是 Daily 的联合创始人、实时 AI 编排框架 Pipecat 的发起者。录这期节目时，他刚经历身份切换——Daily 团队被 Deepgram 收购，他在访谈里说自己前一天才正式以 Deepgram 开源负责人的身份开工。

我把这期节目的完整字幕转录从头到尾读了一遍，又把页面链接出去的基准仓库、收购公告、实时上下文规范、几款模型的模型卡，以及另一阵营 Thinking Machines 的官方架构博客找来对照了一遍。读下来，有两个我原先想当然的判断被材料改掉了。

第一个判断是，我以为“原生端到端语音模型”和“外部编排管线”正在打一场你死我活的路线战争，一方赢了就吃掉另一方。对照之后发现，两边都在做同一件事：保住一条不许卡死的主回路，把慢活放到旁边异步跑。真正没谈拢的是分叉画在哪一层、不同模型之间怎么交接上下文。第二个判断关于“少一次文本转写”的收益，我原本以为省掉中间文本主要换来的是低延迟，可模型卡上的数字给出了更复杂、也更有意思的答案。

![文章核心信息图：主回路不能停、模型内外分歧与关键指标边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-realtime-conversation-nonblocking-loop-img-00-infographic-core-summary.png)

## 先选能接得住话的模型，而不是参数表上最聪明的模型

Kwindla 在节目中反复强调的一条原则是：你绝不想阻塞主语音回路。主持人注意到他最近很少用“级联”（cascade）这个词，他的解释是这个词容易让人以为整个 agent 就是一条固定流水线。他想表达的是，主回路可以用端到端语音模型搭，也可以用语音识别、LLM、语音合成的经典拼接搭，关键不在标签，而在于这条回路不能被别的慢任务堵住。谈到 thinker-talker（前台快表达、后台慢思考），他认为那也只是通往真正模块化道路上的一步——按他口头的比喻是大约十步中的一步；而且这至今仍是一个研究问题，谈不上是随手就能用好的典型解法。

这种克制首先体现在模型选择上。Kwindla 说，GPT-4.1 至今仍是生产语音里使用最广的模型，因为它是最后一个公开发布的非推理 SOTA 模型。他的理由很直白：后来的模型即便关掉思考预算，准确率也只是略好一点，延迟却往往还是比 GPT-4.1 高；而一旦打开推理，模型吐出的大量思考 token 都会变成用户耳边真实的空白。需要说明，这是他基于团队生产观察给出的判断，不是第三方公开统计，但它和他的公开基准测试放在一起，是自洽的。

![原节目官方视频封面 Beyond the Keyboard（图源：Latent Space / YouTube）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-realtime-conversation-nonblocking-loop-img-01-source-program-cover.jpg)

大实验室为什么不顺手把这块做好？他的解释是训练优先级与数据形态错位。文字对话一轮能塞很多信息，语音对话单位时间里积累的轮次更多、转写噪声和不流利处也更多；而大实验室做强化学习主要盯着以代码为核心的长时程 agent 任务，以及大思考预算下管理子 agent 的能力。模型厂商押注编码 agent 当然有商业理由，只是这个结果外溢到了语音上：专门给语音后训练的开放模型开始补位。Pipecat 团队放出的 PhoneLLM Alpha 1 就是一个具体样本。按[官方模型卡](https://huggingface.co/pipecat-ai/phonellm-alpha-1)的介绍，它基于 NVIDIA Nemotron-3-Nano-30B-A3B 做全参数微调，采用混合 Mamba-Transformer MoE 架构（总参数 30B、激活参数 3.5B），上下文窗口 262,144 tokens，许可证 BSD 2-Clause；官方推荐的推理参数直接是 `temperature=0` 并关闭 thinking。连专门做电话场景的模型都在把“想太多”关掉，这个信号比喊“语音是未来”具体得多。

同一条非阻塞逻辑也出现在电脑操作上。主持人开场提到 OpenAI 在 12 月 14 日推出的 Skydive，并说自己读了细节才知道它底层跑的是基于 6.1 Terra 的快速连续流模型，而不是最慢的那档深思考旗舰。按 [Latent Space 对 Skydive 的报道](https://latent.space/p/ainews-template-substack-style-6ccd999f58f86e89/)，Skydive 把整台 Mac 的桌面作为实时视频流输入，传输走 WebRTC，可以在用户话还没说完时就开始动作。厂商自报的数字是：模型从看到屏幕变化到点击的反应时间，在 Default 档比旧版快 17 倍、Fastest 档快 26 倍（这是反应时间的厂商口径，不含应用自身的响应耗时）；OSWorld 2.1 上每任务耗时从约 11 分钟降到约 2 分钟，准确率相近。电脑操作和视频通话的载体不同，约束却一样：当用户就站在旁边看着，边听边做比想完再做值钱得多。

## 都在说“主回路别停”，真正的分歧是分叉画在模型里还是模型外

如果只听 Kwindla 谈端到端语音模型，很容易以为“原生派”主张一个大模型把听、想、说、调工具全包圆。他在节目里确实对今天的端到端 speech-to-speech 模型评价偏谨慎：按他的经验，与工程化组合的多模型管线相比，端到端模型在指令遵循准确率、工具调用准确率、延迟、成本、可观测性和灵活性上都更差。未来它会是重要组件，但他认为会被放进模块化系统里用，而不是整个替换掉。他还提到很多 Omni 模型 demo 漂亮、生产采用却很少——这里他说的是生产现状，不是给端到端模型判死刑。

但我翻完 Thinking Machines 的官方材料后，发现事情没这么简单。这家公司在“要不要模型原生处理交互”上，立场恰好与 Kwindla 偏外部脚手架的立场针锋相对。

Thinking Machines 在 [2026 年 5 月 11 日的研究预览博客](https://thinkingmachines.ai/blog/interaction-models/)里写得很明确：交互能力应该由模型自身承担，而不是靠外部脚手架。博客还引用了一张前沿模型卡的自白：当模型以同步、“hands-on-keyboard”的交互方式使用时，收益并不明显，自主运行、长时程的 agent harness 反而更能激发它的编码能力。这和 Kwindla 对大实验室重心的诊断几乎一字不差，开出的药方却完全相反。

但再往下看架构细节，两边的结构其实非常接近。Thinking Machines 的前台交互模型背后同样挂着一个异步运行的后台推理模型，专门处理持续推理、工具调用和长时程任务，两者共享上下文。到了 [12 月 17 日的 Inkling Interaction 发布公告](https://thinkingmachines.ai/news/inkling-interaction/)，模型层面的并行做得更彻底：

- 官方披露 Inkling Interaction 属于 Inkling 2 家族，总参数约 410B、激活参数约 11.6B；音频 token 采样率从 20Hz 降到 10Hz，每个 200ms 的微回合里输入和输出各只有 2 个音频 token。预训练损失被拆成两项：一项管“说什么”，一项管“何时说”——把插话、接话、保持沉默的时机判断直接放进训练目标里。
- 它的并行输出机制是“分叉再合流”：模型分叉出独立的流去跑 agentic 任务、搜索或构建内容，同时保持主对话在线，等各条分支完成后再把结果合流回主流。
- 连上下文压缩也是非阻塞的：会话达到长度阈值后，历史记录交给一个单独的模型去压缩，当前会话照常继续；压缩完成后，新会话通过处理压缩期间到达的实时帧来追赶进度，直到追上实时状态才切换过去，不打断对话。Kwindla 在 Claude Code 发布会现场怀念的“不阻塞压缩”，Thinking Machines 在服务侧把它做成了影子会话追赶机制。

![阻塞式压缩与非阻塞异步追赶压缩的时序对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-realtime-conversation-nonblocking-loop-img-02-infographic-nonblocking-compaction-timeline.png)

模型层不再笼统地排斥快慢分工，工程管线派也在把更智能的模型塞进快回路。真正的分歧收缩成了两个具体问题：**时机判断靠训练进权重，还是靠代码编排？交接上下文靠模型内部状态，还是靠模型之间显式传递的消息？**

而 Thinking Machines 自己在 12 月公告里承认的局限，恰好说明为什么外部工程层还不能退场。第一，工具调用的时机问题：模型虽然能在用户说话途中并行调工具，但在强化学习训练中，更早拿到工具结果与少做无效调用、节省推理开销之间存在权衡，而它目前偏向了后者：往往仍倾向于等用户整句说完才调——哪怕意图已经很清楚。第二，长链复杂依赖调用：在独立模式下，面对连续数十个互相依赖的调用（比如同时验证身份、提额、登记受益人、转账和处理争议扣款），模型仍会跟丢依赖关系，官方写明这类工作流目前最好有后台模型兜底。

这两句坦白很有分量。“要不要提前查一下”在训练里受推理成本约束，“几十步环环相扣的活能不能不走丢”受模型能力约束——这两个问题不会因为把架构叫作“原生端到端”就自动消失。Kwindla 担心的事没有因为模型更原生就消失，只是换了一种形式出现。

顺带一提，Inkling Interaction 在 12 月 17 日开放的是网页试用，开发者用的 Interaction API 仍处于设计合作伙伴内测和候补名单阶段。它在 Artificial Analysis 于 Big Bench Audio 清晰提问上的平均首次出声时间是 0.55 秒，快于 GPT-Live-1 + Astra（中等推理强度）的 1.34 秒，慢于 Gemini 4 Live（high thinking）的 0.41 秒——但请注意，这组数字是特定清晰问题上的**平均开始说话时间**，不是复杂客服多轮工具调用下的 P95 实质回答延迟。拿这组平均首次出声时间直接比电话客服系统的尾部表现，会得出偏乐观的结论。

## 转写全对，人却没听见：补回上下文的每一个标签都要付 token

节目页标出的第三个重点时刻在 1:07:24，我个人认为是整场访谈里对工程师最有启发的一段。

一辆救护车从通话现场附近经过。事后看文字转写，内容可能一点毛病都没有；但语音 agent 真正需要的判断有两层：用户刚才很可能没听清机器人说了什么，而且刚才那段转写本身的置信度也很低。合理的行为不是顺着错误输入继续往下说，而是等救护车开过去，承认刚才那句太吵没听清，请对方再说一遍。

纯文本转写把这句话的内容留下了，却把它发生的物理环境抹掉了。更麻烦的是双向性：模型不光要理解用户那边的声音状态，还要知道用户有没有听到自己刚才说的话。电话客服里“我以为你已经知道了”的误会，很多就卡在这种状态丢失上。

Kwindla 提到他们正在开放社区推动的 **Real-time Context Standard（RCS）**，就是冲着模型之间传递“文字之外的上下文”去的。对照 [RCS 官方规范](https://docs.pipecat.ai/api-reference/standards/real-time-context-standard)和 [Pipecat 官方 RCS demo](https://github.com/pipecat-ai/realtime-context-standard-demo)，这个标准的技术取舍比访谈里的三言两语更值得细看。

在 demo 的管线里，数据流大致是：Deepgram Flux 做语音识别，旁边挂一个情绪/讽刺感知读取器（Pipecat Tone 相关模型），LLM 在 Baseten 上运行 PhoneLLM Mini，输出经过语气标签处理后交给 ElevenLabs 的语音合成。感知和表达这两类标注到达浏览器客户端时，走的是 RTVI 2.3.0（RTVI 是 Pipecat 生态里负责客户端—服务器消息的标准）。感知上下文长什么样？demo README 给了一个具体例子：

`([emotion angry=0.81, neutral=0.12],[sarcasm value=0.04]) Where's my order?`

机器人这一侧的表达方式则是内联短标签，比如 `<<warm>>` 或 `<<sympathetic>>` 表示语气，`[[laugh]]` 表示笑声。为什么不用更成熟的 SSML 或 XML 标签？规范里有一句话把原因讲透了：每一个标签 token，都是 LLM 在用户听到声音之前必须先生成的 token。

这句话把“上下文丰富度”直接换算成了延迟账单。标签写得更花哨，模型开口前就要多吐几个 token，用户耳边就多等几毫秒。RCS 因此做了几条非常硬的设计约束：

- 用 `<<warm>>`、`[[laugh]]` 这样的短标签，token 开销远低于 SSML。
- 表达标签一旦写下就持续到下一个标签，局部片段只在句内闭合——不需要跨句子闭合标签，写完一句就能立刻送 TTS 合成，不必等后面几段的标记写完。
- 允许随时被打断截断。回复中途停下来时，末尾没写完的残缺标签会被清掉，TTS 不会把半截标记念出来；而且这些标记留在文本流里，LLM 在后续轮次里还能直接读回。

![RCS 语气标签逐句闭合、持续到下一标签与打断截断生命周期](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-realtime-conversation-nonblocking-loop-img-03-infographic-rcs-tag-stream-lifecycle.png)

不过，把规范读到最后会发现一个冷静的事实：今天发布在文档上的是 **RCS 0.1，而且只是 alpha 版**。规范明确警告，在 1.0 之前，格式、词表和上下文类型都可能做出不向后兼容的改动。范围上，0.1 目前只承载两类东西——用户听起来怎样（Perception），以及 agent 应该怎么说话（Expression）。至于“谁在说话”和“对方这一刻是真的想接话、还是只嗯一声表示在听”（规范叫 speaker 与 turn intent），官方把它们放在 roadmap 上，还没进 0.1。

也就是说，救护车例子描绘的是愿景的北极星，今天的协议骨架离它还差着关键几块：0.1 能标注愤怒值和 sarcasm，却还没把“说话人身份”和“接话意图”写进当前版本。这不否定方向，只提醒我们评估进度时别把路线图当成已经装车的功能。

在这条“快主回路”旁边，还需要很多不负责说话、只负责做快速判断的小角色。比如 RCS demo 里就用到了 TypeSafe 的 Jev：一部分用来在用户说到片段时给虚拟形象选反应（震惊、笑、同情地摇头，选晚了或者用户已经往下说很多的判断会被直接丢弃），另一部分在机器人每句话说出口前帮它挑表情和手势。这和我之前在 [《读 Jev：我开始把 Agent 的“大脑”拆成三层》](https://ntlx.github.io/articles/jev-programmable-ai)里聊的思路一脉相承，但语音回路把约束推得更紧：在文本 agent 里，决策模型慢几百毫秒可能只是响应略迟；在实时媒体流里，判断回来得太晚，答案本身就作废了。翻当前 [TypeSafe 官方原语文档](https://docs.typesafe.ai/primitives)，Jev 的问题类型已经列出 Choice（选选项，带概率和置信度）、Score（按量规打分）、Noul（返回 0 到 1 真值概率）和 Box（图像定位）四类，明确不生成文本。这类模型的价值不是替主模型说话，而是在极短的决策窗口里帮代码决定“要不要接、往哪转、现在闭嘴还是开口”。

## 1.5 秒 P95 的榜单背后：指标停表的位置，常常不是人耳听到回答的位置

现在回到节目导语里那个具体的数字：P95 在 1.5 秒（1,500ms）内出首个回答 token。Kwindla 在访谈里说，time to first answer token 的 P95 他们需要压到 1,500ms 以下；页面导语也补了一句，一些最准确的模型达不到，而且出了首个 token，来电者还得等第一个字的声音发出来。

他公开维护的 [aiewf-eval 仓库](https://github.com/kwindla/aiewf-eval)里的文本模式榜单（较新的 `aiwf_medium_context`）正好能把这句话摊开看。每个标准配置选取最多 30 个完整对话，每个对话 30 个预设轮次，评委模型用 Opus 5.5（medium effort）按统一量规评分。下面摘录几行原表数字：

| 模型配置 | 通过率（完成对话条件口径） | TTFAT P50 | TTFAT P95 | 测量来源（完整对话数） |
|---|---:|---:|---:|---|
| `muse-spark-1.3 (low)` | 100.0% | 2965ms | 9143ms | OpenRouter / Meta（N=30） |
| `gemini-3.7-flash (low)` | 99.9% | 821ms | 1656ms | AI Studio（N=30） |
| `claude-sonnet-5-5 (low)` | 99.9% | 838ms | 2140ms | Anthropic（N=30） |
| `gpt-5.6-terra (medium)` | 99.9% | 1004ms | 1569ms | OpenAI（N=26） |
| `gpt-5.5 (none)` | 98.2% | 780ms | 1173ms | OpenAI（N=29） |
| `gpt-4.1` | 95.9% | 743ms | 1086ms | OpenAI（N=26） |

表格按通过率从高到低排列。通过率第一名的 `muse-spark-1.3 (low)` 拿了满分，P95 却要到 9.1 秒开外（9,143ms，约为 1,500ms 目标线的 6.1 倍）。紧接着三个通过率 99.9% 的配置，P95 分别是 1656ms、2140ms 和 1569ms，全部高于 1,500ms 目标线。Kwindla 在节目中聊到这张表时夸“对我们很好用”的正是 `gpt-5.6-terra (medium)`——准确率确实顶格，可 1569ms 离 1,500ms 的目标线还差 69ms。反倒是老模型 GPT-4.1，通过率低了 4.0 个百分点（95.9% 对 99.9%），P50 和 P95 却都稳稳落在 1,500ms 以内。

分母口径本身也不是小事。仓库主表的准确率是以“完整跑完的对话”为条件的通过率；而在修正接口适配器后的固定分母表里，关掉推理的 `gpt-5.6-terra (none)` 在 30 个分配对话里只有 26 个完整完成，固定分母通过率是 87.2%，与条件口径的 92.7% 并不相同。不过，这类分母差异我并不想在这里展开成又一篇通用的“跑分不能信”讨论——近几天站内已经聊过不少。读完这份仓库文档，我觉得更值得讲清楚的是**计时器的起点和终点放在哪里**。

第一处错位在文本 TTFAT 的定义里。README 写明，TTFAT 记录的是到“首个用户可见的回答 token **或工具调用输出**”的服务时间。也就是说，模型还没说出一句完整人话，只是先发出了一个工具调用指令，计时器就可以停了。但对电话那头的人来说，模型发出查订单的工具调用，离用户真正听到答复还差着工具执行、结果回传、模型组织语言和语音合成几步。TTFAT 低，只说明嘴皮子接话快，不说明事已经办完。

第二处错位在语音到语音（V2V）延迟里。仓库的语音 S2S 表注明，V2V 记录的是实际首次录到的声音，**包括模型的确认/应答声**——文档原话是“衡量的是首次出声，而不是实质性回答”。于是有意思的张力出现了：Kwindla 在节目中很嫌弃现在模型动不动就回一句“好的，我明白你的意思了，让我查一下”，他说这种填充词如果一行代码就能写出来、模型却还只会这么干，恰好说明训练数据不够；可是在 V2V 指标里，模型只要尽快吐出一句“嗯，让我看一下”，首音延迟分数就会变得很好看。Kwindla 批评的坏行为，恰好是他要看的指标奖励的行为。

![aiewf-eval 仓库中的 Descript 波形静音段测量截图（图源：kwindla/aiewf-eval）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-realtime-conversation-nonblocking-loop-img-04-source-silence-padding-waveform.png)

同一张榜单上还有第三种错位：把本地显卡的延迟和云 API 放在一起比。本地 RTX 5090 上跑 NVFP4 的 `qwen3.8-27b (thinking off)`，P50 只有 101ms、P95 只有 318ms，通过率达到 95.1%，放在图里非常漂亮；但 README 专门注明，本地 GPU 测量走的是 localhost，省略了服务商网络时间。拿 318ms 去和云端 GPT-4.1 的 1086ms 比，纸面上差了 768ms，其中一部分根本不在模型权重身上，而在测量链路上。更有反差的是另一行本地数据：`nemotron-3.5-lightning (thinking off, NVFP4)` 在本地 RTX 5090 上 P95 只有 70ms，通过率却只有 69.6%（N=16）。每秒说很多话、话说得极快，和能把话听懂并办对事，依然是两回事。

仓库自己也对评测过拟合留了诚实的注脚。语音表里排第一的 `Nova 2.5 Sonic prompt-optimized*` 通过率 97.7%、非工具 V2V 中位延迟 1088ms，但脚注直接写明这个提示词是在测试脚本上开发出来的，没有留出独立的验证场景。对比 Kwindla 在节目里的狠话——“通用公开 benchmark 弊大于利”，我倒觉得两边放在一起读才完整：他一面批判通用榜单，一面把榜单方法学、适配器修复记录和提示词过拟合风险全部摊开放在 GitHub 上。问题不在于有没有一张公共表，而在于读表的人愿不愿意去看脚注里写的测量边界。

## “音频进、文本出”给了我一点反直觉的答案

Kwindla 在节目结尾附近提到一个被他称为“dark horse”（黑马）的方向。当时主持人问他：语音模型该走哪条研究路线？他列了三条——长期看端到端语音模型；中期主力做开放权重中等模型的后训练（重点把思考预算压下去，同时强化长多轮下的工具调用）；第三条就是音频直接进模型、文本直接出模型的折中路线。

他举的例子是 ServiceNow 发布的 **Apriel Voice**，还专门给自己的话打了个“补丁”：他猜这大概是一个基于 Gemma 后训练出来的模型，但“别拿这句话找我负责”（原意是 don't hold me to this）。去查 [Apriel Voice 27B Preview 官方模型卡](https://huggingface.co/ServiceNow-AI/Apriel-Voice-27B-preview)，他的方向感猜得很准：它是一个 MIT 许可的开放权重模型，用 Whisper large-v3-turbo 语音编码器经学习投影层接入 Gemma 4 26B-A4B 主干。

关键在于它的职责边界：模型本身接收音频（也支持文本和图像输入），输出文本回复和结构化工具调用，**不生成原生全双工语音**。要让电话那头听见声音，外面还得接语音合成器；工具由应用执行，轮次由应用安排。官方评测里所有两段式和三段式系统统一用了 Cartesia Sonic 3.5 做外部合成。Kwindla 看好这种切法的理由是训练算力效率：音频理解值得用端到端方式去学，但“怎么把字发出好听的声音”极难训练（他在节目里吐槽 GPT-Live 有时会说英语说着说着切到日语），如果模型只负责听懂和决定说什么，就能把训练资源省下来砸在理解和工具决策上。

![Apriel Voice 27B Preview 官方架构图：发声与工具执行位于外部（图源：ServiceNow 模型卡）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-realtime-conversation-nonblocking-loop-img-05-source-apriel-architecture.png)

但模型卡上的官方自报英文评测结果，只支持了他这个直觉的一半。所有下面这组数字都是在 thinking 模式下测得的 0–100 量表分数，延迟是包含外部合成的整套系统平均响应延迟：

| 系统 | 架构类型 | EVA-A 得分（满分 100）↑ | EVA-X 得分（满分 100）↑ | τ-Voice pass@1 得分（满分 100）↑ | 平均延迟 ↓ |
|---|---|---:|---:|---:|---:|
| GPT Realtime 2.1 | 端到端 S2S | 59.03 | 61.6 | 69.82 | 1.55s |
| Gemini-3.8 Live Extended Thinking | 端到端 S2S | 54.82 | 73.5 | 84.19 | 1.50s |
| Flux + Gemma 4-26B | 三段式（ASR+LLM+TTS） | 36.07 | 29.22 | 65.92 | 2.92s |
| Parakeet + Gemma 4-26B | 三段式 | 39.97 | 3.93 | 67.78 | 3.01s |
| **Apriel Voice 27B Preview** | **两段式（音频进文本出+外接 TTS）** | **51.27** | **74.13** | **65.51** | **1.91s** |

支持他的一面非常醒目：在这张官方对比表里，Apriel Voice 的对话体验分 EVA-X 拿到最高的 **74.13**，比三段式的 Flux + Gemma 4-26B（29.22）高出 44.91 分，甚至略高于 Gemini 3.8 Live Extended Thinking（73.5），也远高于 GPT Realtime 2.1（61.6）。而同样是 Gemma 4 26B 骨架，只要前面先过一遍传统 ASR 压成文本，体验分就掉到 29.22 甚至 3.93。这几乎是一个受控对照：**把语音直接交给推理主干、不把“听懂”窄化成纯文字转写，确实能保住对话里的语气、节奏和自然度**；两段式绕开中间文本序列化后，平均延迟 1.91s 也比三段式的 2.92s 和 3.01s 快了一截。

但反证同样扎眼。它的 τ-Voice 任务成功率只有 **65.51%**，不仅比 Gemini 3.8 Live Extended Thinking 的 84.19% 低了 18.68 个百分点，连两个传统三段式基线（65.92%、67.78%）都没赢过，低于 GPT Realtime 2.1 的 69.82%。模型卡的 Limitations 部分自己也写得直白：复杂工具工作流的忠实度和可靠完成仍然是局限，多语言表现不均，噪声和远场语音仍是难点。另外，1.91s 是 thinking 模式加外部 TTS 的均值而非 P95，官方标准 vLLM 示例还要用 4 张 GPU 做张量并行——“两段式”省掉了发声模型的训练负担，不等于省掉了推理硬件和系统调度的成本。

把这组数据放回 Kwindla 的话里，得到的修正比我预想的更精确：**少一次文本转写，最确定保住的是“像人在对话”的体验，而不是“把事情办妥”的可靠性。** 这也直接回答了我开头说到的第二个被材料改掉的判断：两段式的好处不能简单归结为延迟更低，它的体验收益和任务完成短板是分开记账的。对工程师来说，这两件事必须拆开验收。如果你的产品价值在于陪用户聊得自然、接得住情绪，两段式是个很值得试的结构；如果核心价值是替人改订单、动账务，65.51% 的任务成功率摆在那里，外部编排、状态校验和兜底流程一个都不能省。

## 等好做法被模型吸进去之后，什么还会留在模型外面

访谈里有一段野心很大的清单。Kwindla 列了他看好的五个未来软件原语：语音优先的输入方式；子 agent，也就是同时运行的多路推理回路（他的说法是“把推理调用当成函数调用”）；超长上下文与记忆工具（他认为消费级个人助手几乎需要无限记忆，但受算力限制，需要开发者层面的构建块）；持续学习（工具能随使用不断适应个体）；以及生成式 UI（界面不再硬编码，由模型按需生成，他坦言我们离“生成式 UI 的 Next.js”还很远，WebMCP 和聊天窗口里的交互小组件只是跳板）。

这五个方向里，我对前三个在工程上的紧迫性没有异议——非阻塞多回路和上下文管理正是前面讨论的主线。但这类远景清单里也混着他随口推得很远的话，比如“以后也许不再需要写正则表达式，小模型足够便宜就能替代正则引擎”，以及“编程语言可能整个消失”。这两句我不会当真。正则表达式是确定性的：输入同样的字符串，永远给出同样的匹配结果，推理开销极低，也不会因为上下文温度变化漏掉该匹配的字段。从第一性原理看，能用一个可穷举验证的确定性原语解决的问题，换上一台概率机器，不是技术升级，而是把本来免费且精确的判断变成了需要评估、监控和兜底的判断。日常软件里到处是这样不该被“智能化”的角落，保留它们恰恰是为了让有限的模型算力用在真正需要语义理解的地方。

不过，Kwindla 对技术演进循环本身的描述，我认为比他那几个夸张预测准得多。他在节目里反复讲一个循环：开发者在工具层试验出新做法，好用的那部分会被模型吸收进权重（他用的词是 gets sucked into the model），接着再往下沉淀成基础设施或标准，开发者再到上面去试新的组合。把这条循环套回今天看到的三条证据，会发现它正在发生：

- 过去要靠外部编排做的非阻塞上下文压缩，Thinking Machines 把它做成了模型服务侧的异步追赶与切换。
- 过去靠代码派子任务，Inkling Interaction 把分叉与合流做进了模型并行输出机制，OpenAI 的 Skydive 则把连续视频流和边说边做塞进了单一快模型形态里。
- 决策模型这条支路也一样。我之前写过一篇 [《OpenAI 没训练新模型，Decisions API 暴露了 Agent Runtime 的新分层》](https://ntlx.github.io/articles/openai-devday-agent-runtime-layers)，里面讨论过 OpenAI 用通用模型加结构化输出做出与 Jev 功能重叠的 Decisions API；而在 Skydive 这类产品里，实时交互本身又在往模型内部收。模型厂商并没有停下吞噬中间层的脚步。

所以，外部编排层如果把自己的价值定位成“替一个不够聪明的模型打补丁、帮它掩饰延迟”，那确实会随着模型进步被吃掉一部分。Kwindla 自己也承认，好的工具能力会被模型吸走，他把这看作良性的学习循环。可还有两类东西，不是单靠把某个厂商的模型训得更强就能替代的。

第一类是**跨厂商交接的显式规则**。哪怕未来每个模型内部都有前后台分工，现实里的企业系统也很少只买一家模型：你可能用一个模型做语音识别、另一个做主力推理、第三个做 TTS，旁边再跑本地的小分类器做合规护栏。模型之间交换的情绪标签、表达指令、轮次状态和工具上下文，不会因为模型变聪明就自动统一格式。RCS 之所以重要，不在于它是 Pipecat 家的私有协议，而在于它想成为各家模型都能读写的公共线格式——尽管现在它还只是 0.1 alpha。

第二类是**跨厂商的治理信任**。这也是这次收购最微妙的地方。Daily 与 Deepgram 同为 Y Combinator 2016 年批次公司，从 2019 年起 Deepgram 就在给 Daily 的音视频 API 提供转写，两家的合作比这波大模型浪潮早得多。对 Kwindla 来说，把 Daily 交给 Deepgram 而不是别的买家，核心交换条件写在了 [10 月 29 日的官方公告](https://www.daily.co/blog/deepgram-is-acquiring-daily-and-establishing-an-independent-pipecat-foundation/)里：Deepgram 继续销售、支持和开发 Daily 现有的全部产品与服务；Deepgram 将采用 Pipecat 作为其新语音 AI 产品的核心；同时 Pipecat 保持开源与厂商中立，并成立一个独立的 Pipecat Foundation。公告时点（2026 年 10 月 29 日）披露的 Pipecat 生态规模是超过 200 个集成、接近 400 名贡献者；到 12 月底录节目时，Kwindla 口头说贡献者已经超过 400 人。

基金会的技术指导委员会将包含 Deepgram 的竞争对手。按 Kwindla 在节目里的拆解，基金会要做三件事：保证代码合入核心库的公平透明；组织社区 PR 增长和日常运营；成为各方讨论标准的场地，而不是让标准讨论留在某一家公司的内部会议室里。

我很欣赏这个安排背后的清醒：模型可以被 Deepgram 拿去造商业产品，但一个想让别人也来接入的编排层，不能永远被当成某一家模型公司的私有渠道。只是，承诺和制度之间还有距离。基金会的独立章程怎么写、竞争对手在代码合入和标准投票里有没有实质否决权、Deepgram 作为最大资源投入方会不会事实上主导路线图，这些都还要等正式文件出来才能验证。RCS 从 0.1 alpha 走到敢承诺向后兼容的 1.0，并把“谁在说话”和“何时想说话”补进去，也同样需要时间。

回到开头那个画面。编码助手卡顿一下，用户皱个眉接着等；电话里那一段死寂没人接，人就挂了。实时 AI 这轮竞赛之所以难，不是因为模型不够聪明，而是因为时间在这场对话里变成了硬通货——主回路里的每一毫秒、每一个标签 token、每一次不该发生的阻塞，都在向用户收费。未来哪家的模型能把时机判断学得更准，值得我们继续看；但一个不让某家厂商把“机器之间怎么交接上下文”也顺手私有化的中立层，恐怕才是这潭水里更值得长期盯的东西。

## 参考资料

- 原始节目：[The Future of Computing Is a Conversation — Kwindla Hultman Kramer, Deepgram（Latent Space）](https://latent.space/p/dailygram/) 及其 [完整字幕 VTT](https://rss.beehiiv.com/podcasts/transcriptions/01a2c3ce-2f0c-7835-b2b6-e4efd88139bf.vtt)
- 视频与演讲：[本期 YouTube 视频](https://www.youtube.com/watch?v=Qsw8ZwEOick)；Kwindla 的 AI Engineer 演讲 [The New Primitives: Building AI Native Software](https://www.youtube.com/watch?v=LZuWZRze3MU)
- 基准测试与评测方法：[Kwindla 的 aiewf-eval 仓库 README 与榜单](https://github.com/kwindla/aiewf-eval)
- 收购与治理：[Deepgram Is Acquiring Daily and Establishing an Independent Pipecat Foundation（Daily 官方公告，2026-10-29）](https://www.daily.co/blog/deepgram-is-acquiring-daily-and-establishing-an-independent-pipecat-foundation/)
- 协议与编排框架：[Real-time Context Standard 官方规范](https://docs.pipecat.ai/api-reference/standards/real-time-context-standard)；[Pipecat 官方 RCS demo](https://github.com/pipecat-ai/realtime-context-standard-demo)；[Pipecat 主仓库 README](https://github.com/pipecat-ai/pipecat)
- 模型官方资料：[Pipecat PhoneLLM Alpha 1 模型卡](https://huggingface.co/pipecat-ai/phonellm-alpha-1)；[ServiceNow Apriel Voice 27B Preview 模型卡](https://huggingface.co/ServiceNow-AI/Apriel-Voice-27B-preview)；[TypeSafe System One 原语文档](https://docs.typesafe.ai/primitives) 与 [TypeSafe Introduction](https://docs.typesafe.ai/introduction)；[Latent Space 对 Jev 的专访页](https://latent.space/p/jev/)
- 其他阵营与相关背景：[Thinking Machines：Interaction Models（2026-05-11）](https://thinkingmachines.ai/blog/interaction-models/)；[Thinking Machines：Introducing Inkling Interaction（2026-12-17）](https://thinkingmachines.ai/news/inkling-interaction/)；[Latent Space：OpenAI’s Skydive makes for 10x-26x faster Realtime Computer Use](https://latent.space/p/ainews-template-substack-style-6ccd999f58f86e89/)；[Latent Space DevDay 2026 对话页](https://latent.space/p/devday-2026/)
- 站内相关文章：[《读 Jev：我开始把 Agent 的“大脑”拆成三层》](https://ntlx.github.io/articles/jev-programmable-ai)；[《OpenAI 没训练新模型，Decisions API 暴露了 Agent Runtime 的新分层》](https://ntlx.github.io/articles/openai-devday-agent-runtime-layers)
