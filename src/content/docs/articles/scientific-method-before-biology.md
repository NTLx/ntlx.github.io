---
$schema: starlight
title: 4 轮对 500 轮：Octant 把药物研发做成能训练 Agent 的环境
description: Ginkgo 与 OpenAI 的合作跑了 4 轮设计循环，Octant 同期能跑约 500 轮。Kosuri 在 Latent Space 访谈里展示的不是更强的生物模型，而是每周上万次实验的引擎，和让 Agent 学会下注还缺的两层。
date: 2026-12-03
category: ai-agents
tags: ["AI for Science", "AI Agents", "Drug Discovery"]
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/why_llms_may_get_the_scientific_method_before_they_get_biology_sri_kosuri_octant"]
---

Latent Space 这期访谈快结束时，主持人问 Sri Kosuri：为什么要自己训练模型做科研决策，而不是直接用 Claude 这些通用模型已经做过的强化学习？他的回答是一个对比。他是 Ginkgo Bioworks 的董事，那家公司和 OpenAI 合作过一个改进分子的项目，跑了 4 个设计循环。而 Octant 自己的平台，在同样的时间窗口里能跑大约 500 个循环。

「因为它们没有那么多循环。」Kosuri 是 Octant Bio 的联合创始人兼 CEO，公司在 UCLA 旁边，做小分子药物。这期[播客](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/why_llms_may_get_the_scientific_method_before_they_get_biology_sri_kosuri_octant)的标题是一个推测：LLM 可能先掌握科学方法，再理解生物学。但整场听下来，我认为更有分量的是他顺手展示的东西：一家公司花了八年，把「做科学」改造成了一个可以持续产生反馈的环境。4 和 500 的差距不在模型，在环境。

![文章核心信息图：4 轮对约 500 轮、湿实验引擎、三层架构与盲测尺子](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-scientific-method-before-biology-img-00-infographic-core-summary.png)

## 预测得全对，然后呢

Kosuri 对 AI for Science 讨论风气的不满，先从这样一个思想实验说起。假设你有一个完美的预言机：任意细胞类型、任意基因扰动，它都能准确预测基因表达会怎么变。准确率百分之百。然后呢？

![Oracle Test：完美预测表达谱与知道该做哪个药之间，因果链条断裂](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-scientific-method-before-biology-img-01-framework-oracle-gap.png)

他经常拿这个问题去问人，通常得不到好答案。对方的默认反应是「这就能解决药物发现」，但从「知道表达谱怎么变」到「知道该做哪个药」，中间的因果链条没人说得清。他引了 Lewis Carroll 的地图寓言：把地图做到和国土一样大，精确到极致，反而挡住了阳光，农民抱怨，最后大家直接把国土本身当地图用。Borges 也写过同样主题的诗。精确不等于有用，这不是新问题。

他举了一个正面的物理模型例子：二战时美军在俄亥俄建过密西西比河三角洲的实体比例模型，往里注水，看哪里会淹，决定在哪里建坝。模型粗糙，但问题明确——防洪——所以它有用。「药物发现做得差，不是因为人是白痴，是因为我们的模型差。」差在哪里？差在模型和问题对不上。

这个测试对我并不陌生。去年读 Fabian Theis 在同一档播客的[访谈](https://ntlx.github.io/articles/controlling-biology)时，我记下的判断是：虚拟细胞模型的价值在于帮人选择值得动手的实验，前提是尺子能认出好结果。Kosuri 把同一个问题推到了极端：就算尺子完美，你还得回答「量完之后做什么」。培养皿里没有抑郁症，也没有阿尔茨海默病——疾病的复杂性可能在细胞、器官、全身甚至环境层面涌现，事先不知道哪一层是对的。一个能预测基因敲除后表达变化的「虚拟细胞」，和一个知道细胞在干什么的模型，隔着很远的距离。

访谈里还有一个量级对比让我停下来算了算。每个活细胞的膜两侧都有约 50 到 100 毫伏的电位差。取 70 毫伏、膜厚 5 纳米，膜内电场约每米 1400 万伏；而空气击穿产生闪电需要的场强约每米 300 万伏。每个活细胞膜里的电场，是闪电击穿场强的数倍。两种介质的击穿条件不同，不能推出细胞会放电，但这个量级说明一件事：细胞日常运行的物理条件，离我们的工程直觉非常远。

他接着讲了一个老实验：有人用演化算法在 FPGA 上「进化」电路，得到的电路性能极好，却没法按常规设计原理解释——演化利用了相邻门电路之间的物理耦合，那些效应根本不是设计出来的。「把这个乘以三十亿年演化，就是细胞。」我们画的细胞示意图有街道、有管道、有电厂，那是为了让人脑能理解；真实的细胞没有这份体贴。

## 一台每周跑上万次实验的引擎

既然模拟细胞这条路让他失望——他职业生涯早期就是写随机模拟算法、试图建虚拟细胞的——Kosuri 转向了另一条路：不追求在计算机里复刻生物学，而是把生物学本身改造成一台高通量的实验机器。

这台机器的关键一步，是把测序仪变成通用读出设备。传统细胞实验用 GFP 或荧光素酶当报告信号：某个基因工作了，细胞就发光，测光强就知道结果。一块 384 孔板能做 384 个实验。但如果让细胞产生的不是光，而是一段带专属条码的 RNA 呢？条码序列告诉你这是哪个实验，测序读到的次数就是信号强度。一块板的每个孔里有 1 万到 10 万个细胞，如果每个细胞都是一个不同的实验，一次测序运行就能读出百万级实验。他把这叫 molecular multiplexing，类比来自电信里的扩频和多路复用：同一个信道，拆出无数路信号。

![Molecular multiplexing：条码区分实验、测序计数即信号强度](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-scientific-method-before-biology-img-02-infographic-multiplexing.png)

配上输入端的 DNA 合成（每个序列变体是一个假设）和送进细胞的编辑技术，三件套齐了：控制输入、控制测量、多重化输出。「我没法每隔几天造一百万架模型飞机放进风洞，」他说，「但生物学可以。」这是他二十年工作攒出来的物理模型计算机。

疫情期间这套后端开源成了 SwabSeq。当时 RT-qPCR 仪器是瓶颈，贵且限量；Illumina 的测序方案每个样本要数百美元。Kosuri 的团队把成本压到约每孔 1 美元，关键是一个只有懂实验流程的人才想得出来的简化：往每个样本里掺一条「序列反向的新冠 RNA」作内参。纯化成功与否、扩增是否正常，一读便知，不需要逐孔定量归一化，所有反应跑到终点，靠测序的统计量保证定量精度。五个人在 UCLA 部署，做了数百万次检测。他说这个故事的重点不是省钱，而是「知道实验过程 + 有计算工具，组合起来才有创新」——产数据的人自己建模型，不要把东西扔过墙。

Octant 把这台引擎对准了一个具体问题：小分子 corrector，也就是纠正错误折叠蛋白的药物。Vertex 治囊性纤维化的药就是这类，花了 10 到 15 年、筛了超过 7.5 万个化合物，几百个化学家接力，主要由 CF 基金会资助——今天 Vertex 独占 100 亿到 120 亿美元的 CF 市场，没有竞争者。这种药为什么难？因为错误折叠的蛋白会被细胞降解，没法纯化出来做生化实验；它没有稳定结构，AlphaFold 也帮不上忙——Kosuri 的原话是「No AlphaFold for this」。未折叠蛋白牵涉的是蛋白质量控制、内质网运输、翻译后修饰等数百个蛋白协同的机器，只有在活细胞里才能观察。我在[《AlphaFold 的成功，让我重新理解'问题解决了'》](https://ntlx.github.io/articles/alphafold-problem-boundaries)里写过结构答案装不下蛋白质的一生；这里是一个具体的机制案例：结构预测解决不了的问题，恰恰是疾病所在的地方。

Octant 的领先项目针对视紫红质相关的视网膜色素变性，一种零标准疗法的大罕见病，据他自述约 10 亿美元市场。他们先用深度突变扫描在人细胞里构建 RHO 基因的所有可能突变，多 assay 读出丰度、定位、功能，发现大部分疾病负担来自错误折叠和错误运输的变异——视杆细胞每秒要产约 1000 个视紫红质分子，突变蛋白造成的应激会杀死这些细胞。救回折叠和运输，就能救回功能。

筛出来的初始命中分子天然「油腻」：要穿过多层脂膜、结合疏水的未折叠蛋白，这种分子成药性很差。把烂命中变成药，靠的是迭代。他们在亚微升液滴里做化学反应，每批衍生化 5000 到 1 万个化合物；RHO 项目的 hit-to-lead 阶段每周合成约 5000 个，持续一年，累计约 25 万个类似物。关键是每一轮都从上一轮学习。今天一个 P53 项目只要两三个生物学家和化学家来跑，他们坐在每周能做 1 万到 2 万个实验的平台之上。这台引擎，他建了八年。

防呆是另一处值得细看的设计。HDAC 抑制剂会全面上调转录，也能让 trafficking assay 变亮——看起来像 corrector，其实是假阳性。所以他们在同一个孔里内置囊性纤维化基因 CFTR 作 counter-assay：如果一个分子连 CFTR 也「修好」了，那它只是在乱开转录。高通量如果不配这种对照，产出的就是高速垃圾。这也是「产数据的人自己建模型」的另一面：你知道数据会在哪里骗你。

## program.md：先建记录和手脚，再谈大脑

有了引擎，AI 怎么用？Kosuri 把 Octant 的做法分成三个阶段。第一阶段是很多公司都在做的：ML 从实验数据学习，辅助筛选，AI 预测、人决策。第二阶段发生在过去一年：coding agent 让全公司每个人都变成了软件工程师，内部有一个「仪器 app store」，每台仪器都有员工自己写的定制应用。这一阶段的重点是把最好的决策浮现给跑项目的两三个人——不只推荐下周做哪些化合物，还推荐「只差一两步就好」的分子，以及下一个最值得测的 assay：一个项目全程有 50 到 100 个 assay，预算有限，如果某个分子就差一项溶解度数据就能在多参数优化里胜出，那这项测量就比别的更值钱。

第三阶段才是标题里的 agentic 部分，而且他明确说这是正在探索的方向，不是已经建成的系统。他设想的架构有三层。最底下是 execution layer：自动化设备、高通量化学、细胞实验、测序、分析 pipeline——这层 Octant 已经建得差不多，正因为只有两三个人跑项目，执行必须高度自动化。最上面是 program record：他直接把它叫 `program.md` 文件，里面是项目目标、化合物系列、历史实验、预算、每项成本、外部竞争情报，「会非常大」。中间是 decision layer：假设生成、结果解释、优先级排序、资源分配——最难的一层，还没建。

![三层架构：program.md 项目记录、未建的决策层、已建的执行层与结果回写](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-scientific-method-before-biology-img-03-framework-three-layers.png)

顺序很重要：先建记录和手脚，再谈大脑。他的计划是前两层就位后「就跑实验」——让 agent 对阵公司最好的 drug hunter，看它错在哪，据此构建 RL 框架。长延迟、高不确定性、有预算约束，这正是真实科研的形状。

这个 `program.md` 让我想起自己不久前写过的一件小事。[OpenRouter 的发票查询实验](https://ntlx.github.io/articles/agent-retry-progress)里，我最想给重试 Agent 加上的是一条能接着用的记录：刚才做了什么、结果确认没有、等什么条件再继续。Kosuri 的项目记录是同一个思路的放大版：Agent 接手的不是一次查询，而是一个跑了多年、烧掉大笔预算、有一堆失败 series 的科研项目。知识库回答「我们知道什么」，项目记录回答「我们走到哪了」——后者才是决策的起点。做企业 Agent 落地时我越来越确信，缺的往往不是更聪明的模型，而是这份状态有没有被认真维护。

三层里还有一个判断值得注意：program record 每个问题特化，execution layer 每家公司特化——Octant 的执行层和抗体设计公司的完全不同——但中间的决策层，处理假设、证据、不确定性和下一步选择的那部分，可能就是科学方法本身，有机会跨领域通用。这是标题命题的机制版本：LLM 学的不是生物学，是「写下来的人类思维」——不断下注的过程。他也留了余地：如果 Claude 直接好用，就直接用，「我们付钱，我不在乎」；只是据他观察，现有通用模型还做不好这些决策。

## 已测空间之外，循环从哪里来

这期访谈让我想起之前写过的另一个环境。[Leash Bio 的 Minos](https://ntlx.github.io/articles/ai-drug-discovery-minos-replayable-lab) 把预先测好的分子结合结果做成可查询、可回放的环境，让 AI 代理在有限预算里反复选择、接收反馈。我当时记下的边界是：它考的是已测化学空间里的决策表现，能否迁移到未测分子仍待验证。后来的[评测分析](https://ntlx.github.io/articles/minos-eval-when-to-leave)进一步显示，拉开模型差距的是肯不肯离开一个已经没有回报的化学邻域——决策质量确实可以在这种环境里被测量。

Octant 的引擎提供的是另一种东西：真实湿实验持续产生**新**测量。每周上万个实验意味着环境不是预先测完的静态题库，而是一个会回应你的世界。Minos 便宜、可回放、适合大规模训练，但天花板在已测空间；Octant 贵、慢、不可回放，但每一步都在扩展已知边界。两者不是竞争关系，是科研决策训练环境的两种建法。Kosuri 说 4 对 500 的时候，指的正是后者：循环数量不是模型的属性，是环境的属性。

![两种训练环境：Minos 已测空间回放与 Octant 未测空间实时供给](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-scientific-method-before-biology-img-04-comparison-two-environments.png)

这也解释了为什么他不担心算法被抄。Octant 早期决定不自研新算法——开源模型落后前沿 6 个月到 2 年，直接拿来对着自家数据训一遍，挑好用的。资源全部投在数据的规模和微妙性上。护城河他用了 Hamilton Helmer《7 Powers》里的 Process Power：不是专利那种 cornered resource，而是一整套互相咬合的流程。IKEA 的设计师为平板包装设计，仓库为平板包装建，直销为平板包装优化——抄走任何单点都没用，你得重建整个 IKEA。Octant 的高通量化学、细胞多重化、corrector 问题选择也是这样咬合的。想重建的人会陷入 silo：招来的自动化工程师想建自己的自动化系统，ML 工程师想发明新算法，而这些知识恰恰活在跨域的人身上。

不过这个战略有前提，值得说清楚：它成立是因为问题选在了算法商品化伤害不到的地方。corrector 的壁垒在工艺和数据，不在模型架构；换一个壁垒在算法本身的问题，「等开源」就是等死。Kosuri 自己也没把它当普适真理——他赌的是不会出现一个统治一切、人人可用的生物学 frontier 模型。这个赌注对不对，现在没人知道。

## 怎么知道谁真的行

访谈后半段的 OpenADMET，回答的是另一个问题：就算有人宣称做出了突破，你怎么知道是真的？

Kosuri 的观察是，蛋白质折叠领域之所以知道 AlphaFold moment 发生了，靠的是两件基础设施：PDB 要求发表论文前存入结构，CASP 竞赛把评审期间的新结构扣下来当盲测考题。十年里各家缓慢进步，直到 AlphaFold 出现，盲测成绩把所有人甩开——领域立刻知道了。这套东西在别处不存在。作为软件大买家，他天天收到「我们的模型最好」的推销，算法好、数据好，说什么都行。「你怎么知道？」他的办法是请对方参加 OpenADMET 盲测竞赛。对方列出一千个不参赛的理由，他说：那我没有任何办法评估你的宣称。

小分子安全性预测的数据有三个障碍。一是逆向选择：没人愿意公开失败和毒性数据，公开的都是安全药，模型学不到危险的边界。二是活性悬崖：结构极其相似的分子活性可能剧变，而高维空间里恰恰是这些边缘最需要数据、最没有数据。三是每个 assay 都是一件艺术品，跨实验室根本不可比。OpenADMET 的做法是用 Octant 的数据生产引擎加高通量合成去补这些边缘，再跑盲测：训练集公开，测试集一半用于实时排行榜，另一半完全盲测定最终排名，train/test split 精心设计防作弊——「R² 最高往往是 split 错了」。第一场竞赛他们预期 10 支队伍，实际来了 400 支；第二场 PXR 挑战访谈时已有 300 多支队伍。资助来自 ARPA-H、盖茨基金会和 Astera Institute，合作方包括 UCSF 和 Open Molecular Science Foundation，负责人是化学信息学领域的老将 Pat Walters。

![盲测竞赛的数据切分：训练集公开、一半实时榜、另一半完全盲测定最终排名](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-scientific-method-before-biology-img-05-infographic-blinded-split.png)

第一份数据集来自一家失败的公司。Expansion Therapeutics 的项目失败了，创始人把整个数据捐了出来：按项目时间序释放，首批化合物、优化后的化合物，10 种测量、三个阶段——连失败的过程一起公开。95% 的药物研发失败率意味着，这些失败数据本来就是行业最大的沉没资产，公开它们是把沉没成本变成公共品。

目前的竞赛结果，据 Kosuri 说各家差距不大，还没有出现一骑绝尘的队伍——「就像 AlphaFold 之前的蛋白质折叠界」。竞赛允许匿名参赛，赢了才现身，这个设计很聪明：他想知道世界上是否已经有某个无名团队做出了 oracle，因为一旦知道问题可解，开源社区通常几年内就能跟上。毒性也不是无限问题：他估计真正碰错了会出大问题的蛋白大概 100 到 200 个，PXR 只是其中之一。这是一个有边界、可解的问题，缺的是数据和公平的尺子。

「如果小分子安全性可预测，小分子就会像抗体一样——相对安全、药代可预测。」他说他不需要拥有这个突破，愿意付大钱买别人的解决方案。这句话和 Process Power 放在一起并不矛盾：评估基础设施是公共品，谁都可以用；把公共品用成产品的流程，才是私有的。

## 参考资料

- [Latent Space: Why LLMs May Get the Scientific Method Before They Get Biology — Sri Kosuri, Octant](https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/why_llms_may_get_the_scientific_method_before_they_get_biology_sri_kosuri_octant)（本文 primary source，完整 transcript 由用户提供；[YouTube 版本](https://www.youtube.com/watch?v=lOqm7UGEbwo)）
- [给细胞模型一个值得动手的实验](https://ntlx.github.io/articles/controlling-biology)（本站，Fabian Theis 访谈读后感）
- [AlphaFold 的成功，让我重新理解'问题解决了'](https://ntlx.github.io/articles/alphafold-problem-boundaries)（本站）
- [让 AI 在药物发现中练习试错：Minos 把实测结果变成可重放环境](https://ntlx.github.io/articles/ai-drug-discovery-minos-replayable-lab)（本站）
- [知道答案的评测，测的是什么时候离场](https://ntlx.github.io/articles/minos-eval-when-to-leave)（本站）
- [Agent 再试一次之前，该知道什么？](https://ntlx.github.io/articles/agent-retry-progress)（本站）