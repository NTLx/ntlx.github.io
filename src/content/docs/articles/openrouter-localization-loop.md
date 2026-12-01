---
$schema: starlight
title: OpenRouter 的翻译闭环，最有价值的是删掉一层审查
description: OpenRouter 用代码检查、语义验证和人工评审维护多语言站点。更有启发的是，他们在这套评测中关掉了没有改善最终结果的独立 judge，并把漏网错误变成后续测试。
date: 2026-12-01
category: engineering
primarySourceUrls: ["https://openrouter.ai/blog/announcements/openrouter-in-8-languages/"]
---

一个按钮上写着 `Queue`，模型把它译成了“队列”。单看词典，这个译法似乎说得通；放在按钮上却错了：这里需要一个动作。OpenRouter 在本地化复盘中承认，这是曾经上线过的错误。

读到这段时，我的注意力从“OpenRouter 开始支持八种语言”移开了。语言数量是产品公告，这个按钮才让人看见系统真正要解决的问题：英文源文持续变化，译文怎样跟着更新，同一种错误又怎样避免一遍遍回来？

OpenRouter 的答案是一条自我纠错流水线。读完全文，我最想带走的却不是那张五阶段架构图，而是它对审查层的态度：每一层都应该用最终结果证明自己的价值，否则就可能被删掉。

![自我纠错流水线的四个工程原则：代码分工、审查层消融、失败兜底与错误沉淀](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-openrouter-localization-loop-img-00-infographic-core-summary.webp)

## 先把代码能判断的错误交给代码

这套系统先把译文当作代码资产。译文以 JSON catalog 的形式和 React 代码一起进 Git，每条译文保存英文源文的指纹。源文一改，指纹不再匹配，条目重新排队。每日任务因此不必重翻整个站点，只处理新增和已经过期的内容。

![OpenRouter 日文首页原文截图：导航、主标题与功能卡片的本地化界面](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-openrouter-localization-loop-img-01-source-ja-home.png)

提取字符串时，系统还会记录它出现在哪里，是按钮、标题还是表头。`Queue` 的错误说明了这类上下文的价值：词典可以给出一个词的很多译法，有了 UI 角色，系统才能判断此处需要哪一种。

模型返回结果后，先过代码检查，再进入语义验证。ICU 占位符、复数分支、富文本标签、首尾空白，以及术语表禁止的写法，都由代码拒绝。这些错误不需要另一个模型阅读全文后发表意见。

结构化输出也只负责其中一小段。JSON Schema 可以约束返回形状，但[结构化输出的保证落在具体端点和本地校验上](https://ntlx.github.io/articles/structured-output-contract)，更管不了按钮里的词性是名词还是动词。OpenRouter 的文档同样说明，不同 provider 对 `strict` 的执行可能不同。

我喜欢代码检查排在模型验证之前的顺序。它让确定性问题继续保持确定，也把模型的精力留给代码确实判断不了的部分：含义有没有丢，语气是否合适，上下文里的动作有没有被译反。

![OpenRouter 韩文模型页原文截图：筛选器、标签页与部分模型元数据的本地化界面](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-openrouter-localization-loop-img-02-source-ko-models.png)

## 审查层也要接受审查

语义验证由同模型的另一次调用完成。它对照英文列出错误和严重程度；遇到 critical 或 major 问题，就把这些反对意见一起送回翻译模型，让下一稿针对具体理由修正。

在这套 verifier 之前，OpenRouter 还试过一个独立 judge。它确实能抓住问题，但也大量退回好译文。一组基准里，它把 14 个已修正译文中的 11 个、150 个干净样本中的 42 个标了出来。大约 45% 的初稿会被送去重翻。

等 verifier 就位，他们关掉 judge 又测了一遍：首次通过率从 99.2% 降到 98.8%，最终结果没有变化。这个环节现在默认关闭。

![独立 judge 消融对比：约 45% 初稿退回，关闭后首次通过率从 99.2% 降至 98.8%，最终结果不变](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-openrouter-localization-loop-img-03-comparison-judge-ablation-v2.webp)

如果只看架构图，删掉一层审查像是不如从前严谨；如果看最终结果，继续保留它才需要理由。judge 的退回数量只能说明它做了很多事，不能说明这些事让交付更好。

我也不把这个结果读成“第二个模型没有用”。这组结果说明的是，在已有 verifier、这组样本和这套流程里，独立 judge 没有带来可观察的最终收益。换一批语言、换一类高风险内容，结论可能要重测。

这给 Agent 工作流提了一个很实际的要求：审查 Agent 也该接受消融实验。拿掉它，用同一批案例再跑一遍，比较最终错误、误报和成本，而不是只看它拦下了多少初稿。一个环节是否值得存在，应由它改变的结果来回答。

## 流水线改善了什么，数字要说全

OpenRouter 还比较了完整流水线与只带两句提示词的 bare model。几组结果放在一起，比单看通过率更有意思。

![OpenRouter 原文翻译闭环：翻译模型、代码检查、语义验证、人工评审与读者反馈的路径](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-openrouter-localization-loop-img-04-source-translation-loop.png)

| 观察项 | Bare model | 完整流水线 |
| --- | ---: | ---: |
| Glossary 或人工编写检查失败 | 147/453 | 4/454 |
| 三个外部模型家族 judges 报告的 critical errors 总和 | 203 | 109 |
| 整体偏好胜出 | 117 对 | 139 对 |
| 回译后保留含义 | 90.8% | 89.3% |

前两行很符合人们对工程流水的期待：术语和明确规则的错误大幅减少，外部 judges 报告的严重错误也更少。这里的 critical errors 是三个 judge 分别计数后的总和，不是不同错误字符串的数量。

后两行则让结论收敛。整体偏好上，139 对 117 是优势，但另有 61 对并列、136 对译文完全相同；回译保留含义的比例甚至略偏向 bare model，OpenRouter 自己把这项读作平局，因为回译看不见术语和语域的改善。

所以，这组数据更支持一个较窄的解释：流水线主要消除了能够明确描述、编写规则并退回修改的错误，而不是让每一句译文都变得更讨人喜欢。术语一致性、占位符完整性和严重语义错误，与“这句话读起来是否更好”是不同的目标。

原文还主动指出，translator 与 verifier 来自同一模型家族。verifier 的通过率在某种程度上测量的是模型是否赞同自己，而不是独立证明译文正确。保留其他模型家族的 judges、继续收集人工发现的缺陷，因而不是流程外的补丁，而是认识这套系统能力边界所必需的证据。

## 自我纠错，也包括承认没修好

这套流程有两条很不一样的退路。

verifier 不可用时，流水线不写入结果，字符串保留英文。没有完成语义检查，就宁可让读者暂时看到源文。

另一种情况是 verifier 正常工作，但翻译稿反复被否决。重试耗尽后，系统现在会按照 verifier 的发现给草稿排序，提交问题最少的 least-wrong 版本，并在 PR 里明确标记。原文没有回避它的含义：最终译文仍可能带着已经发现的错误，由合并 PR 的人看到并处理。

这两条路径放在一起，恰好说明“自我纠错”不是正确性保证。验证能力缺失时，系统停止交付未检查的译文；验证持续给出否定结论时，系统把残余风险和理由显式交给人。它没有假装再重试一次就必然会成功。

人工 merge 因此不是架构图上的装饰。自动化能缩短发现问题的时间，也能把问题描述得更具体，但最后那个人仍需判断：这个带标记的译文能不能接受，还是应该继续保留英文。

对需要长期运行的 Agent 来说，这比“最多重试多少次”更值得设计。失败之后，结果留在哪里，谁能看见，恢复时需要哪些理由，决定了错误是被接住，还是只在日志里绕了几圈。

## 把一次纠错留给以后

读者可以在语言对话框里打开 select-to-report，选中一句有问题的译文，附上说明并提交。报告带着语言、页面和所选文本，进入修复流程。

![OpenRouter 原文反馈截图：高亮一段日文译文后打开发送反馈浮层](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-openrouter-localization-loop-img-05-source-report.png)

接下来的分类很重要。含义错了，先回退英文再修正；术语错了，把接受和拒绝的写法写进 glossary；语气或标点不对，更新该语言的 style notes；只有一个字符串出问题，则用 exact override 固定批准的译法。

这几种处理共同回答了一个问题：人纠正过一次之后，系统在哪里发生了变化？如果变化只存在当前文本里，下次遇到相似语境仍可能重来；如果变化进入术语表、风格说明或固定规则，它才开始影响以后的生成。

日常评审发现、却逃过 verifier 的错误还会进入 defects suite。原文记录，这个套件当时有 22 个案例，包括按钮上的 `Queue`、被理解成道路交通的 `shadow traffic`，以及含义被反转的 HIPAA 设置。以后更换模型、提示词或术语表，只要让这些错误复发，评测就会失败。

这与我之前写过的[《同一批问题，每次改动重问一遍》](https://ntlx.github.io/articles/tessl-verifiers-reask-same-questions)形成了呼应：让规则可以重复执行只是第一步，还要让真实事故回到规则里。测试集不再只是上线前的一次评分表，而是系统从交付过程中保留下来的记忆。

所以，读完再看那张闭环图，我不会先数里面有几个模型。我更关心三件事：代码能判的错误有没有留在代码里；模型审查层有没有通过消融证明自己的价值；人修正过的地方，下一次运行时会不会留下不同。

那个按钮上的 `Queue`，被改正只是开始。只有当“按钮里需要动作”成为以后模型、提示词或术语表改动必须通过的检查，这次纠错才算从一次性补丁，变成系统保留下来的经验。

## 参考资料

- [OpenRouter：How We Built a Self-Correcting Localization System for OpenRouter](https://openrouter.ai/blog/announcements/openrouter-in-8-languages/)（本文原始材料，原文配图亦来自此页）
- [General Translation：React SDKs Overview](https://generaltranslation.com/en-US/docs/react/overview)
- [OpenRouter：Structured Outputs](https://openrouter.ai/docs/guides/features/structured-outputs)
- [Smartling：AI Translation Cost and Pricing](https://www.smartling.com/questions/ai-translation-cost-and-pricing)（原文成本对照的背景资料）
- [Gengo：Translation Pricing & Languages](https://gengo.com/pricing-languages/)（原文成本对照的背景资料）
- [结构化输出，别只问模型支不支持](https://ntlx.github.io/articles/structured-output-contract)
- [同一批问题，每次改动重问一遍](https://ntlx.github.io/articles/tessl-verifiers-reask-same-questions)
