---
$schema: starlight
title: 模型的好用感，怎样进入训练
description: Melvin Johnson 讲述 Gemini 如何把用户反馈、行为评测与设计师的修改轨迹送进后训练。模型的“品味”因此有了工程入口，也留下一个问题：谁的判断会成为默认标准？
date: 2026-12-16
category: ai-models
primarySourceUrls: ["https://www.lennysnewsletter.com/p/google-is-cooking"]
---

“更有品味”是个好听的产品评价，拿来指导训练却不够。团队还得问：究竟是哪种回答更好？少编一点、少改一点，还是知道什么时候该追问？

在 Lenny Rachitsky 对 Gemini 后训练负责人 Melvin Johnson 的访谈里，“taste”和“judgment”并没有被讲成神秘的模型属性。Johnson 讲的是一串具体动作：收集使用中的抱怨，把它们归进评测维度；让设计师反复修改模型产物，再把最终结果和修订过程用于训练。模型的好用感，是这样一点点进入后训练的。

![文章核心信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-google-is-cooking-img-00-infographic-core-summary.webp)

## 一条抱怨怎样变成训练信号

Johnson 举了 Argon 的幻觉问题。模型希望显得有帮助，有时会在证据不足时继续补充；在内部测试中看起来没那么明显，到了真实使用场景，用户就会撞上它。另一类问题出现在编程任务里：收到一个目标后，模型可能把任务理解得太宽，顺手改了用户没要求的东西；也可能过于拘谨，遇到一个小选择就停下来追问。

这两类例子都很难用“更聪明”概括。它们要求模型判断任务边界：什么是完成请求所必需的动作，什么是擅自扩大范围；什么时候补充信息有帮助，什么时候应当承认自己不知道。

Johnson 说，他会看批评者对模型的完整评测视频，也会在 X 上收集用户反馈。团队用 agent 汇总回复，再拿用户集中提到的问题和内部 eval 对照。如果某个反复出现的痛点没有进入高优先级评测，团队可能会把它往前提。反馈由此经过了筛选、命名和排序，才有机会影响下一轮模型。

![Lenny 播客视频封面：嘉宾 Melvin Johnson（Gemini 后训练负责人）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-google-is-cooking-img-01-ref-podcast-thumbnail.jpg)

我觉得关键就在这个转换过程。单独一句“它不好用”很难指导训练；但如果多个用户指出模型会替他们扩大代码改动，团队就可以把“范围是否合适”从模糊印象拆成可评估的问题。评测的价值不只在给模型打分，也在迫使团队说明自己愿意把哪些问题当成质量问题。

这与我此前写过的[Gemini 后训练评分器工程](https://ntlx.github.io/articles/gemini-post-training-graders)可以接起来：那篇关注 reward 和 grader 怎样衡量任务结果；这次访谈补上了另一个环节——评分器里的目标从哪些真实不满和判断中长出来。

## 设计师留下的过程，比一张范例图更有用

设计是更能看清这套方法的场景。Johnson 说，团队让内部设计师使用能力最强的模型，给足 token，让他们自己选题、持续提示和修改，直到做出满意的网页、演示稿或图表。

这项练习会留下两种材料。第一种是终稿：模型最后应该能做到什么。第二种是修改轨迹：最初的版本哪里显得单调、哪里用错了视觉层次，设计师又是怎样一步步把它改好。团队可以从成品里挑出高质量样本，也可以把具体的优点与缺陷转成训练例子或奖励标准。

![设计师把模型初稿逐步修订成满意成品的概念示意](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-google-is-cooking-img-02-infographic-design-iteration.webp)

这比只收一批“好设计图片”多了过程信息。模型第一次给出的结果，暴露了它默认会走向什么；设计师的改动，则告诉团队差距具体在哪里。比如它可能反复落在相似的色彩和版式上，也可能把页面做得整齐，却没有抓住内容的重点。训练者便有机会分别处理“结果不合格”和“生成路径总朝一个方向收敛”。

Johnson 也没有说创造力已经解决。他承认，模型怎样在常规输出和新颖尝试之间切换，仍是开放问题。这个保留很重要：如果训练集主要依赖一组专家挑选的终稿，模型可能会把某一类风格复制得更加稳定。设计师参与的价值，取决于团队是否持续更新样本、保留不同判断，并检查模型有没有学会适配任务，而不只是学会模仿某种外观。

## 评测表也在替团队做选择

访谈里还有一个值得留意的取舍：Neon 的目标不只是把速度和能力推高，团队也在意它怎样完成工作。Johnson 说，他们愿意在某些情况下放弃一点能力，换取更好的行为和使用感。对用户来说，这可能意味着模型少编一个貌似有用的答案、少做一项未经请求的修改，或少打断一次任务。

但“更好行为”依旧要由人来定义。哪些反馈算作普遍问题，哪些设计值得进训练集，哪些错误应当优先修复，都是团队的选择。评测数字可以让这些选择更明确、更方便复测，却不会自动让它们变得中立。社交媒体上声音最大的群体，也未必代表所有用户；专家判断更细致，也仍可能集中在专家熟悉的审美和工作方式上。

![用户反馈被归类、对照内部评测并调整优先级的示意图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-16-google-is-cooking-img-03-flowchart-feedback-priority.webp)

所以我不太会把这段访谈读成“模型终于学会了品味”。更实际的变化是，团队开始把品味拆成可以讨论和修正的行为：是否诚实，是否守住任务范围，是否能根据具体目标调整表达。每拆出一项，就多了一种能被观察的质量；同时也多了一次决定“什么值得优化”的机会。

对做 AI 产品和模型的人，这提示了一种具体的工作方式：评测集里不只放成功答案，也要留下用户指出的失败、专家如何修正，以及这些判断的适用条件。模型版本变快以后，团队可以更快看到新结果；真正决定方向的，仍是每一轮里被认真听见、被写进标准的那些声音。

## 参考资料

- [Lenny Rachitsky 访谈：Google is cooking: Inside DeepMind’s non-stop push to win the frontier](https://www.lennysnewsletter.com/p/google-is-cooking)（本文原始来源；播客节目页面与参考资料）
- [Google：Introducing Gemini 4 Neon](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/)（官方产品定位与发布信息）
- 站内延伸：[通过测试不算数：Gemini 4 后训练里的评分器工程](https://ntlx.github.io/articles/gemini-post-training-graders)
