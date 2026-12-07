---
$schema: starlight
title: 一个需求从客户嘴里到上线，中间要过几个人
description: FDE 岗位一年涨 4.6 倍，但真正的变化不在岗位名上：编码变便宜之后，产品判断的沟通链路成了新的关键路径。Serval 没有 PM 的做法，是把 PM 的职能拆散后搬到离客户最近的节点上。
date: 2026-12-06
category: ai-industry
primarySourceUrls: ["https://www.lennysnewsletter.com/p/inside-techs-fastest-growing-role"]
---

Lenny 问 Jack Gaul，会不会有一本书叫《AI 版的人月神话》。Jack 没接这个梗，反而讲起了电影《Holes》：一群人被罚在干涸的湖床上挖洞，每个人的坑都只能自己挖，多一个人并不能让一个坑挖得更快。

他说这话的时候，聊的是 Brooks 定律。1975 年 Fred Brooks 在《人月神话》里写下那句话：向一个已经延误的软件项目增加人手，只会让它更迟。Brooks 自己后来承认这是个"夸张的简化"，但它抓住了一个真实的结构问题——新人要学，老人要教，人一多，沟通成本涨得比产能快。

Jack 的判断是，这条定律正在部分失效。他举的例子很具体：上一次他和客户开会，对方随口提了一个需求，他觉得"本来就该有"，就在对话进行中派了一个 agent 去写原型。会议没结束，他把屏幕转过去，开发环境里的版本已经跑起来了。对方说，就是这个。

这个场景里，Brooks 定律失效的是**执行**这一环。但同一个场景里，还有另一条链路没有失效，甚至变得更要紧——从客户说出需求，到有人做出"要不要做、做成什么样"这个判断，中间经过了几个人。

![决策链路对照信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-forward-deployed-engineering-serval-img-00-infographic-core-summary.png)

## 4.6 倍的增长，量的是什么

Lenny 在 2026 年 11 月的招聘报告里统计了 TrueUp 的全球科技岗位数据，FDE（Forward Deployed Engineer，前线部署工程师）过去一年增长了 4.6 倍，目前开放岗位约 1,500 个。两年前这个数字是几十个，而且基本都集中在 Palantir。

同一张图里，跟他一起涨的是安全工程师，涨了 34%；平台工程师涨了 30%。往下掉的是一整片：前端 −51%，Android −47%，iOS −46%，移动端 −39%。后端只涨了 4.2%。

把这几行放在一起看，FDE 的涨幅不像是"某个岗位突然变热"，更像是**一项能力的位移**。前端的活没有消失，只是不再单独招一个人做——它被并进了范围更宽的角色里。增长的这一端，角色要求你能听懂客户、判断该做什么、然后自己交付。

![岗位位移：涨的一头与跌的一头](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-forward-deployed-engineering-serval-img-01-infographic-role-displacement.png)

Lenny 在这份报告里写了一句很重要的话：这个增长"likely a combination of increased demand for this job along with other job categories, like 'sales engineer,' being rebranded as 'FDE'"。也就是说，4.6 倍里有一部分是改名造成的统计效应，不是新增需求。

这个提醒值得较真。它意味着只看岗位标题，你没法知道到底发生了什么。但如果把两个岗位的数据放在一起看，方向会更清楚一点。

## "没有 PM"的公司，又一次在招 PM

同一份报告里，PM 的开放岗位数是四年新高：7,303 个，比 2023 年 3 月的低点高了 75%。而在五种核心产品角色里，PM 是唯一一个**招聘占比还在上升**的——从 2021 年的 16% 到了今天的 21%。

所以当 Jack 说出"我们从来没招过 PM"的时候，他讲的不是 PM 要消失了。这篇访谈有意思的地方也在这里：一家以"没有 PM"著称的公司，解释自己为什么运转得动时，反复讲的都是产品判断。

他说 FDE 最难的三角里，最难找的是产品感，不是工程能力。他说大部分客户提"我需要这个功能"的时候，真正在说的是"我有一个问题，我自己想了一个解法"。他说他每天做的核心工作之一，是把客户嘴里"在那个系统里是这么做的"，翻译回"你的功能需求到底是什么"。

Lenny 听完直接把这个矛盾摆出来了：你以为 PM 要完了，结果 FDE 最难的部分是 PM 那块。

Jack 的回应是：不是 PM 完了，是 PM 这个角色**不得不改了**。在原话里，Serval 的部署团队里有一类人叫 deployment strategist（DS），本质上就是坐在客户那边的产品人。传统 PM 和客户之间隔着两个节点——account executive 只会在部分客户的部分电话里拉上解决方案工程师，解决方案工程师再筛选一遍才会考虑拉 PM 进来。DS 做的事情，是把这两个筛子拿掉。

他自己的一句话解释了这个区别：不是没有 PM，是"this new model where we have deployment and core eng"，让产品人直接待在客户身边。

这就引出了要算的那笔账。

## 算一算：一次判断经过了几个节点

把两种组织方式并排放：

```text
传统链路：
客户 → AE → 解决方案工程师 → PM → 工程经理 → 工程师 → 交付

Serval 链路：
客户 → DS / D-SWE → 交付
```

Jack 对传统链路的诊断不是"中间那些人水平不行"，而是**通道本身有两个损耗**：

一是**前置过滤**。AE 听到一个需求，心里会先过一遍"产品不会做这个"，然后就不往上传了。解决方案工程师会再过一遍同样的判断。结果是，有些本该被认真评估的需求，在到达 PM 之前就已经消失，从来没有人告诉客户它曾经存在过。

二是**传递漂移**。即使需求传到了，每过一道手，信息就变一次形。最终工程师拿到的，是经过四五次转述、由 PM 基于二手信号想象出来的方案，不是客户最初的问题。

Jack 用了"电话游戏"来打比方——他 30 岁的人生里，从没玩成功过一次。

![两种损耗：需求被丢掉，需求变形](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-forward-deployed-engineering-serval-img-02-flowchart-two-losses.png)

这两个损耗叠加，代价是**工程工时**。他的说法是，团队最稀缺的资源就是工程师每天投入的时间。好的需求根本没传过来，人就在优先级更低的活上耗着；需求传偏了，就是在正确地做错的事。

这也解释了为什么他不把 FDE 定义成"更懂产品的工程师"，而是**同时知道山的两头在哪里的人**。他用隧道掘进打比方：从客户这边挖，也从工程这边挖，难的是让两条隧道在中点对齐。要是只有一边的人知道对面在挖什么，隧道就会歪。

这个节点的减少，是可以用钱算的。Serval 的做法是分层：

- 中端市场的 DS 同时负责 30 个客户。之所以敢这么放，是因为产品里有一个叫 Catalyst 的 agent，用户用自然语言描述想要的流程，系统帮着把数据类型建出来。客户越简单，链路可以越短。
- 战略大客户反过来：Jack 自己在一家公司驻场了大约六个月。这种配置意味着客单价足够高，值得一个人只服务一家。
- 决策分级则是按**改动深度**来的。能现场做的就现场做——一个 oh-duh 级别的需求，比如某个列表页少了一个筛选器，他在电话里就补上了。一旦触到基础数据模型、鉴权或者工作流执行引擎，就交给 pod lead，由那个 pod 带着人去做。

他又提了一条边界：**说"不"的能力，建立在你和客户的关系上**。他说自己唯一能承担、也能从中恢复的强硬，是"这个功能我做不了，我们换个方式"；而一旦进入一周长的价格谈判，那个位置他就不能再待了。关系好才能说"不"，这是 Serval 组织设计里最难被复制、也最容易被忽略的一层。

## 分布式决策，靠什么不失控

读到这儿，做产品的人心里应该会冒出一个问题：每个人都贴着客户，每个人都能自己判断，那产品不会变成一堆互不相关的功能吗？

Jack 的答案分两部分。

第一部分他称之为"玩笑"，但其实是前提：**非常高的招聘门槛**。这不是流程，是人事。

第二部分才是流程——**分布式的判断，靠分布式的沟通来收敛**。Deployment 团队和 core eng 坐在同一层楼；DS 听到一个可推广的需求，会把 D-SWE 拉进来讨论：这东西只对这一个客户有用，还是对我手上另外十个客户也有用？D-SWE 的视野横跨整个产品，判断这次改动会不会动到别的模块。再往下，是 pod lead 那一层。

他借了一个分布式系统的概念：gossip protocol。每台机器都保留一份状态副本，任何一台更新了，消息就在网络里快速扩散，让整个集群收敛到同一个状态。放到组织上，就是把同一个判断尽快传到所有相关的人。

![分布式收敛：每个人手里的副本变成同一个](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-forward-deployed-engineering-serval-img-03-framework-gossip-convergence.png)

这个类比背后有个条件：gossip protocol 收敛得快不快，取决于网络拓扑和消息频率，不取决于每台机器有多聪明。放到组织上，**沟通密度本身是一项需要持续投入的工程**。

这里又是 Brooks 定律的另一面。Brooks 说人数一多，沟通成本涨得比产能快；Serval 的回应不是"我们人少所以没事"，而是把沟通做成每日的、同层的、高频的事。Jack 也承认这套东西有上限：部署团队到了 1,000 人，"你不能让 1,000 个人合并互不相关的改动"。到那一步，新的流程会被加进来。

**这套模式现在跑得通，不等于它一直能跑通，只是还没撞上那个上限。**

## 被挑战者，也在用 AI 加速

访谈里有一个说法容易被带过去：legacy 系统太复杂，"they can't just tack it on"，所以追不上。

但 ServiceNow 今年三季度的数据不支持这个说法。

2026 年 10 月 28 日，ServiceNow 公布 Q3 财报（按公司新闻稿）：订阅收入 39.88 亿美元，同比增长 20.5%；续约率 98%；AI 新增合同金额同比增长 65%，全年 AI ACV 目标从年初的 10 亿美元两次上调到 17 亿美元；生产环境中 agentic AI 的消费同比增长超过 13 倍。

而在同一天，Serval 宣布了 1.5 亿美元的 C 轮，Sequoia 领投，估值 30 亿美元——三倍于去年 12 月那轮的 10 亿美元。

这两件事同时成立，是理解这一轮 FDE 热的关键。

一个账面最健康、续约率最高的 incumbent，正在按自己的节奏叠加 AI 能力；一个三年内融了 2.77 亿美元、计划再招 500 人的挑战者，只能靠更快的迁移和迭代来抢时间。Serval 披露过一个战绩：一家汽车制造商 45 天完成了从 ServiceNow 的迁移。这个数字说明的不是"对手不行"，而是**迁移的摩擦已经低到六周能完成**。

所以更准确的说法是：FDE 压低的是**摩擦成本**，不是对手的智力水平。当更换系统的摩擦低到一定程度，incumbent 的护城河就从"你换不动"变成了"你愿不愿意换"。这个口子一开，谁离客户的判断更近，谁就能先把便宜占掉。

反过来的风险也在同一份财报里。ServiceNow 当天股价盘中最多跌了 25%，是 2012 年 IPO 以来最大的单日跌幅，原因不是业务变差，是 Q4 的 cRPO 指引只有 18.5%。也就是说，市场同样没看懂"续约率 98% 但增长指引放缓"该怎么定价。incumbent 面对的不是被取代，是被重估。

## 这套结构，什么样的公司能抄

访谈快结束时，Lenny 讲了自己的经历：他从工程师转 PM，当年以为能做个"混合体"，结果发现公司不允许。必须落进某个岗位、某条汇报线、某个职级，不能只是一句"我是两者的结合"。

这话点出了 FDE 这个岗位的含义。它不是一个新头衔，是**组织允许某种人存在的证明**。

那么哪些公司能这么干？从 Serval 的做法里，可以倒推三条：

**客单价要撑得住。** Jack 明确说这需要很高的平均合同价值。中端市场一个人管 30 个客户，是因为有了自动化 agent 之后，多数客户的配置可以被大幅简化；战略客户一个人可以只服务一家，是因为那一单足够大。如果一单只有几万美元，配不起人。

**产品要足够复杂，客户的经验要足够深。** Jack 说得很直白：他们没法坐在旧金山办公室里，去决定一套要跑在 Fortune 20 公司的 ITSM 系统该怎么设计，"我们没有 20 年的 IT 经验"。所以去现场不是一种美德，是获取必要信息的唯一途径。

**人才门槛要高到可以让决策分散。** 反过来讲，如果团队里多数人只能执行不能判断，那么把决策下放的结果就是一地鸡毛。这是一个硬约束，不是可选项。

这三个条件都不满足的时候，FDE 很可能只是一次岗位改名。这也是 Lenny 在报告里自己点出来的：增长里有一部分就是改名。

## 回到那个洞

我对这场访谈的印象，是它比大多数"新岗位"讨论多走了一步。

常见的讲法是：这是工程师和 PM 之间的新地带，适合既懂技术又想靠近客户的混合型人才。这没错，但它停在了职业建议上。

Jack 在做的事，比职业建议更结构化。他一直在问同一个问题：**一个判断，从产生到落地，最少要经过几个人？**每次的回答都是同一个方向——去掉一个节点，或者缩短两个节点之间的距离。

有意思的是，这个方向和 Brooks 定律并不矛盾。Brooks 用一个洞的比喻提醒我们，往一个坑里塞更多人不会更快。Jack 的回答是，那就别往同一个坑里塞人，让挖的人更靠近知道坑该挖在哪的人。

![同一个洞，两种挖法](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-06-forward-deployed-engineering-serval-img-04-comparison-dig-hole.png)

这两种说法其实在讲同一件事的两面：**产能不是靠加人加出来的，是靠减少人与人之间必须对齐的次数。**

访谈里没有回答的一个问题是：这套结构在一个人已经能指挥好几个 agent 之后，会变成什么样。Jack 说自己还没有做到"agent 听会议、自己提 PR"那一步，他仍然在中间那一环。

那一环会不会消失，可能是下一次 Brooks 定律被拿出来讨论时，真正要回答的问题。

---

## 参考资料

- Lenny Rachitsky, *Inside tech's fastest-growing role: Why everyone is hiring forward deployed engineers | Jack Gaul (Founding Deployed SWE @ Serval)*, Lenny's Podcast, 2026. https://www.lennysnewsletter.com/p/inside-techs-fastest-growing-role
- Lenny Rachitsky, *State of the tech job market: late 2026*, 2026-11-10. https://www.lennysnewsletter.com/p/state-of-the-tech-job-market-late
- ServiceNow, *ServiceNow Reports Third Quarter 2026 Financial Results*, 2026-10-28. https://newsroom.servicenow.com/press-releases/details/2026/ServiceNow-Reports-Third-Quarter-2026-Financial-Results/default.aspx
- The Next Web, *Serval raises $150m at $3bn valuation to replace ServiceNow with AI agents*. https://thenextweb.com/news/serval-series-c-150m-3bn-valuation-sequoia
- Wikipedia, *Brooks's law*. https://en.wikipedia.org/wiki/Brooks%27s_law

## 延伸阅读

- [当标准软件失去护城河：为什么 2026 年的 AI SaaS 都在走向 FDE 驻场交付](https://ntlx.github.io/articles/forward-deployed-engineering-saas)
- [光靠驻场工程师救不了企业 AI：读 Emerge 2026 产业全景图与深水区突围](https://ntlx.github.io/articles/enterprise-ai-adoption-emerge-fde)
- [AI 公司开始往你的办公室派人，这才是真正的护城河](https://ntlx.github.io/articles/deployment-company-fde-moat)