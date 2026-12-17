---
$schema: starlight
title: 七百个字母的赌注：Dyno 与那轮被 AI 跳过的实验
description: Latent Space 请来 Dyno 两位创始人聊 AI 如何替生物学省掉实验。他们具体跳过了一轮灵长类发现实验；但听完我更关心的是让“跳过”变得可信的那套东西，以及它仍绕不过的物理边界。
date: 2026-12-17
category: ai-industry
primarySourceUrls: ["https://latent.space/p/dyno/"]
---

“One protein, seven hundred amino acids. That's the tweet.”

Latent Space 的[这期播客](https://latent.space/p/dyno/)一开场，Dyno Therapeutics 的联合创始人 Adrian Veres 就把他们做的事缩成了一句推文。一个蛋白质，700 个氨基酸。Adrian 接着补了一句：找到对的 700 个字母，就像找到让一个人坠入爱河的七个词；只是这 700 个字母，要治好每一种脑部疾病。

听起来像一句被包装过的宣传。但在接下来的两个小时里，Adrian 和另一位联合创始人 Sam Sinai 反复回答的，其实是同一个问题：如果你说能替生物学家省掉一轮实验，我凭什么信？这两人在哈佛做过一年室友，十多年后成了联合创始人，但那天他们谈的几乎都是工程。

我长期在生物信息学相关的工作里打转，对“AI 替代实验”这类说法一直有本能的警惕。因为实验里往往藏着模型看不见的约束：批次效应、物种差异、组织之间的串扰。所以这期我听得格外仔细的地方，是两人怎么拆解这个结论，而不是那个最响亮的结论。

![文章核心信息图：700 个氨基酸、1 万亿颗粒、20 万到 19、6 倍、灰盒与物理层](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-17-dyno-genetic-medicine-img-00-infographic-core-summary.jpg)

## 一个 700 个字母的壳

他们改的东西叫衣壳，英文 capsid。它是一层从病毒那里借来的蛋白壳，里面包着一段 DNA，DNA 在基因治疗里就是给细胞下发的指令。

嘉宾用了一个很直白的比喻：你身体里每个细胞拿的都是同一本菜谱，这本菜谱就叫 DNA，里面有做眼睛、做大脑、做肌肉的配方。不同细胞打开的是不同的页。有时某页的一行字坏了。你知道哪里坏了，却没办法只走进需要它的那群细胞，把那一页放回去。小分子药更像是给所有菜撒调味料：它也许能让一道菜变好吃，但也可能把别的菜搞砸。基因治疗的做法是直接把菜谱送进去——难点从来不是写菜谱，而是把它送到正确的餐厅，而且别打扰别家。

![小分子药与基因治疗的作用范围对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-17-dyno-genetic-medicine-img-01-comparison-recipe-analogy.jpg)

他们的原话是：就像给法国餐厅发一封邮件，告诉它牛排薯条该怎么改。问题在于，只给法国餐厅发邮件本来就很难，而且收到邮件的餐厅还会真的照做：它们很聪明，但不太会推理，很容易被搞糊涂。

AAV 就是最常用的那只快递箱。它是一种腺相关病毒，本身对人体无害，天然爱往肝脏跑；要治脑病，就得把它改造成能穿过血脑屏障、抵达大脑某个具体区域。血脑屏障是一道极其挑剔的闸门：氧气和糖能过，大分子基本被拦下，连大部分小分子也会被挡在外面；它进化出来的一部分职责，正好是挡住病毒。

所以他们要在 700 个氨基酸里找到一串改动，让这个壳能进脑、不去肝、还不被免疫系统盯上。随机乱改的代价很吓人：大约 80% 的单点随机突变，第一步就会把衣壳弄碎。更聪明的采样能让几十甚至数百个突变同时保持功能，但真正难的，是找到那五到十个关键位点。

## 一次注射，十万个设计

传统做法是把候选一个一个地测：改一个壳，打一只动物，看它去了哪里。播客里说，这样的实验一轮要一年，最高 100 万美元。

Dyno 的日常实验换了一种做法：把几十万个不同的衣壳混成一支注射液，一次打进动物体内。每个壳里都带着一段 DNA 条码，写明这个壳自己是谁。等动物做完实验，解剖出每一个器官：脑、肝、肺、肾，再到更细的脑区，再用那套常规的分子生物学方法把 DNA 读出来：哪些条码出现在这里，就知道哪些壳抵达了这里。每个转导事件都带着一个唯一标识，一次注射大约是 1 万亿个颗粒。这里面有碰撞的概率，用嘉宾的话说就是生日悖论，但足够当作近似独立的计数。

这样设计的好处是，失败也会留下读数。定向进化里，你能捞出来看的通常只是最后活下来的那一小撮；而 Dyno 能测到“这个壳没去大脑”，因为即使是天然 AAV，多少也会有一点点进入脑和肌肉，他们把实验参数调到能测出这个下降。于是每一个没到达目标的壳，也是一条可训练的负样本。

节目里有人把这套装置比作数据版的 bitter lesson：能规模化的方法往往会赢。Adrian 的类比我更喜欢：这就像一块 GPU（这期节目的标题就叫《A GPU for Biology》）。与其造一仓库机器人一个一个做实验（那更像 CPU），不如把实验本身设计成并行的：一个熟练的实验员仅凭一双手，就能做出和一整座机器人仓库竞争的实验带宽。

![Latent Space 播客封面：A GPU for Biology](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-17-dyno-genetic-medicine-img-02-source-podcast-card.png)

他们还把“能打条码的地方就打条码”当成原则：克隆、包装，每个分子步骤都留下痕迹。出错的那条谱系能被识别并从训练数据里剔掉；有时错误没毁掉这个壳，反而多了一点多样性，变成一个现成的反事实样本。在我看来，这些不起眼的 barcode 比模型结构更能解释 Dyno 的数据为什么值钱。

![条码流水线：每个分子步骤都留下痕迹](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-17-dyno-genetic-medicine-img-03-flowchart-barcode-pipeline.jpg)

## 模型跳过的是哪一轮

回到开头的问题：模型到底替他们省掉了什么？

要理解答案，得先看过去那一轮的样子。发现实验的流程是：设计 20 万个衣壳，测一遍，拿回所有数据，再挑一小撮送去验证。这一轮大约耗时一年，花费约 100 万美元。而在计算机里，他们能生成的候选是 10 亿量级的；到了动物体内，一个发现轮通常会测 20 万个左右。

Leap 做的事，是从这个漏斗里把最前面那一段整个拆掉。模型直接从数据里提出一小批候选，跳过“先造 20 万个再筛”的步骤，送去灵长类动物做验证。官方博客后来公开的一次脑靶向实验里，19 个从未测过的 Leap 设计被直接和此前观测到的最佳序列、以及专家手工改进的候选放在同一批动物里比较。结果是：19 个里有 17 个成功包装；19 个里有 9 个的脑转导高于此前任何被观测过的序列，也高于全部专家设计；最好的那个，脑转导是此前最佳设计的 6 倍，同时肝脏脱靶的情况还更好。

6 倍这个数字要有个参照才站得住。定向进化或者标准的高通量筛选，一轮通常能提高 2 到 5 倍，但消耗的样本预算可以达到 1000 万个。而 Leap 的设计距训练集里任何一个样本都至少差 4 个突变，常常是 7 到 10 个互不相邻的突变——这不是在已有最优附近修修补补，是跳到了训练分布之外。

![LEAP 跳到了训练分布之外](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-17-dyno-genetic-medicine-img-04-framework-leap-oob.jpg)

官方博客给的另一个数字是：约 50% 的变体超过训练集里最好的样本，只要 5 个设计，就大概率能找到 1 个超过此前任何观测的设计。Sam 在播客里给的口径更朴素：大约 20 次尝试里，有一半能超过此前所有人和此前的观测。Sam 还用了一个更生活化的说法：有人给你 100 万条点赞不超过 10 的推文，让你写出超过 1 万赞的推文——模型跳过的，是大量产生平庸初稿的那一步。他们也把同样的挑战交给过自己最好的科学家：基于同样的数据，人写出来的假设不如模型。

但这里有个我特别在意的边界：被跳过的只是发现轮。那 19 个设计仍然要送进猴子身上验证——按官方描述，那是一个中通量的验证实验，每只动物测几十个衣壳。没有这一步，Leap 的数字就不成立。所以被省掉的不是最贵的那一次实验，而是最贵那一次之前的一整年；更准确地说，是把那一年的“测量 20 万个”换成了一次更小、更聚焦的赌注。他们也承认，新的属性、新的用途，仍然要各自做一轮发现实验。

## 灰盒：给幻觉装一道刹车

为什么这些分布外的设计能成？Sam 花了很长一段讲他们的模型是怎么演化的。

2015 年，Sam 和 CEO Eric Kelsic 开始在哈佛做风险探查；2017 年 Sam 第一次用 VAE 做出能看出突变对蛋白适应性影响的算法；他们早期的模型里还有一个线性模型，效果出奇地好。那时候他们做的是黑盒：喂进序列，吐出信号，中间发生了什么，不知道。

AlphaFold 这类结构模型出现之后，他们可以把机制的假设叠上去：这个壳结合哪个受体、不结合哪个受体；再把结构模型和试管里的数据放在一起微调，一点一点拼出一张“机制地图”。他们管这种不再纯黑的模型叫“灰盒”（gray box）。

灰盒的作用是防幻觉。黑盒优化最危险的地方，是模型被推到分布外时开始编造，而你不知道它什么时候在编。别的领域里，一次幻觉也许只是一条成本不高的失败尝试；在生物学里，一次幻觉可能是一场 100 万美元的实验。所以 Sam 说，机制视角给出的独立信号像一块压舱石：当黑盒被推向悬崖边时，另一个模型会告诉你，这看起来不对。

这也是客户会问的问题。如果有人要把这个壳打进一个人的身体，对方一定会问“它怎么运作”。你不能回答“这是黑盒模型吐出来的，信我吧”。

Sam 用“对齐”（alignment）一词来形容从试管到小鼠、到猴子、再到人的外推。离真实目标越远，代理目标和真实目标越容易错位，你就越容易优化错方向。这个类比在机器学习圈不算罕见，但它在这里有一个具体的生物版本：很多在小鼠脑中灵验的载体，只是因为用了一把在某些小鼠品系身上才存在的受体钥匙，到了灵长类和人类那里根本打不开。

![对齐链条：从试管到人，越远越偏](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-17-dyno-genetic-medicine-img-05-framework-alignment-chain.jpg)

我觉得这是整场访谈里最锋利的一句话，也是我对“AI for Biology”保持克制的理由：生物系统里每一个代理目标都带着一层看不见的偏差，而这类对齐，没法用更大的模型直接绕过去。

不过这里也有一处和语言模型不同的地方。语言模型的对齐大多只能靠偏好数据和行为评测，而生物系统里有受体、有屏障、有结构——机制本身可以拿来验证，也能拿来改。他们后来确实找到过结合全新受体、从而穿过血脑屏障的东西。这大概是我对这条路线保留的乐观：它的“对齐”有一部分是可解的，但需要的是实验和机制，而不是更大的参数量。

## 一天能重训练的模型，和绕不过的物理层

听完这期，我最出乎意料的收获是：Dyno 并没有在押注更大的模型。

Sam 说，生物学里令人信服的 scaling law 还没有被证明——你看到的那种 scaling 可能 scale 的并不是解决你问题的那件事。他们选的是另一条路：轻量、容易微调的边缘模型。一位生物学家下单让模型重训练，24 小时内就能拿到一个为自己的用途定制、效果最好的模型。他们等得起一天，因为药本身要做一年。

这和语言模型那种“通用模型 + 海量数据”的叙事方向相反。

主持人在这一段把这种做法称为 anti-bitter-lesson。Psi-1 是他们和 NVIDIA 合作的开源权重 mini-protein 设计模型；在他们自己的白皮书里，它在 5 个靶点上与 RFdiffusion3、BoltzGen 的头对头比较中，只在 2 个靶点的通过率上最高，说明没有哪个模型在所有蛋白上都最强。上层的 Phi 是 agentic 层：它替实验生物学家处理 GPU 分配、过滤参数、甚至 IP 检查。以前从不碰机器学习的生物学家，现在自己做起了几百个实验。Sam 还用了 Jevons paradox 来说专家的处境：同一个专家配上更多 agent 之后，Sam 反而更想招人；agent 减少的是“需要去请教几个专家”，不是专家本身。

然后是不能被 agent 替代的那部分。Sam 说，基因治疗更像“基因手术”而不是“药物”：去药房买药的人理所当然地期待它永远不伤害你，但手术不是这样操作的——肾移植救活了那么多人，可第一次成功之前，失败同样多得数不清；所有人，无论是病人还是医生，都明白不作为本身也有代价。Sam 批评的是同一种标准：要求一个项目证明自己能生产 100 批，而现实中可能只有 3 批就能治好所有病人。

这里我想起另一期 Latent Space 的访谈。[《4 轮对 500 轮：Octant 把药物研发做成能训练 Agent 的环境》](https://ntlx.github.io/articles/scientific-method-before-biology)里，Kosuri 用八年时间把实验做成了一个能持续产生反馈的环境，看重的是循环的轮数；Dyno 的方向几乎是它的镜像：不追求更多轮，而是把一轮变得更短、更陡，然后跳过去。我之前在[《一百个 Agent 都编译通过，剩下的问题更贵》](https://ntlx.github.io/articles/lovable-verification-chain)里写过，验证链越往后越贵；Dyno 给这条链加了一个生物学的注脚——最便宜的一层是硅基的 10 亿次生成，最贵的一层，是猴子脑组织里测到的转导计数。

还有免疫系统。自然暴露让大约一半的人在两岁前就带上 AAV 的中和抗体；节目里有人说，四个人里统计上有两个都带着中和反应。换一种新壳可以解决第一次治疗，但重给药是另一个问题。有人顺口提到，自己这辈子想用上不止一种基因治疗：一种保住肌肉，一种预防痴呆，不想二选一。

监管方面也有动向：2026 年 2 月，FDA 提出了一个叫“plausible mechanism”的框架草案，让罕见病基因治疗的审批可以依赖更小的、更可控的研究。Roche 和 Astellas 也已经分别就中枢神经和肌肉靶向的衣壳行使了合约期权。Adrian 在访谈里却特意说了一句：他们当前的蛋白壳还没有进入临床。这句话我记住了——它提醒我，这是一个早期的信号，不能读成现状报告。

他们给终点起了个名字，叫 genetic agency，基因能动性：一个人能够在基因层面采取行动，活得更健康。节目最后，有人预测未来几年人们会反复听到某个熟悉疾病“被治愈了”的新闻；尤其是那些只有少数人患病、更容易被逐个解决的病。“只有 12 个人的时候，做起来更容易。”这句话是笑着说出来的，但我听出来那不是轻慢。

最后让我记住的，是另一句更冷的话：他们并不否定把资金投进算力的价值，只是觉得社会的注意力被少数几条路吸走了，而物理层是另一头野兽——它需要真正和世界互动，而不是只在模型里优化。这句话放在整期访谈后面，比“AI 替代实验”更有重量。

模型把寻找变便宜了。信任仍然是最贵的那一层。

## 参考资料

- [Latent Space：A GPU for Biology — Adrian Veres & Sam Sinai, Dyno Therapeutics](https://latent.space/p/dyno/)（2026-12-16）
- [YouTube：Genetic Agency: Who Gets to Decide What We Can Change? — Dyno Therapeutics](https://www.youtube.com/watch?v=2AP6Cdi0Csk)
- [Dyno Therapeutics：A Computational LEAP over An In vivo Experiment](https://www.dynotx.com/dynomic/a-computational-leap-over-an-in-vivo-experiment)
- [Dyno Psi 白皮书：Flexible de novo design with test-time scaling](https://dynopsi.dynotx.com/dynopsi_whitepaper.pdf)
- [Dyno Therapeutics：Dyno Psi-Phi 公告（NVIDIA GTC 2026）](https://www.dynotx.com/news/dyno-therapeutics-launches-dyno-psi-phi-an-agentic-ai-suite-for-protein-binder-design-at-nvidia-gtc-2026)
- [Dyno Therapeutics：ASGCT 2024 新闻稿（LEAP 与 100 倍脑递送）](https://www.businesswire.com/news/home/20240509487307/en/Dyno-Therapeutics-Unveils-Path-to-Exponentially-Reducing-the-Cost-of-In-Vivo-Gene-Delivery-at-the-2024-American-Society-of-Gene-Cell-Therapy-ASGCT-Annual-Meeting)
- [Ogden et al., Comprehensive AAV capsid fitness landscape reveals a viral gene and enables machine-guided design, Science 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC7197022)
- [Virology Journal：穿过血脑屏障的 AAV 衣壳比较研究（LY6A）](https://link.springer.com/article/10.1186/s12985-026-03276-1)
- [Reuters：FDA 提出加速罕见病基因治疗审批的框架（2026-02-23）](https://wtaq.com/2026/02/23/us-fda-proposes-framework-to-speed-rare-disease-gene-therapy-approvals)
- [PackGene：Dyno 将 AI 设计的 AAV 衣壳授权给 Astellas（2026-04-08）](https://www.packgene.com/frontier/040826-dyno-therapeutics)
- [站内旧文：4 轮对 500 轮：Octant 把药物研发做成能训练 Agent 的环境](https://ntlx.github.io/articles/scientific-method-before-biology)
- [站内旧文：一百个 Agent 都编译通过，剩下的问题更贵](https://ntlx.github.io/articles/lovable-verification-chain)