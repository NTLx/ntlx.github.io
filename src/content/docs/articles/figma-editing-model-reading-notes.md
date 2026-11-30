---
$schema: starlight
title: 给图片加个标签，为什么值得 Figma 专门训练模型？
description: Figma 用一个地点标签演示了设计编辑。放对位置只是开始，组件归属、修改范围和设计师要花多久复查，都决定这次帮忙到底省不省事。
date: 2026-11-30
category: ai-models
primarySourceUrls: ["https://www.figma.com/blog/training-a-figma-fluent-editing-model/"]
---

Figma 的工程文章拿一张室内照片做演示。图里有一把橘色扶手椅，右上角有一个箭头。交给 Agent 的要求很短，把地点标签组件放到照片左上角。看结果的时候，我的视线倒是先去了右上角。箭头还在，底部的标题也没动。最后才看见新增的白色标签。

这几眼让我想到一次小改动里容易漏算的时间。标签放好了，设计师还得点开图层，确认它连的是库里的组件，再看看周围有没有被挤乱。**如果每次都得把整张画板重看一遍，Agent 再快，也可能省不下多少时间。** 我读这篇文章时最在意的是，Figma 能不能把这次复查也留在卡片里。

![一次局部编辑的验收示意，检查目标位置、组件归属和周边元素](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-figma-editing-model-reading-notes-00-infographic-core-summary.jpg)

## 截图里只有一个白标签

单凭前后的截图，可以判断标签摆在左上角，字能读清，照片、标题和右上角的箭头都还在。至于标签是不是组件库里的实例，要查画布上的图层。自己画一个白底圆角矩形，再打上 Location，也可以做出几乎相同的截图。等团队换标签的字号或颜色，那个临摹出来的图层就可能留在旧样式里。

![Figma 原图，左为编辑前，右图左上新增地点标签](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-figma-editing-model-reading-notes-01-comparison-location-tag.jpg)

这让我想起站内之前写过的 Vercel 产品设计案例。一个颜色值可以画出今天的卡片背景，带语义的 token 则明确告诉接手的人，这个颜色用在卡片背景上。Figma 里的组件身份也能传递用处。眼睛看见的是这一版长什么样，团队还要知道下一次改版时该去哪里改。 [站内延伸阅读](https://ntlx.github.io/articles/vercel-agent-product-design)

保留原有设计也有分寸。假设同一张卡片还有一个更窄的版本，标签一加进去就挡住了主体。允许 Agent 调整卡片内部的留白，可能比生硬地把标签钉到同一个坐标更合适。范围应该跟任务走。卡片里需要连带调整的地方可以一起验收，牵涉其他画板或共享组件的改动，就值得先亮出来给人看。

## 把失败说清楚，才有东西可教

Figma 给出的坏例子都很具体。服装卡片上的收藏图标压住了品牌字样，配送说明的折叠箭头被裁掉一截，酒店卡片里地址和说明标题挤在一起。就算图层结构合法、请求的元素也加上了，渲染出来仍然会出错。反过来，外观没出问题的那张卡片，也可能用错组件。Figma 分开评估设计结构和视觉结果，再由专业设计师校准评审、复核结果。

![Figma 原图，从上到下可见图标遮挡字样、箭头裁切和文字重叠](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-figma-editing-model-reading-notes-02-comparison-design-errors.png)

这套做法也用在早期训练里。Figma 把起始设计、合成的编辑要求和合格的改动配成监督微调样本，使用原生文件格式表示设计。更大的教师模型先尝试编辑，规则校验器和视觉模型再检查结果，候选改动可以根据反馈返修。到了文章介绍的后续阶段，Figma 开始把强化学习纳入训练，继续扩充任务样例、改进奖励，并让专家把评分标准写得更贴近设计工作。

![Figma 原图，早期监督微调的样本生成和评审校准流程](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-figma-editing-model-reading-notes-03-flowchart-early-sft.png)

读到这里，我更在意的是评审能给出多具体的失败理由。“画面有点怪”很难用来改下一版。“用错组件”“标签挡住标题”“顺手改了另一个状态”就各有查法。训练时能分辨故障，使用时也能让设计师知道应该点开哪几个图层。

## 跑分之外，还有一次验收

原文的图表脚注写明，Figma 用了 445 个真实设计编辑样例。自家受测版本得了 77.8%，GPT 6.1 Sol 是 76.9%。现成模型采用默认推理强度，打分由经过人工验证的自动评审器完成。这组结果说明，在这套编辑题上，专用模型可以跟通用强模型竞争。要判断换一批任务后会怎样，还得看分项表现和逐题结果。

![Figma 原图，内部设计编辑评测分数和评审方法说明](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-11-30-figma-editing-model-reading-notes-04-infographic-edit-eval.png)

实际用起来，还得把画布上下文、组件库和操作工具算进去。Figma 把擅长精准编辑的自研模型用于这类任务，也把图像生成、矢量和全新设计探索交给第三方模型。Figma 报告新版 Agent 的用户撤销操作少了 60%，同时把收益归因于模型、工具和运行框架的共同改进。跑分和撤销次数各回答了一部分问题。对手头的设计工作，我还想知道接受一次改动之前，设计师要花多久确认它没给后面留麻烦。

Figma 的一个[修复设计库演示](https://www.figma.com/blog/workflow-lab-staying-in-the-flow-with-the-figma-agent/)展示了一种我愿意交活的做法。能够明确匹配的旧组件和变量，Agent 直接修。遇到两个都说得通的替代组件，它在画板上留一条说明，把选择交回设计师。库的指南则可以提前写下容易混淆的用法，供 Agent 工作时查阅。

如果要给团队试一轮，我会拿真实文件里反复出现的修改来试，例如统一一组间距、把旧按钮换成新版。完成后请设计师照常验收，记下用了多久，有没有误改选区外的东西，以及换版时能不能继续从库里更新。回到那张照片，如果我只需点开左上角的标签，就能确认接的是团队的组件，转头继续处理下一张画板，那才是这次小改动替我省下的时间。

## 参考资料

- [Figma 工程原文 How we’re training a Figma-fluent editing model](https://www.figma.com/blog/training-a-figma-fluent-editing-model/)。文中编辑前后对照、训练流程、失败样例和评测图均来自原文。
- [Figma Agent 发布说明](https://www.figma.com/blog/the-figma-agent-is-here/)
- [Figma Agent 正式上线与设计团队案例](https://www.figma.com/blog/3-ways-product-designers-use-the-figma-agent/)
- [Figma 编辑工作流的设计库修复演示](https://www.figma.com/blog/workflow-lab-staying-in-the-flow-with-the-figma-agent/)
- [Figma 帮助中心的设计库指南说明](https://help.figma.com/hc/en-us/articles/43509372175511)
- [Figma 对模型训练和客户内容设置的说明](https://www.figma.com/ai/our-approach/#model-training)
