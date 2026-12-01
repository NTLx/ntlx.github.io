---
$schema: starlight
title: 追一遍代码评审漏掉的故障
description: 读 Claude Code 团队的验证实践，我想顺着一次漏检查下去。规则有没有触发，检查有没有碰到故障，找到的线索最后有没有出现在报告里？
date: 2026-12-01
category: ai-coding
primarySourceUrls: ["https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/"]
---

新会话能打开，昨天存下来的会话却恢复不了。假设这次改动给消息加了一个必填字段，新会话有这个字段，旧记录里找不到它。开发时要是一直拿刚生成的会话跑测试，报告也许全绿。

Claude Code 团队恰好点名了这个风险。Addy Osmani 写道，改到会话存储或消息类型，评审就要问旧会话能否正常恢复。我读到这里想接着问，如果同样的问题还是溜过去了，下一步该改触发条件、补测试样本，还是去看评审器丢掉了什么？

![追查漏检时核对运行记录、旧样本的测试输出和最终报告](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-claude-code-verification-evidence-img-00-infographic-core-summary.png)

## 先看漏检的提交跑过什么

先翻这次提交的运行记录。如果触发条件只看存储目录，消息类型定义写在别处，改了也不会启动恢复检查。此时多备几份旧会话也派不上用场。此前写[《让 LLM 评测拦住合并之前》](https://ntlx.github.io/articles/llm-eval-ci-gates)时，我关注过跳过的任务也会显示成功。回头看一次漏检，先要找出这个绿灯对应的是哪种运行状态。

检查启动了，再看它读的是什么。每次都用当前版本生成样本，新增字段自然会出现在样本里。可以保存一份旧版本产生的会话，拿新版本去恢复，再核对原先的消息内容和顺序。若恢复程序吞了错误，回到一个空白的新会话，只断言「页面打开了」照样会绿。这个例子里，日志至少要能把样本、用户动作和实际恢复的内容连起来。

Osmani 用一个结账示意图解释这种差别。左边只看见超时，右边能看出用户已注册、已加购，到了结账页却卡住。支付表单没加载，下单按钮一直不可用，确认页也没到达。看到这里，接手的人已经知道该从哪一步开始查。（图源为 Claude Code 团队原文。）

![Claude Code 原文图 A，超时提示与带操作轨迹的结账失败对照](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-claude-code-verification-evidence-img-01-comparison-source-checkout.png)

## 查已经找到的线索去了哪里

再往下还有一处容易漏看。Osmani 提到，团队分别统计初始发现、核实过的发现和最终评审的召回率。这样能看出一个已知问题在哪里消失。只看最终报告，评审器从头就没发现，和它发现了、后来判断错了，会留下相同的空白。

比如评审器注意到旧会话缺少新字段，核实阶段却只跑了一份新会话，最后把这条线索撤掉了。这时让最初挑问题的模型读更多代码，未必会改善结果。我想先看核实阶段用了哪个样本。最终报告如果省去了这条线索，也要查清是证据不足，还是被归为早就存在的问题。把中间结果留下来供复盘，可以继续给作者一份短报告。

测试样本和判据也要经得起同样的追问。托管 Code Review 从基分支或默认分支取 `REVIEW.md`。如果改动里顺手删了旧会话的要求，那份改动无法直接用删过的要求决定自己能否过关。要调整标准，可以把它当成一项独立改动，拿已知故障和正常变更分别跑过，再请熟悉那段代码的人决定收不收。[Code Review 定制文档](https://code.claude.com/docs/en/code-review-customize#which-branch-review-md-is-read-from)

## 观察期也要看没有被拦的改动

团队的提交门禁有观察模式，记录本来会拦下什么，暂时照常放行。我会借这个做法试行旧会话检查。一边翻它报过的变更，看看是否误伤只改界面文案的提交。一边从没报过的变更里抽查确实碰过消息格式的提交，看看有无漏触发。只翻第一批记录，触发条件即使漏掉整个消息目录，也可能显得安静又准确。

Osmani 还说，他们的评审测试既回放历史故障，也看规模相近的稳定变更，并把调参样本和固定测试分开。可以先确认规则能抓住已知故障，再留几份参与调试时没用过的旧会话，看看它会不会漏掉相似的问题。伴随的[代码评审文章](https://claude.dev/blog/solving-code-review-at-anthropic/#how-we-make-the-reviewer-better)还记下了人怎么处理意见。如果作者每次都得解释同一种合理变更，误报已经在消耗评审时间。

真要给仓库补一条这样的检查，我会在改规则的 PR 里放上旧会话样本和能重跑的步骤，再挑一份应该顺利恢复的记录作对照。观察一段时间后，看完触发记录、测试输出和最终报告，再决定要不要让它阻拦合并。以后有人问起这条规则为什么在这里，还可以把那次故障跑给他看。

## 参考资料

- [Addy Osmani 原文及结账示意图](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)
- [Claude Code 团队的评审实践](https://claude.dev/blog/solving-code-review-at-anthropic/)
- [Claude Code 的 REVIEW.md 读取规则](https://code.claude.com/docs/en/code-review-customize#which-branch-review-md-is-read-from)
- [Delba de Oliveira 关于把手动验证写成 Skill 的文章](https://claude.com/resources/articles/building-verification-loops-in-claude-code-with-skills)
