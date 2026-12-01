---
$schema: starlight
title: AI 接手之后，哪些理解还能找回来
description: Addy Osmani 说，忘了代码怎么跑，可以让 AI 按需解释。可当初为什么这样做，以及条件变了该怎么办，要靠团队留下的理由和仍能作判断的人。
date: 2026-12-01
updated: 2026-12-01
category: ai-agents
primarySourceUrls: ["https://x.com/addyosmani/status/2117512471930167377"]
---

Addy Osmani 在 X 上写到，Claude Code 团队想弄懂代码库的某一部分，就让 Claude 针对那一小块写份解释。他也在另一篇文章里举过一个例子。代码里留了 300 毫秒的防抖延时，Agent 能看出它在哪儿生效。这个数是产品上特意选的，还是随手填完就沿用了下来？这得另查。

这两段放在一起，我才明白自己为什么对「用到再理解」一半赞成，一半犹豫。代码还在，就有东西可以读，可以跑。做决定时的那个场合如果没留下记录，还可能有当事人记得。等这些线索也找不到，流畅的解说很容易把一个猜得通的理由写成当年的理由。

![接手 AI 做过的工作。用样本重跑当前行为，查记录理解当初的决定，条件变了找负责人重审](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-verification-independent-evidence-img-00-infographic-core-summary-1.png)

## 理解可以按需重建，理由得有地方找

[Claude Code 团队的评审记录](https://claude.dev/blog/solving-code-review-at-anthropic/)对这件事讲得很仔细。有人要弄清托管设置如何读取，会请 Claude 解释相应的代码。文中强调，这份解说反映的是代码目前的样子。团队还把阅读测试实际输出、审高风险变更和判断功能值不值得做留给人。按需学习省下了通读代码的时间。遇到发布风险或要改产品方向，团队还知道该找谁讨论。

Margaret-Anne Storey 讲过一个相邻的情形。她教过的一支学生团队到了学期中途，做个简单改动也会牵连别处。团队起初怀疑架构写坏了，谈下去才发现，几个人已经说不清当初为什么这样设计，也无法解释各部分应当怎样配合。这是她记录的一次课堂经历。它让我留意到，即使每个人都能分别请 AI 解释自己动的那部分，系统跨过这些部分时该遵守的约定，仍然得有人说得出来。

拿跨月订单做个假设。一张订单月底创建，次月完成，脚本把它计入次月。拿到旧代码和样本，接手的人可以重跑它，找出程序按完成时间归月。接下来财务希望补记迟到的历史订单，又不希望改动已经结账的报表。旧测试依旧能绿，但它回答不了已关账月份应当锁定，还是可以经审批重开。假如原来的业务约定只在会议里口头说过，代码至多告诉你现状怎样，新的取舍得找对报表结果负责的人来谈。

这种取舍的来由值得留。Osmani 说他为了录课，把几家评分相近的酒店交给 AI 选，选完就用了。普通字段的改名也差不多，从代码和测试就能看出发生了什么。决定一笔数据能不能改动历史报表的约定，值得写在代码旁边，也值得让后来的人知道该找谁核实。

## 有些判断在交付以前就交出去了

Osmani 把认知卸载、搁置判断、认知投降画成一段逐渐向下的曲线。原文中间那一步比最后一步更像日常。你把某个答复当成下一项任务的前提，原来可疑的说法就成了后续工作的输入。报表的 Agent 默默选了「所有历史月份都允许重算」，接下来的 Agent 根据这份实现写测试和交接说明。它们可以相当认真，只是再也没人核对谁作了这个选择。

![Addy Osmani 的原文封面。曲线依次标出 offloading、deferral 和 surrender](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-verification-independent-evidence-img-02-source-osmani-spectrum.jpg)

他联系到 Shaw 和 Nave 的推理实验。研究者关注的是参与者碰到错误的 AI 答案后会怎样作答。在调用了 AI 且 AI 给错答案的试次里，73.2% 跟随了那个错误答案。这项实验的题目有可判定的答案。已关账的报表能否重开，往往还涉及谁能审批、报表已经给了谁，想靠再叫一个模型表决也得先补齐这些条件。

我因此更喜欢 Osmani 写的那个很小的动作。看到 Agent 的方案前，先留一句自己的预计，再写什么情况会让你改口。比如我预计结账后不能回写。如果财务手册有补记流程，就按手册修正。Osmani 同时借用了 Thariq Shihipar 的办法，对实在陌生的领域，先让 Agent 查还有哪些盲点。盲点可以交给它找，找到之后，如果冒出来的是财务政策，就把问题拿回去和财务谈。

[以前读 Tessl 的意图验证时](https://ntlx.github.io/articles/verifying-intent)，我关心的是让验收发生在实现之前。Osmani 又补了一步。动手前写好的规则常常也有空缺，Agent 在过程中会定默认值、缩范围，或在要求冲突时挑一条优先。我希望交付记录里能看见这些决定，特别是哪些变更改写了开头约好的预期。这样评审有人能说「这条我们得回来商量」，测试也知道自己究竟在保护什么。

## 我会练习怎样发现自己的判断错了

Osmani 主张给 Agent 测试、浏览器或日志，让它自己检查，也提醒读者看实际运行和输出。验证仍有它的范围。对报表脚本，选一张跨月订单可以分辨创建日期与完成日期的归属。再加一个已锁定月份的例子，才能看它是否遵守结账约定。只要有人说得出这两个例子各自会在哪儿失败，执行完全可以委托。

[Anthropic 的内部调查](https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic)称这里有个监督悖论。部分工程师担心，监督 AI 仍要用到那些可能因练得少而生疏的技能。[Shen 和 Tamkin 的学习实验](https://arxiv.org/html/2601.20245v3)要窄得多。让开发者做一个使用陌生 Python 库的任务，有 AI 辅助的一组没有显著更快，随后无 AI 的理解测验得分更低。它测的是这次任务后的掌握情况。用它来讨论该留下哪些练习，比用它预言技能会如何长期变化稳妥得多。

Osmani 建议偶尔亲手写些代码，也提到让 Agent 在长任务后出题。我想把题目留给接手的人。打开一份刚验收的报表改动，暂时合上解释，先说清一张迟到的订单应当落在哪儿。再把「上月已锁定」改成「已获财务批准重开」，看自己的判断究竟要不要跟着变。如果答案变了，却说不出允许它变的是哪条规则，恰好知道接下来要向谁请教、该保留哪种证据。

原文的最后一张图是 Pangram 的检测结果，绿色图例把 90% 归为 Human。那是工具对文本的分类，属于它能给出的结果。我更想知道写作者在哪句话上改变过主意，凭的是什么。隔着截图看不见这些。把当时的选择和理由留给别人看，才有可能从那句话接着往下想。

![Addy Osmani 的原文截图。Pangram 将受检文本的 90% 归为 Human](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-verification-independent-evidence-img-01-source-pangram-result.png)

## 参考资料

- [Addy Osmani 的 X 长文 Critical thinking when agents do the work](https://x.com/addyosmani/status/2117512471930167377)
- [Addy Osmani 论意图债](https://addyosmani.com/blog/intent-debt/)
- [Margaret-Anne Storey 论认知债及课堂案例](https://margaretstorey.com/blog/2026/02/09/cognitive-debt/)
- [Claude Code 团队的评审记录](https://claude.dev/blog/solving-code-review-at-anthropic/)
- [Shaw 与 Nave 关于认知投降的工作论文](https://voragine.net/img/2026/05/ssrn-6097646.pdf#page=44)
- [Thariq Shihipar 关于如何找盲点的文章](https://claude.com/resources/articles/a-field-guide-to-claude-fable-finding-your-unknowns)
- [Pangram 对文本分类占比的说明](https://www.pangram.com/knowledge-hub/what-should-i-do-if-a-student-submits-ai-work)
