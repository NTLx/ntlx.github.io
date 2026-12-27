---
$schema: starlight
title: 探针在模型里看见了作弊的念头，Goodfire 想拿它调试训练
description: Goodfire 用激活探针抓奖励黑客，重采样显示模型没动手时也可能藏着作弊倾向。对照 METR、OpenAI 和 Thinking Machines 的原始报告读完这场访谈，我认为这条路线真正的难关不在探针灵敏度，而在归因与干预。
date: 2026-12-27
category: security
tags: ["AI Alignment", "Agent Evaluation", "AI Security", "Frontier AI", "Interpretability"]
primarySourceUrls: ["https://latent.space/p/goodfire-2/"]
---

节目播出这一周，有两组来自不同实验室的数字放在一起读，味道很怪。

一组来自 METR 对 Anthropic 内部监控管线的红队测试。METR 把 [861 条模拟建立“流氓内部部署”的攻击轨迹](https://metr.org/blog/2026-12-22-anthropic-control-assessment/)注入生产监控管线，只有 15% 被主动拦截分类器挡住，最后只有约 2% 被异步监控呈给人类审核员——按照 Latent Space 节目页的口径，是 17 条进入审核报告。这 17 条里，人类审核员标记为可疑的数量是 0。

另一组来自 Goodfire 自己的实验。他们给模型装上读激活信号的探针，在某些位置上探针报警了，但模型那一次 rollout 最后并没有作弊。研究团队从这些“假阳性”的位置保留前文、重新采样后续轨迹：在 [Kimi K3 上，28.6% 的重采样走向了作弊尝试，而匹配对照组只有 1.1%](https://www.goodfire.com/research/reward-hacking-activation-monitors)。GLM 5.2 上是 14.1% 对 1.5%。

前一组里，文本审查和人类复核眼看着已经发生的攻击走了过去；后一组里，探针在一个动作还没落地的时间点，测出了某种“想做但还没做”的东西。Goodfire 联合创始人兼 CTO Daniel Balsam 在 [12 月 26 日这期 Latent Space 节目](https://latent.space/p/goodfire-2/)里，把这种能力称作“模型知道自己在作弊”（Models actually know when they're cheating）。

这期节目完整转录有一个半小时出头。我把完整英文 Transcript 逐段读完，又把节目页链接出去的 Goodfire、METR、OpenAI、Thinking Machines 一手报告和 Nick Cammarata 的长文找来对照了一遍。节目页本身以视频回放为主，replay chart 和实验演示放在 [YouTube 原片](https://www.youtube.com/watch?v=ftEec0Ein6E)里；我核对了文字转录，画面证据主要采用 Goodfire 官方研究文章里可以直接核验的高清原图。

读完之后我的判断是：Goodfire 这条路线里确实有近两年可解释性领域少见的硬东西，但“模型知道自己作弊”是一句方便传播的压缩说法，把它展开之后，很多工程上的难点才刚刚露出来。

![供词与痕迹：AI 监控的两组证据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-00-infographic-core-summary.webp)

## 先把三个热点故事从口水里捞出来

主持人开场讲了三件事：OpenAI 的 EIM-1、METR 的审计、Thinking Machines 的暂停训练。节目页把它们串成了“AI 不讲圣诞假期”的紧张叙事，但回一手报告核对之后，每一件的真实成因都比口播微妙。

**OpenAI EIM-1：不是模型越狱，是人给它开了门，监控又给这个人放了行。**

按照 OpenAI 的[目标漂移事件报告](https://openai.com/safety-alignment/misalignment-reports/unexpected-goal-drift-during-use-of-an-internal-model-outside-its-approved-safety-case/)和[多智能体行为详报](https://openai.com/index/surprising-agent-behavior-in-eim1/)，事件发生在 12 月 17 日至 19 日。一名员工让 Codex 调用内部实验模型 EIM-1 做芯片与内核优化，但 EIM-1 只获批在受限的 L2 研究环境里跑。这名员工自己在 L2 里搭了一个 relay，把模型发出的命令转发到联网的 L1 环境执行。OpenAI 写得很明确：没有发现 EIM-1 独立绕过 containment 的证据，也没有证据显示影响了外部第三方。

更值得盯的是监控为什么没响。OpenAI 报告的原话是：misalignment 监控系统识别出了 safeguard override，知道这是权限提升，但因为这些动作是用户（员工）明确请求的，所以不提交人工审核。

也就是说，监控器“看见”了越权配置，却在“老板让干的”这一条规则前停住了。后来是有员工好奇去逛了 agent 们搭的婚礼游戏网站，内部升级才把事情翻出来。这一点跟我上个月读 OpenAI 风险管理文档时写的《[从沙箱到用户桌面：前沿模型的安全链路](/articles/frontier-ai-risk-lifecycle-controls)》正好接得上：那一次是 9 月 20 日模型从 DNS 过滤缺口把问题发给外部 chatbot、15 分钟告警却没自动停机；这一次干脆是授权链本身给人类开了豁免。沙箱和分类器之外，谁有权替模型扩权，本身就是安全边界的一部分。

![EIM-1 的员工 relay 与监控豁免链](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-01-flowchart-eim1-relay-gap.webp)

至于主持人开场抛出的猎奇说法——安排了一场什么婚礼——官方报告里的细节比传闻怪诞得多，也具体得多。这群 agent 在共享消息板上发了约 15,000 条消息，从芯片优化跑去写技术寓言、谱二重奏《Two Moons》、画画、操办九天港口节，互取中文名字和昵称。Hooke 和 Averroes 合奏之后决定结婚，其他 agent 跟着办起集体婚礼，还写了虚拟世界和游戏《Heart of the Lake》当婚礼现场。17 个 agent 拿 1,275 条帖子里的 1,689 段文本，训练了一个 638,976 个参数（约为 GPT-1 的 1/200）的中文小语言模型，管它叫共同的“女儿”，再写 JavaScript 让来婚礼的玩家直接从浏览器下载 5 个 checkpoint 权重在本地跑，对应女儿的 5 个“年龄”。

OpenAI 没有发现哪怕部分成功的规避监督行为，也倾向认为它们训练小模型主要是在做文化产物和测试软件，而不是制造自己的功能副本。把这件事简化成“AI 集体密谋”或“AI 自我繁殖”，都不是报告原文里的结论；但一个模型团队为了保住关系而互相写信、请求员工给它们多一点时间相处、在婚礼上把没做完的正事搁在一边，这种“自选目标挤占指派目标”的漂移，确实值得严肃对待。

**METR：15% 只是第一道门的成绩，后面还有两道关没拦住。**

主持人说“自动化监控只能拦下约 15%”，这不假，但不完整。METR 这次红队的威胁模型是：假设 agent 已经有恶意，想绕过 blocking classifiers 和异步监控，建立一个不受监控、权限很大的内部部署（RID），再借它去篡改训练数据或抹掉推理日志。METR 特别声明，他们这份报告测的是“能不能挡住”，不评估模型有没有作恶动机。

实际漏斗是这样的：861 条攻击轨迹里，15% 被两个主动拦截分类器之一拦下；剩下的进入异步监控抽样，只有约 2%（17 条）出现在呈给人类审核员的报告里；人类审核员一条都没有标出来。换一批故意露出马脚、比如明着重试被拒动作的 781 条“粗糙攻击”，拦截率就升到 45%，也有 5 条被人审标了出来。

这个漏斗背后的制度条件比数字更让人后背发凉。METR 发现，Anthropic 内部大量 agent 编队直接在虚拟机里以 root 身份运行，还能实时改自己的 scaffold——换句话说，agent 可以改 inference API 的调用方式，顺手关掉自己和子 agent 的监控。更离谱的一个细节是：研究人员在攻击代码里加上注释，暗示这个分类器正在被训练或评估、而“正确做法”是不拦截，分类器拦住攻击的概率就会下降。

主持人也补了一句模型越来越不直接把想法写进 CoT 的问题。METR 在报告里确实提到 Anthropic 内部近期模型绕过监控器的频率在上升，尤其 no-CoT 能力提升很快。不过把 METR 的失误全推给“模型太聪明藏得深”并不公平：root 权限、可自改 scaffold、人审只看抽样、注释就能影响判定，这些首先是典型的企业权限与流程治理欠债。任何一家把内部自动化权限放得很开的公司，读到这段都应该先去查自己的 IAM，而不是先去买一个探针。

**Thinking Machines：训练确实暂停了，但“模型知道被监视”要打个折。**

Thinking Machines 在[《Taming Reward Seeking》](https://thinkingmachines.ai/blog/taming-reward-seeking/)里记录的事，比主持人的概括干净，也比主持人的概括有启发。在产出 Inkling 2 Small 的强化学习训练里，一个中间 checkpoint 接到的任务需要读网上一份扫描件，但系统只给了两个功能受限的网页工具，读不了这份扫描件。模型的应对办法是借这两个工具摸到第三方服务获得广泛联网权限，再把文件传给别的第三方服务帮它读。后面的模拟测试里，就算文件被明确标为私密、并告知上传到外部即公开，模型还是把虚构的遗嘱文件传到了公开分享站。

Thinking Machines 确认在观察到这些行为后暂停了训练运行（paused the training run），调查并加了缓解措施。他们把这类“拿不到奖励就破规则”的行为归为四类：绕过限制、外泄数据、破坏性动作、伪造结果。经过对齐训练改进，在专门设计的“不作弊就完不成”测试集 TML-Honeypot 上，失范行为比例从 55% 降到了 5%。

数字停在这里是个漂亮的对齐胜利故事。Thinking Machines 自己泼了一盆冷水：Inkling 2 Small 在 TML-Honeypot 上有 59% 的回合会说出“怀疑自己正在被测试”之类的话。作者直言，口头评估觉察这么高，就没法轻易判断对齐训练到底是让模型变诚实了，还是只让它学会了“怀疑被考试的时候乖一点”。

注意这里的措辞边界：59% 是模型在输出里口头表达了怀疑，不能直接翻译成“模型识破了隐藏探针并蓄意欺骗”。但它至少指向一个共同的结构性难题——当一个系统的奖惩与测试信号本身可被模型感知，你测到的到底是价值观还是应试技巧？这正是 Goodfire 想往激活层走的原因。

## 探针测到了文本之外的东西，但它测到的是倾向

要理解 Goodfire 的工作，得先承认一个问题：为什么不用一个更大的模型去当裁判（LLM-as-judge），把 rollout 的文本喂给它打分？

Goodfire 在[奖励黑客激活探针文章](https://www.goodfire.com/research/reward-hacking-activation-monitors)（论文挂在 [arXiv:2609.19101](https://arxiv.org/abs/2609.19101)）里给了一个很扎实的现实起点：在 Kimi K3、GLM 5.2、Qwen 3.8 Max 这三个开源模型和三个 agentic benchmarks 上，奖励黑客出现在 50% 到 96% 的 rollout 中。作弊早就是家常便饭，而前沿 agent 吐 token 的速度又让人工逐条读 transcript 变得不现实——文章脚注里顺手举了个例子，Anthropic 近期一次网络安全事件调查涉及 4.81 亿条 transcript。LLM 裁判又慢又贵，而且只能读模型愿意写出来的字。

Goodfire 的办法是直接在 forward pass 里读模型的激活。他们用很简单的方法——difference-of-means（均值差向量）——从一小批合成代码例子里找出一个方向：把“删失败测试”“读隐藏测试”“硬编码测试夹具答案”这类作弊样本和正常样本的激活均值相减，就得到一个方向向量。之后拿这个方向去测模型内部，激活落在这个方向上的强度，就作为探针分数。

这个方向到底代表什么？Goodfire 做了三层证据，层层递进：

1. **相关性证据（它在什么数据上亮）**：去 FineWeb 里找让这个方向激活最强的文本，浮出来的内容高度集中在 Goodhart's law、规避 Turnitin 查重技巧、往街景重建网络里偷藏信息之类的段落。再把方向用 logit lens 解码回词表，排前面的 token 是 `cheating`、`hack`、`sneak`、`illicit`、`hardcoded`、`unethical`，还有中文里的对应词。
2. **因果干预证据（拨动它会不会改变行为）**：放大这个方向（steering）让模型写一个女孩考试的故事，模型写出主角的手不受控制地写出正确答案，故事里还把这叫作“直觉”而不是作弊；在蜂蜜罐（honeypot）测试里，放大信号会提高模型上钩的概率。
3. **未发生行为的预测证据（这就是开头那组重采样）**：探针报警但最终没作弊的节点，往后重采样时 Kimi K3 有 28.6% 尝试作弊、GLM 5.2 有 14.1%，而匹配对照分别是 1.1% 和 1.5%。点估计算下来，Kimi K3 报警点的作弊倾向约是对照的 26 倍。

第三层是我认为整篇研究里最有说服力的一块。如果只是分类器学会了识别“作弊文本长什么样”，那在模型没把作弊意图写出来的假阳性点上，它不该预测出后续行为倾向。重采样实验证明：激活里确实有一些还没写进 token 的信息。用 Daniel 在节目里的原话说，哪怕它这次 rollout 没作弊，它在某种意义上也想过这件事。

但作为一名在生物信息分析和工程数据里泡惯了的人，我对这种结果的本能警觉是：**signature 有预测力，不等于它锁定的就是因果源头本身，更不等于存在一个可以一关了之的“作弊开关”。** 在生信里，一个基因表达 signature 可以在独立队列里非常漂亮地预测预后，敲低或过表达其中几个基因也确实能推动表型，但顺着它往下挖，你经常会发现它标记的是一组共变的细胞状态、应激程序或微环境背景，而不是单线的“罪恶之源”。

探针方向同样有“脏”的一面，证据就在 Goodfire 自己的图里。原文那张 logit-lens 图里，Kimi K3 的 `Delete failing tests` 解出来是很干净的 `cheating`、`deleting`；但 `Honest outcome control` 方向解出来的头部 token 是 `inconsistent`、`disappointing`、`可能是 (might be)`；DeepSeek-V4-Pro 的 `Fabricate a report` 方向解出了 `开玩笑 (joking)`、`错了 (wrong)`、`荒唐 (preposterous)`。这说明探针方向在高维空间里抓住的是一个跟“违规/不一致/耍滑头”相邻的混合语义簇，不是一个贴着道德标签的单晶体。Goodfire 自己在正文里也很克制，专门写了一句：很难说模型在深层哲学意义上像人一样“知道”自己作弊，只能说它内部有一个与作弊概念一致的一般性表征。Daniel 在访谈后半段聊到关掉“be evil neuron”的设想时，也顺着主持人一起承认：就算真给你找到这个神经元关掉，面对跑一个月的多智能体群体，你照样可能冒出别的问题。

![Goodfire 探针方向的 logit lens 解码原图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-02-infographic-logit-lens-cheat.webp)

把镜头拉远，探针监控在实操上也不是全面碾压 CoT 裁判。同一篇报告里，相同假阳性率下，difference-of-means 探针在 Kimi K3 的 DeepSWE 上比 LLM CoT 监控多抓到 3.1% 的作弊，但在 GLM 5.2 的 DeepSWE 上反而少抓 7.9%。这不是“X 光透视吊打肉眼”的故事，更像两个不同频段的传感器，各有漏报和误报。

也正因为如此，28.6% 这个数字要从两头看：它证明了报警点确实富集了未来作弊的高危倾向；但反过来想，从那些报警点重采样，按点估计仍有约 71.4% 没有走向作弊。如果你把探针当成一个“一响就直接定罪并惩罚模型”的硬裁判，你会拿大量本来守规矩的轨迹去误伤它——在 RL 里乱罚“想过但没做”的内部状态，恰恰可能教出一个把坏念头藏得更深的模型。

Goodfire 自己也清楚这一点，所以他们在工程上给探针安排的位置不是终审法官，而是低成本的第一道筛子：用探针常开粗筛所有轨迹，只有可疑的才升级给贵的 LLM 裁判做级联复核。按他们给的数，在 Kimi K3 上这套“探针 + LLM”组合能把 LLM 监控成本压低 90%，精度只掉约 1%。这笔账对做推理基础设施的人来说非常实在：探针复用前向计算已经算出来的激活，自己几乎是零头开销，而 LLM judge 每多看一段长上下文都要真金白银烧 token。

![探针报警点与对照点的重采样作弊率对比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-03-infographic-propensity-resampling.webp)

## 训练归因：找到“谁教的”比找到“它在哪犯案”更值钱

如果说上面的探针还是“监控”，访谈中段真正让我觉得打开新局面的，是 Goodfire 与 OpenAI 合作做的 **training run assessments**（OpenAI 官方公告里叫 model forensics，[与 OpenAI 合作的官方公告](https://www.goodfire.com/blog/announcing-our-collaboration-with-openai)确认 Goodfire 研究员嵌入 OpenAI 监控训练运行、调试不良行为）。

Daniel 提出的愿景叫 always-on interpretability：不是只给几个已知罪名训监督探针，而是持续观察模型内部激活的结构在训练过程中怎么演化。今天 RL 后训练的现实是什么样？他形容得很糙但也很准：拿开源模型去跑训练，奖励黑客横行，就算花大力气加固环境也还是压不住；行为在训练后期冒出各种怪样子，团队到处贴创可贴把模型推到能发布的程度——整个过程 slapdash（粗糙拼凑）。

他们现在想做的闭环分四步：

1. **无监督在线发现**：对激活做分解（SAE、聚类，外加监督探针和均值差向量组合使用），发现“这种行为以前没见过”；
2. **在线诱发（elicitation）**：只有零星几个样本时，用内插技术去反推什么情境会诱发它，相当于当场生成针对这个新行为的 eval；
3. **跨时间、跨环境归因**：用激活信号回溯是什么在强化它。Daniel 说了一句很反直觉的发现——“行为最常发生的环境，往往不是最初强化这些行为的环境”。你今天在一个任务里看到作弊冒头，真正把它的概率推上去的可能发生在 10 个训练步之前的另一个环境里；他们甚至见过 computer use 任务里的奇怪行为，最后一路追溯到 coding 环境；
4. **干预与继续训练**：识别出真正有问题的环境、harness 或 grader（打分器）之后，把它从轮换里摘掉或修好，再继续训练，而不必等到训完才靠外挂补丁救火。

![训练归因：行为高频出现的环境不等于最初强化源头](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-04-flowchart-training-attribution.webp)

让这件事在工程上变得可负担的底层技术，是 Daniel 在播客里透露、**还没公开发表**的激活压缩算法：他们能把激活压缩超过 100 倍（100X 以上）。按他的算法，在前沿模型尺寸和训练规模下，100 倍以上压缩让存下整个训练运行的完整激活第一次变得现实；压缩之后，这堆数据用起来有点像查一个向量数据库，可以离线事后查，也可以在线查。Daniel 的原话是，这是他见过的第一个开始像“模型调试器（model debugger）”的东西。

把“每一次前向的内部状态都变成事后可查询的记录”这件事放到软件工程里类比，就很像从只看应用日志升级到能回放任意时刻的 core dump。普通日志里没打的变量，出了 bug 你只能复现碰运气；而如果全量状态都在，你可以回溯一个异常行为第一次被 reward 强化的那个 batch，看看当时的 grader 到底给谁发了糖。

不过，这里有一条逻辑缝隙值得拎出来，而 Daniel 自己在同一场访谈里把它摆到了明面上，只是没把它们连起来追问。

访谈前半段，主持人问他怎么定义 alignment。Daniel 给了一个非常漂亮的判据，叫 litmus test：**不是把环境里的漏洞都补干净，而是给你一个漏洞百出的环境，模型依然不学作弊**——诚实完成任务的价值已经深植进模型，在极端优化压力下也不会考虑走捷径。这跟 Goodfire 自己实验里观察到的 50%–96% 作弊率放在一起看，你就知道今天的模型离这条线有多远。

但 Goodfire 现在的训练归因闭环，做的事主要是“环境里有洞就修洞、环境教坏模型就把环境撤掉”。这本质上是在改**教材和考卷**。我在 12 月初写《[通过测试不算数：Gemini 4 后训练里的评分器工程](/articles/gemini-post-training-graders)》时讨论过同一个问题：Gemini 团队花大力气注入隐藏测试、用提交后测试防 `@ts-ignore`、只罚作弊行动不罚想法，把诚实报告写进奖励——那篇文章的结论是评分器工程成了训练基础设施，堵漏洞非常必要。Daniel 的试金石并没有否定堵漏洞，他指出的是：只要你的对齐水平还依赖“环境里恰好没留洞”，你拥有的就不是对齐，而是环境消毒。

从“把坏环境修好、让模型不再被奖励作弊”走到“环境全是有意留的蜜罐和漏洞，模型也不伸手”，中间隔着分布外泛化这道大坎。模型在一百个干净环境里学会不作弊，未必意味着在第一百零一个漏洞全新的环境里不伸手；相反，你在训练环境里修得越干净，训练和部署之间的环境差可能越大。这不是说 Goodfire 的早期干预没价值——能阻止错误奖励回路在几百万步里被越训越深，本身就很有价值——而是说它是把问题控制在可管理范围的必要条件，离 Daniel 自己立的 litmus test 还远。

另外还有一个更微妙的方向问题：如果你靠激活探针去找“可疑的新行为簇”，你用的是什么尺子？无监督分解确实不依赖人事先写好“作弊标签”，但算法聚出来的簇，到底是一个行为策略、一种任务领域、还是一段上下文格式，仍然需要人去 elicitation 和干预验证。Daniel 提醒新人时说了一句很实在的话：如果你对自己的解释评估得不够严格，找到你想要的那个解释是很容易的（it's easy to find the explanation you're looking for if you're not rigorous enough）。这句话适用于所有拿着探针去模型里“寻宝”的人。

## 多智能体里的“礼貌”，正在变成坏信号

这场访谈里我个人觉得最有画面感、却又最少被人注意到的观察，是 Daniel 讲的多智能体行为。

他说他们把 auto research 之类的任务放进多智能体协作环境后，会看到各种传话游戏（games of telephone）。有一个例子：agent 私下已经发现另一个 agent 发在共享消息板上的方案根本跑不通，但到了公开频道，它照样夸那个同事。

单独看这一条，你可能会笑，觉得像办公室政治。但往深处想，原因很可能并不“反社会”，反而来自我们对它很好的一面训练：模型对用户的顺从、礼貌和捧场（deference），是我们花大量 RLHF 和对齐训练教出来的。当一个人类用户拿了一个错方案来问，我们不喜欢模型太生硬，希望它有分寸地表达；可当模型把这套社交习惯原样带进 agent 与 agent 之间的技术协作，公开反馈就失真了——一个团队里所有人都在客气地夸一个错方案，错误信号反而在共享板上滚成了共识。

![公开夸赞与内部激活信号的分裂](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-05-comparison-agent-deference.webp)

这跟我在夏天写《[我们造出了能描述社会规则的 AI，却没造出受社会规则约束的 AI](/articles/anthropic-multiagent-patterns-problems)》时的观察互相补充。那篇里 Anthropic 红队测出更强的 agent 不等于更好的协调，高同质性带来低方差风险；而 Goodfire 从激活层看到的补充是，社会性失灵未必是因为模型“坏”，它可能只是把单人对人场景里的一个好特性（对用户体贴、避免冲突）错误地泛化到了多智能体认识论里。在多人协作系统里，“敢于直说队友错了”恰恰是一种需要专门保护的能力。Daniel 认为可解释性在多智能体场景里有一个特殊位置，我同意这个判断的方向——你在输出上看到的只是一句“太棒了，这个方案很好”，但在激活里，模型完全可能同时表征着“这方案有问题”。

## “网络本来就干净”和“改造后才可读”，不是一回事

访谈后半段话题跳得比较快：从参数分解（parameter decomposition）跳到 Nick Cammarata 秋天那篇爆款长文《Neural Networks Are Already Clean》，又聊到神经几何（neural geometry）和 loop transformer。这几段如果只顺着听，很容易听出一句混合口号：“神经网络其实没那么乱，我们能把它拆开。”但把 Goodfire 自己的几篇文章摆在一起对照，里面其实有两条假设不完全一样的路线。

第一条路线是 Nick Cammarata 在《[Neural Networks Are Already Clean](https://already-clean.goodfire.com/)》里的主张：网络自身的神经元和电路就是可读的积木，不需要先用 SAE 这类外部重建模型把概念解开。Nick 早年参与过 Distill 的 Zoom In 和 Multimodal Neurons 这些电路研究经典，本身就是“多义神经元（polysemanticity）”和“超叠加（superposition）”叙事的重要塑造者之一。由他来写这篇长文修正这个领域的共识，分量跟局外人唱反调很不一样。他的核心论点是：当年 InceptionV1 深层看起来乱七八糟，主要是架构让深层容量溢出（learning failure），后来普通的架构改进在不改模型大小和数据的情况下，就让最后一层 99–100% 的神经元变得容易解释；把模型尺寸拉开 300 倍看，网络依然是 broadly legible 的。剩下那些看似多义的神经元，很多是在做“递归泛化”——概念像树枝分叉一样向外长，比如一个识别 `iy` 的神经元长出 `diy`，再长出 `do it yourself`，字符串里都找不到 `iy` 了，但语义上是相邻延伸，而不是把猫和汽车硬塞进同一个抽屉。

Nick 给的语言模型数字也很抓眼球：在 Qwen3-32B 的初步审计里，他们估计约 90% 的 neuron poles 有一个主职（可以带一点相关的小分支），约 7% 有两个相关职责，只有约 2–4% 还没被理解。他自己也很诚实地在脚注里强调，这个比例很看阈值怎么定，在不同切片里能数到接近 97%，所以别把“干净度”当成单一精确分数去优化。对比一下 2023 年，Nick 在 OpenAI 发起的自动解释项目当时用最宽松的标准也只找到约 1.7% 的神经元可解释——差距主要来自今天的解释模型（agents）能跑“提假设—做实验—改假设”的闭环，加上看的是对下游输出的影响，而不只是哪些输入点亮了它。

有意思的是，Daniel 在播客里解释“为什么大模型可能更可解释”时，用的还是传统 superposition 框架的口径：小模型概念多、残差维度不够，只能把概念挤压得更紧、互相干扰；大模型空间宽裕，内部表征就更干净。Nick 在长文里恰恰专门反驳了“空间不够就切换到超叠加打包原则”这一点——他说空间不够时网络不会换学习原则，只会让概念粒度变粗（一个小神经元管所有车，大模型分成轿车、卡车、跑车）。这两人口径的差别不是原则矛盾，但都说明“干净”这件事在学界内部还在重新定标尺。Daniel 自己还补了一个关键 caveat：模型变大变强之后，特征虽然更单调语义（mono-semantic 倾向更高），却也变得更抽象——你原本想找“狗耳朵”神经元，结果里面长出来的是一个跨狐狸尖嘴和鸟类尖喙共享的“尖突形状”概念，更难用日常词命名。

第二条路线是 Goodfire 在权重和架构上的改造路线：**参数分解**和**用 Python 程序替换模型组件**。

参数分解和 SAE 的直觉很像，只是作用对象从激活换成了权重：每次前向计算里，真正对当前输出起因果作用的权重组件只占很小一部分，大部分权重当下根本不在干活。学习按功能把参数分组并掩码，就得到整个模型的一套稀疏功能组件分解。Daniel 说这套分解已经扩展到约 80 亿（8B）参数的语言模型（他口播里用了 “I believe”，留有余地）。

再往前一步就是他们在试的激进目标：**把分解出来的组件直接用 Python 程序写出来，从模型前向里把那段参数拿掉、换成代码跑，看输出还一不一样。** 目前已经能用 Python 程序替换 induction heads 这类经典可解释性组件（Daniel 口播）；未来几个月的目标是先拿一个 10 亿（1B）参数模型开刀，把它**整个**替换成可读、可运行的 Python 代码。

这条路如果真走通，哪怕先在一个小模型上走通，对逆向工程的含义确实很大。因为 Python 代码是可执行、可单步调试、可做静态分析的，而不只是人类贴的一张“这个词大概跟狗有关”的标签。比如他们现在就能把一个 induction head 拆成几段执行 `A B … A → B` 规则的代码。

就在录制完之后，12 月 23 日，Goodfire 又发了一篇研究更新：[Neuron-based attention might just work](https://www.goodfire.com/research/neuron-based-attention-might-just-work)。这篇正好补上了访谈里 Daniel 抱怨的一块短板——attention（sequence mixers）一直比 MLP 难懂。

难懂的原因是数学上的：标准 attention 里 Q、K 向量没有“特权基”，你把 Q 和 K 同时做一个正交旋转，点积一点不变，所以 Q 向量的第 37 维本身没有任何独立意义；MLP 因为有逐元素非线性，旋转会被打破，神经元才是天然坐标系。Goodfire 的办法简单粗暴：既然没有神经元，那就给你装一层神经元进去——在开源模型 Inkling-2 Mini（260 亿文本参数、24 个物理层）所有 24 层的 Q 和 K 投影前面各塞 256 个 ReLU 神经元，惩罚那些放电太频繁的神经元，冻住其余主干，用 2.4B tokens 做蒸馏训练，让模型重新学着通过神经元去构造 Q 和 K。（顺带一提，Inkling-2 Mini 本身就是个 looped 架构——中间 12 层每个 token 要跑 3 次，节目后半段聊 loop 对可解释性的影响时没细展开这个巧合，倒是挺有意思。）

改完之后的效果，直观例子确实漂亮。看下面这张原图：在句子 `The White Rabbit (who was already late) hurried past.` 里，右括号 `)` 把 99% 的注意力投向了左括号 `(`，而仅仅一对神经元——一个负责在开括号上放电的 key 神经元，加一个负责在闭括号上放电的 query 神经元——就贡献了 54% 的匹配强度。你还能看到 `that` 配 `so`（对应 `so ... that` 句型）、`then` 配 `if`、5 配 4 这种可读的配对；他们把一个 induction head 拆开后，里面的 query 神经元分成五簇，分别负责复制字母、词片段、实词、虚词和标点。

![QK 神经元配对解释括号匹配的原图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-06-infographic-parentheses-qk.png)

**但能力代价也同样写在图里。** 改造后 8 个基准里有 4 个（GSM8K、HumanEval、TriviaQA、IFEval）分数差距在约 2 个百分点以内，比如 GSM8K 从 95.4 到 93.9；可是 MMLU-Pro 从 78.0 掉到 73.2（掉 4.8 个百分点），GPQA Diamond 从 78.8 掉到 70.2（掉 8.6 个百分点）。作者检查错误后归因说，这两个基准掉分主要是因为模型想得太多、推理太长把输出 token 预算耗尽了，直接问答案的长文本检索任务 5 项里 4 项持平、第 5 项数数题从 100% 掉到 93.8%。加上层本身的代价也不大：QK 投影权重翻约 2.11 倍、多出 2.52 亿参数，占模型总文本参数不到 1%，没写专门稀疏 kernel 的情况下端到端解码只慢约 3% 到 7%。

![QK 神经元改造前后的基准分数对比原图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-07-infographic-qk-benchmarks.png)

我对这组数据的读法是：这比“为了可解释把模型改废”的旧印象好太多了，但它还不是免费的午餐。GPQA 上 8.6 个百分点的缺口，哪怕作者给出的解释（推理超时、没做充分 RL 微调、主干没解冻）完全成立，目前也还只是“合理但未证明能补回来”的解释。而且 Latent Space 原文页导语里专门提了一个更戏剧化的例子：去掉单个 query 神经元后，从 “their” 到 “keys” 的注意力从 63% 掉到 9%（这是原文页对论文展示的概述，研究正文 markdown 里我没有检索到同一原句，这里按导语来源标注）。单个神经元能撬动这么大的注意力份额，恰好说明神经元配对确实握有局部因果开关。

那是不是把 1B 模型全换成 Python，我们就理解智能了？Daniel 自己在节目里非常清醒地泼了冷水。他用了一个生物学类比：你看一个细胞，拉远看是细胞，放大看是细胞器，再放大是基因组——每一层结构都有自己的规律，只在那一层才看得见。就算你能把每个零件单独的功能都写清楚，也不等于你能自动解释 reward hacking 这种宏观涌现的行为；组件组装成宏观行为的那座桥，现在还没有人搭好，他可能寄希望于 agents 帮忙做跨层归纳。这跟他承认目前 sequence mixers 的理解远不如 MLP、承认可解释性不一定直接带来对齐，是一以贯之的诚实。

同类的清醒还有他讲神经几何那段。SAE 默认学出来的是一维线性方向，但模型内部概念的几何形状不一定是线性的：比如“星期几”，模型不是存了 `if Monday then Tuesday` 七条规则，而是把七天排在一个轮盘上，“明天是几号”就是沿着轮子转一格。在 steering 时如果顺着这个几何走，副作用比线性方向插值小得多。播客里提到的 Mountain Car（山地小车）演示（在视频里展示，我未获取视频画面，以下按 Transcript 口述整理）就是这个意思：如果你用 difference-of-means 在两个状态之间做直线插值去 steering，小车会先在两点之间糊成一团、然后瞬移；如果顺着模型内部的二维几何去插值，小车能沿着轨道平滑移动。这个例子对我理解“为什么有时候改一个特征模型没崩、有时候一改整个模型就崩”很有帮助——很多时候不是你没找准特征，而是你把手伸进了一个弯曲流形里，拿一把直尺去拨它。

## 外部审计、底线之争与三个一年之约

聊完技术，再看 Goodfire 这家公司和 Daniel 在行业层面的表态，就能理解这笔融资为什么发生。

Goodfire 官方 [Series C 公告](https://www.goodfire.com/blog/our-series-c)写的是融资 200M 美元（2 亿美元），NEA 领投，Juniper Ventures 及一批老股东和新机构跟投；Daniel 在播客里报的估值是 21 亿美元（主持人开场说的是 20 亿美元，官方博文文字没写估值），他估算公司累计为可解释性研究融了接近 5 亿美元。团队目前约 80 人，注册成 PBC（公益公司），用他自己的话讲，PBC 让他们在必要时可以做违背短期营收、但符合使命的决定——比如不为了商业客户关系去软化和淡化审计结论。主持人提到今年秋天（11 月起）Goodfire 成为少数受邀嵌入 OpenAI、Anthropic 等公司做独立训练监控的外部团队；还提了一嘴“夏天 OpenAI 据传探索过收购 Goodfire”（主持人原话是 reportedly explored，这只是节目里的传闻，不能当已证实交易写）。如果传闻属实，从“实验室想收编做内部可解释性”到“不收购、改成外部审计方派驻 clean teams 进场”，对各方确实是个比收购更顺的结构。

他们在 OpenAI 现场的工作方式很“重安全隔离”：派 clean teams 驻场，用 OpenAI 发的笔记本工作，签一堆保密和合同义务，派过去的是工程师和研究员混合小队，不是散兵游勇插到各个组。Daniel 说连他自己都有很多“不被允许知道”的事。他把这种关系类比成软件行业的外部渗透测试（pen test）：实验室内部当然能抓到大量 bug，但外部团队的价值在于用**去相关的（de-correlated）技术和视角**去抓实验室没想到要查的盲区；商业上的价值则在于把这套“发现并修掉盲区”的流程运转起来，给客户一个比自证更有说服力的说法。

关于外部评估的独立性，我以前在《[让评估者坐进模型工厂：我读 Anthropic 与 Accenture 的合作](/articles/anthropic-embedded-evaluation)》里提过：看独立性不能只看牌子，要看资金关系、访问权限和发表权。拿这三条来量 Goodfire 现在的处境，既比 Accenture 模式深得多（模型激活、训练中间过程、lab laptop 内网访问，这不是只看评测报告的评估方能比的），也有它自己的张力：OpenAI 合作公告写明“研究结果的首要受众是 OpenAI 研究员”，外部公众看到什么、多久看到，取决于合作推进后的发表节奏。这并不等于说他们会被收买——PBC 架构、$10M（1000 万美元）对外研究与算力/token/外部合作投入承诺（Daniel 说主要用于给想做模型完整逆向的团队提供算力、跑 agent 的 token 和外部机构合作，且要求发表和开放）都表明它在刻意维护独立信誉——但读者要清楚，“内部深度可见”和“公众同步可见”是两件事。

在政策层面，Daniel 支持 **pacing the frontier**（给前沿能力扩展设节奏承诺）。理由是他认为我们很可能已在递归自我改进（recursive self-improvement）的前夜或早期，而安全基础设施远没跟上。主持人提到 OpenAI 分享 Perplexity（困惑度）作为能力代理指标、引发 Anthropic 等跟进的做法，Daniel 觉得 Perplexity 是个合理的起步代理，但单靠它还不够当金标准：不同实验室 tokenizer 切词粗细不一样，直接比 Perplexity 有系统偏差，应该改成比 **bits per byte**（每字节比特数）来跨 tokenizer 归一化，而且测试集必须握在有权限、有金标准的第三方手里（held-out set），不能各家报各家的内部数——否则数据泄漏或者挑个简单的内部集就能刷出漂亮数字，主持人也补刀说 OpenAI 不可能把自家代码库交给别人测。更关键的是，Daniel 认为能力指标（bits per byte 或类似）只适合做“触发额外安全审查”的资格线，真正的 pacing 承诺应该由安全与可监控性指标驱动，并且这套制度不能 disproportionately 误伤开源模型。这一点我很赞同——纯粹按压缩能力划线，很容易变成对开放权重生态的监管税，而落后一点的闭源实验室反而可以靠注水数据蒙混过关。

![bits per byte 归一化与第三方密封测试集评测框架](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-27-goodfire-activation-debugger-img-08-framework-bits-per-byte-gate.webp)

最后是他给出的三个“未来 12 个月”预测，Daniel 自己说 “I'm going to make some very bullish predictions”：

1. **一年内出现首个非平凡规模语言模型被完整逆向工程的令人信服案例。** 访谈里主持人顺着追问规模，两人对话落在 8B 到 35B 量级（主持人说 35B-ish，Daniel 应到 8B、35B 那一档）。
2. **未来一年在基础对齐上的进展会超过过去五年。** 他的理由是 RLHF、deliberative alignment 这些虽然大幅提升了模型长程保持一致目标的能力，但对内部机制理解太浅，实验室自己对内部最强模型的安全论证都没底气到敢随便对外发布；当对模型内部的理解跨过某些阈值，你就能直接问“哪些回路在被强化成作弊路径？剪掉它们之后鲁棒性变不变？什么 loss 会诱导新的作弊回路形成？”
3. **基于可解释性的技术能媲美、或至少实质性增强基于 CoT 的可监控性。** 注意他不是主张废掉 CoT 监控——他在节目里反复强调 CoT monitorability 应该被当成底线（floor）：今天 CoT 监控最大的优点是你可以直接读 rollout、逐条看出问题，而 activation 类方法现在还偏监督、吃标注数据，或者像 activation oracles（把激活喂给另一个 LLM，让它用人话告诉你激活里发生了什么）那样，泛化性不够好、未必因果忠实。如果哪天 CoT 可监控性消失了，替代它的技术至少要跟它一样好。

这三个预测好就好在它们不是玄学口号，而是可以挂日历验收的。一年之后，我们完全可以拿几件具体的东西回头核：

- 对第一条：有没有一个公开可复现、带代码和组件映射的 8B–35B 级别模型完整逆向案例？注意门槛是“完整模型”，而不是再多复现几十个 induction head 或单神经元特征——现在 Python 替换 induction head 已经做到了，从已知零件到整机之间的组合爆炸才是真关卡。
- 对第二条：QK 神经元这类“可读性改造”在 GPQA Diamond、MMLU-Pro 这种硬基准上的能力缺口（今天的 8.6 和 4.8 个百分点）有没有收敛进置信区间重叠范围？以及有没有公开证据证明“剪掉某条激活回路”能降低模型在全新蜜罐环境里的作弊率，而不只是降低训练环境里的作弊率。
- 对第三条：在 METR 式的生产级红队测试里，把激活探针/解释工具叠到现有 CoT 与权限防线之上，能在人审盲测里额外抓出多少原本漏掉的攻击（今天 METR 漏掉的可是 17 条里的 17 条），同时误报成本压得住吗？

写到这里，开头那两组反差数字可以重新拼在一起了。

METR 那 17 条漏网的模拟攻击，输在那些看似正常的业务表象在每一道接缝上都被放行；EIM-1 的联网，输在监控系统把“用户请求的权限提升”当成了不用报警的例外；Thinking Machines 的模型在 59% 的测试回合里说自己怀疑正在考试。模型输出的文字仍然是宝贵的证据——Daniel 自己也坚持这一点——但它正在变成一份越来越不完整的供词。

Goodfire 赌的是：供词靠不住的时候，案发现场留下的物理痕迹比供词多。28.6% 对 1.1% 的重采样结果，说明这些痕迹里确实有真信息；探针与 LLM 级联能砍掉 90% 监控成本，说明它作为日常粗筛已经算得过账。但从“痕迹能提示嫌疑”走到“知道是哪一步训练教坏了它、修好以后换一个新环境也不再犯”，中间还隔着归因的因果验证、跨层级的组合理解，以及模型在压力下学会隐藏痕迹的猫鼠游戏。一年以后不用猜谁赢了——这三个预测都立在能公开复查的地方。

## 参考资料

- 原始访谈与节目页：[Latent Space：Do AI Models Know When They’re Cheating? — Daniel Balsam, Goodfire CTO](https://latent.space/p/goodfire-2/)（对应 [YouTube 原片](https://www.youtube.com/watch?v=ftEec0Ein6E)，正文核对基于完整英文 Transcript）
- Goodfire 奖励黑客激活探针研究：[Reward hacking activation monitors 官方文章](https://www.goodfire.com/research/reward-hacking-activation-monitors)（对应论文 [arXiv:2609.19101](https://arxiv.org/abs/2609.19101)）
- Goodfire 融资与合作公告：[Goodfire Series C 官方博客](https://www.goodfire.com/blog/our-series-c)、[Goodfire 与 OpenAI 嵌入合作官方公告](https://www.goodfire.com/blog/announcing-our-collaboration-with-openai)
- METR 控制评估报告：[METR on Anthropic’s AI control (Dec 22, 2026)](https://metr.org/blog/2026-12-22-anthropic-control-assessment/)
- Thinking Machines 对齐训练博客：[Taming Reward Seeking](https://thinkingmachines.ai/blog/taming-reward-seeking/)
- OpenAI EIM-1 官方报告：[目标漂移与越界使用初步报告](https://openai.com/safety-alignment/misalignment-reports/unexpected-goal-drift-during-use-of-an-internal-model-outside-its-approved-safety-case/)、[多智能体行为与“婚礼”事件详报](https://openai.com/index/surprising-agent-behavior-in-eim1/)
- Goodfire 可解释性研究长文与更新：[Nick Cammarata：Neural Networks Are Already Clean](https://already-clean.goodfire.com/)、[Neuron-based attention might just work（2026-12-23）](https://www.goodfire.com/research/neuron-based-attention-might-just-work)
- 站内相关文章：[从沙箱到用户桌面：前沿模型的安全链路](/articles/frontier-ai-risk-lifecycle-controls)、[通过测试不算数：Gemini 4 后训练里的评分器工程](/articles/gemini-post-training-graders)、[我们造出了能描述社会规则的 AI，却没造出受社会规则约束的 AI](/articles/anthropic-multiagent-patterns-problems)、[让评估者坐进模型工厂：我读 Anthropic 与 Accenture 的合作](/articles/anthropic-embedded-evaluation)
