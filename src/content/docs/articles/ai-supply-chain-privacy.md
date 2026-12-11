---
$schema: starlight
title: 敏感提示词该走哪条路？
description: 有些测试请求在模型运行前就被拒绝，里面的凭据后来仍被使用。读完 Ars Technica 的报道和后续公告，我想把零数据保留落实到实际处理方、日志字段和故障切换上。
date: 2026-12-11
category: security
tags: ["OpenRouter", "模型路由", "数据隐私"]
primarySourceUrls: ["https://arstechnica.com/security/2026/11/a-leaky-ai-supply-chain-is-exposing-secret-user-data-at-an-alarming-rate/"]
---

Ars Technica 报道里让我停下来的是几条被拒绝的请求。供应商在模型运行前就拒绝了它们，提示词里的测试凭据后来却被人用过。应用收到了失败响应，接收方却早已拿到了请求正文。遇到提示词泄露，只查成功调用会漏掉这些请求。[Ars Technica 报道](https://arstechnica.com/security/2026/11/a-leaky-ai-supply-chain-is-exposing-secret-user-data-at-an-alarming-rate/)

![提示词的处理路径示意图，应用经 AI 网关发送请求，推理服务的安全日志可能保留其中的信息](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-ai-supply-chain-privacy-img-00-infographic-core-summary.jpg)

## 一个链接被打开，能说明什么

Dragos 团队发出了近两百万条带测试标记的提示词。所谓「金丝雀」标记，可以是只出现在一条请求里的链接，指向研究者控制的服务器。事后如果有人打开它，研究者就能回查它随哪条请求发出，当时选了哪个供应商，带了什么隐私设置。[Dragos 原始研究](https://www.dragos.com/blog/ai-supply-chain-security-canary-tokens)

回访说明请求里的信息被某个环节读到了。要定位具体哪一环，还得找别的证据。Dragos 在部分测试里用同一个模型，分别走不同经销商，发现标记只有在经过其中一条路径时才被访问。这比按模型名称归因更有用。研究还单独追踪了实际转发路径，有些中转节点并未出现在面向用户的路由说明里。[Dragos 的经销商对照与路由追踪](https://www.dragos.com/blog/ai-supply-chain-security-canary-tokens#how-do-canary-tokens-detect-prompt-leaks)

![Dragos 原报告图 7，一条推理路径的追踪示例，实线框为已确认节点，虚线框为推断节点](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-ai-supply-chain-privacy-img-01-route-trace-dragos.png)

被访问的是测试链接，被使用的是测试凭据。近两百万说的是发出去的测试请求，读这项研究时没法据此算出行业泄露率。有些访问属于自动系统，有些事件则有服务商确认的未授权访问。例如 GMI Cloud 说，支持推理的日志监控系统被人擅自访问，其中暂留着用于诊断和支持的请求与响应内容。[GMI Cloud 事件公告](https://www.gmicloud.ai/en/blog/security-incident-affecting-gmi-cloud-endpoints-on-openrouter)

## 整段对话删了，链接可能还在

Ars 的更新提到，OpenRouter 通知部分客户，经由 MiniMax 模型端点发送的提示词可能被读过。后续公告把路径说得更具体。Novita 确认，部分原本由它接收的请求被转到了 MiniMax 官方 API。MiniMax 称，自己的安全监控从部分请求中抽取 URL 存入日志，其中包括标为零数据保留（ZDR）或不收集数据的请求。自动安全分析后来访问了部分链接。MiniMax 同时表示，监控流程没有保留完整对话，也未发现提示词或回复向第三方披露的证据。[Novita 公告](https://novita.ai/blog/minimax-requests-privacy-notice/)、[MiniMax 公告](https://www.minimax.io/blog/update-on-url-access-in-forwarded-api-requests-20261124)

我原先容易把「保留」理解成存下整条请求。对企业应用来说，整条工单是一份数据，里面那个可直接打开附件的私有链接也是一份数据。哪怕系统只保留从工单里拆出来的链接，也可能保留了它最需要保护的部分。审查保留政策时，我会问诊断、审查和工具调用各自留下什么。只问整条提示词有没有写入日志，答案很容易漏掉这些字段。

OpenRouter 在后续公告中说，已下架三家服务商，并移除 125 个端点的 ZDR 资格，其中有些出于预防考虑。它也开始核验网络路径，寻找请求和响应可能被转发给第三方的情形。现行文档中，推理路由的 ZDR 限制也有明确范围，搜索等插件和工具需要另查数据政策。[OpenRouter 事件公告](https://openrouter.ai/blog/announcements/data-processing-incidents-on-inference-providers/)、[ZDR 文档](https://openrouter.ai/docs/guides/features/zdr)

![Ars Technica 原报道题图，捕兽夹里的透明服务器立方体](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-11-ai-supply-chain-privacy-img-02-ars-technica-original.jpg)

## 主路由超时，客户原件还发吗

假设一个客服 Agent 要归纳工单。常见问题的短文本，经过审核的多个端点都能处理。含客户附件和内部链接的工单，只有指定处理方可以接收。主端点超时的时候，这两类请求可以有不同的表现。前者继续走获准的后备端点。后者如果没有合规的接收方，就留在本地排队，或给用户一个明确的暂不可用提示。这个差别要写进路由规则，并在上线前测一次故障切换。

我在之前那篇关于 [OpenRouter 路由中立性](https://ntlx.github.io/articles/openrouter-routing-neutrality) 的文章里，关注的是用户能否限制候选范围，事后看到选中了哪个模型。这次多了一个问题。即便模型名称没变，实际处理方和留存政策也可能变。事后要能回答一条请求交给了谁、当时适用什么规则，记录请求标识、端点和策略版本就有用，审计日志里无需再放一份客户原件。

下次评估网关，我会先用一条合成工单演练主端点失效，再去看路由记录。如果团队说不出客户附件会发到哪儿，这条链路就先只收合成数据。

## 参考资料

- [Dan Goodin，Ars Technica 原文](https://arstechnica.com/security/2026/11/a-leaky-ai-supply-chain-is-exposing-secret-user-data-at-an-alarming-rate/)
- [HD Moore，Dragos 原始调查与图表](https://www.dragos.com/blog/ai-supply-chain-security-canary-tokens)
- [OpenRouter 推理供应商事件与公告索引](https://openrouter.ai/blog/announcements/data-processing-incidents-on-inference-providers/)
