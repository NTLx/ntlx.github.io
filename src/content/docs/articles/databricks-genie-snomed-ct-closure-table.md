---
$schema: starlight
title: 90 个病人，一张闭包表
description: Databricks 用四张 SNOMED CT 表把 Genie Agent 的队列准确率从 63% 提高到 86%。更值得追问的是：它补上的是一份可查询的定义；86% 之后剩下的错误，则是另一类问题。
date: 2026-12-31
category: ai-agents
tags: ["AI Agents", "Databricks", "Ontology", "SNOMED CT", "医疗数据"]
primarySourceUrls: ["https://www.databricks.com/blog/power-genie-agents-snomed-ct-and-other-industry-ontologies"]
---

一个会写 SQL 的 Genie Agent 被问到：数据里有多少腹部恶性肿瘤患者？它交出了合法的 SQL，还给出了解释——数据里的癌症编码只有乳腺、结肠、前列腺和肺。结论是 0。正确答案是 90。

Databricks 在 2026年12月10日的博客里讲了这个例子。他们对这个答案的评价相当克制：只按字面匹配，这是一个 “fair choice”，分析师也可能这么选。缺的是一份经过治理的定义，说明哪些 code 算“腹部恶性肿瘤”。在 SNOMED CT 里，*Malignant neoplasm of colon* 本来就是 *Malignant neoplasm of abdomen* 的子类（概念 188366002）；不知道这层关系，Agent 只能猜提问者用的是哪一种定义。

我在这里停了一下。模型未必不知道结肠属于腹部；它给出的解释有条有理，只是把“要不要把 colon 算进来”当成了自己可以决定的事。同一个问题，两种都说得通的回答。如果机构没有把定义写下来，Agent 没有理由更偏向其中一种。

![文章核心信息图：一个队列的 0 与 90；加入 SNOMED CT 定义表后准确率从 63% 到 86%；四张表与一次 JOIN 的机制、重要边界与实践建议](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-00-infographic-core-summary.png)

## 两组 Agent，只差四张表

![原文 Figure 1：同一个问题问两个 Genie Agent。没有 SNOMED CT 的 Agent 回答没有腹部癌症患者；带 SNOMED CT 的 Agent 列出 90 个 patient_id](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-01-source-two-agents-0-vs-90.png)

为了看这份定义能换来多少准确率，Databricks 做了一个对比实验。数据是 Synthea 生成的 10,000 名合成患者，conditions 全部用 SNOMED CT 编码。两个独立的 Genie Agent 拿到完全相同的指令：在可用的表里找出所有患有被问到疾病的患者，包括其子类。唯一的差别是，其中一个还能读到四张 SNOMED CT 表：`concept_current`、`synonym`、`is_a` 和 `ancestor_closure`。

题目来自 OHDSI Phenotype Library。库里的 1,104 条定义先筛到 530 条：只由 SNOMED CT condition code 定义，没有时间窗、化验值、药物或其他纳入规则；其中 180 条在数据里能匹配到 condition，去掉返回同一批患者的重复定义后剩 110 条，最后取患者最多的 100 条。提问时只给定义名称，不给 code 或定义；每个 Agent 每题在全新会话里答三次，各 300 个答案。答案必须与 gold cohort 完全一致，多一个或少一个都算错。

没有 SNOMED CT 的 Agent 答对 190 / 300（63%），有 SNOMED CT 的答对 257 / 300（86%）。平均 F1 从 0.82 升到 0.93（p = 0.0002）。三次运行都返回同一批患者的定义，从 81 条增加到 94 条。

差距在一条定义覆盖更多 code 时拉得最开。按每条定义覆盖的 code 数分组（原文 Figure 3）：覆盖 1 个 code 的 49 条定义，准确率从 82% 到 93%；2 个 code 的 24 条，44% 到 85%；3–5 个 code 的 19 条，60% 到 79%；6 个以上的 8 条，从 17% 到 62%。

![原文 Figure 3：100 条 OHDSI 定义上，按每条定义覆盖的 condition code 数分组，有无 SNOMED CT 的精确匹配率：1 个 code 82%→93%（49 条定义），2 个 code 44%→85%（24 条），3–5 个 code 60%→79%（19 条），6 个以上 17%→62%（8 条）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-02-source-cohort-accuracy-chart.png)

两组 Agent 的模型、指令、数据都一样，只差那四张表。这个设计把变量控制得很干净：那 23 个百分点的差距，很难归给“更懂医学”，它只能来自一份能被查询的定义。一个旁证是，OHDSI 的队列定义里本来就写着 `includeDescendants: true` 这样的旗标——我核对了 v3.37.0 里的一个定义文件，ConceptSet 条目里就带着它，意思就是“连同下级概念一起算”。基线 Agent 看得到 code 和名字，看不到“下级”；它只能按字面和语义猜边界。四张表补上的，正是这个旗标背后的关系。

这让我想起之前写 [Databricks 资管买方那篇](https://ntlx.github.io/articles/business-ontology-agent-trust)时的一个判断：企业 AI 稀缺的是可追责的业务语义。那篇讲 NAV 口径，依据更多来自产品描述和推理；这一次，63% 到 86% 的差距算是给那个判断补上了一个可以量化的注脚。

## 定义被压成了什么形状

回到 SNOMED CT 本身。它由 SNOMED International 维护；在美国，它由 NLM 以 US Edition 分发。每个概念有一个永久数字 ID、一个或多个名字，以及 IS-A 关系。188366002 是 *Malignant neoplasm of abdomen*；它上面有两个父节点：*Malignant neoplastic disease* 和 *Neoplasm of abdomen*。一个概念可以有多个父节点，所以这张图是 polyhierarchy，不是一棵树。

![原文 Figure 2：SNOMED CT 概念 188366002 Malignant neoplasm of abdomen 的父节点、名称、定义、ICD-10-CM 映射与 21 个直接子类](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-03-source-snomed-concept-card.png)

要让只会写 SQL 的 Agent 用上这张图，Databricks 没有引入图数据库，也没有做自定义工具。他们把 SNOMED CT 的 RF2 关系文件加载成表：每行把 `sourceId` 的子概念连到 `destinationId` 的父概念，`typeId` 为 116680003 的行是 IS-A。文件 3,647,177 行里，只有 650,757 行是 active 的 IS-A 链接。停用的关系以 active=0 留在文件里，而不是被删掉——Figure 5 的最后一行就是一条：*Malignant neoplasm of colon* 不再直接挂在 *Malignant neoplasm of intestine* 下。

![原文 Figure 5：Figure 4 那一片对应的 RF2 relationship 文件原始行（15 / 3,647,177 行）；最后一行 active=0，因为 Malignant neoplasm of colon 不再直接挂在 Malignant neoplasm of intestine 下](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-04-source-rf2-relationship-rows.png)

直接递归查行不行？可以，但不划算。188366002 下面有 1,398 个概念；顺着路径一条条走，会产生 6,812 条 path rows——同一个概念会被不同的路径重复到达。从 disorder 层级的顶端 *Disease* 出发，path rows 有 4,663,952 条，足以碰到默认的一百万行递归上限。原文还补了一句：递归 SQL 对任何 Agent 来说都更难写对。

![原文 Figure 4：188366002 下的一片层级，以及从 Primary malignant neoplasm of colon 向上的 5 条 IS-A 路径（编号与 Figure 5 的行对应）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-05-source-isa-paths.png)

于是换成闭包表：把所有祖先-后代对提前算好，每对存一行。NLM 随 US Edition（每年 3 月和 9 月）发布传递闭包文件；Databricks 把它加载为 `ancestor_closure`，再补上概念与自身的配对，一共 7,903,413 行。查询就变成一次普通过滤：`WHERE ancestor_id = '188366002'` 返回 1,398 行（自身加 1,397 个子类）；想要直接子类，加一列 `min_levels = 1`，得到 21 个。

Figure 6 把这一步画得很清楚。从 *Primary malignant neoplasm of colon* 沿递归走法向上，有 5 条路径；在闭包表里，它只占一行。这一小片层级在闭包表里是 11 行，整棵 188366002 的子树还有 1,387 行在图外。一个问“腹部恶性肿瘤及其全部子类”的查询，在这个切片里读的就是这 11 行。

![原文 Figure 6：Figure 4 那一片的闭包对与 ancestor_closure 的 11 行查询结果，按 min_levels 着色；从 5 条路径到 1 行，另有 1,387 行不在切片内](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-31-databricks-genie-snomed-ct-closure-table-img-06-source-closure-pairs.png)

四张表的分工也顺带清楚了：`concept_current` 列活跃概念和首选名，`synonym` 收下所有别名（比如 *Malignant tumor of abdomen*），`is_a` 给直接父子，`ancestor_closure` 给全部子类。最终 Agent 写出来的 SQL 只有一次 join——`conditions` 表的 `code` 等于 `ancestor_closure` 的 `descendant_id`，`ancestor_id` 等于 188366002——它答出了 90 名患者。原文的总结很短：没有图数据库，没有自定义工具，只有 Unity Catalog 里被治理的 Delta 表，Agent 用本来就会写的 SQL 去 join。

原文举了两个具体的错误。没有 SNOMED CT 时，Agent 问 *Headache* 会找到 *Headache*、漏掉 *Migraine*；问 *Acute myocardial infarction* 又会把 *Myocardial infarction* 也算进来，而后者并没有说明这次发作是不是急性的。闭包表只向 descendant 方向展开，不会把更宽的上位概念算进来，这正好对着第二类错误；不过原文把增益主要归因于补回了原本会漏掉的子类，没有单独报告“多算”这一类错误下降了多少。

按 SNOMED International 的规范，快照传递闭包文件只有 `subtypeId` 和 `supertypeId` 两列，不含概念与自身的配对行，也没有深度列。文中的 `ancestor_id`、`descendant_id` 是加载时改的列名，自身配对是加载时补的，`min_levels` 深度列也是作者自己加的——这些细节原文没展开，但自己动手时都会遇到。

如果团队已经在用 OMOP CDM，原文还提醒 `concept_ancestor` 表可以充当 `ancestor_closure` 的同等角色（同样带 distance 列）。它的 key 是 OMOP 自己的整数 `concept_id`，需要经 `concept` 表按 `vocabulary_id = 'SNOMED'` 对到 `concept_code` 上的 SNOMED CT ID。对已经在用 OMOP 的团队，这少了一次重复建设。

我读这一段时最直接的感受是它的取舍很朴素：用存储换查询的简单性，用构建时的一次遍历换每次查询的一次 join。代价是那 7,903,413 行的表要随 SNOMED CT 的 release 重建；收益是 Agent 不必学会递归，也不必访问一个新的数据库。

## 86% 之后

如果只记住 63% 到 86%，容易把它读成一个圆满的故事。原文自己的数据还有另一面：即使有 SNOMED CT，覆盖 6 个以上 code 的定义也只有 62% 完全正确。闭包表把最难的这一组从 17% 拉到 62%，差距缩小了很多，但没有抹平。

剩下的误差是什么？原文说，Genie Agent 本身不是确定性的：它仍然要读问题，选最接近的 SNOMED CT 概念；固定下来的只是之后的 term expansion。换句话说，闭包表让“展开”变确定，没有让“问题该对应哪个概念”变确定。

原文没有报告 94 条稳定定义里有多少条是稳定地答错。用它的两个数字可以反推一下。稳定的定义三次返回同一批患者，要么三次全对（每次 3 个正确），要么三次全错；6 条不稳定定义的三次运行里最多只能对两次，一共最多贡献 12 个正确。设 94 条稳定定义里有 c 条全对，则 3c 至少是 257 − 12 = 245，c 至少 82；同时 3c 不超过 257，c 最多 85。也就是说，94 条稳定定义里至少有 9 条、至多 12 条，是三次都答错的。

这个数字不大，但它说明剩下的误差主要是系统性的：同一条定义重跑三次，不会自己变对。如果下一步只是重试，或者换一个更会写 SQL 的模型，这些错误大概率还在。原文没有逐条分析这 9 到 12 条错在哪里；按它自己的描述，最可能的位置是问题到概念的选择——选错了概念，闭包表会确定性地展开错的那个概念。这个解释需要逐条复核才能确认，我只把它当作一个有依据的猜想。

边界还包括实验设计本身。1,104 条 OHDSI 定义层层筛到 100 条：只留下纯 SNOMED CT condition code、没有时间窗、化验、药物的定义（530 条），再经过命中、去重、按患者数取前 100。10,000 名患者来自 Synthea；它的官方 FAQ 自己写着数据 “limited diversity”、疾病模型 “highly simplified”，而且 “no missing or incorrect information”。作者也写明，研究只用了 SNOMED CT 的数据和表型，不一定反映真实世界和混合术语。还有一层容易被略过：所谓 gold cohort，是按 OHDSI 定义在合成数据上算出来的患者集合，不是病历复核；OHDSI Phenotype Library 当前 1,104 条定义里，22 条是 Accepted，873 条还是 Pending peer review。p = 0.0002 没有说明用的是什么检验——300 个答案来自 100 条定义各重复 3 次，并不是 300 个相互独立的观测；模型名称、版本、提示词也都没有披露。

把这些放在一起，我的判断是：86% 更像一个干净场景下的上限估计。结果本身成立，适用范围则要按原文的边界来读。

## 把本体当作一份带版本的数据

如果要把这套做法带走，具体形态比“给 Agent 上本体”这句话更有用：概念 ID、同义词、IS-A、闭包表，放在 Agent 已经能查询、并且按用户权限治理的地方。原文提到，因为表在 Unity Catalog 里，同一套 SNOMED CT 层级可以被每个 Genie Agent、dashboard、notebook 和 Genie One 复用；Genie Agent 按每个用户自己的权限查询，行过滤器和列掩码在患者表与 SNOMED CT 表 join 时依然生效。之前写 [Databricks 把权限留在 Lakehouse](https://ntlx.github.io/articles/databricks-agent-grounding-governance) 时，我关注的是“Agent 能看到什么”；这次看到的是同一个设计的另一面：定义也可以像权限一样，成为共享的底座。

不过，“共享”也意味着“版本依赖”。闭包表不是常量，是某次 release 的快照。原文 Figure 5 的文件名是 `sct2_Relationship_Snapshot_US1000124_20260901.txt`，即 20260901 的 US Edition；同一天我在公共 FHIR 术语服务上按 International 2026-07-01 版展开 188366002，得到 1,361 个（含自身），而文中是 1,398 个。换一个版本，子类数就会变。US Edition 每年 3 月和 9 月发布，停用的链接以 active=0 留在文件里；这意味着把本体放进生产，就要像对待其他数据资产一样：记录用的是哪一版，release 更新时重建闭包，核对数量变化，最好在回答里带上实际展开的 code 清单，让人能复核。

另一个开放问题是下一步该往哪里使劲。这篇的 86% 说明了定义供给的价值，也暴露了它的天花板——概念选择仍由模型做，合成数据和混合术语的差距还没有测。把“问题到概念”这一步也做成可审计的机制（要求 Agent 给出所选概念及候选、必要时追问，或者用人工确认的映射表），可能比继续加更多层级更值得做。这只是我读完后的判断，原文没有做这个实验。

放到产品语境里看，Databricks 的 Genie 文档已经把 ontology 写进了上下文层：[Unity Ontology](https://docs.databricks.com/aws/en/unity-ontology/) 被称为给所有 AI Agent 的统一上下文层，按 Unity Catalog 权限治理；[Genie for Industries](https://docs.databricks.com/aws/en/genie-one/genie-for-industries) 用 context engine 打包行业本体，但目前列出的 Financial Services context engine 全是金融垂直（Banking、Insurance、Capital Markets 等），没有医疗或 SNOMED CT 版本。就目前而言，这篇文章展示的是客户和团队自己动手搭的一条路：从 NLM 下载 US Edition 和传递闭包文件（需要 UMLS 许可，免费），加载成表，加进自己的 Genie Agent。对医疗数据团队来说，这条路径的门槛可能比想象中低。

这个方法也不限于 SNOMED CT。原文说，只要一个行业本体有名称和父子链接，同样的做法适用于 RxNorm（药物）或 LOINC（检验）。做生物信息或企业数据的人对这套东西不会陌生：字典、术语、版本、映射，本来就是日常工作的一部分；这次新的只是，消费它们的是一个会写 SQL 的 Agent。

回到开头那 90 个病人。他们一直都在表里。Agent 找到他们，靠的是一张提前算好的闭包表，和一句它本来就会写的 join。定义以这种方式进入回答，也可以以同样的方式被核对。这大概是这篇博客里最朴素、也最容易被“本体”这个词盖过去的部分。

## 参考资料

- [Databricks：Power Genie Agents with SNOMED CT and other industry ontologies](https://www.databricks.com/blog/power-genie-agents-snomed-ct-and-other-industry-ontologies)
- [NLM：Overview of SNOMED CT](https://www.nlm.nih.gov/healthit/snomedct/snomed_overview.html)
- [NLM：SNOMED CT United States Edition](https://www.nlm.nih.gov/healthit/snomedct/us_edition.html)
- [NLM：Unified Medical Language System (UMLS)](https://www.nlm.nih.gov/research/umls/index.html)
- [OHDSI Phenotype Library](https://github.com/OHDSI/PhenotypeLibrary)
- [Synthea](https://synthetichealth.github.io/synthea/)
- [Databricks Docs：Genie](https://docs.databricks.com/aws/en/genie/)
- [Databricks Docs：Unity Catalog](https://docs.databricks.com/aws/en/data-governance/unity-catalog/)
- [Databricks Docs：Row filters and column masks](https://docs.databricks.com/aws/en/data-governance/unity-catalog/filters-and-masks)
- [Databricks Docs：Unity Ontology](https://docs.databricks.com/aws/en/unity-ontology/)
- [Databricks Docs：Genie for Industries](https://docs.databricks.com/aws/en/genie-one/genie-for-industries)
- [SNOMED International：Transitive Closure Files](https://docs.snomed.org/snomed-ct-specifications/snomed-ct-release-file-specification/component-release-file-specification/4.2-file-format-specifications/4.2.5-transitive-closure-files)
