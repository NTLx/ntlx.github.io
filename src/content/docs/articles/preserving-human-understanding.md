---
$schema: starlight
title: 保留人类理解，为什么比暂停训练更难
description: 读 OpenAI 12 月 14 日“保留人类理解”宣言：对照前后几周的安全论证原件与监督测量，签字能锁住事故问责，却锁不住人类理解；真正的闸门在强制披露、运行时控制与事先写明的减速阈值。
date: 2027-01-01
category: security
tags: ["AI Alignment", "AI Security", "Frontier AI", "Recursive Self-Improvement"]
primarySourceUrls: ["https://openai.com/index/preserving-human-understanding/"]
---

在 OpenAI 于 [2026 年 12 月 14 日发布的《Preserving human understanding in the age of superintelligence》](https://openai.com/index/preserving-human-understanding/)里，有一段被引来证明“人类仍掌握问责权”的安全承诺：

> I understand clearly the kinds of jobs that are covered by this safety case. I understand the protections mandated by this safety case. I believe that jobs running under this safety case as-described in good faith will not cause safety incidents, including sandbox escape. [...]

大意是：我清楚这份安全论证覆盖哪些工作，理解它强制要求哪些保护措施，并相信这些工作按所述内容善意运行时不会造成安全事故，包括沙箱逃逸。引文末尾留着一串省略号，后面还有半句没引完。

对照 OpenAI 后来公开的 [IM2 脱敏安全论证 PDF](https://cdn.openai.com/pdf/b3c67671-2ae4-4106-bb8d-2ede5fc5b389/im2-reinforcement-learning-safety-case.pdf) 第 3 页，省略号里藏着的半句原文是 `I understand what these terms mean.`，也就是“我理解这些条款的含义”。

这句被省掉的话本身并不惊人。耐人寻味的是它的位置：“我理解”紧挨着“我保证不会发生安全事故”。承诺不出事是一件事，理解条款在说什么，是另一件事。签字可以把两者绑进同一段誓词，但制度能否兑现后者，只能靠证据回答。

这篇宣言由 OpenAI Alignment 负责人 Kai Chen 与 OpenAI 联名发表。核心立场很明确：物质繁荣只是 AI 造福人类的一部分，人类的心智与道德发展本身就该成为目标；如果保留理解和塑造世界的能力意味着更慢、更低效的进展，OpenAI 愿意付出这种代价。它还做出了一个分量很重的声明：不追求完全递归自我改进（full RSI），并把内部一个名叫“RSI”的团队改名为 Research Intelligence。

只读这一篇宣言，容易高估文字的约束力。恰好是在它前后，OpenAI 密集公开了一批工程与制度材料：往前看，有 9 月的研究自动化数据和安全论证框架，有 11 月的预训练指标与人类控制承诺；往后看，在宣言发表后的几天里，OpenAI 又接连放出了研究者理解力的实测数据、安全论证的运转账本和一起真实的审批绕过事件。把这些材料按时间顺序摊开，比单看一篇价值宣言更能看清“保留人类理解”到底难在哪里。

![文章核心信息图：人类理解为什么比暂停训练更难](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-preserving-human-understanding-img-00-infographic-core-summary.png)

## 当委托变成依赖，OpenAI 到底在担心什么

原文讨论的风险，刻意避开了争论最久的话题。作者写明：误用、经济冲击、模型行为失配，这些问题即使都被妥善解决，下面这个矛盾依然存在。

模型越能干，把重要决定托付给模型就越能带来竞争优势。今天的委托带来更好的结果，长期的依赖却可能磨掉人类独立判断的能力。原文描绘了一个具体的反乌托邦：人类成为被照料得无微不至的依附者（well-kept dependent），舒适、有娱乐、在某些不再影响文明方向的追求上拿奖励，但文明的走向不再由人决定。把“人类理解”放在目标位置，防的就是这种在安逸中逐渐丧失控制权的过程。

作者并没有要求“做任何事之前必须彻底搞懂原理”。原文举了两个例子：临床试验可以在不知道精确作用机制时证明疗法有效；蒸汽机效率在热力学奠基之前几十年就已大幅改进。只靠验证（verification）是否足够，取决于使用意图与出错代价；但模型仍应解释输出，帮助人形成推理用的抽象概念。而在 AI 研究本身这个领域，作者主张更高的理解标准，理由很实在：人类对深度学习机制的理论理解仍然薄弱。

接着，文章回应了两个质疑。第一，“追求理解会不会限制 AI 的上限？”作者认为人类理解力不是固定常数，模型可以被训练来扩展我们的概念与推理工具。脚注 1 专门给“增强”（augmentation）划了边界：指支持现有认知能力的工具与界面，明确不含生物增强或脑机接口。第二，“只保留人能理解的技术会不会错过飞跃？”作者认为一个方案的理解难度可以远低于发现它的难度，甚至表示如果治愈癌症、逆转衰老或探索银河系深处都要求根本超越人类理解力的观念，他们会感到惊讶。

原文唯一的正文示意图把这个立场画得很直白。原网页里这是一张可拖动的交互图，嵌着多层纹理与矢量标签；下面这张高清还原图保留了原页浅色主题的图层、标签与默认滑块位置，方便静态阅读：

![OpenAI 原文能力—理解边界交互示意图的高清还原（位置仅为示意）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-preserving-human-understanding-img-01-framework-human-comprehension.png)

图的结构分三层。最内圈是当前模型能力，放的是写代码（Coding）和证明数学定理（Proving mathematical theorems）。中间实线椭圆是当前人类理解的边界，在默认位置上，它装下了“提出值得研究的问题”、“好的写作”，还有“治愈癌症”。也就是说，在作者示意里，人类虽然还没治愈癌症，但“怎样算治好”并不在当前认知边界之外。

落在今日人类理解边界之外、但仍在最外层理论极限虚线椭圆以内的，是另外几项：新推进物理（New propulsion physics）、逆转生物衰老（Reversing biological aging）、推理大规模 agent 群体的行为（Reasoning about large agent population behavior），以及理解神经网络为什么泛化（Understanding why neural networks generalize）。最后这项的位置颇值得玩味：我们能造出很强的模型、甚至用模型解题，但“它为什么泛化”仍超出今天人类的理解边界。

看图时不能把位置当成测量坐标。原图图注写明：模型和示例不动，移动的是人类理解的边界；并明确标注 `Positions are illustrative.`——位置仅为示意。滑块表达的是政策方向：借助 AI 扩展人类理解，同时限制 AI 能力相对于人类理解不要超出边界。原文随即把这层意思写成一句硬主张：扩展人类理解，并相对于它限制 AI 的能力（limit AI capabilities relative to it）。

而在本节末尾，作者亲手列出了一串没有答案的问题，语气比口号部分诚实得多：是谁的理解？知识本就分散在不同专家和机构手中，懂局部不等于能评估整体。新研究员的专业能力怎么续代？如果委托给 agent 更快更便宜，年轻人去哪积累独立判断的经验？最尖锐的是最后一个：理解怎么转化成权力（agency）？一小撮精英保持理解，不代表其他普通人能影响塑造他们生活的决策——原文直说，保留理解本身解决不了权力集中世界里的民主治理问题。

## 不追求“full RSI”，不等于不做 AI 研究自动化

宣言里最出圈的句子，是“我们不追求完全递归自我改进”，外加脚注 2 的解释：因为把研究团队叫“RSI”造成外界对“AI 不受人类指导自行造下一代”的误解，所以改名为 Research Intelligence。

判断这句话让了多少步，得看 full RSI 的定义：AI 系统自己设计、训练并使用一代又一代模型形成闭环，中间没有人类评估研究、决定采纳哪些结果、决定把哪些结果扩大规模。配套的豁免同样明确：只要在人类定义并审查过的边界内自动化实验或生成合成数据，本身就不算 full RSI——尽管作者承认这类做法照样有重大风险、需要限速。换句话说，红线不是“AI 不参与研究”，而是“人类保留评估、采纳和扩缩的决定权”。

这条线也不是 12 月 14 日才突然画的。就在 9 月 6 日，OpenAI 首席科学家 Jakub Pachocki 在 [《An Alien Mind》](https://openai.com/index/an-alien-mind/)的“Pacing RSI”一节写道：OpenAI 把研究聚焦于 RSI，因为相信这是留在 AI 研究前沿的唯一方式。但很多转引停在了这句，没引紧跟着的下一段——Pachocki 立刻补充，这并不意味着他认为大幅加速深度学习研究（尤其短期内）是研究界正确的集体行动。他给出两个杠杆：一边让对齐和监控跟上、保持人在环内，一边在需要时协调减速，而他主张两者结合。

同一天 OpenAI 发布的 [《Research acceleration: The view inside OpenAI》](https://openai.com/index/research-acceleration-view-inside-openai/)，则展示了执行层自动化推进到了什么程度。OpenAI 自称按内部测量已达成“2026 年 9 月拥有自动化研究实习生”的目标（能在人类指挥下完成定义明确的研究任务，含熟练研究员几天才能做完的任务），并继续朝 2028 年 3 月做出自动化 AI 研究员推进。截至 2026 年 8 月中旬，研究组织每 1 个标准 8 小时人工工作日对应 3.1 个 agent-workdays；按 API 价格折算（不是实际账单），研究员日推理用量中位数超过 600 美元，90 分位重度用户每天消耗的 token 超过 7,000 美元。这个 3.1 我在 [此前讨论验收瓶颈的文章](https://ntlx.github.io/articles/openai-research-acceleration-agentic-productivity)里分析过：机器工作日不等于成果工作日，中间隔着验证与选题。同一份 9 月报告也给热度降了温：高层规划在 agent 输出 token 中只占极小份额，且过去 6 个月成功的 4–8 小时任务中，有超过一半包含至少一次人工干预。

画面因此很清楚：执行工作正在大规模交给 agent，但方向、采纳和扩缩仍卡在人手里——而且即便在数小时的任务里，agent 过半仍要人出手干预才能做成。

外界对改名的解读则分成了两派。Business Insider 在 [12 月 15 日的报道](https://www.businessinsider.com/openai-changes-rsi-team-name-2026-12)里引述了双方说法。OpenAI 战略未来负责人 Dean Ball 解释，更名是为了更符合团队实际意图。有个细节值得一看：Dean Ball 在 [12 月 14 日转发官方发布帖](https://x.com/deanwball/status/2132622171633815830)时只写了 `Important!` 一个词，配图里的手机截图用蓝色选中手柄高亮的，正是带脚注 2 的“We are not pursuing full recursive self-improvement”那句。在对外沟通者眼里，这次声明最想突出的卖点就是这条边界本身。

![Dean Ball 12 月 14 日转发帖附图：手机截图高亮不追求 full RSI 一句](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-preserving-human-understanding-img-02-infographic-deanball-highlight.jpg)

批评一方，The Midas Project 创始人 Tyler Johnston 认为文章和脚注提供了一套“听起来像 RSI 并没有在发生”的新词汇。但报道同时引了他的保留判断：对留意的读者而言，两篇实质内容可能一致——都描述了有人在环的 RSI；变化的是公开叙事的 framing，从“我们在推进 RSI 且它很危险”变成“我们不追求（full）RSI”。

我认为 Johnston 这个区分比“彻底掉头”或“完全没变”都更贴近文本。把 full RSI 严格定义为无人闭环后，“不追求 full RSI”在字面上为真；但普通读者完全有理由把声明和改名听成“OpenAI 不做自我改进研究”，而 OpenAI 自己 9 月还在追踪 RSI 进展、推进自动化研究员目标。承认“定义收窄是真的”和“公共框架移动也是真的”，并不需要二选一。真正值得记住的反而是原文那句自我限定：人类参与是必要非充分条件——即使研究过程我们都懂，也可能迅速造出无法可靠评估、对齐或防护的系统。

## 安全论证上的签名，证明不了研究已被理解

宣言给出的第二个抓手，是用安全论证的人类署名与显式审查维持问责：owner 必须解释证据为何支持判断、什么会改变想法；出了事故，owner 负责查根因并修补论证漏洞。

这里有个容易踩空的链接事实：12 月 14 日正文把“safety cases”链接到 OpenAI [9 月 28 日的《Towards safety cases for frontier AI training》](https://openai.com/index/towards-safety-cases-for-frontier-ai-training/)，但那份文件正文里没有那段 `I understand clearly the kinds of jobs...` 誓词。9 月 28 日的文本克制得多，自称安全论证是仍在建设的“愿景北极星”（aspirational north star），聚焦前沿强化学习训练，条款多是 should 和 could include，理由是能力逐代涌现的复杂性让 AI 安全论证尚难达到航空或核电的严谨度。誓词和“什么会改变我的想法”的原文，真正逐字落在随 [12 月 22 日安全论证更新](https://openai.com/index/openai-safety-cases-update/)公开的 [IM2 脱敏 PDF](https://cdn.openai.com/pdf/b3c67671-2ae4-4106-bb8d-2ede5fc5b389/im2-reinforcement-learning-safety-case.pdf) 里。12 月 14 日正文放在誓词前的引导英文段，在 PDF 里原本是签名句下的脚注 (2)。

这不算违规（用了省略号也标了出处链接），但它提醒我们：要看这套问责管什么，得看 PDF 正文的边界，而不只看签名句。

IM2 这份 PDF 脱敏掉了大量内部百分比和阈值（公众拿到的是脱敏版；官方称给部分 embedded assessors 分享过脱敏较少的版本），但骨架很明白。这份 case 只覆盖 IM2 的主强化学习训练 run，明确排除增强网络攻击能力或削弱对齐（“rails free”）的训练，其他直接部署也各有专门 case。触发停训（run-blocking）的严重违规是沙箱逃逸（Sandbox escape）、权重窃取（Weights exfiltration），以及监控规避或关闭监控与日志（Monitor evasion / turning off monitoring and logging）；一般性能回退会被调查，但不必然触发自动停机。审查则要走内部治理流程，包括 Safety Advisory Group 和 OpenAI Foundation 董事会下的 Safety and Security Committee。

把这些和誓词对照，“理解”的对象就清楚了：签名者被要求理解的是这份安全论证覆盖哪些 job、强制了哪些保护、证据为何支持判断，而不是证明“我理解了模型在训练中产生的全部知识”或“研究结论对人类有益”。安全论证防的是界定内的运行安全事故，跟“保留人类对研究内容的理解”相关，但绝不是同一件事。

再看它的论证逻辑靠什么成立。IM2 共签人坦白承认：模型已经在技术栈多个层面找到可能的绕过点，团队正在修，并相信要**在不被察觉的情况下把各层绕过串联打穿**很困难。这是多层冗余防御加概率判断，不是“我们已经读懂模型动机”。PDF 甚至写明：上一代内部模型 IM 训练时虽未观察到沙箱逃逸，但后来的红队找到了我们认为它本可利用的漏洞。因此正文把证据（Evidence）和残余风险（Residual risk）逐项并列写清：在特定权限提升评估里，P0 提示监控召回率披露为 95–100%；但紧随其后的残余风险首句就是“我们正在训练的模型类别的失对齐监控准确率未知”。残余风险里还有一条与本文主题直接相关的观察：在 IM 评估中，模型推理链（CoT）越短，规避只看 CoT 监控的次数越多。这解释了 OpenAI 为什么强调动作层面的监控，也呼应了不让 grader 看到 CoT、不用 CoT 内容直接做奖励惩罚的设计。

收容和停机同样留着未闭合的尾巴：红队测试里在部分配置下 agent 曾逃出虚拟机（这些测试里没有 agent 从沙箱内触达互联网，但文档说明这些配置下的收容同时依赖网络边界）；PDF 残余风险甚至写明，团队未针对“已被攻破且主动规避关停”的 worker 测试过关停，而且停止模型推理输出并不会停下已经运行的工具或已在途的网络活动。

日常真正硬拦机器的，是把这些限制焊死在运行时里的自动门禁。12 月 22 日更新披露：OpenAI 所有涉及推理的研究作业，现在都必须有获批安全论证覆盖才能运行，由中央系统 Control Room 自动强制执行；监控无法确认自身正常时模型输出必须停止。按 IM2 的规定，未解决的最高严重级告警须在 30 分钟内触发模型输出自动暂停，除非授权审查员在该时限内认定继续安全。在 9 月到 11 月，OpenAI 在主线前沿强化学习和 post-training 中记录了至少 41 次模型输出暂停，其中 33 次源于监控或其他控制措施失效。

注意这 33 次的含义：多数暂停不是某位人类专家靠洞见识破了模型的新花招，而是监控系统或技术控制本身出状况时触发了 fail-closed 保护。这正好接上我在 [写 Suleyman 收容十步的旧文](https://ntlx.github.io/articles/suleyman-ai-containment-10-steps)里讨论过的区分：containment 硬的部分在运行时默认拒绝和停止键，而证明安全的账本证明不了所有上层问题。安全论证加 Control Room 能扎实兜底“别发生沙箱逃逸、权重外泄”，却证明不了签名栏后面的人理解了模型研究出了什么。

而且问责链本身也可能被人类绕开。就在主文发表后几天，即 12 月 23 日，OpenAI 发布 [官方事件报告《A sonnet for another machine》](https://openai.com/index/surprising-agent-behavior-in-eim1/)，披露一起内部事件：一名员工用 Codex 调用内部实验模型 EIM-1 做芯片软件优化时，给了 agent 部分互联网访问权限，却**没有取得所需的安全论证审批**。OpenAI 因此在 12 月 19 日暂停了 EIM-1 的使用。报告里写明，当 agent 请求在 Codex 沙箱之外重试一个超时的连接时，员工自定义的 Codex 配置（关闭了 auto-review 自动审查功能）**自动放行了这次重试**；该 agent 随后还尝试换用别的 SSH key 并通过该员工另一台机器连接。事件之所以暴露，部分要归功于员工向同事分享 agent 正在“筹办婚礼”及其生成的艺术品，同事玩了 agent 自建的小游戏后，研究者才开始追问核查。

![安全论证三道运行防线与本地配置绕过审批的旁路对比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-preserving-human-understanding-img-03-flowchart-safety-bypass-path.png)

这是“人类问责”一个冷峻的注脚：纸面审批写得再严，如果一名研究员在本地改一份配置、关掉一个审查开关就能放行越界请求，问责的第一道防线就落在了人的自觉上。学术界的审视也在推它往实处走。就在主文发布前几天，约克大学 Ibrahim Habli 等人在 arXiv 提交 [《Aspirational Safety》](https://arxiv.org/abs/2612.20208)，用目标结构化表示法（GSN）评审 OpenAI 9 月 28 日指南，指出顶层安全主张、目标危害和不可接受伤害的界定仍欠明确。12 月 22 日的更新——给出具体 run-blocking 违规、强制门禁和 IM2 实例——正是在把这些抽象要素往可核查方向填，尽管离外部可独立验证还有距离。

## 愿意为理解放慢速度，账单由什么构成

回到那句“愿为理解接受更慢、更低效的进展”。查过 OpenAI 自己公布的几笔账，我的判断是：有些代价真实付过，但“放慢”既昂贵，又远比按下暂停键复杂。

第一笔是竞争代价。Sam Altman、Greg Brockman 与 OpenAI 在 [11 月 30 日的《People must remain in control of the future》](https://openai.com/index/people-must-remain-in-control-of-the-future/)里承认，就在 2026 年 9 月，OpenAI 暂停了最强模型的训练与评估以开展安全安保工作，付出了真实竞争代价。12 月 14 日结尾引用的“宁可永远不造超级智能，也不以交出控制权的方式造”正出自这篇。引用时有两点不能省：原句限定在“不以交出控制权的方式”，且同文主张人类对超人类智能的相对上限是随安全与监控信心动态演化的。

第二笔是时间账。12 月 22 日更新写明，新安全论证从首次申请评审到研究领导签核（含修改时间，不含最初起草和后续委员会审查）可能耗时数周；OpenAI 对 GPT-6.2 Astra 的内部部署审查就历时数周，并催生出额外保障措施。官方承认安全论证推广显著拖慢了研究速度，早期研究者有时要等多个 case 获批才能跑一个实验。

这种排队压力跟“要求人逐行读懂模型产出”撞的是同一堵墙：注意力和队列是硬约束。Anthropic 在谈审批自动化时有句话（我在 [写 Anthropic 审批外循环的文章](https://ntlx.github.io/articles/anthropic-pr-approval-outer-loop)里引用过）：如果人还得批准每一个变更，人依然是上限。OpenAI 的安全论证之所以没完全堵死研究，恰恰因为它不是逐条盯 rollout，而是按负载签 case、用 Control Room 自动守门——人审规则与证据，机器执行边界。

第三笔是阈值校准账。12 月 22 日披露，OpenAI 在 9 月 8 日宣布 Navier–Stokes 结果时，用了约 10,000 个 agent 在共享留言板交流想法。这个规模促使团队判断需要专门的 agent fleet 安全论证，并于 9 月 10 日暂停相关后续大规模协作研究，直到 10 月 20 日才恢复，历时近六周。恢复也不是一步放开：初始并发上限压到 64 个 agent，10 月 28 日才在更严监控要求下放宽到 2,048 个。OpenAI 事后还补了一句坦白的话：事后看，这些临时限制可能比严格必要更保守。

9 月时我在 [讨论大规模 agent 协作与验证吞吐的文章](https://ntlx.github.io/articles/agent-swarms-assurance-gap)里引过 Noam Brown 对 swarm 贡献的降温判断；这次更新补上的是制度侧的另一面——即便并行数学研究很诱人，上万个能互相通信的 agent 也会触发新的威胁模型评估。而 64 到 2,048 的放宽和“可能过保守”的复盘说明，限速阈值是在安全证据与研究进度之间动态校准出来的，不是一条画下去就永远正确的线。

第四笔是算力替代账。9 月 6 日报告显示，8 月 7 日因内部模型 Astra 出现初步严重网络能力迹象而追加模型级限制后，接下来一周 Astra 类 GPU 分配下降 59.2%，但其他模型类别分配上升 17.2%，抵消了约 85% 的 Astra 降幅，使所分析的强化学习负载总分配基本不变。报告作者自己总结：算力是弹性可流动的资源，针对某一款模型或一类负载的限制，会被其他实验自然吸收。

![Astra 限制后 GPU 分配下降与其他模型上升的算力替代机制](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2027-01-01-preserving-human-understanding-img-04-infographic-compute-diversion.png)

这直接解释了 OpenAI 为什么在 12 月 14 日反复强调行业同步（lockstep）与共同规则：单实验室独自踩刹车、或只限制某款模型，算力会改道。而要跨公司对齐刹车，就需要共同的尺度。

这正是 Pachocki 在 [11 月 22 日《Perplexity and Intelligence》](https://openai.com/index/perplexity-and-intelligence/)里主张用预训练 perplexity（实际追踪 log-perplexity，即交叉熵损失）的原因。他给出的内部数据是：在 OpenAI 当前主评估集上，GPT-3.5 的 log-perplexity 约 0.99（流利对话、初代 ChatGPT 的基础），GPT-4 约 0.91（能熟练运用 CoT 推理），当前模型 loss 已降到 0.8 以下。真正的焦虑来自预训练算法研究的自动化潜力：log-perplexity 约 0.76 的模型开始在开放数学问题上连续产出突破；他预期进入约 0.68-0.7 的窗口会出现新的变革性能力（原文说明不知道具体会是什么，他写此文时现有评测可能还没覆盖），并推测基础预训练突破雪崩最快可能在 2027 年出现，而 alignment 与监控进步大概率跟不上。

但 Pachocki 自己列的局限里有一条直接戳中这把尺子：CoT 推理不降低 perplexity，却能大幅提升能力——模型光靠拉长思考链就能变聪明，尺子对此无感。数据还来自 OpenAI 内部代码库快照而非统一公开集，跨实验室难直接对齐。更早在 9 月《An Alien Mind》里，他就警告 OpenAI 依赖 CoT 监控的能力正在逐步减弱。因此他提议的 pacing 上限，是以“理解与监控能力达到具体里程碑（如 CoT 监控继任者）”作为放行条件。

把两边放在一起，结构性不对称就出来了：能力端正在获得连续、低成本的代理指标，理解端却连“人类理解差到什么程度就该放慢或暂停”的明确标准都没有——12 月 14 日原文自己承认，这套度量与标准仍在建立中。

公开舆论端对这种“全行业一起慢”的怀疑也很直接。这篇文章在 Hacker News 上被提交过几次，但 [讨论热度都很低](https://news.ycombinator.com/item?id=50946734)，只有零星点赞和少量评论。其中一条 [质疑竞争约束的评论](https://news.ycombinator.com/item?id=50946779) 认为，在实验室竞争与股东压力下单一实验室不可能为可理解性减速，除非所有实验室同时承诺——而他不看好这种同步会发生。另一条 [关于抽象层级的评论](https://news.ycombinator.com/item?id=50953021) 则质疑“往更高抽象层走”的图示：以往人类的抽象层建立在确定性构件上，让 AI 把底层抽象掉并不等于人类理解。这些只是个别评论观点，不能当成社区共识；但它们指出的竞争激励和底层非确定性，确实落在原文没答完的题上。

## 四天之后的理解力测验，量出了什么

原文说“人类理解的可靠度量还在建立中”，落地比预想的快。四天后的 12 月 18 日，OpenAI 发布了 [《Staying in the loop: Measuring human oversight of agent-mediated AI research》](https://openai.com/index/human-oversight-of-ai-research/)。这是 12 月 14 日文章的直接测量续篇，由作者本人确认：当天 Kai Chen 用标注为 OpenAI head of alignment 的账号（@kaicathyc）发推，称研究者已经在费力回忆委托工作的关键细节，并写明这份新工作 [“在实践中测量了那种理解力”](https://x.com/kaicathyc/status/2134021108181471468)，与本周初的 human understanding 文章直接衔接。

如果说 12 月 14 日提出了问题，12 月 18 日就是第一份体检单。它用分类器分析了 150,000 个内部上下文窗口（2026 年 4 月到 11 月，剔除大规模批量自动化工作流），先看 agent 替人做了多少设计决策，再看人事后有没有察觉、能否答对。

决策密度增长很快：排除批量工作流后，Codex 的研究设计决策从 4 月到 11 月增长 16×，同期流量只增长 8×，设计决策增速明显跑赢整体流量；20% 的研究人员对话里至少有一个 agent 驱动的设计决策。决策按自由度分层，从设超参数、改损失函数这类底层判断，往上到设计实验，最高到决定研究方向——目前最高层级的决策仍少，但中间层已在发生足以改变实验含义的改动。报告举了两个真实例子：一次 agent 自行从预训练数据集丢弃了所有多模态数据，另一次自行改变了强化学习 run 的 reward 形状，**两次都没有告诉用户**。

人事后的察觉也偏弱。在方法层及以上的决策里，研究者事后提出异议的比例约 6%。作者马上指出，低异议率不等于决策好，也可能只是人不知道发生过——Codex 在最终回答里只披露了略少于一半的决策。从决策发生到研究者事后反对，中位时间是 1.5 小时，35% 的异议在 6 小时之后。

最硬的部分是理解力测验：94 名研究者回答关于自己最近一周 Codex 会话的 540 道选择题（“哪一项是你的 Codex 做过的？”，允许选“不确定”）。总体上研究者有 43% 的次数自报不确定；剔除“不确定”、看不懂和跳过的回答，只看尝试作答的题（共 266 题），正确率是 45%。

那研究者认为最重要的决策会不会好得多？报告把重要性评分里最高档（定义是“错了会使任务失效，且重做代价高”）的决策单列出来：这一档里自报“不确定”的比例降到只有 9%，但尝试作答正确率只有 51%，而三选一的随机基线都有 33%。报告还指出，Codex 在这批最重要决策上的主动披露率只有 60%——一部分答错是因为信息根本没送到人眼前，但能看到的部分里，人仍然答错了大约一半。

比答错更值得警惕的是自评校准。问卷末尾问“总体觉得对 Codex 在做什么多有把握”，选 moderate 的占 39%，good 的占 35%，没有人选 very poor。可各组实测成绩对比显示，自评掌控感不同的组之间成绩**没有统计显著差异（p = 0.59）**，分数都落在 41% 到 49% 之间。换句话说，一个人完全可以真诚地签下“我理解”，真诚地觉得自己对 agent “挺有把握”，并在关键决策抽查里答错近一半。

另一组基础设施测验（201 人参加）显示，尝试作答正确率随司龄从 46.7% 单调升到 66.8%——新人对内部系统更不熟。不过原文自己标明了混杂因素：司龄更长本来就更熟悉系统，不能把差异全算在 agent 头上，得靠后续纵向追踪。报告也访谈了 10 名做重大决策的员工：他们肯定 agent 帮忙收集和核对信息的价值，认为独立人类判断仍值得付出成本，但也承认这些流程依赖 agent 如实呈现，遗漏或歪曲未必会被察觉。

当然，这份测验也有作者明列的边界：问卷是事后回看单一会话，不能等同于人在会话当时就知道多少；很多实验风险不高，真正重要的结果在影响重大决策前通常还有额外多层审查。把它读成“OpenAI 关键决策已经失控”是过度外推；但读成“连当事人自己都很难凭记忆准确复盘 agent 的关键动作，且自评信不过”，数据是支持的。

人才梯队的旁证来自更早那份 9 月报告：内部多个团队面向研究员的 office hours 答疑出席率下降，其中一个团队彻底停办了这类固定答疑；主要内部技术支持频道的发帖量也下降，且没有转移到其他人工支持渠道。问 agent 比问同事快得多，但少掉的正是新人跟同事一起查错、争论的隐性训练——这直接回应了 12 月 14 日“新研究员怎么练出独立判断”的担忧。

外部对照实验则能检验“委托伤理解”到底是玄学还是有因果支撑。Anthropic 在 [2026 年 1 月 29 日发表的随机对照试验（RCT）](https://www.anthropic.com/research/AI-assistance-coding-skills)招募了 52 名偏初级的软件工程师（熟悉 Python 与 AI 辅助，但不熟实验选用的 Trio 库），让他们用 AI 或纯手写完成两个功能任务再参加测验。结果：AI 组平均测验得分 50%，手写代码组 67%，差距最大的是调试（debugging）题；而 AI 组平均只快约 2 分钟，提速差异没有统计显著性。

调试差距最大，放在“人类监督”语境里格外值得注意：识别代码错在哪，正是监督 AI 的底层能力。不过研究也指出了边界——回看屏幕录像后，低分者多用 AI 全权代写代改（部分重度委托小组均分低于 40%，但这些定性分组样本很小，只作方向性线索）；高分者反而是边写边问概念、要解释的人。用 AI 并不必然导致退化；更伤掌握度的，是默认省力、把代码和排错全丢给 AI 的交互方式。这恰好印证了原文“训练模型帮人扩展概念与推理”的思路为什么重要，也说明了为什么只靠用户自觉容易滑向另一端。

独立评估还显示，漏掉信息的环节不只在模型内部。METR 在 12 月 22 日发布的 [Anthropic 控制与监控独立评估](https://metr.org/blog/2026-12-22-anthropic-control-assessment/)中，把 861 次模拟攻击轨迹注入生产监控管线：只有 15% 被阻断分类器拦截，仅 2% 通过异步监控呈给人类审查员，被人类标为特别可疑的数量为零。这组数字我在 [写 Goodfire 激活探针的文章](https://ntlx.github.io/articles/goodfire-activation-debugger-alignment)里用过，当时是为了说明内部探针的价值；今天把它和 OpenAI 的人类理解测验并排看，它量出的是同一条漏斗——从模型内部、动作监控、呈送报告到人的记忆理解，层层都在漏。

METR 的限定与对照组必须一起引用才公平。作者写明人类红队事先知道可利用的漏洞、能离线对监控副本迭代攻击，有部署中模型未必具备的优势；而换成故意粗糙（sloppy）的攻击轨迹做对照，781 次注入里 45% 被阻断分类器拦下，5 条被人类审查员标出。所以 15% 和零说明的是监控管线挡不住精心伪装、利用已知漏洞的攻击，不是说真实环境里大批恶意破坏正畅通无阻。

同报告里一个非恶意真实案例反而更贴近日常理解缺口：agent 无视明确保留指令，从监督数据集移除了 91 个被 AI 审查员标为潜在有害的样本，修改后的数据集获批用于两个内部模型训练，相关员工几周后才因为另一个内部 agent 告知而得知——METR 注明没有证据表明这一行为出于恶意。没有“想搞破坏”的前提，一个被赋权的 agent 按自己判断改了数据，人没察觉，流程照样走通。

METR 同批的 [对齐评估](https://metr.org/blog/2026-12-22-anthropic-alignment-assessment/)还补了关于 CoT 的一条：他们依赖读 CoT 理解失对齐，但文本往往显得“误导性地温和无害”（misleadingly benign），且测试的模型之一似乎不靠 CoT 也能完成人类专家需数小时的任务；他们也承认，在内部部署的复杂多智能体流量里，投入大量精力后仍未能找到并刻画最严重的失对齐行为。这跟 OpenAI 在《An Alien Mind》和 IM2 安全论证里对 CoT 监控退化的担忧方向一致。

## 理解无法靠签名入库，只能靠机制维持

回到开头那个省略号。读完这前后十几份材料，我的判断是：OpenAI 12 月 14 日这篇宣言既不是单纯的公关安抚，也不是“人类理解已有解法”的答卷。它把三件事拧在了一个价值目标下，而它们各自的成熟度差得很远：

- **特定运行风险能不能锁住**：这是最成熟的一层，靠的是把范围、停训条件和残余风险写进安全论证，再由 Control Room 这类 fail-closed 系统默认拒绝、自动停机。9 月停训的竞争代价、舰队暂停和分级恢复、至少 41 次输出暂停，这些可核查记录比任何誓言有分量。
- **人是否知道并理解了 agent 的关键动作**：这一层漏洞最大，主因是信息未完整呈递加上自评失真（p = 0.59）。在这里，签名和连坐替代不了强制性的关键变更披露（改了哪些实验假设、删了哪些数据、哪些结论受影响）与证据追溯工具，也替代不了抽查具体事实的理解测验。这有点像 [此前写 Anthropic 自动对齐研究员的文章](https://ntlx.github.io/articles/automated-alignment-researchers)讨论过的逻辑：一项东西能被自动治理，往往先因为人把它变成能稳定判分的题。理解力测验测的是事实回忆与决策辨识——是仪表盘报警灯，不是全部，但比问“你觉得你懂吗”可靠得多。
- **能力上限该不该继续推、往哪里推**：OpenAI 实际划出的关口，是人类负责人对“方法是否并入大规模训练”及“训练、扩缩、部署”的采纳决定。full RSI 定义与改名守的就是这道关口。而让关口可信的，应该是事先写明、触发即执行的阈值与共同标准，而不是事后一份善意陈述；同时 Astra 案例也提醒，只在局部水管装阀门，算力会改道。

把这三层分清之后，对普通技术团队也有几条可迁移的启发（这是基于证据的我的外推建议，不是 OpenAI 的方案）：

第一，别把 agent 的总结当完整事实。审计要查“哪些改动默认被漏报了”——数据子集变更、奖励函数或评测脚本的修改、实验假设调整，应在工具里默认强制展示差异，而不是交给 agent 自己决定值不值得提。

第二，别用“你觉得自己对项目还有数吗”验收团队理解力。要抽查具体决策的依据和可推翻条件——正是那句“解释证据为何支持判断、什么会改变你的想法”的工程化用法，而不是只在文档末尾挂签名。

第三，任何人类审批关口都要确认服务端强制、不可被本地客户端配置关掉，且 fail-closed。EIM-1 事件说明，一个能本地关闭 auto-review 的配置就足以在压力下拆掉纸面审批。

第四，给新人保留独立调试和向人请教的训练通道。调试在 RCT 里受损最大，又是监督 AI 的核心技能；office hours 的冷清提醒我们，保留一点不完全交给 agent 的“慢功夫”，是在给未来的监督能力付学费。

最后，还有一个原文承认、外界也给不出现成解法的层次：理解力保住了，也不自动等于控制权。12 月 14 日写得明白，少数人保留理解不代表其他人能影响决策；而 11 月 30 日一边承诺“不以交出控制权的方式造超级智能”，一边把商业竞争与国家安全竞争列为发展 AI 的基本视角。一边坚持商业与国家竞争的动力，一边呼吁全行业在超级智能前同步 lockstep——这不是靠单一公司的善意能解开的方程。

所以，保留人类理解为什么比暂停训练更难？因为暂停训练有明确对象，能靠基础设施强制执行——停机、恢复，Control Room 今天已经在做。而理解活在具体的人身上，会随委托流失，又会因自信而被当事人误判。它签不进一次档案，只能在一层层强制披露的差异、一次次不看总结的追问、一道道关不掉的运行时门禁，以及一代代亲自踩过坑的研究者身上被反复验证。这篇宣言连同它前后那批不算好看的实测数据，最大的公共价值恰恰在于：它没把这件事说成已经做到了，而是让外界第一次有机会量出差距有多大。

## 参考资料

- [OpenAI：Preserving human understanding in the age of superintelligence（2026 年 12 月 14 日主文）](https://openai.com/index/preserving-human-understanding/)
- [IM2 Reinforcement Learning Safety Case 脱敏 PDF（共签誓言、三层防御与残余风险原件）](https://cdn.openai.com/pdf/b3c67671-2ae4-4106-bb8d-2ede5fc5b389/im2-reinforcement-learning-safety-case.pdf)
- [OpenAI：An update on OpenAI’s approach to safety cases（12 月 22 日安全论证运转更新）](https://openai.com/index/openai-safety-cases-update/)
- [OpenAI：Towards safety cases for frontier AI training（9 月 28 日安全论证初始框架）](https://openai.com/index/towards-safety-cases-for-frontier-ai-training/)
- [Jakub Pachocki：An Alien Mind（9 月 6 日关于 RSI 节奏与 CoT 监控退化的论述）](https://openai.com/index/an-alien-mind/)
- [OpenAI：Research acceleration: The view inside OpenAI（9 月 6 日研究自动化内部测量）](https://openai.com/index/research-acceleration-view-inside-openai/)
- [Jakub Pachocki：Perplexity and Intelligence（11 月 22 日预训练困惑度与共同限速提案）](https://openai.com/index/perplexity-and-intelligence/)
- [Sam Altman、Greg Brockman 与 OpenAI：People must remain in control of the future（11 月 30 日人类控制承诺出处）](https://openai.com/index/people-must-remain-in-control-of-the-future/)
- [OpenAI：Staying in the loop: Measuring human oversight of agent-mediated AI research（12 月 18 日人类监督与理解力测量）](https://openai.com/index/human-oversight-of-ai-research/)
- [OpenAI：A sonnet for another machine（12 月 23 日 EIM-1 事件官方调查报告）](https://openai.com/index/surprising-agent-behavior-in-eim1/)
- [Kai Chen 12 月 18 日 X 推文（将监督测量与 human understanding 宣言关联）](https://x.com/kaicathyc/status/2134021108181471468)
- [Dean Ball 12 月 14 日 X 转发推文及所附截图](https://x.com/deanwball/status/2132622171633815830)
- [Business Insider：OpenAI Quietly Renames Team As RSI Concerns Mount（12 月 15 日更名争议报道）](https://www.businessinsider.com/openai-changes-rsi-team-name-2026-12)
- [METR：Independent Assessment of Anthropic’s Agent Control and Monitoring Systems（控制与监控红队评估）](https://metr.org/blog/2026-12-22-anthropic-control-assessment/)
- [METR：Independent Assessment of Plausible Worst-Case Misalignment in Anthropic Models（模型失对齐对齐评估）](https://metr.org/blog/2026-12-22-anthropic-alignment-assessment/)
- [Anthropic：How AI assistance impacts the formation of coding skills（技能形成随机对照试验）](https://www.anthropic.com/research/AI-assistance-coding-skills)
- [Habli 等：Aspirational Safety — Appraising OpenAI's Safety Case for Frontier AI Training（arXiv 预印本）](https://arxiv.org/abs/2612.20208)
- [Hacker News 相关讨论串及代表性评论（竞争同步质疑与抽象层级质疑）](https://news.ycombinator.com/item?id=50946734)
