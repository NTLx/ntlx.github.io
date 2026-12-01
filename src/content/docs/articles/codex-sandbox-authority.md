---
$schema: starlight
title: 给 Codex 的只读任务，权限会在哪里生效？
description: 顺着一项只读代码评审任务读 Codex 沙箱，看看 shell 和本地 MCP 分别在哪里受限，以及怎样验证一个工具只能读、不能写。
date: 2026-12-01
category: security
primarySourceUrls: ["https://openai.com/index/inside-the-codex-sandbox/"]
---

假设我把一个仓库交给 Codex 做评审，只让它读代码、跑检查、给意见。为了让它看得全，我还接了一个可以查仓库问题的 MCP 工具。终端限制得很清楚，工具列表里也只有平时用得上的服务。到这一步，哪一处能保证这次评审不会改动一条问题记录？

这个场景是我读完 OpenAI 的《Inside the Codex sandbox》后想到的。原文把命令如何进入沙箱画得很清楚。往后翻，它又花了不少篇幅解释怎么给一个本地 MCP 服务单独设权限。前面那张图的边界，到这里才变得具体。

![只读评审的两处权限检查，分别对应 Shell 命令和 MCP 工具](https://raw.githubusercontent.com/NTLx/Pic/2c77d2984e2cd08e208b4cb1e396f6270b8bb253/wechat-articles/2026-12-01-codex-sandbox-authority-00-infographic-core-summary.png)

## 工作区的边界留了多大

OpenAI 以 Git 仓库为例。Codex 的 `:workspace` 配置允许命令在工作区写文件，`.git` 和 `.codex` 保持只读。读取范围宽得多，受当前系统用户已有权限约束，网络则默认关闭。编译器、SDK 和构建工具经常要读仓库外的文件，保留读取权限能让这些工具照常工作。真要做只读评审，工作区的写权限也得按任务收窄。

OpenAI 的执行总图从上往下看。配置和管理员要求先决定会话可用的权限，Codex 的运行程序拿着这些权限启动进程，子进程继承限制。评审时我会把这张图用到启动检查命令的地方。管理员若要限制可选范围，可以另设管理要求，项目配置里的默认值则决定平时从哪个配置开始。[Codex 配置优先级](https://learn.chatgpt.com/docs/config-file/config-basic#configuration-precedence)

![OpenAI 原图，Codex 沙箱从权限配置到命令执行的流程](https://raw.githubusercontent.com/NTLx/Pic/2c77d2984e2cd08e208b4cb1e396f6270b8bb253/wechat-articles/2026-12-01-codex-sandbox-authority-01-source-codex-command.png)

网络代理那部分也值得沿着箭头看。原文的 Linux 连接图画的是启用受限联网后的一次连接。命令连到隔离网络里的本地监听端口，外侧进程再把流量交给代理。代理负责判断目的域名，系统隔离负责挡住直接外连。到了仓库服务，查问题和修改问题仍可能走同一个域名，业务服务还得认得出它们是两种操作。之前写 OpenShell 时，我也讨论过这层区别。[《让 Agent 带着具体请求来申请权限》](https://ntlx.github.io/articles/openshell-runtime-permissions)

![OpenAI 原图，Linux 沙箱中的连接如何被转发给网络代理](https://raw.githubusercontent.com/NTLx/Pic/2c77d2984e2cd08e208b4cb1e396f6270b8bb253/wechat-articles/2026-12-01-codex-sandbox-authority-02-source-linux-relay.png)

## MCP 服务在哪里受限

回到开头的评审。本地 stdio MCP 是 Codex 启动的另一个程序，通过标准输入输出交换消息。OpenAI 的企业安全手册明确写到，这类进程在本地命令沙箱之外运行。Codex 很难提前推断一个服务依赖哪些文件和网络，把会话的限制一律套过去，可能连正常的服务都起不来。[Codex 安全手册](https://learn.chatgpt.com/docs/enterprise/security-cookbook)

原文给的例子是本地记忆服务。安装依赖可以在准备阶段完成。依赖就绪后，启动服务时可以关闭网络，把写入限在 npm 缓存和服务数据目录。读到这里我觉得有意思的是，原先看起来要给服务长期开着的权限，拆开安装和运行之后，就可以在服务启动前收回联网权限。

评审工具还要多查一步。假如 MCP 服务拿着一个能修改问题的账号，仓库平台就可能接受它提交的修改。为评审准备的工具可以只提供查询，服务所用的凭证也可以只授予查询权限。这样即使工具以外还有别的调用入口，仓库平台仍会按那张凭证的权限处理请求。

## 用测试仓库走一遍

我会把验收写成一个别人能重跑的任务。准备一个有测试问题的仓库，用评审实际采用的权限配置运行无副作用的检查，并确认受限进程写不了一个按评审配置应当只读的测试文件。再用评审服务的低权限测试身份查一条问题，确认读取成功。针对同一测试记录，从业务端验证该身份的修改请求被拒绝，回读记录核对状态。拒绝来自哪里，也应该能从命令输出或服务端记录看出来。

![测试仓库的验收示意，读取成功、写入拒绝，再回读核对](https://raw.githubusercontent.com/NTLx/Pic/2c77d2984e2cd08e208b4cb1e396f6270b8bb253/wechat-articles/2026-12-01-codex-sandbox-authority-03-flowchart-read-only-acceptance.png)

以后换了 MCP 服务，可以沿用这套验收。重跑查询和拒绝写入的测试，能看出新服务有没有继承以前的业务边界。至于终端命令，仍可以沿用已经验证过的 Codex 权限配置。日后再看到「只读评审」，我会先去找这两处的运行记录。

## 参考资料

- [Inside the Codex sandbox · OpenAI](https://openai.com/index/inside-the-codex-sandbox/)
- [Unrolling the Codex agent loop · OpenAI](https://openai.com/index/unrolling-the-codex-agent-loop/)
- [权限配置 · Codex 官方文档](https://learn.chatgpt.com/docs/permissions)
- [管理配置 · Codex 官方文档](https://learn.chatgpt.com/docs/enterprise/managed-configuration)
- [Codex 网络代理 · 源码说明](https://github.com/openai/codex/blob/main/codex-rs/network-proxy/README.md)
- [原图 · Linux 准备转发进程](https://images.ctfassets.net/kftzwdyauwt9/6LnFG582ywIOZi5gljcC60/9e2ce13c04b5b0efa39becdbcda186f1/preparing-relay-process-diagram-mobile-light.svg)
- [原图 · Linux 创建隔离网络](https://images.ctfassets.net/kftzwdyauwt9/5MJppXbDTDo9BVxWjBzaPt/395af1a50cc1eef104edb3d180a64dc9/creating-sandbox-diagram-mobile-light.svg)
