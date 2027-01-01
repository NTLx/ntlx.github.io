# 构建与发布

## Build

正常执行由 `advance.mjs` 复用 hosting preflight 与 artifact freshness，跳过 FROZEN hosting 和已准备的 source。单独诊断可用 `step5-build.mjs <date-slug> --hosting-status`；局部修复见 [adapter-gzh-design.md](adapter-gzh-design.md#owner-local-repair)。

Main 直接调用 `github-image-hosting`，将 `visual-draft.md` 实际引用的最终 `imgs/` raster 集合、业务 folder `wechat-articles`、稳定命名前缀和
`image-map.json` 输出路径传入其当前 SKILL.md 契约，由该 Skill 生成 manifest。它负责 repo 配置、远端
状态、冲突、重试和 CDN URL。

路由器发出的 prepare 命令不执行上传、不访问 GitHub API、不定位第三方 uploader，只消费 `image-map.json`，完成本地图片
引用替换并生成 `article.md`、`article-wechat-source.md`。构建输入为 `visual-draft.md`，不改写冻结的 `draft.md`。随后 Main 按 adapter-gzh-design.md 调用 `gzh-design` 生成原生 clean HTML 和 matching preview；Skill 自己完成主题选择、validator 和 preview，controller 自动运行 `--finalize-only` 生成稳定发布名。
finalize 只做 repository-specific structural/integrity Gate，不修改 HTML。

最终保留：`article.md`（CDN 图片、博客链接）、`article-wechat-source.md`（本地图片、纯文本 URL）、
`article-wechat.html`（gzh-design HTML）。Step 5 记录 deterministic artifact hash；draft 改变时必须
回到 Step 3。文本 identity 为 `draft_sha256`，hosting identity 为
`hosting_scope` 与 `imgs_sha256`（历史 manifest 使用 `visual_draft_sha256`）；发布 freshness 另纳入 root cover 的文件身份和内容 hash；继续记录 `image_map_sha256`、`article_sha256`、
`wechat_source_sha256` 和 `wechat_html_sha256`。Specialist auxiliary 文件与 candidates 不进入 hosting 集合。

Step 5 finalize 后 `image-map.json` 与双轨产物即冻结：manifest 仍新鲜时 `--prepare-only` fail closed。
微信轨恢复只能重新调用 `gzh-design` 并运行 `--finalize-only`，不得重跑 hosting 或 prepare；只有回退到
Step 3/4 让 manifest 变旧，才允许重建。

## Publish

只执行用户授权的渠道；已完成渠道跳过，单渠道任务在该渠道确认后结束。双轨任务 controller 按 blog-first 顺序执行 blog publish、Pages reconciliation、WeChat prepare、`baoyu-post-to-wechat`
和 finalize。博客先运行 `publish-blog.mjs`：写入公开文章后，它直接复用仓库唯一的 `npm run verify`
契约，再 commit/push 与记录状态；不要在 Parent Skill 内复制 `check:tags` 等仓库 policy。push 成功只证明
remote commit 已存在，不代表 GitHub Pages 已 deploy，也不得把 blog 标成 `done`。随后 controller 运行
`reconcile-blog-deploy.mjs --wait`，把该 commit 与 `deploy.yml` workflow 绑定，并在 workflow success 后
探活 canonical `sourceUrl`；两项都成立才写 `site_deployed: true` 和 `publish.blog = done`。CI 明确失败、
等待超时或部署证据不可得时保留可恢复状态，不得以 push 代替上线证据。

博客状态经部署证据确认 done 或明确 blocked 后，才构建微信 capsule；仅微信授权的任务不触发博客发布，博客仍 pending/failed 时报告 blocker，不擅自修改状态。`publish-wechat.mjs --prepare-only` 只消费
`article-wechat.html` 并生成 canonical `sourceUrl` 的 UTM，同时输出 `input`、`title`、`summary`、
`author`、`cover`、`source_url`。Main 调用 `baoyu-post-to-wechat` 时必须把这整个 capsule 作为冻结输入
显式交给 Skill，不能只传 HTML 路径并依赖它从 HTML 重新推断标题等元数据。该 Skill 仍读取自己的
`SKILL.md` 与项目 `EXTEND.md`，选择 API/browser/remote-api，获取 token，上传图片和 cover，并创建草稿。
有原生 Skill 调用工具时优先使用；否则 Main 加载已安装的 SKILL.md 并完整执行其原生流程，包括其明确记录的发布入口命令。不得脱离原生流程自行拼装内部命令；父级生产脚本不得依赖第三方实现路径。原生前置条件无法满足时 BLOCKED，不尝试外部写入。以原生真实成功回执为草稿创建依据，API 模式须有 Media ID；不强制登录后台二次核验。创建草稿不等于群发。发布前检查完整 capsule、图片引用与原生上传诊断；发现图片上传失败不得把交付描述为完整。若草稿已创建，不因核验不足重复创建。

有正文图片时，API 发布通过 native-command.mjs 包装原生非交互命令，保留原生参数与确认。完成时同时传 --media-id 和 --image-evidence <log_id>。本地检查核对标题、草稿 ID、上传顺序与次数、失败日志和完成标志，只证明原生上传过程，不证明服务端像素。浏览器模式或日志缺失时，仅在实际回读该草稿（或用户核实）后可用 --image-evidence readback-N，N 为实际正文图数，不含封面。先核对图序、内容及微信托管地址，不能从本地预期数推断。回读每个 img 优先取 data-src，缺省时取 src，同一标签只计一次。无法核实时保留原 token 和已创建状态，不删除、不重发。修复现有草稿后用同一 token 和原草稿 ID 报告实际回读结果。

可选的只读回查在原完成命令中使用 `--media-id <id> --image-evidence draft-get`，通过环境安全提供 WECHAT_ACCESS_TOKEN，不在命令或日志写令牌。仅调用一次 draft/get，核对单篇标题、正文图数、微信图片域名和两端均有的 alt。server_verified 仅代表这些检查，缺失或重复的 alt 无法证明图序，也不证明像素。失败后仍需核对同一草稿，无需另行登录或重新创建。

原生发布前按冻结 HTML 核对正文图片顺序、数量、可读性及封面。若原生流程发生转码或压缩，优先检查实际转换产物（若可访问），尤其是文字密集图；不可访问则明确记录未核验，不把原图检查冒充转码检查。原生回执与上传日志中若有图片失败、遗漏或数量不一致，即使返回 Media ID，也仅报告草稿已创建、内容完整性存在缺陷；不得重新创建草稿来修复。无上传诊断时完整性为未独立核验，不推断全部图片成功。报告分别列出草稿创建、图片完整性、最终视觉核验和未群发。

博客验证失败时保留锁与提交归属校验流程，排查实际失败项。不得为了发布修改性能预算、手改状态、直接调用状态标记函数或手工推送绕过验证。

失败时重新运行 `advance.mjs <date-slug> --channels <authorized>`，只恢复需要的博客部署确认或微信子状态。博客 commit 已 push 时不得重新
发布文章来“碰碰运气”；直接重跑 reconciliation。`publish_result.blog.site_deployed` 为 `true` 才代表
线上已确认，`null` 表示证据不足，`false` 表示已观察到明确失败。

新 Step 4 完成时记录视觉稿、冻结正文、全部最终 raster、封面及 outline 的 identity；进入 Step 5 前重新核验，防止已验收产物在 hosting 前被替换。历史 v2 state 若未记录此字段，沿用原有 Step 5 校验，不虚构历史哈希。

Step 5 artifact manifest is v4; pipeline business state remains v2. Older manifests cannot
authorize finalize or publish. A v3 manifest may still establish FROZEN hosting when its visual
inputs match; the existing image map and track outputs must still match their recorded hashes.
Rebuild the publication manifest after Step 4 without re-uploading
unchanged body images. Completed channel state remains independent.

封面替换会使发布 freshness 失效。只要 `visual-draft.md` 和 `imgs/` 未变，hosting 保持
FROZEN。Main 重新打开最终封面并通过 Step 4，再运行 prepare（复用原 image-map）、HTML 校验与 finalize。
扩展名变化不修改冻结稿或视觉稿；Step 4 校验实际根封面，Step 5 仅在派生稿中同步 coverImage。新 manifest 的 hosting identity 绑定顶层最终 raster 名称/字节和发布命名空间；旧 manifest 沿用原匹配规则。
即使封面仍存在、格式正确，也不能直接用旧 manifest 发布。


### 外部副作用恢复

Controller 持有待执行任务 token，不在调用之间持锁。同一文章只允许一个活跃执行者；不同 Harness 可顺序接手，不能并发操作同一篇文章。微信任务首次派发后若中断，后续不自动重新派发；优先检查已有原生成功回执，必要时由用户确认既有草稿，确认既有成功才用 `--complete <token>` 携带 media ID 或浏览器模式的 `--confirmed-draft --native-mode browser`。只有取得未创建的证据才用 `--retry <token>`。若原生前置条件失败且尚未尝试创建草稿，使用 `--fail <token> --failure-class native-prerequisite --diagnostic <evidence>` 记录未尝试状态，再修复并重试。`native-result-reported` 是原生结果经执行者转达，不等于 controller 独立访问微信核验。

博客 commit/push 中断时核对仓库路径、提交与远端，不覆盖已有文章，不重跑原发布脚本来重新 commit。若确实未写入且不存在冲突文件，`--retry <token>` 可恢复；若已存在 commit，则手动恢复该 commit 的推送，使用已验证的 commit 运行 reconciliation 恢复业务状态；若 push 后在 Step 6 检查点写入前中断，Step 5 状态下允许 `reconcile-blog-deploy.mjs <slug> --commit <verified-sha> --wait`，失败证据不推进状态。已授权的博客状态仍需部署证据。

博客写入前由发布脚本持 Git common-dir 本地锁，迁移明确已忽略且未跟踪的旧备份，检查暂存/工作区与 origin/main，必要时安全快进，重新检查同源文章；只提交当前目标路径。验证失败保留精确目标哈希供同一任务恢复，不重建文章。完整 verify 日志位于 post/blog-verify.log，返回短诊断。远端竞争仅在单个本次 commit、远端为已知基线快进、无目标/管线重叠时允许一次 rebase，之后重新完整验证；网络错误先核对远端是否已包含 commit。锁遗留时核实进程已退出再移除。任何未知或冲突状态均停止，不 force push。

升级提示：workflow revision 变更前完成旧版尚未确认的任务；旧游标存在待执行外部副作用时，先按旧版本核实并恢复，不删除 token 或重发。rebase 后若完整 verify 未通过，修复并重新验证该 commit 后才允许恢复推送。已确认的部署不允许被不同 commit 的 reconciliation 覆写。

The common-dir lock uses the same process-owner lifecycle as the article controller; a catchable termination releases its owned lock only if child activity is settled; forced kill or uncertain child activity requires explicit reconciliation. Locks are not distributed coordination or permission to replay external writes.

## Authorized update

When `advance.mjs` was started with `--update-existing <blog-slug>` (an explicitly authorized
in-place revision), `publish-blog.mjs` may overwrite only the recorded target path: it validates
the target path, the original target digest and the authorized `blog` channel before any write,
backs up the existing file under `posts/.backups/`, and makes a single-file commit. A revision
whose rendered content is byte-identical to the live article is not re-committed and does not
refresh the date. The default create path never auto-overwrites.

## Failure classification and bounded retry

Pre-write preflight failures are classified in the output as
`publish-blog: preflight [<code>]: ...` where `<code>` is `remote_read_transient`,
`auth_failure`, `worktree_conflict`, `existing_commit`, `upstream_changed` or `unknown`.
Only a confirmed-safe remote read (`fetchMain`) retries once on a transient network error;
no commit or push is retried. A verify failure after an authorized update write is resumed
on the next run from the saved target/content hash (not misread as third-party drift). An
update whose rendered content is byte-identical to the live article records the existing
commit and does not create a new commit.


## 结束前的后台任务清点与用量复盘口径

在报告 `DONE` 前，清点本次运行创建、归属明确且已被替代的后台任务（重复生成、废弃抓取等），通过宿主原生任务句柄确认退出；对正在写外部平台或结果未知的操作先核实，绝不打断重发，也不按进程名批量 kill。能减少的由废弃后台任务触发的发布后模型唤醒应降为 0；宿主自身的通知机制无法完全观测时如实说明，不承诺拦截全部通知。

离线复盘计量（可选，绝不写入 `.pipeline-state.json`）：
- 用 `evals/normalize-host-jsonl.mjs` 只提取会话/请求 ID、时间戳与 token 字段，再用 `evals/analyze-run.mjs` 分开统计主任务生产、完成后唤醒（post-completion wakeup）与复盘窗口；缓存读、未命中、缓存写、输出分别列出，按字段对账，只对全部四个核心字段都匹配的结果标 `independently_verified: true`。未完成对账时不报任何节省百分比。

## Waiting for the controller

Completing build.layout can continue through verification, deployment and reconciliation before returning publish.wechat. If the host backgrounds it, follow that exact job's completion event or nonblocking status. Never start another controller, sleep loop or artifact waiter alongside it. The capsule lives in workflow_cursor.wechatCapsule. No separate capsule file is expected.

