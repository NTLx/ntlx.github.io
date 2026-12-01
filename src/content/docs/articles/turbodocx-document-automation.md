---
$schema: starlight
title: Slack 里的批准按钮，合同上的版本号
description: n8n 的签约示例把 Excel、Slack、TurboSign 和 SharePoint 串在一起。顺着模板看下去，最值得补的是一条能查清的记录，说明谁批准了哪一版合同、发给了谁、签完的文件存在哪。
date: 2026-12-01
category: engineering
primarySourceUrls: ["https://blog.n8n.io/spotlight-turbodocx/"]
---

Slack 里的合同审批消息很短。客户姓名、公司、金额，下面是拒绝和批准发送两个按钮。如果手上有两份合同等着发，客户和金额都一样，审批人从哪里看出自己点的是哪一份？

这张截图来自 TurboDocx 的 Nicolas Fry 在 n8n 博客上写的签约示例。Excel 里填好客户信息和合同变量，TurboDocx 用 Word 模板生成合同，n8n 去 Slack 等回复。批准后由 TurboSign 发出签署邀请，签完再把 PDF 存到 SharePoint。等这条流程走完，回头还能找到当时获批的那份合同吗？

![以合同编号串起审批、寄签和归档](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-turbodocx-document-automation-img-00-infographic-core-summary.jpg)

## 审批人该看到哪一版

![原文的 Slack 审批卡片，显示客户、公司、金额与批准和拒绝按钮](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-turbodocx-document-automation-img-01-slack-approval.png)

原文建议在 Slack 消息里附上文件链接。我打开它提供的工作流，发现默认消息只列了客户、公司和金额。可导入模板先生成 Word，等批准后才把这次生成的文件转成 PDF 并寄签。如果把审批卡片当成审阅入口，文件链接就有实际用处。经理可以打开文件核对起始日期和条款，也可以在卡片上再确认签署人。

![原文的审批分支，批准后转换 PDF 并寄签](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-turbodocx-document-automation-img-02-approval-to-signature.png)

举个例子，假设客户临时换了签署人，合同金额没变。就算审批人逐字核过上一版，他给出的同意也只覆盖当时看见的那份文件和收件人。我会在发起审批时固定待签 PDF，同时保留签署人名单。Slack 卡片给出合同编号、版本、收件人和可访问的预览。只要影响审批的内容变了，就生成新版本，请人重新确认。

固定条款、改动范围很小的标准合同，可以请经理专审业务字段，条款则走提前批准的模板。这样也要留下模板版本和经理看到的那组值。此前我写[付款授权怎样对应一笔订单](https://ntlx.github.io/articles/agent-payment-authorization)时，遇到过相似的区别。允许扣某个金额，仍需对应用户看过的购物车。合同多了一份需要长久保存的文件，更值得把版本跟授权一起记下来。

原文另附了一个 TurboQuote 报价例子。它让模型把 Slack 请求里的商品描述对应到目录条目，由系统取目录价格，最后把报价草稿的审阅链接发回 Slack。这个分工也适合签约前的工作。模型可以帮忙起草业务描述，具体发给客户的版本留给审批环节决定。

## 同一个客户可以有好几份合同

示例用 Excel 的「Ready to send」去找待办。寄签或驳回后，模板按客户姓名回写记录。等签署完成，归档一侧才改用签署服务返回的 Document ID 来找表格里的合同。

![原文的 Excel 合同表，含状态、文档 ID 与时间字段](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-turbodocx-document-automation-img-03-excel-contract-queue.png)

想象同一位客户在续约，同时又补签了一份服务单。从 Excel 发起时，两件事碰巧都挂在同一个名字下面。收到回调时，签署平台给出的文档 ID 倒是能指向一份文件，前提是刚发出去的时候，流程已把这个 ID 写到了正确的合同记录。

我会在审批前就给每份合同分配内部编号。各版本沿用这份合同的编号，审批和寄签用编号加版本定位。拿到 Document ID 后，再把它记在该版本下面。这样，寄签服务如果已接受请求、Excel 回写却报错，接手的人仍知道该查哪一版合同。能查到外部请求就补记对应关系。暂时查不清就留一条待核对记录，避免把同一份合同直接放回待发队列。否则，团队可能省下了一次核对，却要多发一封邮件，告诉客户哪封邀请才算数。

## 签完到归档，中间还有一步

公开模板订阅的是 TurboSign 的签署完成事件。按官方文档，这个事件对应所需签署人都签完、PDF 已经定稿。模板随后下载文件，上传到 SharePoint，回写 Excel，再向 Slack 报告。表格的 Signed At 取工作流运行时的时间，签署服务的事件本身还带有 completed_at。如果回调晚到，或者团队后来补跑归档，这两个时间就会分开。

![原文的签后归档流程，先上传 SharePoint，再回写 Excel 并通知 Slack](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-01-turbodocx-document-automation-img-04-signature-archive.png)

验收时，我会签一份测试合同，再故意让归档失败一次。恢复后，从内部合同编号打开归档文件，检查它来自哪次签署请求，回看获批版本和签署完成时间。接手的人应当凭记录知道该继续归档，还是该去查邀请的状态。一条合同记录能交代清楚这些，接手的人就少了一趟从 Slack 翻到 Excel 再去 SharePoint 的来回。

文中流程和界面截图来自 Nicolas Fry 的 n8n Blog 客座文章。

## 参考资料

- [n8n Blog 原文](https://blog.n8n.io/spotlight-turbodocx/)
- [n8n 合同签署模板与节点配置](https://n8n.io/workflows/18765-send-turbodocx-e-signature-contracts-from-excel-with-slack-approval-and-sharepoint-filing/)
- [可导入的合同工作流 JSON](https://api.n8n.io/templates/workflows/18765)
- [TurboDocx 节点在 n8n 的集成说明](https://n8n.io/integrations/turbodocx/)
- [TurboSign 签署事件文档](https://docs.turbodocx.com/docs/TurboSign/Webhooks)
- [TurboQuote 报价草稿模板](https://n8n.io/workflows/18658-draft-cpq-quotes-from-slack-with-turboquote-and-openai/)
