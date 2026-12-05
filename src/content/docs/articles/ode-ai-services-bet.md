---
$schema: starlight
title: 15 亿美元，买不到更快的学徒期
description: Ode 不建平台，曾把语音 agent 框架从客户项目抽出来复用，六个月后就过期了。它的赌注是复利从代码搬到工程师身上，代价是增长被学徒速度卡住。
date: 2026-12-05
category: ai-industry
primarySourceUrls: ["https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/inside_ode_with_anthropic_s_1_5b_ai_services_bet_eddie_siegel_hugh_wimberly"]
---

上一家服务商交接源码时，用的是 Microsoft Word 文档。

那是一支三十多人的团队，做了很久，最后把每个文件贴进文档里交了出去。主持人追问为什么不打包成 zip，Eddie Siegel 说他也没弄明白真相，只猜合同里写了“交付文档”，对方就真的只交付了文档。按字面履约到这个程度，已经不像工程交付，更像一场关于验收标准的法律练习。

Ode 接手后，用两三个人、几个月，把这个项目重做了一遍。Eddie 的原话是“远远超过了他们交付的东西”。

这件事之所以值得当开场，不是因为它荒诞。它精确地标出了 Ode 想卖的那部分劳动：合同能规定交付什么，规定不了交付里有多少判断。他们赌的是，这个差额现在可以记在人身上，而不是记在代码里。

![文章核心信息图：平台派与人派的对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-ode-ai-services-bet-img-00-infographic-core-summary.png)

![播客现场：一场关于万亿服务业的赌注](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-ode-ai-services-bet-img-source-podcast-hero.jpg)

## 一份 Word 文档，和三个人

Ode 的前身是 Fractional，2024 年由 Chris Taylor、Eddie Siegel、Travis May 创办。三个人都出自 LiveRamp 那批人，之前做的是产品公司。Eddie 在节目里承认，最初听到“做服务公司”这个提议时，他的反应是嫌恶——他脑子里浮现的是按小时计费的外包公司，而不是一个高强度的工程环境。

改主意发生在和 Travis 通电话之后。他们当时在看医疗行业的点子，Travis 刚从 Datavant 退出，直接泼了冷水：医疗里最大的 AI 机会不在外面，而是锁在已有的支付方、医院系统和收入周期公司内部；这些机构有钱、有数据、有流程知识，却没有能力组建顶级的应用 AI 工程团队。与其在外面做一个更好用的工具去竞争，不如进去做那支他们组不出来的队伍。

这个判断后来变成了公司形态。2026 年 5 月，Anthropic、Blackstone 和 Hellman & Friedman 宣布收购 Fractional，把它作为一家新服务公司的运营核心；7 月，这家公司以 Ode 的名字发布，总融资 [15 亿美元](https://techcrunch.com/2026/07/15/anthropic-blackstone-bet-the-next-trillion-dollar-ai-business-is-implementation-not-models/)。

值得注意的是被收购前的一段：Fractional 刚结束与 OpenAI 为期 11 个月的合作，转身成了 Anthropic 合资公司的班底。如果一家服务公司的资产是攒下的组件和集成，换掉底层模型意味着大量重建；如果资产是人和他们的判断，换供应商只是换工具。这件事本身，就是这个取舍的预告。

## 他们拿走的是哪一段劳动

节目里讲得最细的案例，是一家做合规工作流软件的厂商。它的产品像一台巨大的流程机器：客户可以拼出一张由步骤、触发器和邮件组成的图，用来跑供应商审查、新员工入职、合规框架举证这类流程。麻烦在于客户不是工程师，每个人签约之后，都得由这家厂商的实施团队先去学客户的流程，再把软件配置成对应的样子。

这个配置过程要几个月。Hugh Wimberly 拆过时间账：对复杂的客户，实施团队大约三分之一的时间在跟客户开会、做流程发现，剩下的时间都花在自家的后台界面里点点点——决定下拉菜单里放什么、表单怎么排、这一步该连到哪一步。光是“在这套 UI 里点击”，就可能占掉 100 小时。

Ode 做的事听起来并不玄：把服务那个前端界面的后端 API 接出来，加一层转换，让 agent 能构造、修改系统里的对象；实施人员把销售过程中的录音、邮件、需求文档、客户自己写的流程 PDF 丢进去，聊几轮，系统吐出一个配置好的版本，人再逐项检查。

被拿掉的正是那 100 小时。那不是领域判断，是领域判断之后的搬运。一个懂合规流程的人，价值在“这个客户应该有哪些步骤”，不在“把步骤敲进下拉菜单”。原素材里 Hugh 的描述很干脆：没人想干这一步，那也不是他们的知识值钱的地方。

![手动配置与 AI 对话配置的耗时对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-ode-ai-services-bet-img-01-comparison-config-hours-vs-sessions.png)

## 变更管理真正的入口，是新员工

工具做完之后，Ode 撞上了一个更麻烦的问题：客户的老员工不一定想用。

在另一个合规项目里，工具对那批资深专家几乎没有加速作用，部分工作快了两倍，少数环节快十倍。这些人本来就知道该怎么做，闭着眼也能点完。真正的瓶颈在招聘：一个新员工要学会这套东西，靠的是三个月的实习期，因为可教的东西太多、太碎。

然后他们开始招人，变化出现了。工具本身知道系统怎么运转，可以反过来带新人；用这套系统上手的人，很快就变得高产。等这批新人做出结果，老员工才松口，说这玩意儿确实有用。

![变更管理从新人入手的路径](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-ode-ai-services-bet-img-02-framework-newcomer-onboarding.png)

医疗编码那个案例的结论更清楚。那家公司做“二次审查”：医院先自己给病历编一遍码，再送到这里纠错，好让账单能顺利付出去。这类码的规则极其琐碎，团队里最值钱的人被组织成小组，据他们说，练到真正熟练要 7 年。Ode 一开始以为价值在“把专家的注意力集中到最需要看的地方”，做完才发现，真正的效果是让经验少的人表现得像最有经验的人——系统替他们起草修改理由、预先标出可疑处。

同一个逻辑在会计团队那里表现为另一种阻力。会计整天泡在 Excel 里，哪怕新界面只要十分之一的时间，还是有人想留在 Excel。Eddie 的说法是，这跟新做一个 chatbot 是两回事：chatbot 意味着新地址、新登录、新的“该问什么不该问什么”，用户得像早些年对着 Alexa 猜咒语；而在原来那个界面上，表单被 AI 预填好，人的动作几乎不变。

三件事拼起来，是一个和“说服老人”相反的结论：变更管理最好从新人入手。新人没有旧习惯要改，工具直接长进他们的工作方式；等他们先跑出结果，老人自己会过来看。这也解释了为什么 Ode 交付的东西很难写成一份软件清单——他们交付的是客户团队里一批人的行为变化。

## 平台派，还是人派

这期节目最值得看的地方，是 Eddie 和 Jesse Zhang 的观点正面撞了一下。

Zhang 是 Decagon 的 CEO，2026 年 8 月写了一篇《To FDE, or not to FDE?》。他引 Palantir 的 CTO 那句“FDE 吃进痛苦，拉出产品”，然后给出自己的判断：痛苦不是销售成本，而是产品的输入。Palantir 早期在情报客户那里做高度定制的部署，之后把反复遇到的问题沉淀成本体、对象模型、权限、工作流引擎这些原语，一路长成 Foundry、Apollo、AIP；毛利进到 80% 区间后，FDE 被收回核心工程。文章的收尾很尖锐：如果你的 FDE 吃进痛苦、拉出来的还是痛苦，那你没有 FDE 团队，你有一家服务公司。

Eddie 的回应只有一句：这是 Palantir 的视角。

Ode 的选择是不建平台。节目里主持人问得很直接——客户拥有所有交付物，你们留下什么？Hugh 的回答是：代码已经变便宜了，工程师把学到的东西带去下一个项目。Eddie 补了一句更硬的：“模型就是平台。”

两种说法其实共享一个前提：痛苦必须有个接收方。Zhang 认为接收方是产品，是能沉淀原语、摊薄边际成本的平台；没有这个接收方，定制工作只会不断累积，毛利永远被封住。Ode 认为接收方是工程师本人，模型已经承担了平台那部分，剩下的判断存在人的经验里。

Ode 给这个判断提供的证据，恰好是反过来的。他们曾把一个语音 agent 框架从客户项目里抽象出来，复用到别的客户，还拿它面试自己的工程师；六个月后，这套框架过期了，因为公开工具追了上来。作为一家创业公司的产品，这东西没有护城河；作为一家服务公司的临时资产，它换来了六个月的复用效率。

这段经验还解释了他们的另一条纪律。Ode 不把交付物当资产，也就不会被“我们的组件库”绑住；他们的工程师必须一直站在前沿，因为能复用的东西六个月就会贬值。听起来很吃亏，但它把资产从会过期的代码，挪到了不会随版本号清零的判断上。

## 小队的天花板，是学徒速度

Ode 的项目组一直很小。很长一段时间里，标准配置是两个工程师加一位兼职的前向部署产品经理；Eddie 说，没有 Claude Code，这种规模根本不可能。他给出的方向是一个更极端的数字：四个对的人，在客户端有买账的前提下，几个月里能对一家公司产生十亿美元量级的影响。他强调这是方向，不是现在每一单的样子。

规模上的账也很好算。公司现在约有 100 名工程师，按每个组两到三人算，同时能跑的组就是 20 到 40 个。Eddie 说，年增长大约 6 倍已经是“物理极限”——限制不在需求，不在资本，而在吸收：你不可能开一个全是新人的项目，但 6 倍增长又逼着你经常这么做。真正学会这份工作的方法，是泡在很会做的人旁边；如果所有人都是新的，这条路就断了。

![100 名工程师的并发上限与吸收瓶颈](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-ode-ai-services-bet-img-03-infographic-pod-economics.png)

这也解释了他们为什么对“通用能力”没那么乐观。写代码这件事的通用部分正在被模型吃掉，但每个客户的具体流程不能复用。Hugh 说，他参与的每一个项目，最难的都是快速拿到足够的领域知识；其中很大一部分是隐性的，人们甚至不认为那是“信息”，它只是工作习惯的一部分。这种东西没法打包成组件，只能靠人进去，待一段时间，再带出来。

如果这个描述成立，Ode 更像一所有咨询外壳的学校。它的产出是“能独立判断的工程师”，增长速率等于它培养人的速率，而这是一个人力速率，不是资本速率。15 亿美元买不到更快的学徒期。

## 八美分那单，客户拒绝了

定价这一段是整期节目里最不体面的部分，也因此最有信息量。

有个客户处理文档，平均一份 1 美元。Ode 做完技术分析，估计能把成本降到 8 美分，于是提了一个方案：收一笔固定费用，再拿走成本低于 20 美分那部分的差额。客户拒绝了。理由不是不信——他们相信 Ode 能做到——而是他们想自己留着省下来的钱。

这是对“结果定价”最朴素的反驳：客户愿意为不确定性付溢价，但不愿意把已经看得见的收益分出去。Eddie 也承认，这类合同的实际执行非常麻烦。东西没做完就测不出结果，而做六个月才收钱意味着要先收溢价；上线后客户团队用得少，数字就难看；更常见的是做到一半发现原先约定的指标是错的——医疗编码那单，他们超额完成了约定的指标、拿到了额外费用，然后在过程中意识到那个指标并不是最有价值的地方。

这里的问题不是算不出来，而是“你能测的成本”和“客户想改的行为”不是同一个东西。单位文档成本能写进合同，组织行为的改变不行。于是大多数客户最后选择固定费用，The Information 当月的一篇[报道](https://www.benzinga.com/content/63148598/anthropic-s-pe-backed-venture-ode-pushes-get-paid-ai-results)里也说，Ode 目前对多数客户按固定费用收费，客户保留所建软件的所有权。结果定价留在他们的筛选逻辑里，而不是合同模板里。

![1 美元到 8 美分的价格落差与分成被拒绝](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-05-ode-ai-services-bet-img-04-infographic-eight-cents.png)

这也和站内前一篇关于[按任务计价](https://ntlx.github.io/articles/artificial-analysis-v5-task-pricing)的观察形成一个反向镜头：那里的结论是“谁定义计价单位，谁就掌握定价权”；这里是客户反过来拒绝让供应商定义单位。定价权从来不是单方面的。

## 他们会拒绝什么

Ode 拒掉的单子，比接下的更能说明他们怎么想。

第一类是“给我做个 MCP”“我要一个 chatbot”，然后试图把公司一百年攒下的整个产品面塞进一个聊天窗。第二类是数据借口：CEO 定了方向，CIO 说数据太乱，得先做一次大规模数据统一。Eddie 说有时这个判断是对的，但他从没见过一家公司对自己的数据状态满意，所以这常常只是一个方便的推迟理由。

第三类会被模型自己吃掉。如果一件事教员工用 Claude Desktop 加几个 MCP 就能做，他们不会为它建一整套内部产品；因为一年后，那套产品多半还不如桌面端。这条标准保护了“超额交付”的承诺，也划出了他们的边界：可做的范围会随模型进步而收窄。

第四类是代码现代化，也是节目里最诚实的一段。Eddie 说他从没见过一个 AI 代码现代化项目真正成功。客户常把问题说成“重写一遍”，实际是两个异构系统之间要做功能整合，而整合方案得由不同业务负责人先谈清楚怎么工作——那不是代码问题。他也见过周末用 Claude Code 重写出来的原型：文档写得像模像样，一跑就全坏。

即便如此，他们正要接第一个这类项目。客户把问题的价值说成每年 30 亿美元，双方约定按“翻牌”的方式推进：每过一个里程碑，一起决定要不要继续。这更像一份风险共担的探险合同，而不是交付承诺。Eddie 的说法是，等待一年同样要花掉 30 亿。

## 弱点：没有经典护城河

把整期节目听完，Ode 的资产清单其实很短：口碑、隐性知识、以及“必须在场”这件事本身。

口碑来自超额交付。他们靠一个 CEO 级项目打进第一家 PE 被投企业，董事会上被提起，然后投资人打电话来问能不能复制到其他被投公司。这条链条不依赖销售团队，也不容易伪造，但它要求每一次都真的做出结果。

隐性知识来自人。它不可复制，也不可规模化复制——这正是防守的一面，也是天花板的一面。

必须在场则是成本结构：客户的具体流程不会自己送到你桌上，你得进去看、问、跟着做。

这三样都没有平台那种“写一次、卖多次”的性质。所以 Ode 的增长曲线不会像软件公司那样陡，它的斜率由学徒期决定。节目里那些数字——100 名工程师、6 倍年增长、四个人十亿美元——都是嘉宾自述，没有审计，也没有客户侧的声音；这是一家公司的第一次播客，不是一份尽调报告。

但那个结构性判断不依赖这些数字：如果复利从代码搬到了人身上，那么这门生意本质上是一所学校，咨询只是它的收款方式。学校的扩张速度，永远受限于它能教出多少个能独立判断的人。

那份 Word 文档现在看起来像个笑话，但它至少说明了一件事：合同可以规定交付什么，规定不了交付里有多少判断。Ode 赌的就是把这个差额记在人身上——并且相信，人比代码更耐用。

## 参考资料

- Latent Space: Inside Ode with Anthropic's $1.5B AI Services Bet — Eddie Siegel & Hugh Wimberly（2026-12-04）
  https://lspace.beehiiv.com/podcast/s/latent_space_the_ai_engineer_podcast/inside_ode_with_anthropic_s_1_5b_ai_services_bet_eddie_siegel_hugh_wimberly
- TechCrunch: Anthropic, Blackstone bet the next trillion-dollar AI business is implementation, not just models（2026-07-15）
  https://techcrunch.com/2026/07/15/anthropic-blackstone-bet-the-next-trillion-dollar-ai-business-is-implementation-not-models/
- Ode with Anthropic: 发布公告（2026-07-15）
  https://www.ode.com/press/anthropic-blackstone-and-hellman-friedman-introduce-ode-with-anthropic-an-enterprise-ai-services-firm
- Blackstone: 收购 Fractional AI 公告（2026-05-21）
  https://www.blackstone.com/news/press/the-ai-native-enterprise-services-firm-backed-by-anthropic-blackstone-and-hellman-friedman-announces-acquisition-of-fractional-ai/
- Ode with Anthropic: 收购 Casper Studios（2026-08-20）
  https://www.ode.com/press/ode-with-anthropic-acquires-casper-studios
- Private Equity International: Ode 发布与三方股权结构（2026-07-15）
  https://www.privateequityinternational.com/ode-with-anthropic-launches-as-pe-firms-team-up-with-ai-specialists-blackstone-apollo-and-kkr-provide-5-34bn-to-williams-projects/
- Jesse Zhang: To FDE, or not to FDE?（2026-08-11，X）
  https://x.com/thejessezhang/status/2087198484093149421
- The Information（Benzinga 转载）: Ode 的收费与软件所有权（2026-11-11）
  https://www.benzinga.com/content/63148598/anthropic-s-pe-backed-venture-ode-pushes-get-paid-ai-results
- 站内旧文：AI 公司开始往你的办公室派人，这才是真正的护城河
  https://ntlx.github.io/articles/deployment-company-fde-moat
- 站内旧文：光靠驻场工程师救不了企业 AI
  https://ntlx.github.io/articles/enterprise-ai-adoption-emerge-fde
