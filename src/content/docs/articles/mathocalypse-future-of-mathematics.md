---
$schema: starlight
title: 数学家的新简历，可能是一场口头答辩
description: MIT 一场数学论坛把问题推到了评价制度上：当证明可以批量生产，数学家要靠什么证明自己真的理解？口试值得成为新证据，但不能替代书面结果与独立检查。
date: 2026-12-11
category: ai-industry
primarySourceUrls: ["https://news.mit.edu/2026/following-mathocalypse-mathematicians-consider-future-1120"]
---

MIT 这场数学论坛里，最有未来感的一幕，可能不是谁宣布 AI 又解开了什么，而是 Bryna Kra 说的一句话：“The interview is becoming more important.”

她解释，以后仅凭一个人写过的、发表过的想法，已经不足以判断他是否理解；招聘、录用和晋升时，还得让他当面把想法讲清楚，接受追问。

这句话比 “mathocalypse” 更具体。它说的是，数学家的信用凭证正在从一份静态文本，转向一个能够被追问的人。

![证明生产与证据验收脱节，数学信用需要书面结果、独立检查和口头追问三层证据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-mathocalypse-future-of-mathematics-00-infographic-core-summary.webp)

![MIT“AI and Society: The Future of Math”面板现场，主持人 Kevin Hartnett 与 Michael Hopkins、Bryna Kra、Tristan Buckmaster、Jacopo Borga。Photo: Hanley Valentin / MIT News，CC BY-NC-ND 3.0。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-mathocalypse-future-of-mathematics-01-mit-panel.webp)

## 证明变多，验收没有同步变多

MIT News 报道这场面板时，写的是 OpenAI 在一个月后放出 722 篇数学手稿。到了 2026 年 12 月 11 日，OpenAI 的数学仓库已经有 736 篇手稿、376 个成果家族，约 42% 的顶层结果有了形式化验证。

数字变化本身不算新闻。更值得注意的是仓库的修订记录：2026 年 10 月 7 日，OpenAI 因为一处符号错误撤回了 3 篇手稿，同时修订了 14 篇，另有 13 篇更新引用。仓库自己也很坦诚，说部分未形式化的结果可能有问题，这些材料更像原始研究数据，而不是打磨好的学术论文。

这不是在证明 AI 数学失败。它只是把两件事摆得更清楚：生产证明的速度，和验收证明的速度，已经不是同一条曲线。我在[《一万名 Agent 之后，我更关心验证能不能跟上》](https://ntlx.github.io/articles/agent-swarms-assurance-gap)里讨论过前者，这里更关心后者由谁承担。

MIT 发稿当天，Tristan Buckmaster 与 Levent Alpöge 发布了他们声称的无外力版本 Navier–Stokes 证明。仓库现在同时放着 79 页论文和 Lean 形式化包，也明确写着：证书尚未包含在仓库里，修补后的形式化包在仓库组装时还没有重新编译。

“证明出现了”和“证据交接完成了”，仍然是两个状态。

## 论文还不够，人得当场讲清楚

Jacopo Borga 在面板上说，过去约九成的数学评价是通过期刊完成的。他很坦白：“我不确定这是否还应该是我们的做法。我们需要找到新的标准，让它继续演化。”

Kra 的面试说法，给了这个空缺一个很具体的候选答案：看一个人能不能在别人追问时，把想法讲明白。

我赞成一半。赞成的是责任不能外包。数学论文从来不只是信息的载体，它也是作者向共同体承担正确性、引用和论证责任的一种形式。模型可以生成文本，但论文署名的人仍然要回答：为什么这是真命题，为什么这些前提不可少，哪一步最脆弱，你怎样知道它不是看起来漂亮？

但我不赞成把“会讲”直接当成新的免检标签。一场好演讲可能是清晰的，也可能是熟练的；可能来自理解，也可能来自排练。解释一旦进入招聘和晋升，也可能被当成表演。

所以口头答辩应该是新增的一层证据，不是替换原有证据。它最适合回答“这个人是否真的掌握了这套想法”，不适合单独回答“这个结果是否正确”。

## 视频期刊为什么不取消论文

面板提到的 Mathematical Discourse，把这个分工做得比许多讨论更诚实。

它是一个同行评议的视频期刊，接收数学研究演讲，目标是让传播成为研究过程的一部分。但它的官方说明同时写了两句关键的话：演讲天然不会呈现所有技术细节，因此不替代印刷期刊对正确性的审查；演讲中的主要结果，必须另有书面形式。

我喜欢这个安排。它没有假设“讲得好”可以覆盖“证得对”，而是让两种媒介各自做擅长的事：文字保存完整的论证与前提，演讲展示问题为什么值得问、关键想法怎样被想到、哪里值得停下来。

![书面结果保存完整论证、前提与引用；口头解释讲清来路、关键选择与边界，两者互相补足](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-mathocalypse-future-of-mathematics-02-comparison-written-spoken.webp)

Leiden Declaration 提供了另一侧的底线。这份 2026 年 6 月 2 日发布的声明由 Bryna Kra 参与起草，主张工具使用要披露、引用要主动核查、正确性责任继续属于人类作者，新闻稿和博客不能替代同行审查。

把两份材料放在一起，我会用三层证据来判断一份 AI 时代的数学成果：书面结果必须完整，独立检查必须有人能做，口头解释必须经得起追问。三层不必由同一个机构完成，但缺一层，信用就少一块。

这也接上了我之前在[《证明之外，数学还要交付什么》](https://ntlx.github.io/articles/motivated-explanation-mathematics)里讨论的问题。那篇更关心解释本身怎样写；这次我更关心，解释进入制度以后，怎样避免变成另一个印象分。

## 口试也会变成新的排行榜

反对意见也很容易想到：如果面试变得更重要，数学系会不会从崇拜论文数量，改成崇拜舞台表现？

这个风险不抽象。表达速度、语言优势、镜头前的从容、学派的修辞习惯，都会影响“讲清楚”的判断。一个需要长时间沉默推敲的人，可能比一个迅速给出漂亮说明的人更理解数学；一个用非母语写作的人，也可能在书面上严谨，在口头交锋中吃亏。

所以我不希望看到一套新的“理解分数”。那只会把旧指标换成更难争议的指标。

更可行的做法，是让口头答辩留下可检查的痕迹：问题不即兴炫技，评议不依赖一个人的印象，允许书面补充，允许重新解释，也允许评审承认“这个问题问不到点上”。面试不应该要求一个人永远镇定；它应该允许一个人在陌生问题前说“这里我需要查”，然后真的查出来。

![口试留下可检查证据的流程：现场提问、当面回答、继续追问、书面补充、重新检查；口试不是免检标签](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-mathocalypse-future-of-mathematics-03-flowchart-oral-defense.webp)

数学理解本来就不总是流畅的。把停顿、修订和查资料从评价里删掉，得到的是另一种表面的顺滑。

## 学生不需要先统一站队

Michael Hopkins 在面板上讲了他的两组学生：一组是 “AI vegans”，拒绝使用 AI；另一组里有人像是 “horse whisperer of AI”，数学直觉很好，却不擅长执行，写提示词能让模型给出有意思的洞见。

这两种形象很容易被写成未来和过去的对立。我更愿意把它们看成两种不同的学习路径。有人通过亲手推导建立判断，有人通过指挥机器逼近问题，重要的是最后能不能区分一条值得追的路线和一条只是看起来有希望的路线。

![亲手推导与指挥机器是两条学习路径，都通向“为什么相信、哪里可能不成立”的判断](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-mathocalypse-future-of-mathematics-04-comparison-learning-paths.webp)

Borga 说，数学可能是最慢的科学；学生被各种矛盾信息轰炸，需要空间去学。这句话值得保留。AI 让“拿到一个答案”变快，却没有让品味、失败感和判断力自动变快。

![MIT 数学论坛现场坐满了听众。Photo: Hanley Valentin / MIT News，CC BY-NC-ND 3.0。](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-mathocalypse-future-of-mathematics-05-mit-audience.webp)

如果让我给未来的数学训练加一项要求，不会是“必须用 AI”或“禁止 AI”，而是：无论你用了什么，最后都要能解释自己为什么相信这个结果，也要能指出它在哪里可能不成立。会提问、会执行、会解释，才是那个 “new kind of mathematician” 更完整的样子。

## 城堡倒下之后，门槛还在

Borga 用“城堡正在倒塌，面前有开放空地”来描述这个时刻。我同意这个意象，但不想把“空地”写成没有规则的地方。

证明变便宜以后，数学家不会消失。消失的是一种旧职位想象：只要不断生产定理，就自然拥有信用、学生和解释权。新的工作可能更像策展人、翻译者和守门人。他们要决定哪些结果值得保存，怎样让它们进入共同知识，哪些声称还不能被接受。

这些工作不轻松，也不该是证明生产剩下的边角料。它们决定一份机器输出最终能不能成为人类可以继续使用的数学。

但守门人的权力也需要被守。解释不能被少数机构垄断，检查不能被口试垄断，正确性更不能被表达魅力替代。数学的下一项制度任务，可能不是找到一种完美的“人类理解分数”，而是在证明、检查和解释之间，保留一条任何人都能追溯的责任链。

城堡倒下以后，先把门槛重新造好。

## 参考资料

- [Following the “mathocalypse,” mathematicians consider the future — MIT News](https://news.mit.edu/2026/following-mathocalypse-mathematicians-consider-future-1120)
- [AI and Society: The Future of Math — MIT SHASS 视频](https://www.youtube.com/watch?v=Iqva7fBrpzo)
- [Sharing AI progress in mathematics — OpenAI](https://openai.com/index/sharing-ai-progress-in-mathematics/)
- [On the Navier–Stokes Millennium Prize Problem — OpenAI](https://openai.com/index/navier-stokes-solution/)
- [Finite Time Blowup for Navier–Stokes — OpenAI 论文](https://cdn.openai.com/pdf/32d9f210-8b73-45e0-91bc-82a30aef8a9a/navier-stokes.pdf)
- [OpenAI 数学手稿仓库](https://github.com/openai/math)；[修订记录](https://github.com/openai/math/blob/main/history.md)
- [Existence and Smoothness of the Navier–Stokes Equation — Clay 官方问题陈述](https://www.claymath.org/wp-content/uploads/2022/06/navierstokes.pdf)
- [Buckmaster–Alpöge：Finite-time blow-up for the Navier–Stokes equations](https://github.com/tristanbuckmaster/navier-stokes)
- [Did OpenAI solve the wrong Navier-Stokes problem? — Scientific American](https://www.scientificamerican.com/article/did-openai-solve-the-wrong-navier-stokes-problem/)
- [AI just solved the “real” Navier-Stokes problem — Scientific American](https://www.scientificamerican.com/article/ai-just-solved-the-real-navier-stokes-problem/)
- [Leiden Declaration on Artificial Intelligence and Mathematics](https://leidendeclaration.ai/)
- [Mathematical Discourse — About](https://www.mathematicaldiscourse.org/about)
- [Why we still need humans in math — Scientific American](https://www.scientificamerican.com/article/why-we-still-need-humans-in-math/)
