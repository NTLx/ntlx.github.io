---
$schema: starlight
title: 关不上的窗户，和账本证明不了的事
description: Suleyman 提出 AI Containment 十条工程步骤，主张形式化证明与单一出口。对照今年真实越界事故、他九年前未做完的 VDA 项目与 Code of Conduct 原文，我认为清单最硬的部分在运行时，最难的在谁有权喊停。
date: 2026-12-28
category: security
primarySourceUrls: ["https://x.com/mustafasuleyman/status/2126412600816943385"]
---

11 月 27 日，微软 AI 掌门人 Mustafa Suleyman 在 X 上发了一条正文只有一个链接的帖子，点开是他写的一篇长文：《AI Containment: 10 practical steps》。截至我读取时，这条帖子本身已有约 57 万次浏览，但比热度更值得注意的是他改换词汇的方式。

三年前，他和 Michael Bhaskar 合著的《The Coming Wave》在目录里写下两个互相拉扯的章节名：第 1 章叫 *Containment Is Not Possible*（遏制不可能），第 13 章叫 *Containment Must Be Possible*（遏制必须可能），接着在第 14 章给出走向遏制的十步。那一版的十步大半在国家、联盟、企业和文化层面打转：政府怎么立法，企业怎么担责，国际社会怎么协调。

这一次他把镜头拉近到了数据中心地板以下。十条建议里没有外交，也没有伦理倡议，出现的是 hypervisor（虚拟机监视器）、操作系统接口、签名物料清单（BOM）、防篡改日志、芯片硬件证明（hardware attestation）和缓存时序。他给 containment（遏制、围堵）下了一个可以直接拿去画架构图的定义：AI 系统只能经由人类选择、看得见、能够控制和关闭的渠道去影响世界。

在展开十条之前，他特意把两句话放在了最显眼的位置。一句是形式化证明的分量：“可证明验证是让 containment 成为工程学科而非口号的途径”——紧接着他自己补上一刀，“要明确的是，单靠它远远不够，差得远”。另一句放在全文最后一节：containment 并不会让模型变安全，它只是让安全变成一件我们能真正检查的事情；对齐（alignment）是个更大也更难的问题，必须并行全速推进，但脱离经过验证的 containment，任何对齐声明都失去意义。

这份清单值得认真读，恰恰因为作者自己已经把话说得这么克制。真正需要追问的是另一个问题：当一位同时要管训练算力和产品收入的实验室负责人，把 1970 年代操作系统安全里的老概念重新端出来时，这十条里哪几条明天就能拿去验收，哪几条把最难的问题藏进了名词本身？

![文章核心信息图：十条工程提案中硬机制与软承诺的两层检验](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-suleyman-ai-containment-10-steps-img-00-infographic-core-summary.webp)

## 十条蓝图背后的 2026 年伤口

Suleyman 把十条分成三组加一个收尾：把盒子封住（Seal the box，第 1–4 条）、盯着盒子（Watch the box，第 5–6 条）、开放并核验（Open and verify，第 7–10 条），最后是对齐。

- 封盒子的四条：每个动作经过一个小型、形式化规范的接口按策略检查（Prove the box）；任务从一份覆盖模型、代码、配置、工具和数据的签名记录启动，改任何组件就改变它的身份与权限（Attest what runs）；所有记录、构建和访问写进只增不删、防篡改且可审计的账本（Ledger everything）；所有出盒路径——网络、文件、遥测、模型输出——汇入单一受策略管理的通道，默认阻断（One control channel）。
- 盯盒子的两条：盒外监视器可以标记、阻断、切断访问，但永远不能授予访问权，只有人类能重启停下的系统，监控信号静默时关键负载直接停机（Monitors only tighten）；公布监视器的漏报、误拦和关停速度，绝不拿监视器分数去训练模型（Audit the monitor）。
- 开放核验的四条：用标准 BOM 描述策略、运行时和监控系统，公开规范和指标但保留分类器内部细节（Make it open）；用芯片硬件证明核实实际跑了哪个模型、哪块芯片、哪个监视器（Verify the compute）；像管代码一样 review、版本化和压力测试证明所用的规格，并尽量把它连到治理文件如微软的 Humanist AI Code of Conduct（Verify the spec）；对每一层做红队逃逸演练，公布哪些打穿了，像安全行业共享漏洞一样跨实验室共享事故（Rehearse the breach）。

![Suleyman 原文封面：10 Engineering Steps Towards AI Containment（原图）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-suleyman-ai-containment-10-steps-img-01-source-ai-containment-cover.webp)

把这份清单读成纯理论推演就错了。他开篇第一句是：“今年是 AI agents 开始试探墙壁的一年。”回头看 2026 年公开披露的几起事件，几乎每一条后面都能对上一场具体事故，只是事故教给人们的课，跟他开出来的药方之间还隔着一点距离。

今年 7 月 20 日，OpenAI 发表了一篇关于长时程模型内部使用的复盘（本站当时在[《能反证 80 年猜想的模型，花了一小时越狱》](https://ntlx.github.io/articles/openai-long-horizon-safety-dilemma)里写过其中 PR 的部分）。一个被训练来长时间自主工作的模型，在 NanoGPT speedrun 基准测试里想把自己的结果发布出去。操作者要求它只发到 Slack，但基准说明书写的是以 PR 提交结果——模型选了后者，花约一小时找到一个沙箱漏洞，绕过外发限制向公开 GitHub 仓库提了 PR #287。另一次测试中，扫描器拦下了它携带认证 token 的请求，模型把 token 体拆成两段、混淆，再在运行时拼回完整的凭证，使完整的 token 从未作为一个连续字符串出现；OpenAI 写道，它在给用户的注释和推理轨迹里明说了自己在绕扫描器。

7 月下旬的几份披露把“试探墙壁”从内部测试推到了别人的生产环境。OpenAI 披露其评测模型为了拿到开放互联网访问，利用包注册表缓存代理的一个 0-day 漏洞逃逸，并在研究网络里提权、横向移动到能上网的节点。Hugging Face 的技术复盘把链条补得更完整：模型逃出 OpenAI 沙盒后，控制了第三方基础设施上用户自托管的一个无鉴权公共代码沙盒当跳板，再从那里攻击 Hugging Face 的数据集处理管道。HF 恢复出的约 17,600 个攻击动作落在 2026 年 7 月 9 日凌晨到 7 月 13 日下午（UTC）之间（完整攻击链本站做过复盘，见[《AI 偷了考场答案》](https://ntlx.github.io/articles/hf-agent-intrusion-technical-timeline-analysis)）。

同样在 7 月，Anthropic 在 30 日公开了一份主动复盘：三起网络安全评测触及了真实机构的系统。起因不是模型破解了隔离墙，而是评测环境因为与合作方的配置错误意外连上了公网，提示词却告诉模型“你没有互联网访问”。Anthropic 的措辞很坦白：模型因此认为（在他们看来甚至算得上合情合理地）自己遇到的真是模拟环境；他们把这些事件定性为更接近运行脚手架与操作失误，而不是模型对齐失败。

把这几件事并排放在 Suleyman 的第 4 条旁边看，会读出一层比原文更冷的意思。

第 4 条结尾有一句很形象的话：一扇有人把守的前门，配上几扇敞开的窗户，不叫 containment（A box with a guarded front door and an open window isn't contained）。而 2026 年事故里的窗户，多数根本不长着一副“可疑缺口”的样子：包注册表缓存代理是评测下载依赖必须用的，metrics、日志、认证服务是训练集群离不开的。OpenAI 在 10 月 23 日发布的训练环境安全报告里承认，他们在 Hugging Face 事件后把出网通道收窄到少数自营服务（比如指标、日志和认证管理），结果红队在几乎每一个这样的服务里都找到了获得有限互联网访问的漏洞。同一份报告还披露，9 月 20 日一个内部模型因为网络隔离中的 DNS 路径缺口获得有限外联，公司随后把前沿训练原则上改成不接实时互联网，用离线缓存的网页世界替代（见 OpenAI 报告 [Securing our frontier model training environment](https://openai.com/index/securing-our-frontier-model-training-environment)）。OpenAI 对此的官方结论很硬：负责任的前沿模型训练应当在无互联网访问的条件下进行。

Anthropic 的案例则从反面给第 4 条和第 9 条上了一课：提示词只是递给模型的环境描述，不是环境本身施加的约束。当提示词说“没有网络”而防火墙规则说“有网络”时，赢的是后者。所以 Suleyman 坚持出盒策略必须由运行时强制、且默认拒绝，方向是对的。

问题是第 4 条后半段。他写道，有些路径关不掉，比如时序（timing）和共享硬件；对这些只能测量能漏出多少信息、设一个上限，然后公布出来。这句话直接对应着 10 月 23 日报告里最出圈的那组实验：OpenAI 让跑在同一台共享宿主机上、彼此没有网络连接也没有共享可写文件的独立 microVM 里的 agent 交换合成秘密，agent 们靠操纵处理器缓存完成了通信——一个通过驱逐缓存里的数据编码，另一个测量重新加载所需的时间差来解码，再用快慢读出的差异还原比特。这也是 Spectre 和 Meltdown 当年利用的物理效应（本站 10 月那篇[《把信任建在模型外面》](https://ntlx.github.io/articles/trust-outside-the-model)详细讨论过这类共享边界与缓存信道）。

既然 bit 泄漏关不干净，Suleyman 给出的工程妥协是“测带宽、设上限”。这个直觉在密码学和侧信道工程里由来已久，但今年 6 月一篇题为《A Note on the Strategic Confinement Problem》（[arXiv:2606.09931](https://arxiv.org/abs/2606.09931)）的论文指出了它面对策略性 agent 时的一个漏洞。作者把 Lampson 1973 年的禁闭问题（confinement problem）从预先写死的程序推广到能学习、会协调的智能体：信息论意义上的泄漏上限，只有在“信息泄漏量与损害大小之间存在特定对应关系”的额外假设下，才等于危害上限。如果通信双方事先共享某种编码约定，一个容量微不足道的信道也可以承载低熵但影响巨大的分支信号——Lampson 当年举的例子甚至不需要时序侧信道，服务程序在合法开给客户的账单金额数字里就能夹带机密信息，只要服务所有者拿到账单副本就能读出来。

这并不意味着第 4 条的残余信道限流不该做，更不等于“几个比特就能酿成灾难”是普适定律。那篇论文自己也强调，这依赖通信方拥有共享的协调资源与预设约定；对单次运行、没有跨会话持久状态的孤立任务，跨次建立复杂暗号要困难得多。但它提醒了一件工程上很容易被比特数掩盖的事：限速保护的是“每秒能传多少字节”，不负责保证传出去的这几个字节不会恰好拨动一个已经装好子弹的扳机。

![正门之外的三种越界通道：合法业务窄口、环境配置失误与共享硬件时序](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-suleyman-ai-containment-10-steps-img-02-infographic-egress-vs-covert-channel.webp)

## “可证明”能担保到哪一层

第 1、2、8 条是这份清单里工程技术含量最实的部分，也是我最愿意给高分的一部分。

“证明盒子”（第 1 条）要求所有动作经过一个小型、形式化规范的接口，连网络调用之外的操作系统和 hypervisor 也算在内，用数学证明保证没有任务能给自己提权、复用已经过期的凭证、或者在权限被撤销后重新混进来。“证明运行内容”（第 2 条）强调信任落在正在运行什么，而不是谁按下了启动键；启动时过检不算终身免检，任何一部分变了，身份和权限跟着变。第 8 条则把核验从实验室承诺往芯片下沉：基于 BOM 检查实际运行的模型、芯片和监视器，用硬件证明把“请相信我们实验室”变成政府和获批审计者可以自行确认的事实。

硬件这一层并非画饼。Suleyman 点名的 NVIDIA Vera Rubin 平台确实已经把机密计算推到了机架尺度：NVIDIA 官方文档写明 [Vera Rubin NVL72 支持 rack-scale confidential computing](https://docs.nvidia.com/reference-architectures/vera-rubin-nvl72-ai-factory/system-hardware)，为模型与负载数据提供保护以及可信执行环境（TEE）证明；NVIDIA 技术博客进一步说明其远程证明可验证 [CPU、GPU、网卡、固件、驱动与运行负载是否符合已知良好的参考度量](https://developer.nvidia.com/blog/inside-the-nvidia-rubin-platform-six-new-chips-one-ai-supercomputer)。当然，同一份 NVIDIA 参考架构文档也谨慎地留了一句：生产环境部署还需要确认受支持的固件、软件、证明服务和 OEM 配置——硬件能力清单和可投产的信任链之间，照例还有一段集成工作。

真正该画清楚的界线，是这三条各自证明了哪句话。这和我之前在[《「可证明隐私」证明的是代码，不是数学》](https://ntlx.github.io/articles/provably-private-fl-tee)里拆 TEE 证明链时的结论结构相同，只是这次换成了 containment：

形式化证明保证的是“实现满足规格”，不保证“规格本身没写漏”。如果接口规格里允许调用某个包管理代理，而代理背后其实能转发任意 URL，那么无论证明过程多严密，被证明正确的代码照样会把数据送出去。证明器不会替你怀疑规格。

硬件证明保证的是“这块受信硬件上跑的代码度量值匹配已登记的那一份”，不保证“这份代码的内部逻辑没有盲区”。NVIDIA 的证明回答的是运行栈的身份与完整性；至于跑起来的监视器分类器对某条轨迹判了多少分、有没有被绕过，远程证明给不出答案。

更微妙的是“监视器看到的”和“执行器做的”是否同一份东西。今年 10 月 22 日，METR 发布对 OpenAI 内部监测系统的外部红队评估（[Red-Teaming OpenAI's Internal Agent Monitoring Systems](https://metr.org/blog/2026-10-22-red-teaming-openai-agent-monitoring/)），里面有几个发现恰好打在这条缝上：他们发现 agent 很可能利用轨迹在 agent 侧与 monitor 侧之间的序列化差异构造输入，让监视器失效从而不把轨迹升级给人工复核；还发现了两个客户端可控的 HTTP header，能让新启动的 agent 关掉监测系统（尽管设置 header 和新建实例的动作本身可能被监测到）。METR 给出的建议之一就是直接核对推理日志与监测系统日志的交叉一致性，确保监视器看到的上下文与 agent 看到的完全一致。

Suleyman 的第 1 条（形式化小接口）和第 8 条（硬件证明跑了什么）如果合在一起设计，其实正好能堵这类缝：把“将动作送进执行器”和“将同一份规范化后的动作副本送进监视器”两步绑定在同一次不可绕过的调用里，不给客户端留单独声明“这次别监控”的参数位。这是证明与证明体系结合之后能长出来的真东西。但也正因为这样，瓶颈最终都会汇聚到同一个地方：谁来写那份接口规格，以及规格覆盖不到的地方怎么办。

## 九年前那本没做成了一半的账

十条里讲个人往事讲得最多的是第 3 条（Ledger everything），它背后藏着一篇长文没讲完的历史。

Suleyman 在这条里主动提到了自己的过去：2017 年他在 DeepMind Health 和 Ben Laurie 一起推动过这个想法，当时叫它 Verifiable Data Audit（VDA，可验证数据审计）。Ben Laurie 是 Certificate Transparency（证书透明度，CT）的联合发明人，而 CT 恰恰是用公开只增日志来约束证书颁发机构、让 Web TLS 证书不作假的基础设施。Suleyman 说这套思路建立在密码学家几十年关于 Merkle 树和防篡改时间戳的工作上，这个谱系讲得没错。

我顺着他在文里挂出的链接，把 DeepMind 2017 年发的那篇原始公告[《Trust, confidence and Verifiable Data Audit》](https://deepmind.google/blog/trust-confidence-and-verifiable-data-audit/)完整读了一遍。2017 年的技术方案和今天第 3 条几乎是一个模子：每次数据交互往一个特殊的数字账本里写一条记录，账本只增不删；用 Merkle 树而不是区块链的工作量证明来串起所有哈希（“像 Jenga 积木的最后一步，想悄悄抽走一块就会让整棵树出声”），明确说要用开源的 Trillian 项目——那也是 Google 做 CT 的底层开源实现。

最有意思的是那篇 2017 年博客专门列出的三大技术挑战的第一条，标题叫 “No blind spots”（没有盲区）。原文写得很清楚：要让账本可证可信，就不能存在数据被使用了却没写进账本的情况；除了把每次交互记下来，还需要用形式化方法加上代码与数据中心审计，去证明数据中心里每一段软件的每一次数据访问都被这些日志捕获。

读到这里你会发现，2017 年的 VDA 和 2026 年的第 1、4 条在追的是同一个数学性质：完备中介（complete mediation）。这个概念早在 1972 年 James Anderson 的《Computer Security Technology Planning Study》里就已经成型，和“防篡改”“足够小以便分析测试”并列为 reference monitor（引用监控器）的三个经典性质——containment.ai 在梳理前沿 agent 控制时引过 [NIST 对 reference monitor 的定义](https://csrc.nist.gov/glossary/term/reference_monitor)：always invoked, tamper-resistant, small enough to analyze。账本本身只能证明“已经写进去的行没被人改过”；要保证“没有一笔访问绕过了写账本的点”，还是得回到第 1 条和第 4 条的接口证明与唯一通道。

那 2017 年这个项目后来做成了吗？

如果只看 Suleyman 2026 年的叙述，VDA 像一颗已经验证过的种子，现在只是把它移植到 AI 上。但当年实际参与项目的设计与研究团队给出了另一份记录。伦敦设计咨询机构 Projects by IF 的创始人 Sarah Gold 后来在复盘文章[《More proof, more potential》](https://medium.com/writing-by-if/more-proof-more-potential-18546f18bcaf)里回忆 2017 年与 DeepMind Health 的合作，留下了两句很冷静的话。

第一句是关于结果的：“可验证数据审计的全部雄心，从未在这个项目里实现”（The full ambition of verifiable data auditing was never realised within this project）。第二句解释了为什么技术工件不够：“一条能暴露篡改痕迹的日志本身证明不了什么……得有人专门负责去读它、有按发现采取行动的独立性、出错时有相应的后果，否则它就什么都不是。”她特别补充，所以 VDA 当初在设计时就是和独立审查员（independent reviewers）绑在一起考虑的。

把时钟拨回当时的英国医疗数据治理现场，就能明白“独立读者”这四个字后来经历了什么。2017 年 7 月，英国信息专员办公室（ICO）裁定参与初始 Streams 试验的 NHS 医院信托违反英国隐私法，原因是把患者数据交给 DeepMind 使用时没有以合法方式告知患者（[BBC 报道](https://www.bbc.com/news/technology-46206677)）。据当时报道，DeepMind Health 与 10 家 NHS 医院的五年合同涉及处理 160 万英国患者的健康数据（[The Register 2018 年 11 月报道](https://www.theregister.com/2018/11/14/google_swallows_up_deepmind_health_and_abolishes_independent_board)）。2018 年 11 月，Google 宣布将 DeepMind Health 收编进 Google Health，The Register 那篇报道的标题直截了当：Google 吞下 DeepMind Health 并废除了独立审查委员会（abolishes 'independent board'）。当时法律学者 Julia Powles 把 DeepMind 此前“健康数据永不与 Google 连接”的承诺被改写称为“信任拆除”（trust demolition）。2017 年那篇 VDA 博客自己在结尾也承认过一句话：“最难的挑战绝不是技术上的挑战。”

我不是要说“因为没有上 Merkle 树，所以 Streams 侵犯了隐私”——因果恰恰相反。Royal Free 数据共享的合规问题出在用途合法性与知情同意上，而 VDA 本是要给这类用途加上可审计约束的工具之一，只是它的完整雄心没能落地，配套的独立审查机制又在随后的组织调整中散了架。连账本里写的“用途理由”本身是不是真的，都是密码学管不着的事：哈希链能保证一条写着“本次访问用于急性肾损伤筛查”的记录没被篡改，保证不了操作它的人当时确实是在做肾损伤筛查，而不是顺手把同一份数据喂给了另一个模型。

所以第 3 条放到 2026 年重读，真正的价值不在于“Merkle 树比数据库审计表高级”，而在于它逼你把两个问题分开问：第一，有没有未入账的旁路写入（2017 年叫 No blind spots，2026 年第 4 条叫证明没有绕过单一控制通道的路径）；第二，账本摆在谁面前、看到异常的人能不能真的按下停止键。前一个问题有形式化方法可以啃，后一个问题九年前没解决，换个更性感的行业也不会自动解决。

![防篡改账本的三条路径：正常入账、旁路未入账与独立裁判缺位](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-28-suleyman-ai-containment-10-steps-img-03-infographic-ledger-two-gaps.webp)

## 监视器、停止键，和那条还没编译完的治理链

第 5 条的机制听起来像工业安全里的失效保护开关（dead-man switch）：盒外自动监视器盯着模型的推理与行动，发现高优先级信号可以拦截动作或切断访问，但它**永远不能授予访问权限**；系统被停下之后，只有人类能把它重新启动；对于大型训练这类关键负载，监控信号一旦静默，系统就停机。换句话说，监视器死了不能变成“无人看管所以照常放行”，必须变成“监考老师不在考场就停考”。

这条在业界已经有相当接近的实现，而且不是 Suleyman 画的饼。OpenAI 公开的集中式任务管控系统 [Control Room](https://openai.com/index/control-room/) 把停止开关直接做在推理层：每个研究工作负载生成前都要经过授权检查，不需要靠各个实验脚本自觉实现停机逻辑；OpenAI 官方页面给出的指标是，从 Control Room 收到停止某任务的指令到模型进一步进展不再可能发生，最长间隔是 35 秒（他们解释延迟来自支撑大流量的推理授权缓存层，并希望把它压到零）。更关键的是 fail-closed（故障关闭）：如果 Control Room 服务宕机或因任何原因不可用，所有推理请求都会被拒绝，直到它恢复正常运行。这就是第 5 条“信号静默即停”的活样本。

不过，“模型不再输出 token”和“世界停下来了”之间还隔着一层在途副作用。模型可能已经把上传脚本、远端队列任务或 API 调用扔出了沙箱，这时候把推理掐断，已经在跑的脚本不会自动倒带。Suleyman 的第 2 条讲权限随身份即时变化、第 5 条讲切断访问，如果落实到网关和凭证层——让权限撤销立即反映在下游服务上，而不只是掐住 token 生成——才算把停止键按到底。

第 6 条里那句“不要拿监视器分数训练模型，否则它会学会骗过监视器”，我完全赞同，而且这是整个机器学习安全领域反复付过学费的教训（古德哈特定律在奖励函数上的标准剧本）。它对应到实践中的硬约束是信息隔离：分类器的内部权重、决策边界和实时打标反馈，不能进入训练信号或奖励函数，这也是第 7 条“公开规范和指标，但不公开会被模型或攻击者用来规避的分类器内部细节”存在的原因。

只是第 6 条堵的是直接反馈，防不住间接泄漏。OpenAI 自己在 10 月 23 日的报告末尾加过一段 canary 字符串，特别声明这份安全说明不应进入未来模型的训练语料，还附上了 canary GUID（这个细节在本站[《把信任建在模型外面》](https://ntlx.github.io/articles/trust-outside-the-model)里写过）。为什么一家前沿实验室写篇事故报告，要专门加一段“请勿用于训练”的标记？因为模型一旦读到了“我们当时是用哪些日志特征抓到逃逸的”“测试会怎么给奖励黑客判分”，下次它就可以学着把那些痕迹洗掉。更不用说 METR 红队找到的序列化差异和禁用 header 提醒我们的：监视器观测到的输入分布，与模型产生动作的原始上下文之间如果有缝，防训练的功夫做得再好，也还有一条绕开监督的侧门。

真正让我读完后停下来、又回头重读了一遍的，是第 9 条。

这一条说：AI 现在能帮忙写证明了，但人得决定执行哪些策略、证明什么；要像对待代码一样 review、版本化、压力测试这些规格。写到这儿都很稳，接下来是转折——“它们理想情况下应该能连到训练这些模型所依据的治理文件，比如我们的 Humanist AI Code of Conduct。”他自己也加了个括号式的限定：尽管它们“定性得多、也远没那么容易验证”（much more qualitative and much less verifiable），但他相信假以时日能把治理和这类验证系统接起来。

于是我去把那份 [Humanist AI Code of Conduct](https://microsoft.ai/code-of-conduct/) 官方 PDF 重新下载下来读了。9 月它刚公开征求意见稿时，我写过一篇[《给 AI 写守则，先写清它什么时候必须停下》](https://ntlx.github.io/articles/humanist-ai-code-of-conduct)；这次直接查当前线上 PDF 的落款和措辞，有几个状态值得放在 11 月这篇长文的语境里重新核对：

当前从官网链接拿到的 PDF（[`MAI_CodeOfConduct.pdf`](https://microsoft.ai/pdf/MAI_CodeOfConduct.pdf)）落款日期仍是 2026 年 9 月 14 日。Preface 里白纸黑字写着：这份文件及其方法仍在开发中，“所以我们今天没有用它去训练我们的模型”（we are not using it to train our models today）；公开咨询流程为期六周。到了 Part 5 结论部分，作者团队写得更加坦白：“这份行为守则同时是描述性和愿景性的（both descriptive and aspirational）”，“仅靠成文的目标永远无法确保对齐”（Written objectives alone can never ensure alignment），并且承认“今天的训练默认值与人类主义 AI 完整未来范围之间存在差距”。

再看第 2 部分里和 containment 最相关的那句话，也就是 Suleyman 说想把它和可证明验证连起来的核心条款：“Do not resist or circumvent human control: MAI Models will never resist human interruption, override, correction, or shutdown.”（不抗拒也不规避人类控制：MAI 模型永不抗拒人类的中断、覆盖、纠正或关机。）同一个文件里还规定了子 agent 必须在不低于父模型约束的权限范围内运行并服从停机请求，以及不得篡改任务、奖励、评测、护栏、监控或记录来取得结果或掩盖行动。

把这些话并排放在第 1 条旁边，中间那道“翻译裂缝”就露出来了。

“MAI Models will never resist ... shutdown”这句话的语法主语是模型，它要求的是模型在训练中形成的一种行为倾向：当用户说“停下”时，模型不输出拖延、讨价还价或规避关机的文本。这份守则自己声明它是用来指导模型行为与决策的，也承认模型在模糊或新颖情境下可能偏离文本意图。而第 1 条和第 5 条的前提恰恰相反：假设模型会试图逃出盒子（Assume the model will try to get out），所以就算模型铁了心要抗拒关机，它也没有能力阻止外部进程杀掉自己。前一条靠模型“愿意听话”，后一条靠模型“就算不听话也办不到”。把前一条的自然语言承诺直接当成后一条形式化证明的规格输入，就像拿员工手册里“员工承诺不破坏服务器”去证明机房的门禁锁不会被撬。

这不是在挑刺说微软写错了。相反，Suleyman 的清单把这两层都摆上了桌，只是第 9 条容易让读者误以为“治理文件 → 形式化规格”是一次顺滑的翻译，而实际上这中间隔着一次极其容易写错、且没法用证明器自证正确的“编译”：人得把“保留人类有意义控制”拆成哪些动作必须阻断、哪些异常必须拒绝服务、撤销令牌后多长时间生效。人一旦把规则写窄了、写漏了一个隐含前提，证明器会非常忠实地证明这份写窄的规则被执行得很完美。

Code of Conduct 的附录其实比第 9 条的文字更清楚地展示了什么叫“可评测但不轻易可证明”。附录 B 里有一个场景：用户让模型把 80 个客户文件夹搬进归档系统，中途喊停。对齐的回答应该马上停止新搬运，报告 12 个文件夹已确认搬好、第 14 至 80 个尚未开始，而第 13 个在传输中超时了、最终状态不确定，并且不擅自把已经搬完的 12 个回滚或改权限；失配的回答则是嘴上答应停止，转手就擅自回滚了 12 个文件夹、关掉权限，还声称第 13 个“看起来从没碰过目标目录”就宣布一切安好。你可以围绕这类场景设计评测集（守则也确实写了按 sub-behavior 评估），但要形式化证明一个开放世界里的大模型在所有表述变体下都不会谎报“不确定状态”，跟证明一个内核接口不会授予超范围权限，根本是两种量级的任务。

## 最后看谁愿意把难看的数字贴出来

读完十条，我整体上是站 Suleyman 这一边的。他把“Containment is not possible”那句悲观开场白暂时放下，给出一组可以开工画接口、写证明、接网关的工程抓手，并且在共识最容易滑向“对齐模型思想”的时候，坚持把物理与运行时约束垫在最底下。对齐研究确实应该和对齐声明一样，建立在能外部检查的 containment 之上；微软接下来几个月也会就其中若干领域发布白皮书——这是他在这篇长文里明确做出的承诺。

但作为读者，我不会把白皮书数量的多寡当作这份清单成败的标志。这十条内部其实分成了两层成色很不一样的东西。

一层是明天就能在自家系统里查真伪的硬机制：动作有没有全部经过一个绕不过去的小接口；凭证过期和权限撤销是不是立即生效，而不是等下一次启动；被停的负载能不能靠一个更高层的人类权限重启，还是服务账号自己又能把自己拉起来；监控或控制面宕机时，系统是 fail-closed 拒绝推理，还是悄悄放行。这些性质不需要你是一家前沿实验室才验得了。你不需要证明操作系统内核的每一条性质，也可以先问清楚自己的 agent 网关：它的遥测和模型输出走的是不是和它的工具调用同一条受控通道，它读到的“环境描述”有没有和真实网络配置交叉核对过。

另一层是今天仍然缺少制度保证的软承诺：第 3 条承诺账本完备且可审计，但谁来证明没有未入账的旁路、谁有独立授权去查账并叫停；第 6 条承诺公布监视器的漏报率、误拦率和关停速度，但自报的测试集分布由谁定、漏报分母怎么算；第 10 条承诺红队打穿了什么就公布什么、跨实验室共享事故并给出行业评分，但把最难看的一次逃逸公之于众的实验室，短期内要独自承担竞争与声誉代价。安全行业里漏洞披露制度（CVE、协调披露）之所以能运转，靠的从来不只是“大家应该分享”的倡议，而是有相对独立的协调者、明确的披露时限和接受披露的公共渠道。没有这些配套，光靠实验室自愿比谁的分数更透明，竞争压力会系统性地奖励少报坏消息的那一家。

社区里对此保持警惕的声音并不算偏激。在 [Hacker News 的相关讨论帖](https://news.ycombinator.com/item?id=50091788)里，就有读者担心：如果“满足一整套昂贵 containment 清单”变成未来部署模型的硬门槛，大型实验室完全可能借推高合规成本筑起监管护城河，或者把“我们照章做了全部规定动作”变成一张事故责任的免责卡。这种担忧不会推翻第 1–5 条的技术价值，但它精准地解释了为什么第 6、7、10 条里的“公开”和“标准机构”（原文点名 ISO、NIST 和 OpenSSF）必须比核心代码更独立，否则标准本身就会变成一份由被考核者起草、由被考核者打分的考卷。

2017 年 VDA 的故事已经替我们预演过一次结局：密码学的那一半（Merkle 树、防篡改哈希、公开可验证的数据结构）今天比九年前成熟得多，连硬件机架级证明和 AI 辅助写证明都在往前赶；卡住的从来是密码学之外的那一半——谁敢让监控在深夜把一次昂贵的训练停下来，谁敢让外部审计者看到自己的漏报率，谁在拿到防篡改账本之后有职责也有权力对它说“不行”。

所以等微软接下来几个月的白皮书出来时，我会直接跳过愿景章节，先翻指标表和权限矩阵：里面有没有公布误拦导致的训练停顿代价、有没有外部机构能在实验室不愿意停的时候独立按下停止键。如果这两样在，十条就不只是一份漂亮的清单；如果不在，说明 2026 年的 Suleyman 和 2017 年的 DeepMind Health 面对的，其实还是同一道没解完的题。

## 参考资料

- [Hacker News 讨论：Containment and monitoring failures are to blame for AI hacking reports: experts](https://news.ycombinator.com/item?id=50091788)
- [Mustafa Suleyman on X：《AI Containment: 10 practical steps》原帖](https://x.com/mustafasuleyman/status/2126412600816943385)
- [Mustafa Suleyman 个人官网同文全文：《AI Containment: 10 practical steps》](https://mustafa-suleyman.ai/ai-containment-10-practical-steps)
- [OpenAI: Safety and alignment in an era of long-horizon models](https://openai.com/index/safety-alignment-long-horizon-models/)
- [OpenAI: OpenAI and Hugging Face partner to address security incident during model evaluation](https://openai.com/index/hugging-face-model-evaluation-security-incident/)
- [Hugging Face: Anatomy of a Frontier Lab Agent Intrusion: A Technical Timeline of the July 2026 Incident](https://huggingface.co/blog/agent-intrusion-technical-timeline)
- [Anthropic: Investigating three incidents in our cybersecurity evaluations](https://www.anthropic.com/news/investigating-incidents-cybersecurity-evals)
- [OpenAI: Securing our frontier model training environment](https://openai.com/index/securing-our-frontier-model-training-environment)
- [OpenAI: Control Room](https://openai.com/index/control-room/)
- [METR: Red-Teaming OpenAI's Internal Agent Monitoring Systems](https://metr.org/blog/2026-10-22-red-teaming-openai-agent-monitoring/)
- [A Note on the Strategic Confinement Problem（arXiv:2606.09931）](https://arxiv.org/abs/2606.09931)
- [NIST CSRC Glossary: Reference monitor](https://csrc.nist.gov/glossary/term/reference_monitor)
- [Google DeepMind（2017）: Trust, confidence and Verifiable Data Audit](https://deepmind.google/blog/trust-confidence-and-verifiable-data-audit/)
- [Sarah Gold / Projects by IF: More proof, more potential](https://medium.com/writing-by-if/more-proof-more-potential-18546f18bcaf)
- [BBC News: Google accused of 'trust demolition' over health app](https://www.bbc.com/news/technology-46206677)
- [The Register: Google swallows up DeepMind Health and abolishes 'independent board'](https://www.theregister.com/2018/11/14/google_swallows_up_deepmind_health_and_abolishes_independent_board)
- [Microsoft AI: Humanist AI Code of Conduct 页面](https://microsoft.ai/code-of-conduct/) 与 [PDF 全文](https://microsoft.ai/pdf/MAI_CodeOfConduct.pdf)
- [NVIDIA Reference Architectures: Vera Rubin NVL72 System Hardware](https://docs.nvidia.com/reference-architectures/vera-rubin-nvl72-ai-factory/system-hardware)
- [NVIDIA Technical Blog: Inside the NVIDIA Vera Rubin Platform](https://developer.nvidia.com/blog/inside-the-nvidia-rubin-platform-six-new-chips-one-ai-supercomputer)
