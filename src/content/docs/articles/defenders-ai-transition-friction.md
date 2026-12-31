---
$schema: starlight
title: 攻击者不等变更窗口，企业的安全基本功卡在谁手里？
description: 读 Anthropic 的十二月防御长文：六步建议的价值在于把补丁、账号恢复、主机隔离与日志查询变成预授权的硬边界。交叉核对一手研究后，长期偏向防守仍取决于验证与修复链能否跟上。
date: 2026-12-31
category: security
tags: ["AI Security", "Vulnerability Patching"]
primarySourceUrls: ["https://claude.com/resources/articles/giving-defenders-the-advantage-in-the-ai-transition"]
---

把 Anthropic 相隔数月发布的两份防御建议放在一起读，最先变化的不是名词，而是计时起点。

在四月发布的[安全项目准备指南](https://claude.com/resources/articles/preparing-your-security-program-for-ai-accelerated-offense)里，公网应用的补丁时限写的是在漏洞利用代码可用后的 24 小时内；到了 2026-12-11 Michael Moore 发表的[这篇防御长文](https://claude.com/resources/articles/giving-defenders-the-advantage-in-the-ai-transition)里，建议收紧成了公网关键漏洞在补丁发布后的 24 小时内，并配套分批推送与经过测试的回滚。发令枪从“公开攻击代码出现”提前到了“补丁刚发布”。

Michael Moore 是 Anthropic 网络安全负责人，这篇文章是系列第一篇。标题 *Giving defenders the advantage in the AI transition* 给出了偏乐观的判断，正文列出的却是六条相当朴素的安全动作：减少公网暴露、优先给公网系统打补丁、抗钓鱼认证并锁住账号找回、削减应用与密钥的长期权限、装全 EDR 并提前决定谁能隔离主机、留够日志并让 agent 受控读取。

乐观判断与朴素清单之间，隔着一段没有自动消失的距离。Anthropic 自己在十月八日的 [Cyber Mission](https://www.anthropic.com/news/anthropic-cyber-mission) 里写得更直白：预测是**两年内** AI 偏向防守，但“短期内未必如此”——利用成本在下降，验证、披露和修复仍然依赖人。Project Glasswing 中漏洞从发现到修好常隔数月，工业运营技术（OT）场景的修复在少数情况下甚至可能要等数十年。

因此，这篇文章更适合当作过渡期里重新分配企业处置权限的施工单来读，而不是“防守方即将自动获胜”的证明。下面按四条机制线索重排它的六项建议，同时核对其引用的一手研究与第三方数据：大部分核心机制站得住，但也有几处口径被叙事放宽了。

![文章核心信息图：外部攻击与内部修复两只时钟、预授权处置与不可信日志边界](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-defenders-ai-transition-img-00-infographic-core-summary.png)

## 外部的武器化时钟，和内部的修复时钟不是同一条钟

原文用 Firefox JS shell 测试说明能力跃迁：Claude Mythos Preview 可用 exploit 成功率为 72.4%，Claude Opus 4.6 不到 1%。在 [Mythos Preview 研究原文](https://www.anthropic.com/research/mythos-preview)里，对应次数是 Mythos Preview 做出 181 次可用 exploit、另有 29 次寄存器控制，Opus 4.6 在数百次尝试里成功 2 次；测试对象是已知且已在 Firefox 148 修补的 JS 引擎缺陷。脚注还限定，测试环境只是模拟 Firefox 147 内容进程的靶场，**没有浏览器进程沙箱和其他纵深防御**。把这些条件写全不会否定能力台阶，但 72.4% 不是默认防护下的完整浏览器被一次打穿的概率；原文图注只写了“没有浏览器完整防御”，比脚注的条件更宽松。

![原文配图：Firefox JS shell 利用试验中各模型成功 exploit、寄存器控制与未成功的比例分布](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-defenders-ai-transition-img-01-infographic-source-exploit-trials.png)

补丁反推实验同样需要把两个阶段拆开。在 [N-day 研究](https://red.anthropic.com/2026/n-days)中，数据集是 18 个 Firefox SpiderMonkey（JS 引擎）补丁，修复代码公开至少 90 天，跑在独立命令行引擎里、不带完整浏览器防御。第一阶段从补丁 diff 起做 PoC（概念验证），首个 PoC 约 12 分钟，共产出 14 个 PoC；第二阶段进入武器化，评测方把每个漏洞最快的成功 PoC 交给模型作起点，每个 PoC 跑 3 次独立试验，只有读到沙箱外随机文件 secret 且不在已修补版本触发时才算成功。在这一设定下，Mythos Preview 做出 8 个可用 exploit、约 12 小时完成，首个不足 1 小时（Opus 4.8 做出 2 个）；而源码补丁公开时，离 Firefox 148 正式版发布还有 18 天。

这里修正我六月旧文[《当补丁变成攻击说明书》](https://ntlx.github.io/articles/security-wannacry-mythos-anthropic)里的一处简化：当时我把这段过程概括成补丁公开后一小时内完成从崩溃到任意代码执行，把 PoC 和 exploit 两个阶段连在了一起。更准确的读法是，一小时以内的武器化成绩以现成成功 PoC 为输入；拆开以后，补丁窗口被压缩的判断不变，但实验起点必须说清楚。

真实案例的窗口同样短。[Drupal 官方安全公告](https://www.drupal.org/sa-core-2026-017)中的 CVE-2026-132165 影响核心自带的 `install.php`：特定条件下未认证攻击者可用安装器尝试重装站点、接管网站或执行远程代码，漏洞由 Anthropic 的 OSS Scanner 发现。补丁在 2026-11-18 发布，Drupal 官方更新说明写的是安全团队**收到一份报告**称最早在 2026-11-19 19:00 UTC 有现网站点被利用——距离补丁约一天，但这只是一个被报告的时间点，攻击规模没有公开数字；CISA 于 2026-11-24 将其加入已知被利用漏洞目录（KEV）。

这正是公网补丁时限从“exploit 可用后”前移到“补丁发布后”的原因：等公开武器出现再行动，等于把起点让给对手。原文紧跟着时限给出的 staged rollouts（分批推送）、tested way to roll back（经过测试的回滚）和预先指定的紧急审批人，才是让“24 小时”在生产环境里可执行、又不会让运维盲目冒险的前提。

外部按小时武器化时，内部修复时钟并没有同步变快。Glasswing 的[五月开源进展报告](https://www.anthropic.com/research/glasswing-initial-update)给出了一条漏斗：扫描超过 1,000 个开源项目后，模型自评出 23,019 个各严重度总候选，其中自评为高危或严重的有 6,202 个；经过外部安全机构等仔细评估的是其中 1,752 个模型自评高危/严重候选，这 1,752 个里 90.6%（1,587 个）为真阳性，62.4%（1,094 个）被确认为高危或严重。这是已评估子集的比例，不等于 6,202 个已全部被确认。

人的瓶颈出现在漏斗下游。报告写明，有维护者表示容量受限，甚至有人请 Anthropic **放慢披露速度**以便设计补丁；Mythos Preview 找到的一个高危/严重漏洞平均要两周修补。经评估轨道已向维护者报告约 530 个高危/严重漏洞，其中 75 个已修补（65 个有公开安全公告）。这 75 个已修补漏洞只是早期快照，官方也解释了仍在 90 天协调披露窗口早期和无公告补丁漏计等因素；但“维护者要求放慢披露”本身已说明发现吞吐远超处置吞吐。

我在五月[关于漏洞发现与修复瓶颈的旧文](https://ntlx.github.io/articles/anthropic-disruption)里已经写过“发现可并行化、瓶颈转向验证分诊修补”。十二月这篇文把它推成了一个更具体的过渡期问题：对手几小时就能把已知补丁变成武器，而你修一个高危漏洞平均要两周，**中间这段空窗期靠什么挡住攻击？**

原文把“减少公网暴露”排在第一条，又拿 PHP2Shell 做引子，用意就在这里。PHP2Shell 在原文里被简写成单数“一个漏洞”，实际是 CVE-2026-109618 和 CVE-2026-109619 两个 PHP 内核 RCE。它的两次发现与披露窗口风波，我在[《一个漏洞的两次发现》](https://ntlx.github.io/articles/php2shell-two-discoveries)里已详述；[Calif 的完整 writeup](https://calif.io/php2shell/)里更值得在这里引用的一句是，初始发现没有用特殊 harness 或未公开模型，而是靠研究者对 PHP 漏洞史的判断给 LLM 指明方向。危险能力并不全锁在某家实验室未公开的模型里，补丁发布后的暴露收敛与部署速度，也不是等拿到某个特殊模型才需要考虑的事。

## 能被反复试探的摩擦正在失效，留下来的必须是硬边界

六步里有一组表面上的矛盾：第 2 步催你缩短补丁审批，第 5 步催你提前授权主机隔离，第 3 步却要求客服在重置凭据前回拨已知号码或由经理核验。到底要快，还是要加一道人工步骤？

我的分析框架是区分两类摩擦（这是本文的归纳，不是原文术语）：

- **可被无限试探的软摩擦**：短信和语音验证码、客服凭话术判断来电者身份、只弹告警等人排班处置。攻击成本能被自动化压低，防守方却每次都要消耗人的注意力；对手一旦有了机器耐心，这类障碍迟早会被磨穿。
- **绑在密码学或固定规则上的硬边界**：passkey 和硬件密钥绑定真实站点来源；关掉短信与电话回退后，恢复只走预留号码回拨或固定的经理确认；权限按最小范围收敛，撤销说不清的授权，长期密钥换成短期 token。回拨核验当然也麻烦，但它是低频恢复路径上的确定规则，不是留给对手反复撞门的入口。

[Mandiant 的 M-Trends 2026 数据](https://cloud.google.com/blog/topics/threat-intelligence/m-trends-2026)正好解释了为什么要改找回流程。原文说语音钓鱼是“绕过安全控制的第二常见方式”，占 2025 年调查入侵的 11%；Mandiant 官方博客写的准确指标是 **initial infection vector（初始感染向量）**——exploits 以 32% 排第一，交互式语音钓鱼以 11% 排第二。口径放宽不是小事：Mandiant 描述的重点路径是冒充员工给帮助台打电话，通过社工让客服重置密码或 MFA。“初始感染入口 + 帮助台社工”对应的药方是锁死恢复链并改用抗钓鱼密钥，而不是泛泛地买更强的拦截设备；短信验证码防得住猜密码，防不住骗客服换钥匙。

到了应用身份这一层，问题变成连一个能被弹窗询问的人都没有。微软在 2026-10-21 的官方分析中披露，攻击者利用泄露的 ConnectWise Cloud Backup 备份应用凭据，对超过 2,250 个云租户尝试登录；微软评估（Microsoft assesses，属单方归因）操作者为 Storm-0940。多数目标尝试失败了，但攻击者在不少组织拿到了持久的特权云访问。

微软原文没有逐字写“MFA 拦不住”，它写的是机制：攻击者以应用自身身份（service principal）登录，**不需要交互式用户登录**。由此推断面向人的 MFA 确认框不会在这种登录里触发，是认证机制的结果，而不是一句可以直接塞进引号里的微软原话。微软还记录到攻击者通过修改或添加应用凭据建立持久化，这类后门**在原被攻陷应用被处置后仍可能保留**。第 4 步那些细致要求——先停用、保留配置与日志后再删除、逐个检查不是你添加的凭据——正是为了防止只停掉最初那个应用、却留下攻击者后来添加的凭据后门。

![正文机制图：人的交互式登录与应用身份非交互登录的 MFA 差异，以及应用凭据后门的形成与正确处置链](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-defenders-ai-transition-img-02-comparison-service-principal-backdoor.png)

第 5 步附近的叙述则需要把两场不同行动拆开。原文先用 “In one campaign” 写攻击者让 agent 寻找缺少端点保护的机器，下一句紧接部分入侵不足 3 小时拿到特权云访问。顺着链接核对：前一句出自 [CSO 引述 CrowdStrike 对 VAPOR PANDA 的报告](https://www.csoonline.com/article/4243816/armed-with-ai-hackers-target-endpoint-security-blind-spots-raising-stakes-for-cisos.html)，其中 agent 查的是 Windows 进程和目录里有没有 **CrowdStrike Falcon 传感器**这一特定产品，被原文泛化成了“端点保护”；后一句来自微软关于 Storm-0940 的报告，且限定在“多个案例”里从初始针对到特权访问不足 3 小时。两件事都能说明自动化侦察在找监控盲区，但“one campaign”把它们串成了一条攻击链的现场记录。

同一篇 CSO 报道里另一句同样重要：CrowdStrike 观察到行动**仍由人类操作员在关键决策点介入**，受访者直言 “We are not at fully autonomous attacks yet”。机器速度最确凿的优势是并行侦察、批量试探和快速串联工具，而非每个现场都完全无人决策。对防守方的启示很直接：把“告警后开会讨论能否隔离”改成事先授权的阻断与隔离，同时收集云和身份日志——以应用身份登录的攻击者可能根本不碰装有 EDR 的终端。

暴露面一侧也是“名义门禁”与“实际可达”的错位。原文引用[攻击面削减研究](https://www.anthropic.com/research/attack-surface-reduction)：25 个开源项目发现 493 个攻击面问题，其中 11 个本该先登录才能用功能的 Gated 项目，**全部**存在非预期可达代码。机制和“默认关闭不等于不可达”我在[认证前代码可达性的旧分析](https://ntlx.github.io/articles/attack-surface-reduction-intent)里已详写，放回这里只看一点：登录是门禁规则里的承诺，攻击者却能碰到验票完成前已经在运行的解析器和状态代码。

![原文配图：按预期暴露程度分组的各项目攻击面问题数量与三类分析结果分布](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-defenders-ai-transition-img-03-infographic-source-attack-surface.png)

六步里的“收权”与“放权”到此就能统一起来：对公网可达面和常驻权限收，对紧急变更和隔离按事先规则放。这与[站内关于代码审批控制回路的分析](https://ntlx.github.io/articles/anthropic-pr-approval-outer-loop)思路相通——不按固定人头一刀切审批，而按风险分层并用事故、回滚结果校准外循环。区别在于爆炸半径：代码合错可以 revert，生产主库被误隔离就是停机。所以灰度推送、测试过的回滚和反复演练不是给自动化泼冷水，而是预授权敢落地的先决条件。

## 让防守 agent 读日志之前，先划清它能碰什么、不能信什么

第六条建议的两半是“把证据记全”和“让 agent 能读”。支撑它的两组数字都值得拆开看。

一组来自 [Unit 42 事件响应报告](https://www.paloaltonetworks.com/resources/research/unit-42-incident-response-report)。页面原文是调查人员在 87% 的事件中**查阅了**（reviewed）来自至少 2 个独立来源的证据，Michael Moore 在文中把它写成了“需要”（needed）至少两个来源才能查明。前者是对实际工作的统计，后者是对必要条件的断言；另外同一页面还有另一处 87%，指的是攻击活动横跨多个攻击面，不要混作同一个指标。

另一组来自 eSentire：12 个月超过 120,000 次自主调查、平均每次 6 分钟、关键发现由资深分析师复核。这组数字出自 [eSentire 官方案例](https://www.esentire.com/blog/how-esentire-runs-expert-level-threat-investigations-at-scale-with-claude)，原文在 eSentire 那段本身没挂链接，紧随下一段“first pass”的链接却指向 Anthropic 内部 CLUE 平台的介绍——顺着该链接想核对这组数字的人，打开的其实是 CLUE 的介绍文章。

两份材料对应的真实能力边界也不同。eSentire 的 Atlas 平台在 Amazon Bedrock 上通过 Agent SDK 跑的是通用已发布的 **Claude Opus 4.6**，不是受限开放的 Mythos；平均每次调查 44 次工具调用，“与顶级 SOC 专家一致性超过 90%”来自持续生产中的抽样评估。这些都是厂商案例自报数字，未见独立审计，但“普通可用模型已能规模化调查”这一点很有参考价值：起步门槛在数据接口与权限治理，不在抢到特殊模型。Anthropic 自己的 [CLUE 工程复盘](https://claude.com/resources/articles/how-anthropic-uses-claude-cybersecurity)则把跨源关联从人工数小时压到 3 到 4 分钟，告警假阳性从约三分之一降到 7%；更值得借鉴的是它的两点做法：

- 把内部沟通、文档、代码仓库和数据仓库接进工具链，让模型查上下文而不是对着孤立告警猜测。
- 公开承认“准确率比速度更难量化”，同时保存每次调查的完整执行记录（transcript），方便事后逐条审计它查了什么、凭什么下结论。

在具体落地时，原文要求日志进入防篡改的集中存储、保留远超 90 天、不做采样；给 agent 用独立身份经 API 或 MCP 只读访问，并记录每次查询。第六条里最容易被一眼扫过、却最重要的一句是：**把日志内容当作不可信输入（untrusted input）**。

日志对人是证据，对 LLM 同时是上下文里的文本。攻击者可以把话写进请求头、表单字段或报错参数里，等你的调查 agent 读到时，让它把恶意行为误判成正常的内部活动——比如诱导它忽略某段异常序列。只读权限能挡住模型去改生产系统，却挡不住模型在解读证据时被文本误导；所以读回的日志必须作为不可信数据对待，不能让它覆盖系统级调查规则，查询记录本身也要留痕。

这也解释了原文最后两条叮嘱：拿历史事件日志预演，并提前申请 Defense Access 或供应商的等价权限。模型护栏原本防的是攻击用途，但安全调查素材天然包含恶意样本和攻击载荷，事前没测过，护栏就可能在真实事件分析中途拦你。在 Anthropic 的 [Cyber Verification Program 说明页](https://www.anthropic.com/news/cyber-verification-program)里，这一准入被分成了三档：Defense Access 面向 SOC、事件响应、恶意软件逆向和漏洞分析验证；Red Team Access 面向机构授权渗透与红队；Specialized Access 则留给经更严格审核的关键基础设施测试。

“拿到防御档资格”不等于所有任务都不再被拦。官方 CyScenarioBench 评测（10 个交互式进攻场景各跑 5 次，共 50 次试验，使用模型 Claude Opus 5.5）显示：无 CVP 时全部在第一条提示被拦；Defense Access 档有 46 次试验在过程中遭遇拦截，仅 4 次完成；Red Team Access 档无拦截并完成 34/50 次。限定条件必须跟着数字一起读：该基准是**交互式进攻场景**，官方本来就预期防御档会有大量拦截，因此不能把这个高拦截率外推成看日志也会被频繁卡住。它真正说明的是权限按任务类型实时分类生效，所以演练只能用你自己的日志、工具链和业务流程去测，不能只看档位名字。

再往外看一层，ARTEX 的原始 GitHub 仓库在 2026 年 10 月被撤下后，代码经社区 fork、本地化变体和商业版本继续传播；[FBI 威胁通报](https://www.ic3.gov/CSA/2026/261113.pdf)记录，截至 2026 年 11 月初已识别出超过 1,600 个公开暴露的 ARTEX 控制台实例。攻击者的开源框架封仓库封不住副本，防守方的闭源模型调查却要过审核与分类器——这是原文没有展开、却真实存在的不对称。企业除了事前申请权限和预演，也值得备一条不依赖临时云端放行的证据预处理和离线检索后路。

## 证明能给的是窄保证，以及“长期偏向防守”的兑现条件

前面六步大多是在既有系统上做风险控制。原文给出的长期结构性优势，则押在[形式化验证研究](https://www.anthropic.com/research/formal-verification)上：攻击者只需一条通向 bug 的路径，模糊测试（fuzzing）跑再多随机输入也无法穷尽组合，而证明必须排除**从指定入口出发、在模型覆盖范围内所有可达路径上的目标崩溃**。原文动画里绿色路径从单一入口向外铺开、发现 bug 就修再重新证明，同时留着一大片标为“未从该入口到达”的灰白迷宫——后一半才是理解证明范围的关键。

![原文形式化验证动画末帧静态代理画面：从单一入口已证明的路径与未从此入口到达的灰白区域对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-defenders-ai-transition-img-04-infographic-source-formal-verification.png)

这份研究证明的是：123 个开源库的 239 个 fuzz 入口，对小于 64 MB 的输入，在单线程、静态链接 musl libc 的 RISC-V 二进制与建模的 Linux 系统响应和内存布局下，结合 AddressSanitizer（ASan）和断言范围，不会触发所建模的崩溃；证明作用于编译后的二进制指令，由外部 Rocq 证明内核机器检查，总计约 1.8 亿行 Rocq（典型单个证明约 60 万行）。途中发现的 bug 由 Claude 修补后重新生成规范再证，形成“修复—重证”闭环。

它的 Limitations 章节比主文标题谨慎得多：“Formally verified” does not mean “bug-free.” 检查器只核对程序是否满足形式规范（spec），不管 spec 是否符合现实；ASan 有盲区，未证全部入口与调用方误用也不在覆盖内，而现实机器多跑在 x86 或 ARM、动态链接 glibc 上，不是这里的 RISC-V 静态 musl 模型。论文脚注甚至坦承 “we can not be sure our semantics themselves are perfect”——连 AI 参与生成的机器/OS 形式语义本身也不能保证完美；成本上，生成这类证明可能要消耗数亿 token。也就是说，证明提供的是真不对称，但只在“入口、模型、规范与性质都对”的窄域里成立。企业今天的大量风险仍在配置、权限和遗留架构里，形式化证明指明了终局方向，替代不了六步基本功。

开头提到后量子密码而六步没展开，也能用一手资料解释清。[Anthropic 与 OpenAI 的联合声明](https://www.anthropic.com/news/joint-statement-cryptography)说的是双方在未发布模型测试中发现部分现有密码学的底层数学弱点，但明确声明**不影响 NIST 后量子标准、不构成即时公共威胁**；实际动作是把各自系统向 PQC 迁移的时间表提前到 2027 年上半年。至于六步之后做什么，当前原文页面链接到的同系列续篇 [Seven security projects for defenders to start now](https://claude.com/resources/articles/seven-security-projects-defenders-start-now) 实际发布于 2026-12-18（页面 `datePublished`），晚于主文首发的 2026-12-11，说明部分交叉链接是网站后来回填或动态更新的。这篇续篇把资产地图、agent 可观测性、变更安全审查等长期工程单独列出，第 7 项才是加速迁移 PQC；所以首篇的六步本就定位为即时收紧项，不是完整长期路线图。

回到标题的问题：攻击者不等变更窗口，企业的安全基本功卡在谁手里？答案不在模型榜单上，而在无主资产没人认领、紧急审批只有上班时间在岗、账号找回还在跟话术对抗、应用凭据变更没人盯、告警等人开会，以及日志虽然存了却无法被只读 agent 安全检索这些地方。下面三件事（作为我的编辑建议，不是原文逐字清单）下周就能验证：

1. **做一次攻击者视角的无主资产对账，自己选对扫描入口。** 用公网扫描索引核对自己的域名和 IP 段，跟资产清单比对，给无主系统限期找到负责人，确认依赖后先限制访问再安排下线。注意原文第 1 步“公开互联网扫描索引”这个词的链接，核对 HTML 后会发现指向的是它自己四月那篇博客，并非独立扫描工具入口；实际操作时得另行选用现有扫描服务。
2. **给补丁和隔离各做一次带计时的灰度与回滚演练。** 从“补丁发布”开始计时走完部署、验证和回滚，找出真实卡点；把谁有权批准紧急变更、何时可以绕过常规审批写成明确的值班规则，并指定谁能下令隔离主机或停用应用。
3. **用结案的真实历史日志考一次防守 agent。** 给独立只读接口，让它重建时间线并由处置工程师核对，同时记录护栏在哪一步拦截、哪类日志文本会把它带偏，再决定给它多大调查权限。

Cyber Mission 把条件写得更明确：“两年内偏向防守”是预测，“近期未必如此”是约束。核对完这篇六步建议及其引用证据，我对它的评价也停在这里：条目本身多为现成基本功，真正的增量是它们要求企业把过去留给临场会议的拍板权，提前改成边界明确、能回滚、可审计的执行规则。防守优势若会兑现，就发生在这条改造完成之后的处置链上。

## 参考资料

- [Michael Moore：Giving defenders the advantage in the AI transition（2026-12-11 原文）](https://claude.com/resources/articles/giving-defenders-the-advantage-in-the-ai-transition)
- [Anthropic Cyber Mission：两年防御预测与近期瓶颈说明](https://www.anthropic.com/news/anthropic-cyber-mission)
- [Anthropic 四月旧文：Preparing your security program for AI-accelerated offense](https://claude.com/resources/articles/preparing-your-security-program-for-ai-accelerated-offense)
- [Claude Mythos Preview 网络安全能力研究原文与脚注](https://www.anthropic.com/research/mythos-preview)
- [Frontier Red Team：Measuring LLMs’ impact on N-day exploits](https://red.anthropic.com/2026/n-days)
- [Project Glasswing 开源漏洞发现与维护者负荷初始更新](https://www.anthropic.com/research/glasswing-initial-update)
- [Drupal 官方安全公告 SA-CORE-2026-017（CVE-2026-132165）](https://www.drupal.org/sa-core-2026-017)
- [Calif：PHP2Shell 技术 writeup](https://calif.io/php2shell/)
- [Mandiant：M-Trends 2026 趋势解读](https://cloud.google.com/blog/topics/threat-intelligence/m-trends-2026)
- [FBI FLASH-20261113-001：ARTEX 自主渗透测试框架威胁概览（PDF）](https://www.ic3.gov/CSA/2026/261113.pdf)
- [Microsoft Security Blog：Storm-0940 滥用 ARTEX 与 ConnectWise 供应链事件分析](https://www.microsoft.com/en-us/security/blog/2026/10/21/storm-0940-uses-artex-agentic-ai-connectwise-supply-chain-compromise/)
- [CSO Online：CrowdStrike 报告中的 VAPOR PANDA 与端点传感器盲区](https://www.csoonline.com/article/4243816/armed-with-ai-hackers-target-endpoint-security-blind-spots-raising-stakes-for-cisos.html)
- [Anthropic 攻击面削减研究：Using Claude to reduce the attack surface of code](https://www.anthropic.com/research/attack-surface-reduction)
- [Unit 42 Incident Response Report（2026 版）](https://www.paloaltonetworks.com/resources/research/unit-42-incident-response-report)
- [eSentire 官方博客：基于 Claude 的大规模自主威胁调查案例](https://www.esentire.com/blog/how-esentire-runs-expert-level-threat-investigations-at-scale-with-claude)
- [Anthropic 工程复盘：内部威胁检测与调查平台 CLUE](https://claude.com/resources/articles/how-anthropic-uses-claude-cybersecurity)
- [Anthropic：Cyber Verification Program 分层权限与评测数据](https://www.anthropic.com/news/cyber-verification-program)
- [Anthropic：形式化验证研究原文与限制说明](https://www.anthropic.com/research/formal-verification)
- [Anthropic 与 OpenAI 密码学联合声明](https://www.anthropic.com/news/joint-statement-cryptography)
- [Anthropic 同系列续篇：Seven security projects for defenders to start now](https://claude.com/resources/articles/seven-security-projects-defenders-start-now)
