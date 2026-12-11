---
$schema: starlight
title: 同一条评审意见，为什么总要再写一遍
description: Runway 把 Agent 在实现、评审和返工中反复受阻的地方画成一张图。我想借这个案例追问，怎样找到值得修的仓库问题，又怎样知道同样的麻烦以后少了。
date: 2026-12-11
category: ai-coding
primarySourceUrls: ["https://runway.com/news/engineering/building-a-software-factory"]
---

Runway 用一个例子解释它的代码库「摩擦图」。仓库里明明有现成的工具函数，Agent 却反复自己写一份。评审可以要求它在当前的 PR 里改用已有函数，下一个 Agent 接到相似的活，仍可能重新写一遍。

评审解决了眼前那份改动。把记录放在一起，我更想追问的是，一个已有的函数，为什么每次都要等代码写完才被发现？

![导读图，翻评审记录、修公共入口、复查同类改动](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-runway-software-factory-img-00-infographic-core-summary.png)

## 批准可以快一点，有些问题还会回来

Runway 原来要靠工程师盯着 Agent 写完的改动，等 CI，找人评审，合并后再留意主干有没有出问题。后来，云端 Agent 开始跟着自己开的 PR 处理检查失败和评审意见。AI 评审可以直接把问题交回写代码的 Agent，但 PR 修好后，还得排队等人批准。

![Runway 风险分流动画静帧，低风险走 AI，中风险随仓库规则分流，高风险走人工](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-runway-software-factory-img-01-source-risk-routing.png)

Runway 把评审和批准分开了。评审回答代码哪里需要改，批准决定修改后的版本能否合并。低风险变更可以由 AI 批准，中风险看仓库规则，高风险交给人，关键路径还得找代码负责人。核心 API 仓库从准备评审到首次批准的等待时间中位数从 2.3 小时降到约 5 分钟。这个口径包括试运行期间尚不能用来合并的 AI 批准。它能说明 PR 更快等到了一个批准信号，离改动真正到达用户还隔着后面的工序。

![Runway 原图，核心 API 仓库的 AI 单独批准占比和首次批准等待等指标](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-runway-software-factory-img-02-source-approval-wait.png)

我在[《谁在为 Agent 写的代码签字？》](https://ntlx.github.io/articles/who-signs-agent-code)里写过，评审可以给下一次改动留下测试和规则。Runway 的做法让我想到，可以先去翻那些关了又在别的 PR 上出现的评审意见。

## 摩擦图告诉你该去翻哪几份记录

Runway 从 Agent 留在 PR 里的记录取数，看实现花了多久、评审找到多少问题、问题有多严重、修过以后有没有再出现，以及改动多久才收拾干净。它把仓库各处和同等规模的典型 PR 比较，画出摩擦较集中的区域。按规模比较有助于识别反复卡住的小改动。至于一片区域颜色为什么深，还得打开记录看。

![Runway 摩擦图示意，颜色越深表示摩擦越大，树从代码库延伸到区域、目录和文件](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-runway-software-factory-img-03-source-friction-map.png)

拿重复实现工具函数来说，可能是仓库里有好几份旧实现，Agent 顺手抄了离它最近的一份。也可能只有一份标准实现，但入口难找，仓库文档还指着旧位置。如果原来的函数少了调用方需要的能力，贴一条「请复用」也只能让下一轮评审接着争论。先搞清楚它每次为什么绕路，才知道该删掉重复入口、把约定写到动手前就会查的地方，还是补上已有函数缺的那一块。

Runway 首次清理涉及一个内部服务的 23 个 PR，做了工具函数复用、死代码清除，并在 CI 加入复用检查。受触及文件里的重复代码行下降了 16%。这是对这批清理结果的描述。我还想看到的是，此后接到相近任务的 Agent 有没有直接找到那条路，评审还要不要提醒它。

## 下一批同类改动才是验收

假设一个内部报表系统已有统一的日期范围解析函数，可每加一张报表，Agent 就地写一份。先看几次返工里的调用路径和参数。如果标准入口藏得太深，可以把用法放到新建报表时会读的模板里，再给现有函数补上边界样例。接下来拿同类报表改动复查，看看实现有没有经过公共入口，原来容易算错的跨月区间有没有独立测试覆盖，以及从提交到通过评审花了多久。

只看评论有没有减少，很容易误判。一旦换了评审器，它可能只是少提这件事。如果后来做的报表本来就简单，耗时也会下降。即使做不到严格的对照，至少可以挑几份改动规模和任务相近的 PR，把评论、代码和测试结果放在一起看。碰到业务规则各不相同的报表，则应先核实这些差异是否存在。把本来就不同的行为塞进一个公共函数，眼下能消掉重复行，往后可能让每次修改都更费劲。

![Runway 动画静帧，工程师修理 Agent 从规划走向构建的通路，图中计数为动画演示](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-runway-software-factory-img-04-source-engineer-at-work.png)

Runway 引用的 Felix Rieseberg 把任务从「修这个崩溃」往上提到「让应用保持稳定」。他能这么提要求，是因为 Agent 可以拿到崩溃报告，把应用版本对应到提交，再到不同系统上复现和验证。OpenAI 从空仓库做内部产品时，也把反复出现的评审意见写进文档或检查，再安排后台任务扫描偏差。回到自己的仓库，可以先挑一条写过好几遍的评审意见。试着把它放到改代码的人做决定的地方，再看看下一份同类改动里，这条意见还会不会出现。

## 参考资料

- [Alejandro Alvarez，Building a Software Factory，Runway Engineering](https://runway.com/news/engineering/building-a-software-factory)
- [Felix Rieseberg，How to be more ambitious](https://felixrieseberg.com/how-to-be-more-ambitious-a-tutorial-for-humans-with-models/)
- [Ryan Lopopolo，Harness engineering，OpenAI](https://openai.com/index/harness-engineering/)
