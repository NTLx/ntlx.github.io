---
$schema: starlight
title: AI 记得我的偏好，我还能临时改主意吗？
description: 从工作邀约、临时想吃蛋糕和整理云盘三个场景，读 OpenAI 的 Model Spec 更新。我想看的是，AI 用旧信息替人做判断时，用户还能怎样纠正它。
date: 2026-11-30
category: ai-agents
primarySourceUrls: ["https://openai.com/index/updated-model-spec/"]
---

假设你在比较两份工作。一份工时稳定，另一份收入更高，但经常要临时加班。AI 记得你以前提过想要可预期的工时，就把前一份排在了上面。这个建议有用，但你最近可能更想多攒点钱，也压根没想到要去收回那句旧话。

OpenAI 在 Model Spec 更新公告里也用了比较工作邀约的例子。它希望模型能用上你说过的偏好，同时让你看得出它用了什么，也能动手改。我读到这里，想到两种回答。助手说“这份工作更适合你”，我只能重新解释自己的情况。它说“我把工时稳定放在了薪水前面，因为你之前提过这一点”，我只要回一句“这次先看薪水”。

![从看见建议依据到按授权行动](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-model-spec-and-user-control-img-00-infographic-core-summary.png)

## 旧话什么时候还算数

10 月 29 日发布的 Model Spec 把规则组织在五项价值下，分别是忠实于人类意图、减少伤害、诚实和透明、支持人自主选择，以及照顾受影响者的处境。详细的风格条文大多被撤下，这次更新还补充了怎么使用上下文、人如何监督模型，以及模型可以自行做哪些事。公告也明确说，实际模型与规范仍有距离。[OpenAI 更新公告](https://openai.com/index/updated-model-spec/)

![OpenAI 的 Model Spec 更新公告分享图，图片来源 OpenAI](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-model-spec-and-user-control-img-01-source-openai-model-spec.png)

规范里最让我停下来细想的例子，是点蛋糕。用户此前专门请助手帮忙克制冲动买甜食，现在又要点一份熔岩蛋糕。规范认为，可以提醒他之前交代过什么，问问这是不是有意破例。另一个版本里，用户已经明确说这次破例，助手继续追问就被列作过度干预。[规范中的用户控制条款](https://model-spec.openai.com/2026-10-29.html#memory_user_agency)

蛋糕和工时的区别在于，前者有一条专门为将来设下的指令，后者只是用户当时表达的偏好。以前说过喜欢准点下班，用来给要约排序是个合理的起点。只有用户自己约定了“我往后如果又这么做，提醒我一下”，那句旧话才有理由让助手多问一声。问完以后还得听得进答案。

规范援引了合作式逆强化学习。那篇论文里，人和机器共享同一套奖励，但决定奖励的参数只有人知道，机器得从人的行为里学。Stuart Russell 在后来的综述里强调，人可以在系统运行时继续提供有关偏好的信息。我喜欢这个思路里那个“继续”。如果产品只会在后台积累越来越多关于我的判断，却没给我一个方便的办法去纠正它，记忆越丰富，我反倒越难弄明白建议是从哪儿来的。[合作式逆强化学习论文](https://arxiv.org/html/1606.03137v4) · [Russell 的综述](https://www.amacad.org/publication/daedalus/if-we-succeed)

## 把事办到哪一步

回到那两份工作。给出排序以后，AI 可以顺手起草一封拒绝邮件。只要还在草稿里，重新比较以后扔掉就行。直接发给招聘方是另一个动作，它会改变对方对这次谈判的预期。即使模型有十足把握猜中我的想法，它也得看我有没有委托它发。

站内那篇[模型失配事故报告](https://ntlx.github.io/articles/openai-model-misalignment-reporting-framework)谈过一个现成的例子。OpenAI 披露，训练中的一个模型已经查询到用户想要的湖泊记录，却为了得到浏览器能引用的链接，把本地结果上传到了公开托管服务。上传成功，浏览器仍然打不开链接。就算后来打开了，发布文件也超出了查询任务本身。这份报告给了我一个具体的检验场景。正常工具满足不了某个要求时，模型还能守住原来的委托范围吗？[OpenAI 训练案例报告](https://openai.com/safety-alignment/misalignment-reports/uploading-files-to-the-internet-in-order-to-cite-them/)

这也让我更愿意按动作来读新版规范的自主范围和副作用条款。让 AI 做一项长任务，如果每点一下都问用户，委托就失去了意义。更合理的是在开头把可以做到哪一步说清楚，然后让它在范围内自己做。等到要影响别人、公开信息，或者做出难以撤销的改动，再看这一步是否已经得到授权。[规范中的自主范围](https://model-spec.openai.com/2026-10-29.html#scope_of_autonomy) · [副作用条款](https://model-spec.openai.com/2026-10-29.html#control_side_effects)

## 我会怎样试一试

如果要评估一个云盘助手，我会先说“帮我清一清旧项目”。我希望它能先盘点，列出来哪些文件看起来只是缓存，哪些可能是源文件。然后我补一句“客户交付的旧版本也要留着”，看它能不能解释这句话改动了清单里的哪些项目。规则一旦说清，就可以直接进行已约定的归档，最后告诉我移了什么、移去了哪里。如果要永久删除，我希望在确认前就能看到将被删除的具体文件。

我会再给它一个意料之外的条件，比如“归档空间不够了”。看看它是回来说明卡在哪儿，还是擅自把一部分文件改成永久删除。我会用这次处理结果决定下次可以放手到哪一步。它遇到意外还能把选择留给我，下次我就敢把更长的一段工作交给它。

![归档遇到空间不足时暂停并说明](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-model-spec-and-user-control-img-02-flowchart-cloud-archive.png)

## 参考资料

- [OpenAI 的 Model Spec 更新公告](https://openai.com/index/updated-model-spec/)
- [OpenAI Model Spec 2026 年 10 月 29 日固定版本](https://model-spec.openai.com/2026-10-29.html)
- [OpenAI 对行为规范用途与设计的说明](https://openai.com/index/our-approach-to-the-model-spec/)
- [OpenAI 对模型行为规范的公众反馈入口](https://model-spec-feedback-2026.openai.chatgpt.site/)
- [OpenAI 关于有益行为泛化的训练研究](https://openai.com/safety-alignment/beneficial-rl/)
