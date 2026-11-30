---
$schema: starlight
title: 两次不报错的失败，比 644 个全对的单元格更值得读
description: OpenRouter 用 644 个单元格实测 LLM 提取 PDF 表格：直读文件的模型全对，失败都出在解析路线上，其中两种不报错就返回正常响应。比模型选型更要紧的，是把语义期望写成显式断言。
date: 2026-11-30
category: engineering
tags: [LLM 评测, 软件工程]
primarySourceUrls: ["https://openrouter.ai/blog/tutorials/extract-tables-from-pdf-llm/"]
---

一份扫描的采购单进了管线。解析器在里面找不到文本层，模型拿到一份“空文档”，于是诚实地返回一张空表。HTTP 状态码 200，`finish_reason` 是 stop，日志里没有任何报错。没有这类检查的管线会存下这 0 行数据，然后继续处理下一个文件。

这是 OpenRouter 十月底那篇 [How to Extract Tables from a PDF with an LLM](https://openrouter.ai/blog/tutorials/extract-tables-from-pdf-llm/) 里记录的失败现场。教程的主结果其实很漂亮：五个测试 PDF、644 个单元格，三个能直接读文件的模型全部做对。但我读完之后记住的是上面这种失败——它们返回看起来完全正常的响应，只有对账才能揭穿。

![文章核心信息图：风险在路线不在模型，两种静默失败经由三道显式断言之桥成为可信数据](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/openrouter-pdf-table-extraction-00-infographic-core-summary.webp)

## 全对的结果是怎么拿到的

方法本身一句话就能说清：把 PDF 作为文件内容发给能读文件的模型，配一个描述“表格一行”的 strict JSON schema，模型返回类型化的行。有意思的是清洗规则的去向。千分位、货币符号、括号负数、脚注标记，这些传统上要写一堆后处理代码的东西，教程全部塞进了 schema 字段的 `description` 里。财报里的 (3,878) 回来就是 -3878；纵向合并的类别单元格，描述一句“在它覆盖的每一行重复”，三个直读模型就把 30 行全填对了。发票上印着 6,067.00，返回的是 6067.0，一个可以直接求和的数字。这次调用 10 行数据花了 $0.00067，约 6 秒。

![原文头图插画：PDF 表格流向结构化数据行](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/openrouter-pdf-table-extraction-01-source-hero-pdf-rows.webp)

支撑结论的测试集也值得看一眼。五个 PDF 全部由已知数据生成：发票、季报、58 行跨页货运日志、扫描采购单，还有一份故意做糙、带合并单元格的扫描件。共 6 页 644 个单元格，每条路线跑一遍，逐单元格和生成源比对。换句话说，每个格子都有标准答案。成绩分两个阵营：GPT-6 Luna、Claude Haiku 5.5、Gemini 3.8 Flash 三条直读路线全部 644/644，每千页成本分别是 $0.77、$1.00、$8.04；DeepSeek V4.1 Flash 走 mistral-ocr 拿到 642，丢的 2 个格子是脚注标记，schema 要求去掉，它偏留着；同一个模型走免费的 cloudflare-ai 解析器只剩 434——三份数字 PDF 全对，两份扫描件全错，粗糙扫描件 0/30 行。OpenRouter 自己把话说在前面：这些结果只描述这个测试集，不代表模型的一般表现。

![原文数据图表：五条路线在同一组 PDF 上的正确单元格数、每千页成本与耗时](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/openrouter-pdf-table-extraction-02-source-routes-chart.png)

## 每一层都无辜，错误藏在缝隙里

现在回到开头那个失败。把两条静默失败摆在一起看，会发现一个共同结构。

扫描件那条：cloudflare-ai 解析器如实报告“这里没有文本”，模型如实输出一张空表。长表那条：58 行的货运日志要消耗 2,500 到 7,700 个输出 token，`max_tokens` 设小了，输出在半截被掐断；这时如果开着 Response Healing 插件，它会把残缺的 JSON 修成合法的 JSON——58 行只剩 5 行，解析成功，没有任何异常。Healing 的[官方文档](https://openrouter.ai/docs/guides/features/plugins/response-healing)写得很清楚：被 token 上限截断的输出，它修不了内容，只能修语法。

我的读法是：这两次失败里，没有任何一层“出了故障”。解析器、模型、修复插件各自完成了本职工作，错误只存在于层与层之间的语义缝隙里——“这份文档本该有表格”、“这张表本该有 58 行”，这些期望不在任何单层的职责范围内。而 HTTP 状态码和 `finish_reason` 只携带语法层的信息，永远看不见语义层的缺失。推广开说，凡是用语法信号验收语义结果的管线，都有同款缝隙；PDF 提取只是把它演示得特别干净。

![机制图：两条静默失败泳道，每层正确完成本职，语义期望悬在泳道之外](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/openrouter-pdf-table-extraction-03-framework-silent-failure-lanes.webp)

所以对策不是换更强的模型，而是把语义期望写成显式断言。教程在函数 return 之前放了两个检查，我认为这是全文最该抄走的一段代码：

```python
if choice["finish_reason"] == "length":
    raise ValueError("输出被截断：调高 max_tokens 或拆分 PDF")
rows = json.loads(choice["message"]["content"])["rows"]
if not rows:
    raise ValueError("空结果：扫描件请检查解析路线")
```

一个拦住截断，一个拦住空表，两种静默失败就此变成响亮失败。

## 便宜路线为什么反而贵

成本数字里有个反直觉的地方。DeepSeek 的 token 单价低，直觉上该是最省钱的选项，但它不能直读 PDF，扫描件必须过 OCR，而 OCR 每 1,000 页固定加收 $2。这笔钱叠进去，整条路线每千页 $3.09，反而贵过直读的 GPT-6 Luna 的 $0.77——后者挂牌价 $0.10/百万输入 token，是这次测试里最便宜的全对路线。

![成本对比图：便宜 token 加固定 OCR 费的总价，反而贵过直读路线](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/openrouter-pdf-table-extraction-04-comparison-route-cost.webp)

这让我想起自己在[《选模型别只看标价》](https://ntlx.github.io/articles/choose-best-ai-model-in-editor)里讨论过的成本反转：单价和总价是两回事。这里的版本更具体，“便宜模型 + 补丁层”的组合，账要按整条路线算，固定费用不会因为你 token 便宜就消失。Gemini 3.8 Flash 是另一个方向的例子：准确率一样，每页成本却贵 8 到 10 倍。它的挂牌价 $1.50/百万输入 token，10 月 21 日已折到 $0.75，所以教程里这张成本表本身会过期——目录价停在 10 月 8 日。会过期的是数字，不过期的是方法：从自己的请求里读 `usage.cost`，实测再选型。

## 一个微型黄金评测集

把视角再拉远一点。这个 644 单元格的测试集，本质上就是一个黄金评测集：已知正确答案，逐项对账，路线好坏由证据说了算。OpenRouter 在文末也正是这么建议读者的——选路线之前，参照[黄金评测集教程](https://openrouter.ai/blog/tutorials/building-a-golden-eval-dataset-from-production-traffic/)用自己的 PDF 样本实测。那篇教程给的规模参考是：探索单一问题约 10 条，完整回归集 100 到 1,000 条。

我在[《黄金评测集别只存用户提问》](https://ntlx.github.io/articles/golden-eval-production-context)里写过，评测集要带上生产上下文才有回归价值。这篇表格提取教程恰好补上了另一条可用的来源：自己生成已知答案的文档。两者分工不同。生产流量集验证的是“你的真实文档分布上表现如何”，合成已知数据集验证的是“管线本身对不对”——后者便宜、答案精确，特别适合在接入真实文档之前先把路线的静默失败排掉。两份扫描件全错这种事，OpenRouter 用五个自造文件就查出来了，不必等生产事故。

当然，边界也要跟着搬过来。每条路线只跑了一遍，没有方差数据；strict 模式的强制力[因 provider 而异](https://openrouter.ai/docs/guides/features/structured-outputs)，有的保证输出符合 schema，有的只当作强提示，644/644 不等于约束在所有端点上都被强制执行。这些都在提醒同一件事：别人的测试集只能帮你排除路线级的错误，你自己文档上的表现，得用你自己的对账集来回答。

## 搬进自己管线之前

如果明天就要把这套东西用起来，我会按这个顺序做。

先把两个检查带上，再加第三道对账：行数或小计与文档核对。教程的 FAQ 说 25 次抽取里没见过编造的行，但也承认漏行才是更大的风险——而行数对账恰好同时防住漏行和截断。长表的 token 预算按每预期行约 150 个起步，再用自己的样本校准，毕竟实测区间是每行 43 到 133 个，随模型和 schema 浮动。解析路线别显式指定免费解析器去碰扫描件；顺带一提，engine 留空时 OpenRouter 会先用模型原生能力、不行再走 mistral-ocr，这个默认行为本身就是安全的那条路。

然后问一句要不要用 LLM。数字 PDF、单行表头，pdfplumber 这类免费库就能找到全部表格。但教程的对照也展示了代价：单元格全是字符串，两级表头拆成两行、合并处是 None，跨页表拆成两个表，扫描件一无所获。一旦你开始为合并表头、跨页和数字格式写清洗代码，schema 方案的维护成本就更低了。分界线不在“能不能提取”，在“提取之后还要写多少清洗代码”。

这篇教程表面上教的是一次 API 调用，真正示范的是一种验收姿势：先声明正确答案长什么样，再让机器对账。模型会继续变强、变便宜，价格表会一版版过期，这个姿势不会。

## 参考资料

- [How to Extract Tables from a PDF with an LLM](https://openrouter.ai/blog/tutorials/extract-tables-from-pdf-llm/)（OpenRouter，2026-10-29，本文原始材料）
- [PDF inputs](https://openrouter.ai/docs/guides/overview/multimodal/pdfs)（解析引擎、默认行为与计费）
- [Structured outputs](https://openrouter.ai/docs/guides/features/structured-outputs)（strict 模式与 provider 支持差异）
- [Response Healing](https://openrouter.ai/docs/guides/features/plugins/response-healing)（语法修复的能力与局限）
- [Building a Golden Eval Dataset from Production Traffic](https://openrouter.ai/blog/tutorials/building-a-golden-eval-dataset-from-production-traffic/)（OpenRouter，2026-09-30）