---
$schema: starlight
title: 让 Agent 当教练，别把评分也交给它
description: Arielle Shipper 让 Agent 每周给自己打分，再把每次纠正压成一条小规则。读完原文与配图，我愿意学这套复盘习惯，却不想把评分权也交出去：分数可以由它来打，规则得让外部现实来验。
date: 2026-12-31
category: ai-agents
tags: ["AI Agents", "Agent Skills", "Agent Evaluation"]
primarySourceUrls: ["https://every.to/context-window/why-your-ai-skills-don-t-scale-63b77ffd-fc87-4eaf-bff1-c4e2da94f490"]
---

在承包商付款这件事上，Arielle Shipper 现在只做最后一步：签字。

作为 Every 的运营负责人，她过去得带着 AI 一步一步地处理承包商付款。现在，她的 Agent 会自己查费率、起草付款邮件，她只需要签字。她把这一步归功于一个有点反直觉的动作：让 Agent 给自己打分，再每周教练她一次。

这期 [Every 的 Context Window 周报](https://every.to/context-window/why-your-ai-skills-don-t-scale-63b77ffd-fc87-4eaf-bff1-c4e2da94f490) 起了一个很有野心的标题，《Why Your AI Skills Don't Scale》。可真正和标题对应的那一段，讲的不是怎样把一份 skill 写得更全，而是 Arielle 的教练回路：Agent 读她过去的会话，对照 AI 使用等级给她定位；每周再扫一遍，告诉她变了什么、下一步试什么；每次输出没达到预期，就一起诊断，把原因压成一条小规则，存进 skill——前提是她批准。

我读完的第一反应是，这套回路值得学。第二反应是，那个分数最好别太当真。说得再完整一点：值得偷走的，是“每周看一次具体的错过，把它压成一条经人批准的小规则”；不该顺手交出去的，是“让 Agent 同时决定什么算好、你有没有变好”。前者是一套能积累的修正机制，后者是一面会顺着你表情调整角度的镜子。

![文章核心信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-why-ai-skills-dont-scale-img-00-infographic-core-summary.png)

## 技能不 scale，先是一笔很硬的上下文账

标题许诺解释“为什么不 scale”，原文的 Protocols 栏目其实没有给出完整论证。把 skill 当成文档看，它可以越写越厚；但 Agent 读 skill，不是人类在书架上翻手册。

Anthropic 的 [Agent Skills 文档](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)把机制写得很清楚：启动时，Agent 会把每个已安装 skill 的 `name` 和 `description` 先装进系统提示，正文等到命中时才读。这种“渐进披露”省下了正文的篇幅，却没有省掉入口的成本——名字、描述和触发条件，每一轮都在场。

OpenAI 的 [Codex 文档](https://developers.openai.com/codex/skills)把这笔账算得更具体：技能名称和位置默认最多占模型上下文窗口的 2%；如果窗口大小未知，上限是 8,000 字符；这个上限可以调到最多 10,000 tokens。列表超限时，先截短描述；仍然放不下，就省略一部分 skill，只弹出一条警告。skill 越多，入口越挤，越可能在真正需要它的那一刻没有被看见。

读进来之后还有第二笔账。skill 命中时，整份正文会被加载；[Agent Skills 规范](https://agentskills.io/specification)因此建议把主 `SKILL.md` 控制在 500 行、约 5,000 tokens 以内。如果每次纠正都往同一个文件里追加几段，一本薄手册迟早会越长越厚。每多一句，模型都要在更多文字里找重点。

所以，“一次只写一条小规则”不只是审美上的克制。它同时管着入口和正文：既别让太多 skill 把入口挤满，也别让规则在重复的叮嘱里失焦。规则还会过期。我在[《给模型打的补丁，会过期》](https://ntlx.github.io/articles/unhobbling-agent-harnesses)里写过，harness 里的每条结构都在押注“模型自己做不到什么”；模型变了、失败变了，同一条规则就可能从护栏变成额外的税。Arielle 的回路处理的是后一半：不指望一次把规则写对，而是让新的错过持续修正它。

## 一条规则是怎样长出来的

Arielle 没有先让 Agent 帮她写一份更漂亮的 prompt。她让 Agent 评价她自己：读过去的会话，对照一份 AI 采用等级，给她一个位置，还要举出具体的例子。她拿到的是 5.5。接着她让 Agent 结合过去做过的项目，给出升级建议；再问“具体怎么做”；最后把一次性评估改成每周任务，让 Agent 在周五下午扫一遍本周会话，告诉她变了什么、下周试什么。这套流程后来被她写成了[《How to Get Better at AI by Asking AI》](https://every.to/p/codex-graded-my-ai-habits-then-it-became-my-coach)。

她讲得最具体的一次失败，出在 Slack 上。

她让 Codex 处理一项多步骤财务任务：读公司借记卡支出数据，算三个月的滚动平均，加上税费缓冲，按额度开出对应商户的 Ramp 卡，再在 Slack 里通知持卡人。卡开对了，Slack 消息却写砸了。那些句子读起来像打磨过的公司备忘录，开头是“Hey @person”，还有一堆她不会用的措辞——尽管 Codex 已经读过她的 Slack communication skill，那本该是它代她说话时遵守的规则。

问题不在于“有没有把规则写进 skill”。Slack skill 已经在上下文里；缺的是那条没被说出来的标准：她对“像我一样说话”的边界。于是她让 Codex 回看前文、原始输出和她的纠正，诊断失败模式，说明好结果长什么样，再提出一个最小的、能持久生效的改动。改动先给她看，批准之后才写进指令。

这个动作后来变成了 [Teach Your Agent](https://every.to/skills/self-improve)。它的公开说明很朴素：复盘你给 Agent 的纠正，提出对指令的针对性修改，让它不再重复犯错。页面上的示例也小得近乎琐碎——改了活动页的时间，却忘了同步日历附件，于是提炼出一条规则：“当同一个公开细节出现在多个交付物里，完成前核对展示页面和每个链接下载。”

![原文截图：Arielle 要求重写 LinkedIn 文案并调用 Self Improve；画面显示请求与草稿，不是最终规则（Arielle Shipper / Every）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-why-ai-skills-dont-scale-img-01-source-self-improve-request.jpg)

我喜欢这个例子的地方，是它没有写成“以后小心点”。它把一次具体的错过，翻译成了下一次能做的动作。好的小规则不是态度，而是动作：打开哪个页面、核对哪个文件、在哪一步停下来确认。

把这些动作串起来，回路的重心其实不在 Agent 身上，而在“纠正”上。Agent 负责把纠正翻译成文字，批准的人仍然是她。一次纠正只影响这一次对话；一条存下来的规则，才会在下一个任务里等着她。

## 分数是镜子，不是尺子

5.5 到 7.9 很抓人。Arielle 在文章里写道，每周复盘让她在四个月里从 5.5 走到了 7.9。它把“用 AI 用得更好了”这件模糊的事，变成了一个看起来可以追踪的数字。可我顺着她的文章去翻配图时，这个数字开始晃。

文章里标为“周五报告”的那张配图，和上一节讲协调者的截图字节完全相同，画面都是 One Coordinator Thread，并不是周报。第 1 节的评分截图里，Codex 写的是“Using Yegge’s ladder”，脚注列的来源是 The Pragmatic Engineer summary 和 TubeReads transcript summary——并不是她贴进去的那份指南；同一张图还把 Level 6 定义成同时调度多个 Agent，和 Every 现在十级指南里的 Assistant 对不上。

![原文评分截图：Codex 给 Arielle 5.5，图上写明 Using Yegge’s ladder，并把 Level 6 定义为并行调度多个 Agent（Arielle Shipper / Every）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-why-ai-skills-dont-scale-img-02-source-codex-level-5-5.jpg)

这可能是制作或发布失误，不足以说明方法有问题；配图也注明了“recreated from a Codex conversation”。但它足以说明，在这组材料里，5.5 和 7.9 没有独立证据：同一个 Codex 对同一个人评分，没有对照，评分细则没有公开，也没有第三方复核的痕迹。Arielle 自己也没有把话说满：她写这套 setup 仍是实验性的，有时会得到莫名其妙的答案，项目会漂移，她一直担心数据是否准确，累或赶时间时还会退回长对话。

更值得警惕的，是评价这件事由谁来做。让同一个 Agent 出力、诊断失败、提议规则，再在下一轮给你打分，它只能拿自己看得见的东西当证据：已经写进规则的部分容易被认作“学会了”，发生在会话之外的返工、同事的困惑，它看不到；什么叫“Assistant”、什么叫“Orchestrator”，也会被它自己的词表带着走。我在[《清理仓库说明书的 Agent，删掉了关键规则，还把答案写进了考题》](https://ntlx.github.io/articles/poteto-agent-prose-audit)里写过一种更极端的情形：被测的 Agent 自己出题，把被删掉的规则直接写进题干，于是所有组都“通过”了。Arielle 这里没有这么明显的问题；但两者共享一个结构：当出题、答题、判卷落在同一套视野里，“通过”就很难证明什么。

这也是为什么“好”的标准需要外人。Natalia Quintero 在[一篇谈企业采用 AI 的文章](https://every.to/p/the-secrets-to-getting-your-company-to-adopt-ai)里提到一家招聘公司：为了定义“什么算好笔记”，他们花了四周，大约一百人才达成共识。四周听起来很长，但一个好标准本来就不是从模型上下文里自动长出来的。分歧需要被说出来：把“我觉得不对”变成“这里应该核对什么”，再让另一个人也能照着做。

所以分数可以留下，当作每周愿意坐下来的理由、当作回顾的线索；证明的责任要交给外部。一条规则有没有用，最后要看返工有没有减少、同事能不能读懂、下游有没有出错，而不是看 Codex 下一周有没有多给零点几分。

## 私人的 7.9 分，走不出聊天框

就算分数是真的，它还有一个更朴素的边界：这是一个人的成长。

Quintero 在谈企业采用 AI 的文章里发现，大多数公司里最重度的 AI 用户，都在搭一套同事永远看不到的私人技能库：他们建 skill、做自动化，自己变得极其高效，但每天依赖他们、和他们一起工作的人，甚至不知道那个库存在。她引用 Ethan Mollick 的说法：AI 是 single-player technology，组织却是 multiplayer systems。Arielle 的回路可以让“她 + 她的 Codex”更默契，却不会自动让同事知道那条小规则存在，更不会自动变成团队能复用的标准。私人的 7.9 分，走不出聊天框。

另一层边界来自“过去”。Mike Taylor 在[《This Is What the Future of Work Will Look Like》](https://every.to/also-true-for-humans/this-is-what-the-future-of-work-will-look-like)里说，如果一份工作可以远程完成，它的输入和输出早就被记录在某处，AI 可以据此学会它；真正还没被写下来的，是人们在现场才会说出口的担忧、尝试和判断。他的结论很直接：“Everything online will be automated. Offline is where all the fresh context lives now.”他还写了一句话，我觉得放在这里特别合适：AI 总是从后视镜里看世界。

一个只扫历史会话的回路，天生是向后看的。它能帮你少犯重复的错，却不会告诉你这周外部多了什么新变量：客户为什么犹豫、同事为什么不用你写的规则、合作方的约束是不是变了。那些东西不在会话记录里，得靠人去问、去听、去把新语境带回来。否则，回路越顺，只是把过去打磨得越细。

所以，如果我要把这套方法搬进自己的周节奏，大概不会先给自己设一个评分任务。我会先定一条更小的规则：每次想把一条教训写进 skill，先补完后半句——“下周它要防住的具体错误是____；一周后如果看不到它防住任何东西，就删掉。”分数可以记，但不拿它当结论。

我会学 Arielle 的周五复盘，也会学她那条“一次只改一条规则”的克制。至于 7.9 分，留给镜子和她自己的记分本。真正要带进下周工作的，是那条被纠正后留下来的句子，以及一个外部世界能回答的问题：它到底有没有让事情变好一点。

## 参考资料

- [Every / Context Window：Why Your AI Skills Don't Scale](https://every.to/context-window/why-your-ai-skills-don-t-scale-63b77ffd-fc87-4eaf-bff1-c4e2da94f490)
- [Arielle Shipper：How to Get Better at AI by Asking AI](https://every.to/p/codex-graded-my-ai-habits-then-it-became-my-coach)
- [Every Skills：Teach Your Agent（self-improve）](https://every.to/skills/self-improve)
- [Every Guide：The 10 Levels of AI Adoption](https://every.to/guides/the-ten-levels-of-ai-adoption)
- [Agent Skills specification](https://agentskills.io/specification)
- [Natalia Quintero：The Secrets to Getting Your Company to Adopt AI](https://every.to/p/the-secrets-to-getting-your-company-to-adopt-ai)
- [Mike Taylor：This Is What the Future of Work Will Look Like](https://every.to/also-true-for-humans/this-is-what-the-future-of-work-will-look-like)
- [Anthropic Engineering：Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)
- [OpenAI Developers：Build skills（Codex）](https://developers.openai.com/codex/skills)
- 站内相关：[给模型打的补丁，会过期](https://ntlx.github.io/articles/unhobbling-agent-harnesses)、[清理仓库说明书的 Agent，删掉了关键规则，还把答案写进了考题](https://ntlx.github.io/articles/poteto-agent-prose-audit)
