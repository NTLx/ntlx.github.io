---
$schema: starlight
title: 平台替 Agent 签名之后，授权仍归授权服务器
description: 读 Anthropic 的 WAG 公告与 IETF 草案：平台签发的短时身份凭据如何替掉共享 API key，把信任集中到签发者，而授权仍由授权服务器按 issuer 与 sub 决定。
date: 2026-12-30
category: ai-agents
tags: ["AI Agents", "MCP", "Agent Identity", "AI Security"]
primarySourceUrls: ["https://claude.com/resources/articles/workload-authorization-grant"]
---

Anthropic 在 12 月 8 日介绍 Workload Authorization Grant（WAG）时，开头先写了一句普通但很关键的话：今天的授权通常假设每个请求背后有人。一个 Agent 替某个人做事，借用这个人的登录态还说得过去；一旦 Agent 要代表团队或组织去调用系统，管理员很难为每个 Agent 在每套系统里单独建账号。草案里描述的现实更直接：Agent 平台常按频道、仓库或流水线为每个客户起很多 Agent，最终一个安装里的所有 Agent 往往共用一个凭据，牺牲的是单个 Agent 行为的归因。

公告列出共享凭据的三处失灵：系统分不清哪个 Agent 在调用，Agent 常拿到超出所需的访问，切断一个 Agent 意味着给所有 Agent 换 key。WAG 的替代方案是，每个 Agent 从自己的平台（Claude Tag 或 Claude Managed Agents）获得一份短时凭据，向系统的授权服务器出示，授权服务器确认它来自受信任的平台后换成 access token。没有共享 key，访问按 Agent 的权限来限定；每个 Agent 可以跨系统追踪，撤销时也不影响其他部署。

如果把这篇公告只当作一次凭据管理优化，很容易错过它真正改动的东西。把文中链接的 [IETF 草案](https://datatracker.ietf.org/doc/draft-carleton-workload-authz-grant/)、[MCP 扩展](https://github.com/modelcontextprotocol/ext-auth/blob/main/specification/experimental/workload-identity-federation.mdx)和两份产品文档放在一起读，WAG 动的是企业接入 Agent 时的信任起点：谁有资格给 Agent 签发身份，授权服务器愿意承认谁的签名，下游又拿什么键记账。

![WAG 工作流程与核心判断信息图](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-workload-authorization-grant-img-00-infographic-core-summary.png)

## 只注册一次平台，而不是逐个 Agent

[oauth.net 对 WAG 的概括](https://oauth.net/workload-authorization-grant/)是：它是 JWT Authorization Grant 的一个 profile，不定义新的 grant type 或 token format，而是建立在 RFC 7523 之上。草案里对应的请求仍是普通的 OAuth token 请求：`grant_type` 是 `urn:ietf:params:oauth:grant-type:jwt-bearer`，`assertion` 放 WAG 本身，`resource` 指向目标资源。WAG 这个 JWT 的头部必须写成 `oauth-wag+jwt`，`sub` 是平台分配的 Agent Identifier，`aud` 是授权服务器的 issuer identifier，其余是 `iss`、`exp`、`iat`、`jti`，以及可选的 `scope` 和 `nickname`。

真正新的是登记方式。草案的流程很直接：授权服务器管理员为这个 Workload Identity Provider（WIdP）注册一次，记下 issuer identifier 和取公钥的方式，不交换任何单个 Agent 的信息；平台创建 Agent、分配 Identifier，也不通知授权服务器或资源服务器；Agent 访问时出示 WAG，授权服务器匹配注册、验签、接受一个此前没见过的 `sub`，按自己的策略签发 access token。规范明确：不得要求为每个 Agent 做 client registration，不得为这个 grant 签发 refresh token，assertion 应当短时。

![Anthropic 原文 WAG 流程图：平台签发 WAG，Agent 向授权服务器出示换取 access token，资源系统凭 token 调用](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-workload-authorization-grant-img-01-flowchart-wag-flow.png)

这个改动省掉了「每来一个 Agent 就去每套系统登记一次」的麻烦，但也把登记对象从 Agent 换成了平台。规范对 Agent 身份的要求其实很克制：`sub` 不透明、不可变、不能重分配给别的 Agent，授权服务器必须用 WIdP 与 `sub` 的组合关联记录，不能只看 `sub`；`nickname` 只供显示，绝不能进入授权判断。我读到这里的第一反应是，WAG 的重点在于把「你是谁」的签发权交给平台，而不只是多了一种 JWT。

## 公告没展开的部分

产品公告把 WAG 讲得很干净：不要共享 key，每个 Agent 有自己的短时凭据，撤销方便。草案的安全考量和开放问题则把代价写得更清楚。

第一处是信任集中。草案写道，密钥按 issuer 持有，谁控制 issuer identifier 或其 DNS 名，谁就控制所有信任它的授权服务器接受什么。共享同一个 issuer identifier 的多个 WIdP 也共享密钥；如果注册时没有指定用于区分的 claim，这个注册就信任该 issuer 下的所有 WIdP。WAG 减少了分散在各系统里的长期共享密钥，却把信任押在平台的签名上。公告提到的 CVS Health，就是把自己内部的 MCP server 接到基于 Claude Managed Agents 的 Agent 上；这类场景里，内部授权服务器要决定自己直接信任 Anthropic 给每个客户的 issuer 与签名密钥，还是在中间放一层公司 IdP。公告把 IdP 描述成中间层：server 只需相信公司 IdP，不用分别相信每个 Agent 平台。这属于信任拓扑上的选择，不只是部署细节。

第二处是首次出现即接受带来的状态增长。授权服务器不再预登记每个 Agent，第一次看到一个合法签名的 `sub` 就会发 token；草案的安全考量指出，可接受的 Agent 集合会随平台增长，每个新 Agent 都会在授权服务器侧创建状态，虽然管理员可以按每个 WIdP 注册设置新 Agent 数量上限。零登记的便利和状态清理、配额、Agent 所有权（草案的开放问题之一）是同一枚硬币的两面。

第三处是 bearer 凭据本身。草案写道，WAG 是一个 bearer assertion，不要求客户端认证；开放问题里列着是否要加 proof of possession（发送方约束 token、认证出示实例，或者让平台作为 client 认证），以及授权服务器是否必须拒绝已经接受过的 `jti`。公告说访问可以轻松撤销，但在 bearer token 的实现里，撤销通常意味着停止后续签发；已经发出去的 token 在过期前仍然可用。Claude Tag 的文档写得更直白：token 过期前不能撤销，没有撤销列表或 introspection endpoint；移除 gateway 后，之前签发的 token 依然有效到过期，最多 10 分钟。Managed Agents 则把 grant 的寿命压到签发后最多 45 秒，用短命换取更小的暴露窗口。草案也承认，这一版安全考量只列了已知部分，更完整的处理以后再说；把「无共享密钥」直接读成「没有可被偷的凭据」，会读得太满。

## 同名 WAG，落地各不相同

同样叫 WAG，落到实现上并不完全一样。Claude Managed Agents 和 Claude Tag 都支持它，但两者的 issuer 结构与 token 寿命差得很远；MCP 那边还有一个实验性扩展。

Managed Agents 给每个客户一个独立的 issuer URL（`https://identity.anthropic.com/issuers/...`），grant 签发后最多 45 秒过期，签名算法目前是 ES256；claims 除 `iss`、`sub`、`aud`、`exp`、`jti` 外，还有 `tenant`、`workspace`、`agent_id`、`platform`、`nickname`、`scope` 等。文档给授权服务器列了一张逐项验收清单，包括检查 `typ=oauth-wag+jwt`、`aud` 精确匹配、拒绝重复 `jti`，以及用 `iss` 和 `sub` 的组合识别 Agent、不能用 `nickname` 做授权。token 过期前不发 refresh token，而是让 Anthropic 重新签一个新的 grant。

Claude Tag 走的是另一套：所有组织共用一个 issuer `https://identity.anthropic.com/agents`，identity token 10 分钟后过期，`sub` 以 `wimse://identity.anthropic.com/org/` 开头、以 `/agent/` 结尾，授权服务器必须同时接受 `oauth-wag+jwt` 和 `JWT` 两种 `typ`。因为所有组织共用一个 issuer，文档要求授权服务器校验 subject 前缀，否则别的组织的 Agent 也会被接受。Tag 的 token 也不含 `groups`、`roles` 或 `scope` claims。Managed Agents 的文档特意提醒，Claude Tag 的 token 格式不同，不适用于那一页的检查。

MCP 的 Workload Identity Federation 扩展还标着 Experimental，README 说明实验性扩展随时可能变化或撤回；它对 MCP server 不加新要求，server 按 MCP Authorization 校验 access token 就行。客户端怎么拿到 WAG 留给实现，规范举例说可以用 Kubernetes service account token 或 SPIFFE JWT-SVID 去换。

已经落地的第三方例子是 PostHog：其文档说 Claude 发来的 grant 单次使用、45 秒过期，PostHog 验签并匹配 trust policy 后返回项目 token；这个 token 作为 policy 选定的 service account 工作，受项目和 scopes 限制，Agent 的改动在活动日志里显示为「Claude agent 加上 agent ID」。这条实现把 WAG 的承诺和边界放在了一起：Agent 身份确实一路传到了资源端，但资源端执行动作的仍是一个受策略约束的 service account，单 Agent 归因由日志字段和 trust policy 来承担。

把这个拼图放回 OAuth 的谱系里，WAG 的定位更清楚：ID-JAG 面向代表某个人行事的 Agent，SPIFFE 只标识 workload 而不授予访问，client credentials grant 依赖已在服务器注册的 client；WAG 处理的是 Agent 代表自己拿访问权的这一段。标准统一了声明格式、`typ` 和交换流程，没有统一信任怎么建、token 发多长、策略怎么映射到具体权限。

## 放回现有的几层里，WAG 管的是哪一段

我此前在[《Agent 共用底座后，权限仍要跟着每次任务走》](https://ntlx.github.io/articles/agent-shared-infrastructure-task-scoped-permissions)里写过，共享基础设施会把复杂度推向共享层，授权仍要落到本次任务和具体动作。WAG 补的是更前面的一层：Agent 作为 principal 的凭据签发。它回答「谁在调用、这个调用属于哪个 Agent」，不回答「这次调用该不该放行」。规范也把边界写得很清楚：`scope` 只是 WIdP 断言的请求范围，授权服务器按自己的策略决定授予哪些，甚至只给子集；代表用户或其他主体的访问明确不在 WAG 范围内。Permit.io 的评论也指出，像 `tickets:read` 这样的 scope 并不指定某一张 ticket，具体资源的判断仍要授权服务器和后面的系统来做。

![WAG 的三层分工：凭据签发、授权策略、任务与执行，身份可识别不等于每次调用获批](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-30-workload-authorization-grant-img-02-framework-agent-auth-layers.png)

这跟我之前读[《让 Agent 带着具体请求来申请权限》](https://ntlx.github.io/articles/openshell-runtime-permissions)时的判断可以接上：外部系统核对请求和 WAG 的身份断言不是替代关系。Agent 可以拿着平台签的 WAG 向授权服务器证明自己是谁，但每一次要读哪张工单、写哪些字段，仍然要由服务端依据自己的策略和上下文决定。换到[《协议变薄，客户端变重》](https://ntlx.github.io/articles/mcp-bullish-2027)里讨论的「凭证不进沙箱」，WAG 也提供了一个更完整的路径：Managed Agents 从 credential vault 签发 WAG，长时 Agent 访问 MCP server 不需要存 API key；凭证由平台按需签发，沙箱里不必常驻长期密钥。只是[《把信任建在模型外面》](https://ntlx.github.io/articles/trust-outside-the-model)那句判断仍然成立：信任还是建在模型之外，这次建在平台的签名密钥和授权服务器的策略上。

## 企业试点前，先核对什么

如果有团队准备在自己的 MCP server 或内部系统上试 WAG，我觉得至少有三件事要在 PoC 之前写清楚，而不是等集成完再看。

第一，信任锚放在哪。是直接信任平台给每个客户的 issuer URL，还是在中间放一层公司 IdP，让资源服务器只认公司 IdP？公告把 IdP 描述成「server 只需信任公司 IdP、不用分别信任每个 Agent 平台」的那一层。无论选哪种，都要知道谁有权登记 WIdP：草案把「谁可以注册给定的 WIdP」列在范围之外，但这恰好是企业内部治理最该先定下来的事。

第二，下游拿什么键记账。授权服务器和资源服务器是否真的把 `iss` 与 `sub` 的组合作为权限与审计的键，而不是把 WAG 映射回一个共享 service account？PostHog 的做法说明两种都可以存在：service account 执行、日志里保留 agent ID。如果目标是「每个 Agent 可追踪」，就要确认日志、告警和吊销操作都能定位到单个 Agent；`nickname` 不能承担这个职责。

第三，生命周期与失败模式。grant 短命、不签发 refresh token、靠重新签发续期，这些都是文档里的要求；授权服务器还要处理 `jti` 查重、遇到未知 `kid` 时刷新签名密钥集。如果服务器缓存 access token，要确认过期前的续期行为；Claude Tag 的缓存按 channel 分开，不会跨 channel 复用。这些细节比「有没有共享 key」更影响实际的安全边界和故障表现。

最后是时间表。现在的草案是 2026 年 11 月 2 日的 `draft-carleton-workload-authz-grant-02`，Intended status 是 Informational；五位作者来自 Anthropic、OpenAI、Okta、Defakto Security 和 Ping Identity。Datatracker 显示它在 12 月 22 日改为 WIMSE 工作组的 Adopted by a WG 状态，11 月 18 日 IETF 127 的非正式投票是 38 赞成、0 反对、15 无意见；但草案正文仍写着「early, exploratory individual draft」「not a working group document」，oauth.net 也仍称它不是 OAuth 工作组的正式工作项。产品侧，Claude Tag 是公开 beta，Claude Managed Agents 是私有 beta，MCP 扩展是 Experimental。OpenID Foundation 也在 11 月 24 日宣布成立 Agent Auth 工作组，把每次请求的 proof of possession、无预注册和共享秘密写进范围。这些信号放在一起说明 WAG 值得跟踪，但离「已经完成的标准」还有距离。

公告里最响亮的口号是「没有共享密钥」。读完规范，我会把它改写成一句更准确的话：WAG 让平台替每个 Agent 签名，把企业接入 Agent 的起点从分发密钥改成登记信任；至于签名之后它能调用什么、出事后怎么查、怎么收住，仍然是授权服务器、资源系统和日志表要回答的问题。

## 参考资料

- [Anthropic 原文：Workload Authorization Grant: an open standard for secure agent access](https://claude.com/resources/articles/workload-authorization-grant)
- [IETF 草案 draft-carleton-workload-authz-grant-02](https://www.ietf.org/archive/id/draft-carleton-workload-authz-grant-02.txt) 与 [Datatracker 页面](https://datatracker.ietf.org/doc/draft-carleton-workload-authz-grant/)
- [MCP ext-auth：Workload Identity Federation 扩展](https://github.com/modelcontextprotocol/ext-auth/blob/main/specification/experimental/workload-identity-federation.mdx)
- [Claude Managed Agents：Accept workload authorization grants](https://platform.claude.com/docs/en/managed-agents/accept-workload-authorization-grants)
- [Claude Tag：Connect an authorization server](https://claude.com/docs/claude-tag/admins/federated-access/authorization-server)
- [PostHog：Connect Claude Managed Agents with a workload authorization grant](https://posthog.com/docs/workload-identity/claude-managed-agents)
- [oauth.net：Workload Authorization Grant](https://oauth.net/workload-authorization-grant/)
- [WorkOS：What is WAG? The Workload Authorization Grant for AI agents](https://workos.com/blog/what-is-workload-authorization-grant-wag)
- [Permit.io：Anthropic WAG: Agent Identity Is Not Agent Authorization](https://www.permit.io/blog/anthropic-workload-authorization-grant-ai-agents)
- [OpenID Foundation：Announcing the Agent Auth (AAuth) Working Group](https://openid.net/announcing-the-agent-auth-aauth-working-group/)
