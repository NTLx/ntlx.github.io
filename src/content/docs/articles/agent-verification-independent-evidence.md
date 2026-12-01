---
$schema: starlight
title: AI 的验收报告，要让接手的人能复查
description: Addy Osmani 的文章末尾有一张绿色的 AI 文本检测截图。沿着它读回检测说明和认知投降论文，我更在意验收以后能留下什么，让接手的人有依据重新判断。
date: 2026-12-01
category: ai-agents
primarySourceUrls: ["https://x.com/addyosmani/status/2117512471930167377"]
---

Addy Osmani 写了一篇长文，讲怎么在把活交给 AI 以后保留自己的判断。读到最后，正文已经结束，下面还有一张 Pangram 截图。绿色条带占了大半，标题写着「Human-Written」。前面刚读过他提醒人们怎样看待测试的绿灯，我也就顺手去查了这张图上的绿条代表什么。

![跨月订单示意图。按完成时间归月，月底创建且次月完成的订单计入次月](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-verification-independent-evidence-img-00-infographic-core-summary.png)

## 绿条有自己的口径

截图的图例把 90% 列为 Human。Pangram 的说明里，这个数表示被工具划入该类别的文本占比。工具对各段分类的置信程度另有显示。截图给了一个分类结果，至于文章的想法从哪里来、作者有没有亲自核过引用，要去找别的证据。

![Addy Osmani 的原文截图。Pangram 将受检文本的 90% 归为 Human](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-verification-independent-evidence-img-01-source-pangram-result.png)

Osmani 在文中提醒，Agent 写的实现和测试可以共享同一个误解。比如团队请 Agent 修订月度报表，实际约定按订单完成时间归月。Agent 用了创建时间，拿来做测试的订单也都在当月创建、当月完成。测试照样能过。找一张月末创建、次月才完成的订单，先用报表约定写出预期归属，再去跑脚本，这时结果才有机会暴露那处误解。

这种检查完全可以让 Agent 跑。需要说清楚的是，期望值从哪条约定来，以及哪个输入有机会让现有实现答错。否则换一个模型跑同一份测试，也只能再看一次这份测试的结果。

## 沿着一个数字回到论文

Osmani 在原图上画了一条从 offloading 经 deferral 滑向 surrender 的曲线。开始只是请工具代劳，结果还等着自己判断。往下走，工具给的答案直接成了下一个任务的前提。到了他所说的认知投降，连提出核验这一步也省掉了。曲线画的是他的概念区分。

![Addy Osmani 的原文封面。曲线依次标出 offloading、deferral 和 surrender](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-agent-verification-independent-evidence-img-02-source-osmani-spectrum.jpg)

我顺着他的链接翻到 Steven Shaw 和 Gideon Nave 讨论认知投降的那段。73.2% 的分母限于参与者调用了 AI、且 AI 给出错误答案的试次。研究者数的是其中有多少次跟随了错误答案。把这句话缩成「七成用户会信错 AI」，这句话就把特定试次中的比例说成了人群比例，结论也被带到了实验题目之外。

如果这一句被交给下一位 Agent 做简报，我会把论文里的具体段落和一句「只统计用过 AI 且 AI 答错的试次」一起交过去。简报传了几手之后，谁发现措辞变宽了，都知道去哪里改回来。

## 给下一位接手的人留个入口

我在[读 Deep Review 时](https://ntlx.github.io/articles/deep-review-verification)关心过，自动评审能不能在长文里指出几处值得查的地方。Osmani 引的 Claude Code 团队也描述了类似的取舍。代码库太大，团队会在需要时借助 Claude 补回局部理解。这在交接时尤其有用。原对话关闭后只剩下工单和附件，接手的人还得知道先从哪儿看起。

能留下来的东西可以很短。报表例子里，保留那张跨月订单的测试样本和确定预期归属的业务规则。论文例子里，保留段落位置和分母。只有在有人要凭这个结果改代码、调资源或对外引用时，我才愿意为这样的记录多花时间。普通的改字和格式调整，照常快速看一眼就够。

我会把报表交给一个没看过原对话的人，请他找出规则，解释为什么这张订单该进次月，再改动样本中的完成时间。如果对方知道应该重跑哪条检查，也知道结果在什么条件下应该改变，这份报告就能接着用。

## 参考资料

- [Addy Osmani 的 X 长文 Critical thinking when agents do the work](https://x.com/addyosmani/status/2117512471930167377)
- [Pangram 官方说明中的占比与置信度](https://www.pangram.com/knowledge-hub/what-should-i-do-if-a-student-submits-ai-work)
- [Shaw 与 Nave 关于认知投降的工作论文](https://voragine.net/img/2026/05/ssrn-6097646.pdf#page=44)
- [Claude Code 团队的代码评审记录](https://claude.dev/blog/solving-code-review-at-anthropic/)
