---
$schema: starlight
title: PR 的最后一次推送，谁来复核？
description: Claude Ship 可以替人修 CI、回评审意见。一次修复推送也可能让 GitHub 自动合并。我想从这一步倒着看，哪些改动值得把人叫回来，试用时又该怎样发现漏掉的交接。
date: 2026-12-14
category: ai-coding
primarySourceUrls: ["https://x.com/addyosmani/status/2125492213903978917", "https://claude.dev/blog/the-work-after-you-open-a-pr/"]
---

设想一个 PR 已经通过评审，GitHub 的自动合并也开着，就差一项 CI。你去做别的事，Claude 找到失败原因，补了一个提交。CI 绿了，GitHub 随即合并。回来以后，你看到的已经是主分支上的代码。

Addy Osmani 在介绍 Claude Ship 时专门提醒了这个情形。看护进程只推了一次修复，真正执行合并的是 GitHub。能不能发生这件事，要看仓库是否允许先前的批准继续有效，以及新版本还得过哪些检查。

我本来更容易被「不用一直回来盯 CI」说服。读到这里，我反而想先看一条 PR 合并后留下的记录。如果评审看的是上一版，最后这次修改凭什么也能过？

![修复推送通过 CI 后，旧批准是否有效决定这条 PR 能否自动合并](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-claude-ship-pr-steward-img-00-infographic-core-summary.jpg)

## 绿灯亮在什么版本上

Claude Ship 把开 PR 之后的工作交给不同角色。Code Review 找问题，团队服务 PR Steward 跟进 CI、冲突和评论，Claude Approvals 根据团队的策略决定何时给出批准。指南还介绍了本地用法。开发者可以用 `/ship` 开始审查和看护，或用 `/steward` 接手自己已经打开的 PR。本地看护在开发者的会话和机器上执行，团队版 PR Steward 则由 Claude GitHub App 运行。

![Addy Osmani 原图，三条线分别标出 Code Review、PR Steward 和 Claude Approvals 的职责](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-claude-ship-pr-steward-img-01-source-role-flow.png)

这里有两份判断容易挨得太近。评审者说的是「我检查过这个改动」，CI 告诉我们「这一版跑过这些检查」。假如 Agent 只是修了一个拼错的测试路径，补送的新版本可能顺利通过。假如它为了让测试通过，改的是线上请求失败后的重试条件，前一次评审就没看过最终行为。PR 页面一样会变绿，之后需要承担的后果相差很远。

换成 Claude 看护，原先的本地检查也可能少跑一项。现行文档说明，无人值守轮次里的提交和推送会跳过仓库的 Git hooks。如果生成产物的一致性只靠本地 pre-push hook 检查，GitHub 对那个提交亮绿灯时，就算不上检查过这件事。[《让 LLM 评测拦住合并之前》](https://ntlx.github.io/articles/llm-eval-ci-gates/)讨论过另一种误会，即检查被合法跳过，页面也可能显示成功。

## 什么时候值得把人叫回来

我会把试用范围划得很窄。比如 Agent 可以修文档里的失效链接，补回来以后让现有检查判断。若它从修测试失败一路改到了线上行为，就该把差异和修改理由交还给评审者。一条看似琐碎的 CI 失败，有时恰好在追问一个还没定下来的设计。原文用示例说明了这个区别。图里的看护处理了失败的检查，遇到要不要抽出一个共享金额模块的评审意见时，把设计决定留给了作者。

![Addy Osmani 原文图 2，看护修复失败检查，提请作者决定共享模块设计，随后等待人工批准](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-claude-ship-pr-steward-img-02-source-ship-handoff.jpg)

仓库也可以让其中一部分交接自动发生。GitHub 可以配置为差异变化后撤销过期批准，或者要求由最新一次可审查推送者之外的人批准。启用 Claude Approvals 时，还得一起看审批政策。Claude 给出的是 GitHub 上实际的批准，仓库只要求一票时，它就可能够用。某些路径确实要一个人看过再过，策略就得能表达这个要求，GitHub 也得把对应检查设成合并条件。

反过来，要求人在所有改动后重新点一次也有代价。要是文档修字和账单逻辑共用一条规则，人很快就得花时间检查没有多少判断空间的更新。我会优先保护那些改错后难以及时察觉、难以回滚的路径，也会保护定义检查和审批要求的文件。动了规则以后，原有绿灯还意味着什么，本来就值得重新看一眼。

![Addy Osmani 原图，一份按普通代码、文档和计费路径设置不同批准条件的示例策略](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-claude-ship-pr-steward-img-03-source-approval-policy.jpg)

## 试用时多看一次放行记录

指南建议把审批放到观察模式里跑一阵。它会写下按策略会作出的结论，期间不会真的给 PR 投批准票。原文举了个例子。修文档链接，策略和人工评审都同意放行。改账单金额的分摊逻辑，策略也会放行，评审者却要求修改。这类分歧值得先查规则。看到一个分歧，我会顺手确认日志对应的提交和人工最后看过的版本。如果两者中间还有一次修复，那次推送正好可以检验我们有没有设对交接点。

![Addy Osmani 原文图 4，观察模式下文档、计费与评审规则变更的示例判定](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-14-claude-ship-pr-steward-img-04-source-observe-verdicts.jpg)

Claude Code 团队在另一篇文章里提到，他们衡量 PR 等人等了多久，同时用回滚和事故来约束这种提速。小团队试用时也可以先问两个具体问题。哪一次中断确实被省掉了？哪一个改动本来要找人决定，却在回头看记录时才发现已经过了？

以后再打开那条自动合并的 PR，我希望能认出最后这次推送改了什么，看到相应的检查，也能从仓库规则里读出它为什么可以直接合并。若最后一次推送扩大了改动范围，作者最好是在收到求助时知道这件事。

## 参考资料

- Addy Osmani，[A practical guide to shipping with Claude Code（X 原文与配图）](https://x.com/addyosmani/status/2125492213903978917) · [作者官方博客版](https://claude.dev/blog/the-work-after-you-open-a-pr/)
- Claude Code Docs，[本地 /ship 和 /steward](https://code.claude.com/docs/en/ship-command) · [Claude Approvals 与 GitHub 规则](https://code.claude.com/docs/en/approvals-github-rules)
- Claude Code 团队，[代码审查实践](https://claude.dev/blog/solving-code-review-at-anthropic/) · [验证实践](https://claude.dev/blog/how-the-claude-code-team-thinks-about-verification/)
- GitHub Docs，[受保护分支规则](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
