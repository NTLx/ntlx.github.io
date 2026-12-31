# 图片策略

## Native design and generation

1. For every new image, including cover, lead, body, auxiliary images and retries, use the installed `.agents/skills/baoyu-infographic/references/styles/hand-drawn-edu.md` verbatim. Read native_visual.read_first. This task-specific style supersedes conflicting palette, rendering, mood and style defaults. Do not inject a parent palette or mix templates. Keep native backend, aspect, language, reference handling, confirmations and serial execution.
2. Use native_visual.argv. For a cover or local image save a short statement of the subject or relationship under work_dir/prompts/<name>.md and substitute its absolute path for <content.md>. No scene-by-scene instructions, layout, typography, negative prompts or second prompt expansion. The lead takes the entire frozen draft.md directly, never an outline or rewritten summary. The wrapper automatically saves the actual input under the owner's prompts/ before invoking Baoyu. Keep inputs and receipts private. Use the same content file on retry, never feed the assembled input back.
   Inspect the first result for original terminology, numbers, negations, attribution and qualifiers.
   Only after a confirmed error, append `--lead-correction '<prior-image-path>' '["原文短语","另一处原文"]'`
   to native_visual.argv, using an absolute path to the previous verified generation and a different output.
   Supply only the shortest exact passages that correct observed errors, without styling or other instructions.
   Recheck the whole regenerated result. Never patch pixels or use the correction option on first generation.
3. Replace <final-raster> with the absolute target. Keep the emitted cover --ar once. Keep the emitted lead aspect. Supply the native aspect for body images as appropriate. Retain source images and direct evidence unchanged. Inspect the result. Do not synthesize logs.
4. On timeout inspect target, native logs and known lock owner before retry. An exited process group does not prove the provider stopped. Do not delete shared locks automatically. Never resubmit uncertain generation blindly.

### Reuse only

When authorized and all local explanations are covered, still use the native illustrator outline. Count every reused body image in image_count with its own Illustration entry, excluding cover and lead. Select density using the installed native ranges for the actual count. No generation call for copied sources. Record downsizing, cropping or proxy provenance and inspect readable detail. Never call a proxy derivative original bytes.

For dual delivery, avoid extra lossy conversions when the native settings allow keeping a readable, upload-compatible PNG or JPEG. Never override user configuration to force byte equality. Inspect dense text before and after local compression. A successful upload does not verify pixels after platform conversion.

## Global raster generation serialization

Raster generation is globally serial. Main invokes only one raster-producing Specialist at a time;
owners run sequentially in the order emitted by the router. an owner must finish its current
generation, inspection and immediate retry before the next owner. Main MUST NOT dispatch concurrent
owners, and do not issue parallel generation tool calls. Retries remain inside the same serial lane.

The illustrator's `generation_batch_size: 1` controls serial raster dispatch, not per-image user
approval; `baoyu-image-gen` caps `batch.max_workers: 1` independently of provider defaults.
Main reviews every exact final raster before Step 4 can pass.
All generation and Step 4 commands run from project root so native backend resolves project
configuration rather than environment defaults; Step 4 enforces this preflight.
Compression is downstream processing and does not weaken this generation serialization contract.

## Native invocation details

1. Cover — `baoyu-cover-image`: pass final draft and the project quick-mode request. Convey the topic only, with no cover text.
   Normalize selected output to exactly one root `cover.png` / `cover.jpg`. Do not change frozen draft.coverImage; actual root cover is authoritative in Step 5. Inspect and finish
   owner-local retry before moving to the next raster owner.
2. Lead — `baoyu-infographic`: use the complete frozen draft with the shared style. Pass `--no-confirm` to the owner. No separate analysis.md or structured-content.md is required. Integrate chosen raster as `imgs/00-infographic-core-summary.*`, first body
   image after opening prose and before first substantive H2.
   Treat this as a stand-alone high-density visual explanation of the entire article. Start from the
   strongest conclusion and connect the underlying mechanism, evidence, decision implications and
   important limits as applicable. Use labels, units, contrasts and relationships grounded in the
   frozen draft. A tutorial may need a decision path; an interview may need a synthesis across themes.
   Inspect at phone width. A reader should recover the central reasoning without reading the article.
   Reject decorative posters, contents lists, isolated examples, unsupported precision and tiny type.
   Improve hierarchy or remove low-value decoration before sacrificing meaningful content.
   Body images explain a specific local point. Never count the cover or lead as such. Finish any infographic regeneration before invoking the body illustrator.
3. Body — `baoyu-article-illustrator`: pass `visual-draft.md`, `直接生成` and
   relevant semantics/evidence; pass the actual source reuse instruction when present (otherwise identify reuse as a project preference), `original_source_assets` from the task payload, which claims
   each source figure supports, and which claims are not yet visually explained. Preserve existing lead,
   do not duplicate it or alter prose. Do not select density or invent counts — the native Skill chooses
   its own density/outline using its `Purpose` field per figure to explain why an additional generated
   image adds clarity beyond the original figures and lead. Cover and lead fulfil their own contract independently.
   Main must execute its current `SKILL.md` workflow as the authority for body illustration analysis, native
   outline, generation and insertion. Record hand-drawn-edu and its native palette in the outline for generated art. Do not restate or replace its density/image-count semantics.
   Main must not select density, invent a substitute `imgs/outline.md`, override image count or
   invent a zero-image exception. Cover and lead do not count as body illustrations.

All three owners call `baoyu-image-gen` through their project backend configuration; backend owns
provider/model/transport/retries. Main must not bypass native owners by direct runtime generation or
direct backend calls that imitate them. Reuse fresh completed visual work on resume; inspect its
actual output and native completion rather than regenerate a valid asset merely because of resume.

## Evidence reuse

Source evidence is never regenerated or restyled to fit the design.

正文已有高价值原图直接承载讨论结果时优先复用。来源依据保留在 `materials.md`、
`understanding-brief.md` 和文章上下文中，交给 illustrator 分析。若正文引用 Figure/Fig./图/Table/表 N，
逐项核对 source 编号、caption、正文 claim、最终本地图片，四者必须对应。下载、转换或裁剪后
检查清晰度、完整性、裁切、时效性和误导风险；禁止把生成重绘当作原始证据。
没有合适原图时交给 illustrator 判断视觉辅助形式。

## Native WeChat body preview

When WeChat is requested, prefer retaining the original PNG rather than adding a lossy intermediate for blog size. Run the build.layout wechat_body_preview_argv (review-image.mjs SLUG --wechat-body) using the installed baoyu-post-to-wechat script dependencies. It invokes the same processor locally on the final body rasters. Inspect the returned file paths, especially dense text. This is neither an upload receipt nor proof of server pixels. If dependencies are unavailable, report preview as unverified. Keep previews private and never swap them into the approved article.

At review, check that capabilities and limitations are not confused and that dense lettering is legible.

## Final raster review and compression

Locate figures via captions, PDF text and contact sheets before high-resolution extraction.
Review selected originals at useful resolution. Zoom into doubtful details without repeatedly loading
unchanged crops. Recheck converted outputs independently, including the mobile lead and static fallback.
When explicitly asked to compress or facing a channel restriction, set --review-compression before
acknowledging illustration. Routine automatic skips do not waive any final review.

Main MUST visually review the exact final root cover and every referenced local image, including reused
source images. Start with a bounded preview derived from those exact final bytes, not a generated prompt,
placeholder thumbnail, MIME or filename. Use `bun run .agents/skills/wechat-article-write/scripts/review-image.mjs <date-slug> <post-relative-image>`
(default bounds 768×1200, no enlargement); open the returned preview. If evidence or lettering is unresolved,
use `--crop left,top,width,height` for original pixel detail, or the native original viewer. Preview generation
is not semantic review; if necessary detail cannot be inspected, BLOCKED. Identical source SHA-256 may reuse
a prior inspection for the same purpose; changed bytes need fresh review. Private `.review-previews/` never enters hosting or output.
按原文核对图中参数、数字方向和限定条件（如“可能下降”不能改成“可提升”）。手机正文宽度下应能读懂主结论；过密或失真时只反馈具体问题给原技能重试，首图仍传全文。
检查 semantic match、中文文字、可读性、构图、裁切、虚构元素、明显生成瑕疵、
hand-drawn-edu style coherence 和实际解释价值。证据原图以真实性为先；核心证据不清楚则更换或放弃。
文字错误和 tone deviations 交回同一 owner 定点重生，附具体问题与原生配置；禁止程序化
paint-over 或绕过 owner 调用 backend。

Protect the root cover. For distinct body outputs use native --keep; -o alone can move the original.
Check the final mapping and preserve backups outside the published set.

The `visuals.compress` task payload includes `compression_assessment` computed from actual bytes, dimensions,
format and alpha channel for every referenced raster plus the root cover, with per-file `recommended_action`
(`skip-compression` vs `consider-native-compress-only-if-benefit-confirmed`) and a concrete reason.
When `skip_all_suggested` is true and the user did not request compression and no platform size/format rejection
occurred, use `--skip TOKEN` immediately instead of running a compression pass. Note that WeChat API upload has
its own body-image processor targeting ~1 MiB for inline body uploads (cover/browser paths may differ), so do not
pre-compress to an assumed quality-82 or size limit for every channel. If compression IS run, low-benefit
same-format outputs are automatically rejected by `visual-asset-sync.mjs`; cross-format outputs that grow in size
are rejected without an explicit `formatCompatReason`. Never leave stale image references behind.

仅在过大、平台格式/大小拒绝、用户要求优化或发布性能需要压缩时，调用唯一 owner
`baoyu-compress-image`。不要自行调用压缩工具；优先同格式，扩展名变化时保存原生 JSON 输出至当前 post 的 `compression-results.json`（单 result、result 数组或 files 数组），由 controller 按实际 input/output 同步引用与 outline、迁移对应原图备份到 `imgs/candidates/`。不可修改冻结 draft。只处理明确映射的文件，不移动无关候选。
重新检查实际最终压缩 raster（可用上述逐字节派生预览和必要原尺寸裁切）后再通过 Step 4；否则跳过压缩。优先让 native owner 输出适合发布的最终格式，避免无收益的重复转码。

## Final artifact hygiene and machine Gate

`draft.md` 在 Step 3 后冻结且无 Markdown image nodes。Step 4 initialize-only 从精确副本开始；
ALREADY_INITIALIZED / RESUME_EXISTING 保留已有文件与状态。只允许给 `visual-draft.md` 增加本地
Markdown 图片，不得修改正文、H2、URL、引用、代码、参考资料或 semantic frontmatter。
`imgs/` 顶层只放最终引用 raster；`imgs/outline.md`、`imgs/prompts/`、`imgs/candidates/` 为
Specialist auxiliary，排除在 hosting 和业务状态外。

`step4-images.mjs` 验证冻结 draft hash、image-only parity、root cover 唯一性与 MIME/比例、
头图唯一性和位置、所有图片路径/可用 raster，以及 installed illustrator native outline/density
与实际非 lead 图片的完成性。不另设父级插图数量，控制器在压缩前核对原生调用的实际输入输出，文件记录本身不能证明设计判断。
视觉语义由 Main 审核；封面改变时重审并通过 Step 4，再 prepare/finalize，正文未变则 hosting FROZEN.

## Execution economy

用原生封装命令逐张生成和检查。只回传文件路径与必要诊断。
使用 `bun run .agents/skills/wechat-article-write/scripts/review-image.mjs <date-slug> --all-final` 批量准备最终图像的精确字节预览索引；逐张打开并审核，必要时原始像素裁剪。不把预览索引当作审核证明。

### Layered review

按目的选择预览层级，不要用一张高分辨率原图完成所有判断：

1. **L1 整体风格**（配色、构图、多图风格是否一致）：`review-image.mjs <date-slug> --all-final --contact-sheet`，把全部最终图拼成一张缩略图，一次视觉输入判断整套风格。拼图不能替代单图细节检查。
2. **L2 单图可读性**（移动端正文宽度下的文字大小、版式）：逐张打开 `--width 512` 或默认 768 的预览。
3. **L3 细节核验**（错字、数据标签、图表坐标）：`--crop left,top,width,height` 原尺寸裁剪，或打开原始像素。

同一源字节（相同 SHA-256）且审查目的相同的图，可以复用已有检查结果；字节改变（例如压缩重编码后）必须重新检查最终交付图，确认无明显质量退化。

对于无需交互的原生 CLI 可使用 `bun run .agents/skills/wechat-article-write/scripts/native-command.mjs <date-slug> -- <native executable> [args...]` 捕获输出。保持原生执行参数和 CWD；只读取所需 JSON 字段或失败行，不能将成功退出当作实际图片或外部发布成功。

扩展名转换尚未由 controller 同步时，不要用 --all-final 读取旧引用。压缩 owner 依据实际 native JSON 的 output 路径，在 ACK 前用 `review-image.mjs <date-slug> --files <post-relative-image>...` 批量准备变更后 raster 的预览并逐张检查；未改变字节且同一目的的已有检查可复用。ACK 后 controller 同步路径，最终 Gate 仍按实际引用验证。
