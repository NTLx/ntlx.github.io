---
$schema: starlight
title: 一颗 2010 年就被拍下的矮行星候选体，为什么现在才被找到
description: Claude 用不到五小时在公开望远镜档案里找到一颗矮行星候选体，而它十多年前就被拍下。搜索成本降下来后，发现能否成立仍取决于独立验证。
date: 2026-12-30
category: ai-agents
tags: ["AI Agents", "Scientific Discovery", "Open Data", "Agent Evaluation"]
primarySourceUrls: ["https://www.anthropic.com/research/new-dwarf-planet-hidden-in-public-data"]
---

2014 年 12 月 3 日，Pan-STARRS1 望远镜在约 50 分钟里对同一块天区留下了三张曝光。把图像叠起来看，十字标记处有一个暗点缓慢移动，旁边一颗亮星始终不动。十多年后，这个暗点被重新找出来，成为一颗直径估计 700 到 900 公里的矮行星候选体。

它并没有靠新的望远镜观测才被发现。2026 年 12 月 8 日，Anthropic 发表了一篇由 Nolan Koblischke 撰写的文章。Koblischke 是多伦多大学的天体物理学博士生，平时研究星系，此前没有找过矮行星。11 月初 Claude Fable 5.2 发布后，他像往常一样把几个有挑战性的天体物理问题交给模型，其中一个要求在公开数据集中寻找尚未被观测到的 Planet 9，并在 prompt 里补了一句：沿途至少可以找出一个亮于 4.5 等的矮行星候选体。原文把 11 月 16 日称为发出 prompt 后的第七天，据此推算，这次尝试开始于 11 月 9 日。

结果原文写得很简洁：不到五小时，Claude 找到了一颗特别亮的新矮行星候选体。它不是 Planet 9；按估计尺寸，它在已知矮行星和候选中大约排在第 20 位。同一天，Koblischke 看到 MIT 团队贴到 arXiv 的论文：对方用 8 年的 TESS 图像找到了 11 个新的海王星外天体，其中名为 TESS TNO-2 的那一颗，正是他的候选体。

只读标题和开头的数字，很容易把它记成一句“AI 几小时发现新天体”。但读完原文和几篇相关论文后，我停下来想的是另一个问题：**这颗天体并不新。** 2010 到 2014 年的 Pan-STARRS 图像里早就有它的位置，2019 年 12 月的 TESS 视场也拍到了它，2019 年 12 月 3 日的 Subaru 望远镜图像里它甚至清晰可见。它早就躺在公开档案里，为什么直到现在才被找到？

![文章核心信息图：旧像素里的新候选，AI 降低深搜成本；独立复现与验证决定发现能否成立](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-dwarf-planet-public-data-img-00-infographic-core-summary.png)

## 它一直在旧照片里

原文放了[一张并排对比图](https://www.anthropic.com/research/new-dwarf-planet-hidden-in-public-data)：左边是 2010 到 2014 年 Pan-STARRS 图像的叠加，十字标记处空无一物；右边是 2019 年 12 月 3 日的 Subaru 图像，同一位置有一个明显的光点。图注说明了左边这张空图的作用：排除右边那个光点只是背景恒星的可能。

![原文对比图：左侧 2010–2014 年 Pan-STARRS 叠加在十字标记处为空，右侧 2019 年 12 月 3 日 Subaru 图像在预测位置出现光点](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-dwarf-planet-public-data-img-01-comparison-subaru-panstarrs.png)

另一张 2014 年 12 月 3 日的动态图由三张 Pan-STARRS1 曝光合成，记录了同一块天区约 50 分钟内的变化。十字标记处的暗点在三帧之间移动，右边一颗亮星却纹丝不动；这种相对位移，是判断它属于太阳系内移动天体的直接线索。配套的视频把时间跨度拉到 2010 至 2019 年：候选体沿着一条来回摆动的轨迹穿过银河亮带，轨迹旁依次标出 2010 年 11 月 17 日、2013 年 1 月 18 日、2014 年 12 月 3 日的 Pan-STARRS1 局部图，以及 2019 年 12 月 3 日的 Subaru 局部图。前三个切片里，它只是一个需要靠十字线才认得出的暗弱光点，最后一个切片里则亮得多。

![原文动态图：2014 年 12 月 3 日三张 Pan-STARRS1 曝光中候选体移动、亮星不动，并附轨道示意与尺寸对比](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-dwarf-planet-public-data-img-02-infographic-motion-orbit-size.gif)

后半段发现过程由多种档案拼起来：它最早在 2019 年 12 月的 TESS 视场中被识别，随后在 2022、2023 年的 TESS 图像和地面的 Zwicky Transient Facility（ZTF）巡天中再次被找到；四年间它在天空移动了大约 7 倍月亮视直径的距离，之后 Claude 又在 2010 至 2014 年 Pan-STARRS 图像的预测位置找到了它。这些数据来自 MAST、NASA/IPAC 的红外科学档案，以及加拿大天文数据中心托管的 Subaru、Isaac Newton Telescope 等档案。按原文的说法，天文学家通过这类档案公开了 PB 级的数据，包括这次发现所用的 TESS 图像；Pan-STARRS 的第二次数据发布也公开了超过 1.6 PB 的数据，并首次把单次曝光图像开放给外部使用。

也就是说，这次发现不需要新的望远镜时间。它用的是十多年前就拍好的像素，缺的是有人把搜索做到足够深的程度。

## 为什么是银河亮带

绕着太阳转的、尺寸可观的新天体本来就稀少。过去三十年，天文学家确认了 6,000 多颗系外行星，它们全都绕着别的恒星转；而在我们自己的太阳系里，1846 年发现海王星之后，过了 84 年才找到冥王星，2005 年又宣布发现与冥王星大小相近的 Eris，次年国际天文学联合会设立了“矮行星”这个分类。官方承认的矮行星目前只有 Ceres、Pluto、Eris、Haumea、Makemake 五颗，另有四颗被广泛接受但没有正式承认；除此之外，直径超过 600 公里的强候选体大约只有 20 个。

发现速度也在放缓。按原文的统计，2000 年代至少发现了 18 颗非常亮的海王星外天体，2010 年代是 8 颗，2020 到 2025 年间只有 1 颗。原因之一藏在天空本身：这类天体在画面里表现为缓慢移动的光点，而银河亮带恒星密集，暗弱光点很容易被淹没；过去的大规模巡天通常避开这条带，集中在更空旷的天区。早在 2015 年，Brown 等人分析 Catalina Sky Survey 与 Siding Spring Survey 的数据时就估算过，在未巡天的银道面区域，亮于 19 等（V≈19）的海王星外天体还剩至少一颗的概率约为 32%。2026 年 Holman 等人又根据 Rubin 巡天对已知天体的回收情况外推：银河亮带之外大约还有 3 颗这么亮的天体没被发现，而亮带内可能更多。

Pan-STARRS 在 2010 至 2014 年就拍下了它所在的天区；同一类搜索里，Rice 和 Laughlin 在 2020 年也处理过包含它的 TESS 图像，如果他们当年多试一些路径，或许就能发现这颗天体。Claude 的做法正好补上这一段：它把搜索区域定在银河亮带北部，因为那是仍可能藏有矮行星、此前最少被搜索的区域之一；对每块天区，它尝试最多 25,000 条可能的移动路径。

这里的方法并不新。shift-and-stack（位移叠加）是天文学界已有的技术：把多张图像按候选天体的运动速度和方向对齐后再叠加，让暗弱信号累积起来；恒星不动，可以先减掉。Claude 做的是自己写出这套软件，然后把搜索预算推到过去的常规规模之外。原文说，最费力的部分不是叠加本身，而是去掉星光；任何残留的星光一旦在叠加时偶然对齐，就会伪装成一个移动天体。Claude 在这上面花的精力比方法中其他任何一步都多，它把假天体植入真实图像，测试了好几种去星光方案。即便如此，尝试这么多路径仍然必然产生看起来很有说服力的巧合，原文用了“convincing flukes”这个说法。一次命中说明不了什么。

## 一枚亮点怎样变成候选体

真正的验证从重复观测开始。一个真实天体必须在不同时间、按引力预期的位置反复出现；Koblischke 的候选体在 TESS 的 2019、2022、2023 年图像里都被找到，又在 ZTF 和 Pan-STARRS 的旧图里对上了位置。接着他联系了 Matt Holman 和 Mario Jurić——两人刚发现另一颗矮行星候选体 2026 ED138。Mario 建议去查 Claude 没用过的档案；在 2019 年 12 月 3 日的日本 Subaru 望远镜图像里，天体恰好落在预测位置。原文把这张图称为当时最强的证据，因为 Claude 和 Koblischke 都没有用这张图计算轨道，它相当于一次真正独立的“未见样本”检验；Subaru 的定位精度也远高于 TESS。

随后，他把测量结果提交给国际天文学联合会的 Minor Planet Center。另一边，MIT 团队用 8 年 TESS 图像做盲搜，发现 11 个新的海王星外天体，TESS TNO-2 就是同一颗；他们的搜索范围比 Koblischke 广得多，而 Koblischke 的起点又是 MIT 团队更早的那篇 TESS 论文。两支队伍各自不知道对方的搜索，最后落在同一个暗点上。MIT 也在工作中用了 AI（多个 Claude 模型和 Codex 辅助分析代码与作图），但没有让 AI 主导搜索。

两支队伍接上头以后，数据互补的价值显了出来：Koblischke 手上有 5 个 Subaru 和 Isaac Newton Telescope 的观测，是 MIT 团队没有的。把双方测量合并后，轨道拟合的精度约为 MIT 原拟合的 4 倍。原文说，到这时 MIT 团队邀请他以共同作者身份加入论文。跨年份复现、未参与定轨的独立影像、另一支队伍的平行盲搜、专家建议、数据合并与提交，这一串动作才是候选体从“一个亮点”变成“一个可以被同行讨论的发现”的原因。

## “五小时”之外

回到尺寸和身份。原文根据亮度和距离估计，这颗候选体的直径在 700 到 900 公里之间，取决于表面反照率；脚注给出的具体数字是：反照率 0.11 时约 700 公里，MIT 团队按 0.08 算出的约 910 公里。它约为冥王星直径的三分之一，在最远处距太阳将近冥王星的两倍远。但它仍然只是“矮行星候选体”，不是已确认的矮行星，更不是 Planet 9。

因此，“Claude 五小时找到一颗矮行星候选体”是一个准确的句子，却省略了后续确认的全部工作。五小时覆盖的是候选体的产生：写代码、选天区、试路径、在旧图中定位。之后的跨巡天核对、联系专家、获取档案外观测、合并数据、提交 Minor Planet Center，都不在五小时里。更重要的是，MIT 团队在几乎同一时间用不同管线找到了同一天体，而且没有让 AI 主导搜索；这说明结果本身并非某一次模型输出的孤例，AI 的贡献更像是把“在已有像素里多试多少路径”的边际成本降了下来，让一条此前不经济的搜索路线变得可行。

这种模式最近不止一次出现。原文提到，业余爱好者已经用 Claude 和 OpenAI 的模型找到系外行星候选体，以及另一颗直径约 600 公里的矮行星候选体。把这些案例放在一起，变化不在于模型突然提出了新理论，而在于公开档案加上能写搜索代码的通用模型，让“重新翻旧数据”变成一小群人可以承担的工程任务。Koblischke 在结尾留下的开放问题是：还有多少重要发现躺在尚未探索的档案里？

## 档案还会被翻开多少次

十月读[《AI 能算，科研还要有人判断什么值得算》](https://ntlx.github.io/articles/claude-shaped-science)时，我记住的是结尾那句：计算成本下降以后，科学判断仍要由人承担。这篇新文章把“判断”拆得更具体了一层。Koblischke 要判断的是：哪条被大规模巡天绕开的银河亮带值得重搜，哪个公开档案值得翻，收到的候选体有没有独立证据支撑。验证也不是一句“请专家看一下”就能完成：它需要提前安排独立影像、跨年份复现和另一条管线的平行搜索。

这让我想到自己处理生物信息数据和企业系统时反复遇到的情形：数据早就落在库里，新的问题往往不需要重新采集，只需要有人愿意换一种路径重新检索；可检索一旦变便宜，候选结果和假阳性会一起膨胀，最后卡住的通常是有没有独立验证集、能不能复现、有没有人愿意做后续确认。天文学这次给出的样本很干净：搜索预算撑大了发现空间，但让发现成立的，是那些没有被用来定轨、却提前摆在预测位置上的独立观测。

2014 年 12 月的那 50 分钟里，Pan-STARRS1 三张曝光中的那个暗点已经移动了位置。十多年后它才被重新找出来，成为一颗直径约 700 到 900 公里的候选体；再过一段时间，它可能会有更精确的轨道、正式的名字，也可能停留在候选名单里。真正的悬念是，下一次我们把搜索预算放大时，验证能力能不能同步跟上——这决定了档案里那些早已存在的暗点，会成为发现，还是继续被当成噪声。

## 参考资料

- [Using Claude to find a new dwarf planet candidate in public telescope data（Nolan Koblischke, Anthropic）](https://www.anthropic.com/research/new-dwarf-planet-hidden-in-public-data)
- [Seven Years of TESS Precovery Observations of the Dwarf-planet Candidate 2026 ED138（Han et al., 2026a, arXiv:2610.40106）](https://arxiv.org/abs/2610.40106)
- [Eleven Trans-Neptunian Objects and Eight Candidates Discovered by TESS（Han et al., 2026b, arXiv:2611.18452）](https://arxiv.org/abs/2611.18452)
- [2026 ED138: A Large Trans-Neptunian Object in Early Rubin Observatory Data, and How Many More May Remain（Holman et al., 2026, arXiv:2610.38693）](https://arxiv.org/abs/2610.38693)
- [A serendipitous all sky survey for bright objects in the outer solar system（Brown et al., 2015, arXiv:1501.00941）](https://arxiv.org/abs/1501.00941)
- [TESS full-frame shift-stacking 巡天（Rice & Laughlin, 2020, Planet. Sci. J.）](https://iopscience.iop.org/article/10.3847/PSJ/abc42c)
- [2026 ED138 发现公告（Rubin Solar System team, 2026-10-27）](https://www.rubin.community/t/2026-ed138-a-dwarf-planet-candidate-found-in-early-rubin-data-and-its-data-on-the-rsp/12877)
- [Second Pan-STARRS digital sky survey（University of Hawaiʻi News, 2019-01-28）](https://www.hawaii.edu/news/2019/01/28/second-pan-starrs-digital-sky-survey/)
- [Claude, find me a planet: amateur astronomers are using AI with mixed results（Nature News, 2026-11-20）](https://www.nature.com/articles/d41586-026-03790-w)
- [Searching for distant planets with Astra（OpenAI, 2026-11-24）](https://openai.com/index/searching-for-distant-planets-with-astra/)
- [Amateur Astronomers and AI Spot a Potential Dwarf Planet（Scientific American, 2026-11-29）](https://www.scientificamerican.com/article/amateur-astronomers-and-ai-spot-a-potential-dwarf-planet/)
- [Eris（NASA Science）](https://science.nasa.gov/dwarf-planets/eris/)
- [AI 能算，科研还要有人判断什么值得算（本站旧文）](https://ntlx.github.io/articles/claude-shaped-science)
