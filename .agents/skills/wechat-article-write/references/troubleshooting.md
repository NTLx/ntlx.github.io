# 排错

先读实际错误，回到产生当前输入的 owner，修正 artifact 或补充证据，再运行 controller 重试同一 Gate。路径从仓库根目录
解析；跨步骤失败时回到产生该输入的 Step。Main 读取 bounded diagnostic，也可按 Step 5 repair contract
读取当前 HTML 以完成 content-preserving 修复。

REVIEW_REQUIRED 保留原待办。按 .agent-review.json（若有）回查本次差异，确认无误后用原参数追加 --reviewed 和本次摘要。变更文件后重新审阅。

一般 diagnostic 收敛为 summary：counts + bounded samples。Claim diagnostic 提供具体句子及行号；大结果保留在当前私有 post 的 .claim-diagnostic.json，按需读取而非反复重跑。
Step 5 structural parity 的完整错误集只在 validator 内存中计算，不持久化 debug JSON、trace 或完整 log。

统一恢复原则是 `Retry locally before changing context`。普通失败由 Main 修复并重跑；Step 5 的首次
gzh-design 局部 structural/integrity failure 必须先使用当前 HTML、frozen source 和 diagnostic 做
owner-local repair。重试与停止条件统一见
[adapter-gzh-design.md](adapter-gzh-design.md#owner-local-repair)。只要 diagnostic 指向上游 artifact，必须回到真正
owner，不能让 gzh-design 或其它 Skill 代修。

| 症状 | 处理 |
|---|---|
| Step 1 证据缺口 | 按策略判断：tutorial 本地证据充分可继续；reader-response 缺背景是 warning；news-digest 补外部核验；需要时使用 research child |
| Step 2 H2/frontmatter 失败 | Main 修复 draft/content invariants → Step 2 Gate |
| Step 3 hash 不新鲜（router 在视觉/构建派发前阻断） | 优先恢复已冻结 draft；若有意修改，回到 Main 编辑 → `humanizer-zh` → Main 复核证据 → Step 3 Gate，再恢复 Step 4。已有发布证据不清除；已发布内容变化按更新任务处理 |
| Step 3 账本覆盖失败 | 改写未覆盖的主张，或在 `understanding-brief.md` 账本登记来源片段 / derived / rhetoric → `advance.mjs` 重试原子 Step 3 Gate；无需重新调用 Humanizer 或 Step 1.8 |
| Step 1.8 / 写作前账本结构失败（`LEDGER_INVALID` / `LEDGER_AMBIGUOUS` / `LEDGER_NO_ROWS`） | 控制器已在写作前拦截并返回文件绝对行号 `line` 与 `fix`（多个同名账本需合并，围栏示例不算事实行）。直接修 `understanding-brief.md`；在 Step 1 内可继续当前 research 动作，不要无谓重跑 Step 1.8 导致进度回退 |
| Step 3 账本缺失或行不合法 | 控制器优先返回 `ledger_errors`（含绝对行号、code、fix）和 `owner: research.understand`；只改账本行本身时不重跑 Humanizer。只有真正退回 Step 1.8 时才重跑 `validate-understanding.mjs` |
| 同一句多主体同值未覆盖（如「甲增长29%，乙增长29%」） | 查看 `diagnostic.groups`：一个分组保留两个坐标；分别登记 `甲增长29%` 与 `乙增长29%` 两行或登记完整句，不要只写 `增长29%` |
| 同数值不同时点（`timing-or-qualifier-conflict`） | 数值相同但事件时点不同（如把 Demo Day 的收入写到进 YC 时）→ 回一手来源核对真实时点；原文支持哪个时点就只写哪个，不得用 `fact:` 强行放行 |
| Step 4 缺图、比例或 source 不一致 | Main 调用对应 visual Skill → `visual-draft.md` / 最终本地 raster → Step 4 Gate |
| Step 4 visual-draft 文字漂移 | 从冻结 `draft.md` 干净副本重新集成图片，交回同一视觉 Skill → Step 4 Gate |
| Step 4 重复初始化 | ALREADY_INITIALIZED / RESUME_EXISTING 保留已有 artifact 与 state；核对 freshness 后继续 |
| 封面在 Step 5 后改变 | Main 重审封面 → Step 4 Gate → prepare 复用 image-map → HTML 校验 / finalize；正文 hosting 不重跑 |
| 图片太大或格式不兼容 | `baoyu-compress-image` → 检查最终 raster → 更新引用（若扩展名改变）→ Step 4 Gate |
| mandatory Skill unavailable | 当前 unit `BLOCKED`，不使用 fallback |
| Step 5 prepared | Main → `gzh-design` → HTML validator/preview → build-finalize Gate |
| gzh 或 Step 5 Skill-owned structural/integrity 失败 | Main → same `gzh-design` Skill → owner-local repair → native validator/preview → finalize |
| native validator 失败 | `--fail TOKEN --failure-class native-validator/<class> --diagnostic <summary>`；仅在 `repair_allowed: true` 时执行 `--repair build.layout`；成功后 `--complete TOKEN --validator-passed` |
| owner-local repair 仍失败 | 缺陷集合不变（`progress: none`）或引入回归（`progress: regressed`）即 BLOCKED；缺陷减少（`progress: improved`）则允许下一次局部修复，直到总修复预算耗尽；不自动整页重做，不切换主题 |
| 图床网络失败 | Main 重试 `github-image-hosting` → Step 5A Gate |
| primary source already published | 按 originality-policy 更新已有文章或停止；多来源任务仅在实际移除已覆盖写作对象后重跑，不能改 provenance 绕过去重。经用户明确授权时用 `advance.mjs <date-slug> --update-existing <blog-slug>`；其他同源文章仍阻断，目标被改/移动/来源不符也阻断，渠道分别授权 |
| layout 诊断的 `freshness: FILE_CHANGED_NOT_REVALIDATED` | clean HTML 已变、上次诊断尚未重验；用 `retry_command`（`--repair build.layout`）重新派发并重跑原生 validator/preview → `--complete TOKEN --validator-passed` |
| layout 诊断的 `freshness: UPSTREAM_FROZEN_INPUT_CHANGED` / `TARGET_REMOTE_DRIFT` | 冻结输入或目标文章已被改动，交还上游 owner / 重新核对目标；不在本处局部修复 |
| specialist artifact 需要修改 | 回到原 Skill owner，以 frozen input 重做 → 原 Gate |
| 发布失败 | Main 运行 `advance.mjs <date-slug> --channels <authorized>` → 只恢复失败的 blog/WeChat 子状态 |

建议的 Step 5 structural diagnostic：

```text
WECHAT_STRUCTURAL_PARITY_FAIL
failure_class: structural-parity/<missing|moved|heading|image|mixed>
missing_blocks: <count>
moved_blocks: <count>
heading_mismatch: <count>
image_mismatch: <count>
samples:
- <sample 1>
- <sample 2>
- <sample 3>
```


Controller 失败后默认重跑当前确定性 Gate。已报告的 native layout failure 或明确归属 layout owner 的 parent Gate failure 必须显式 repair，不自动重新派发或重跑未修复的 Gate。Unicode diagnostic 若找到相近文本，会给出 Unicode code point、block/section 内偏移和短上下文；这是定位提示，不是自动修复，也不是原始 HTML 字节偏移。若需要前面的语义 owner，使用 `--repair <action-id>`；visuals / gzh layout 局部修复后回到失败 Gate，不重新执行其它已完成的视觉 owner。未发生发布活动时，若故意修改上游冻结内容，先保留产物，再以 `state.mjs fail <slug> <owning-step> <reason>` 清除旧控制游标并请求回到真实 owner（禁止手工 done），调用 controller 恢复。已有发布活动时不得用通用 fail 回滚发布检查点，按明确的更新或恢复任务处理。若当前有未解决的外部写入，先核对发布证据，不回退或重复发送。陈旧 `.workflow.lock` 只在核实记录的进程已退出且没有并发调用后移除。

博客 VERIFY_FAILED 直接查看返回的失败摘要；需要更多证据时读取当前 post/blog-verify.log 的命中段，不重复执行完整验证。已创建 commit 时优先核验完整 SHA、目标内容和 origin/main；短 SHA 由 reconciliation 解析。不得从模糊的 push 错误推断没有外部副作用。

Both controller and repository publication locks now use the same owner-aware lifecycle. Catchable termination signals and ordinary exits release an owned lock only if child activity is settled. A crash, forced kill, child interruption/timeout, incomplete owner record or unknown child activity may leave one; never infer safety from elapsed time or a missing PID alone. Verify no writer or child is active and reconcile existing Git/WeChat side effects before manually removing a stale lock. Do not remove a live or foreign-host lock.

### Humanizer editable body recovery

Pending humanization.humanize exposes a token-scoped editable_body. Reuse that exact file on resume; never edit the canonical draft directly or overwrite the original snapshot. If completion reports draft changed outside the editable body, preserve the conflicting bytes privately and reconcile against the exact pre-humanization snapshot, then acknowledge the same token. Do not initialize a new article or bypass the freeze Gate. In-flight cursors issued by an older workflow revision must be completed or reconciled using that revision before upgrading.
