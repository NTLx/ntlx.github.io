#!/usr/bin/env bun
/**
 * 博客发布轨（Step 6.1）
 *
 * 行为:
 *   1. 校验：frontmatter 含 title / date / summary / category（6 枚举内）
 *   2. 确定 blog slug：优先 --blog-slug，其次 frontmatter.blogSlug，最后从 date-slug 去日期前缀
 *   3. 转换：summary→description、加 $schema: starlight、删管线专用字段
 *   4. 写入：src/content/docs/articles/<slug>.md
 *   5. 发布前验证：npm run verify（与 GitHub Pages CI 的仓库级 Gate 对齐）
 *   6. git add → git commit → git push
 *   7. push 成功只记录为待部署确认；由 reconcile-blog-deploy.mjs 确认 Pages + 最终 URL 后才算 done
 *   8. push 失败 → 生成 RESUME.md，commit 不丢失
 *
 * 用法:
 *   bun run publish-blog.mjs <date-slug> [--blog-slug <ascii-slug>] [--no-push] [--no-build] [--dry-run] [--overwrite] [--allow-non-main]
 *
 * 退出码:
 *   0 成功（--no-push 或 push 失败时也返回 0，并把博客发布状态标记为 blocked）
 *   1 参数错误 / 未知 flag；2 frontmatter 校验失败；3 构建失败；4 git add/commit 失败；5 目标文件已存在；6 非 main 分支
 *   7 管线实现（.agents/skills/wechat-article-write）存在 tracked modification
 */

import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, lstatSync } from "node:fs";
import { resolve, dirname, relative, basename, sep } from "node:path";
import { lockedSpawnSync as spawnSync } from "./process-lock-lib.mjs";
import { assertStepPrerequisite, markBlogPushed, markBlogBlocked, markStepFailed, readState, saveState, markBlogCommitted } from "./state-lib.mjs";
import { postsRoot, repoRoot } from "./path-resolver.mjs";
import { VALID_CATEGORIES, ASCII_SLUG_RE } from "./validation-lib.mjs";
import { parseFrontmatter, extractBody } from "./frontmatter-lib.mjs";
import { parsePrimarySourceUrlsFrontmatter, normalizeSourceUrl } from "./source-provenance-lib.mjs";
import { isAmbiguousArticleSlug } from "./same-source-lib.mjs";
import { assertFinalizedArtifactFreshness } from "./artifact-integrity-lib.mjs";
import { digest,git,gitText,gitAncestor,fetchMain,requireClean,lockRepo,migrateBackups,assertNoDuplicateSource,verifyRepo,classifyGitFailure } from "./blog-git-lib.mjs";


function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: "inherit", encoding: "utf8", ...opts });
  if (r.status !== 0) {
    process.stderr.write(`publish-blog: ${cmd} ${args.join(" ")} exited with ${r.status}\n`);
    process.exit(opts.failExit ?? 4);
  }
  return r;
}

// 软执行：失败不退出进程，把退出码返回给调用方决定
function trySpawn(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: "inherit", encoding: "utf8", ...opts });
  return r.status ?? 1;
}

function captureStdout(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  if (r.status !== 0) return null;
  return r.stdout.trim();
}

function statusOf(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: "ignore", ...opts });
  return r.status ?? 1;
}

function parseArgs(argv) {
  const opts = { noPush: false, noVerify: false, dryRun: false, overwrite: false, allowNonMain: false, autoRebase: false, slug: null, blogSlug: null, targetPath: null, commitTemplate: null, postDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help") { printHelp(); process.exit(0); }
    else if (a === "--no-push") opts.noPush = true;
    else if (a === "--no-build" || a === "--no-verify") opts.noVerify = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--overwrite") opts.overwrite = true;
    else if (a === "--allow-non-main") opts.allowNonMain = true;
    else if (a === "--auto-rebase") opts.autoRebase = true;
    else if (a === "--commit-template") opts.commitTemplate = argv[++i];
    else if (a === "--blog-slug") opts.blogSlug = argv[++i];
    else if (a === "--target-path") opts.targetPath = argv[++i];
    else if (a === "--post-dir") opts.postDir = argv[++i];
    else if (a.startsWith("--")) { process.stderr.write(`publish-blog: unknown flag "${a}" (typo?)\n`); process.exit(1); }
    else if (!opts.slug) opts.slug = a;
  }
  return opts;
}

function printHelp() {
  process.stdout.write(`publish-blog.mjs — 博客发布编排 (Step 6.1)

用法:
  bun run publish-blog.mjs <date-slug> [options]
  bun run publish-blog.mjs --post-dir <path>  [options]

选项:
  --blog-slug <ascii-slug>  博客文章 URL slug（覆盖 frontmatter.blogSlug，必须纯 ASCII kebab-case）
  --post-dir <path>         posts/ 下的目录路径（替代 date-slug）
  --target-path <path>      目标路径，相对于 src/content/docs/（不含 .md）。优先级：CLI > frontmatter.targetPath > articles/{blogSlug}
  --overwrite               强制覆盖已存在的文章文件（覆盖前自动备份）
  --allow-non-main          跳过 main 分支检查
  --auto-rebase             仅远端快进且本次单 commit、无重叠时 rebase；重新校验再 push
  --no-push                 不执行 git commit/push，状态标记为 blocked
  --no-verify               跳过仓库级 npm run verify（仅限恢复/诊断）
  --no-build                --no-verify 的兼容旧名
  --dry-run                 只输出将要执行的操作，不实际执行
  --commit-template <tmpl>  git commit 消息模板
  --help                    显示此帮助信息

示例:
  bun run publish-blog.mjs 2026-05-16-langchain
  bun run publish-blog.mjs --post-dir posts/2026-05-16-langchain --blog-slug langchain-interrupt
  bun run publish-blog.mjs 2026-05-16-langchain --auto-rebase
`);
}

function buildBlogFm(fm) {
  // 管线专用字段不写入博客文章：coverImage（微信轨专用）、sourceUrl（微信轨引用）、blogSlug（发布定位）、targetPath（自定义路径）。
  const excluded = ["coverImage", "sourceUrl", "blogSlug", "targetPath"];
  for (const k of excluded) delete fm[k];

  // 字段顺序：$schema -> title -> description -> date -> updated? -> category -> tags? -> primarySourceUrls?
  const lines = [];
  lines.push(`$schema: starlight`);
  lines.push(`title: ${quote(fm.title)}`);
  lines.push(`description: ${quote(fm.summary ?? fm.description ?? "")}`);
  lines.push(`date: ${fm.date}`);
  if (fm.updated) lines.push(`updated: ${fm.updated}`);
  lines.push(`category: ${fm.category}`);
  if (fm.tags) lines.push(`tags: ${fm.tags}`);
  if (fm.primarySourceUrls) lines.push(`primarySourceUrls: ${fm.primarySourceUrls}`);
  return "---\n" + lines.join("\n") + "\n---\n";
}
function quote(v) {
  if (v === "") return '""';
  if (/[:#'"\\\n]/.test(v)) return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  return v;
}

// date-slug -> blog slug：优先使用 --blog-slug，其次 frontmatter.blogSlug，否则去掉前导日期。
// 项目硬规则：blog slug 必须为小写 ASCII kebab-case，禁止中文。
function validateBlogSlug(slug, label) {
  if (!ASCII_SLUG_RE.test(slug)) {
    process.stderr.write(`publish-blog: ${label} "${slug}" 不符合 ASCII kebab-case 规则（${ASCII_SLUG_RE}）\n`);
    process.exit(2);
  }
  return slug;
}

function resolveBlogSlug(dateSlug, explicitSlug, frontmatterSlug) {
  if (explicitSlug) return validateBlogSlug(explicitSlug, "--blog-slug");
  if (frontmatterSlug) return validateBlogSlug(frontmatterSlug, "frontmatter.blogSlug");

  const m = dateSlug.match(/^\d{4}-\d{2}-\d{2}-(.+)$/);
  const auto = m ? m[1] : dateSlug;
  return validateBlogSlug(auto, "自动生成的 blog slug");
}

function validateSourceUrl(fm, slug) {
  if (!fm.sourceUrl) return;
  const expected = `https://ntlx.github.io/articles/${slug}`;
  if (fm.sourceUrl.replace(/\/+$/, "") !== expected) {
    process.stderr.write(`publish-blog: frontmatter.sourceUrl (${fm.sourceUrl}) 与 blog slug (${slug}) 不一致，应为 ${expected}\n`);
    process.exit(2);
  }
}

function assertMainBranchIfNeeded(opts) {
  if (opts.noPush || opts.allowNonMain) return;
  // 分支检查必须在配置的目标 repo（PIPELINE_REPO_ROOT）上执行，不是进程 cwd
  const branch = captureStdout("git", ["branch", "--show-current"], { cwd: repoRoot() });
  if (branch !== "main") {
    process.stderr.write("publish-blog: 当前分支非 main，拒绝发布（使用 --allow-non-main 跳过检查）\n");
    process.exit(6);
  }
}

// 窄 guard：仅当本 Skill 的 tracked 实现文件在工作区被修改时拒绝发布。
// 动机：发布时若管线代码仍在工作区未提交，checkout 文章 commit 时无法自洽复现其发布路径。
// 只检查 .agents/skills/wechat-article-write 这一个路径的 tracked modification（-uno 忽略 untracked），
// 不看整个 repo 的 dirty 状态，避免误伤无关改动；无 bypass flag。
function assertPipelineImplementationClean(opts) {
  if (opts.dryRun) return; // dry-run 不发布，跳过
  const root = repoRoot();
  const r = spawnSync("git", ["status", "--porcelain", "-uno", "--", ".agents/skills/wechat-article-write"], {
    cwd: root,
    encoding: "utf8",
  });
  // 非 git 仓库 / git 不可用（status 非 0）时无法判定，保守放行，不改变原有行为。
  if (r.status !== 0) return;
  const dirty = (r.stdout ?? "").trim();
  if (!dirty) return;
  process.stderr.write(
    "publish-blog: pipeline implementation changed during this run; commit or resolve the maintenance fix before publishing the article.\n"
  );
  for (const line of dirty.split("\n")) process.stderr.write(`publish-blog:   ${line}\n`);
  process.exit(7);
}

function assertTargetNotIgnored(targetPath) {
  const root = repoRoot();
  const relPath = relative(root, targetPath).split(sep).join("/");
  const tracked = statusOf("git", ["ls-files", "--error-unmatch", relPath], { cwd: root }) === 0;
  if (tracked) return relPath;

  const ignored = statusOf("git", ["check-ignore", "-q", relPath], { cwd: root }) === 0;
  if (ignored) {
    process.stderr.write(
      `publish-blog: ${relPath} 被 .gitignore 忽略，拒绝绕过 ignore 规则提交。\n` +
      "publish-blog: 请先修正仓库 ignore 规则或以正常方式让该路径可被 git add 追踪。\n"
    );
    process.exit(4);
  }
  return relPath;
}

const opts = parseArgs(process.argv.slice(2));
// --post-dir 可替代位置参数 date-slug：提取 posts/ 前缀后的最后路径段
if (!opts.slug && opts.postDir) {
  const normalized = opts.postDir.replace(/\\/g, "/");
  const stripped = normalized.replace(/^posts\//, "");
  opts.slug = stripped.split("/").filter(Boolean).pop() || null;
}
if (!opts.slug) {
  process.stderr.write("usage: publish-blog.mjs <date-slug> [--blog-slug <ascii-slug>] [--target-path <path>] [--no-push] [--no-verify] [--dry-run] [--overwrite] [--allow-non-main]\n");
  process.exit(1);
}

const dateSlug = opts.slug;
try { assertStepPrerequisite(dateSlug, 6); } catch (error) { process.stderr.write(`publish-blog: FAIL - ${error.message}\n`); process.exit(5); }
try {
  assertFinalizedArtifactFreshness(resolve(postsRoot(), dateSlug));
} catch (error) {
  const message = `finalized Step 5 artifacts are stale: ${error.message}`;
  process.stderr.write(`publish-blog: FAIL - ${message}\n`);
  markStepFailed(dateSlug, 6.1, message);
  process.exit(5);
}
const articlePath = resolve(postsRoot(), dateSlug, "article.md");
if (!existsSync(articlePath)) {
  process.stderr.write(`publish-blog: ${articlePath} 不存在\n`);
  process.exit(2);
}

const raw = readFileSync(articlePath, "utf8");
const fm = parseFrontmatter(raw);
if (!fm) {
  process.stderr.write("publish-blog: article.md 缺少 frontmatter\n");
  process.exit(2);
}
const body = extractBody(raw);

// 必填字段校验
for (const k of ["title", "date", "summary", "category"]) {
  if (!fm[k]) {
    process.stderr.write(`publish-blog: frontmatter.${k} 缺失\n`);
    process.exit(2);
  }
}
if (!VALID_CATEGORIES.includes(fm.category)) {
  process.stderr.write(`publish-blog: category=${fm.category} 不在白名单 ${VALID_CATEGORIES.join(",")}\n`);
  process.exit(2);
}
if (Object.prototype.hasOwnProperty.call(fm, "primarySourceUrls")) {
  try {
    parsePrimarySourceUrlsFrontmatter(fm.primarySourceUrls);
  } catch (error) {
    process.stderr.write(`publish-blog: ${error.message}\n`);
    process.exit(2);
  }
}

const slug = resolveBlogSlug(dateSlug, opts.blogSlug, fm.blogSlug);

// 目标路径解析：CLI --target-path > frontmatter.targetPath > 默认 articles/{blogSlug}
const customTargetPath = opts.targetPath || fm.targetPath || null;
const relativePath = customTargetPath || `articles/${slug}`;
const targetPath = resolve(repoRoot(), "src/content/docs", `${relativePath}.md`);
if(!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/u.test(relativePath)){process.stderr.write("publish-blog: unsafe target path\n");process.exit(2);}
const targetRel=relative(repoRoot(),targetPath).split(sep).join("/");
const sourceUrls=parsePrimarySourceUrlsFrontmatter(fm.primarySourceUrls);

// sourceUrl 一致性检查：仅在默认路径（articles/{blogSlug}）下执行。
// 自定义 targetPath 时（如教程策略），sourceUrl 指向博文实际地址，不与 blogSlug 绑定。
if (!customTargetPath) {
  validateSourceUrl(fm, slug);
}

const preReadState=readState(dateSlug);
const updateIdentityForFm=preReadState?.update_existing??null;
if(updateIdentityForFm){
  // An authorized update is bound to one article identity: the write path, blog slug,
  // canonical URL, original date and primary source set must all match. A custom
  // targetPath cannot redirect the deployment URL; a resumed workspace cannot ship a
  // wrong date or a replaced/missing source into the existing article.
  if(updateIdentityForFm.target_path&&targetRel!==updateIdentityForFm.target_path){process.stderr.write("publish-blog: update authorization targets "+updateIdentityForFm.target_path+", not "+targetRel+"\n");process.exit(7);}
  if(updateIdentityForFm.target_blog_slug&&slug!==updateIdentityForFm.target_blog_slug){process.stderr.write("publish-blog: update authorization slug is "+updateIdentityForFm.target_blog_slug+", not "+slug+"\n");process.exit(7);}
  if(updateIdentityForFm.target_url&&(typeof fm.sourceUrl!=="string"||fm.sourceUrl.replace(/\/+$/,"")!==updateIdentityForFm.target_url.replace(/\/+$/,""))){process.stderr.write("publish-blog: update authorization URL is "+updateIdentityForFm.target_url+", not "+(fm.sourceUrl||"(missing)")+"\n");process.exit(7);}
  if(updateIdentityForFm.original_date&&fm.date!==updateIdentityForFm.original_date){process.stderr.write("publish-blog: update authorization date is "+updateIdentityForFm.original_date+", not "+(fm.date||"(missing)")+"\n");process.exit(7);}
  const authorizedSources=JSON.stringify([...new Set((updateIdentityForFm.primary_source_urls??[]).map(u=>normalizeSourceUrl(u)).filter(Boolean))].sort());
  const articleSources=JSON.stringify([...new Set((sourceUrls??[]).map(u=>normalizeSourceUrl(u)).filter(Boolean))].sort());
  if(authorizedSources!==articleSources){process.stderr.write("publish-blog: update authorization primary sources differ from article.md\n");process.exit(7);}
}
if(updateIdentityForFm&&updateIdentityForFm.revised_updated){
  // An authorized update's revision date is managed by the controller identity, not the
  // draft frontmatter: set it to the recorded revision date when the content changes.
  fm.updated=updateIdentityForFm.revised_updated;
}
const blogFm = buildBlogFm(fm);
const blogContent = blogFm + body;
const contentHash=digest(blogContent), post=resolve(postsRoot(),dateSlug);

if (opts.dryRun) {
  process.stdout.write(`[dry-run] would write ${targetPath} (${blogContent.length} bytes)\n`);
  process.stdout.write(blogFm);
  process.exit(0);
}

assertMainBranchIfNeeded(opts);
assertPipelineImplementationClean(opts);

const current=readState(dateSlug);
let baseCommit=null;
function preflightError(error){
  const code=classifyGitFailure(error.message);
  process.stderr.write("publish-blog: preflight ["+code+"]: "+error.message+"\n");
  process.exit(7);
}
function assertSafeTarget(){
  let path=targetPath;
  while(path!==repoRoot()){
    if(existsSync(path)&&lstatSync(path).isSymbolicLink())throw Error("symlink in publication path: "+path);
    path=dirname(path);
  }
}
let resumedPrepare=false;
const updateIdentity=current.update_existing??null;
const authorizedUpdateTarget=Boolean(updateIdentity&&targetRel===updateIdentity.target_path);
// Our own previous verify-failed write: the target already holds the prepared bytes and
// the state records exactly this target + content hash. This is a resume, not drift.
const selfWritten=existsSync(targetPath)&&current.blog_target===targetRel&&current.blog_content_sha256===contentHash&&digest(readFileSync(targetPath))===contentHash;
if(updateIdentity&&!authorizedUpdateTarget){process.stderr.write("publish-blog: update authorization targets "+updateIdentity.target_path+", not "+targetRel+"\n");process.exit(7);}
if(updateIdentity&&(!Array.isArray(updateIdentity.authorized_channels)||!updateIdentity.authorized_channels.includes("blog"))){process.stderr.write("publish-blog: blog channel is not in the authorized update scope ("+(Array.isArray(updateIdentity.authorized_channels)?(updateIdentity.authorized_channels.join(",")||"none"):"missing authorized_channels")+")\n");process.exit(7);}
if(updateIdentity&&!selfWritten&&updateIdentity.original_target_sha256&&existsSync(targetPath)&&digest(readFileSync(targetPath))!==updateIdentity.original_target_sha256){process.stderr.write("publish-blog: target article drifted since update authorization; reconcile before overwriting\n");process.exit(7);}
try{
  assertSafeTarget();
  if(!opts.noPush){
    lockRepo(repoRoot());
    assertTargetNotIgnored(targetPath);
    if(current.commit||current.last_complete_step>=6)throw Error("existing publication checkpoint; recover its commit instead of creating another");
    resumedPrepare=existsSync(targetPath)&&current.blog_target===targetRel&&current.blog_content_sha256===contentHash&&digest(readFileSync(targetPath))===contentHash;
    if(existsSync(targetPath)&&!resumedPrepare&&!opts.overwrite&&!authorizedUpdateTarget)throw Error("target already exists; resolve existing publication instead of overwriting");
    if(resumedPrepare&&git(repoRoot(),["ls-files","--error-unmatch","--",targetRel]).ok&&!opts.overwrite&&!authorizedUpdateTarget)throw Error("target already tracked; verify the existing commit instead of recreating");
    for(const moved of migrateBackups(repoRoot()))process.stdout.write("moved private backup: "+moved+"\n");
    requireClean(repoRoot(),resumedPrepare?targetRel:null);
    const head=gitText(repoRoot(),["rev-parse","HEAD"]), remote=fetchMain(repoRoot());
    if(head!==remote){
      if(!gitAncestor(repoRoot(),head,remote))throw Error("local HEAD has unpublished/divergent commits; do not mix them with this article");
      const changed=gitText(repoRoot(),["diff","--name-only",head,remote]).split("\n");
      if(changed.some(f=>f.startsWith(".agents/skills/wechat-article-write/")))throw Error("pipeline changed upstream; update and resume on the new version");
      if(authorizedUpdateTarget&&changed.includes(targetRel))throw Error("target article changed upstream since authorization; re-check before revising: "+targetRel);
      gitText(repoRoot(),["merge","--ff-only",remote]);
      requireClean(repoRoot(),resumedPrepare?targetRel:null);
    }
    baseCommit=gitText(repoRoot(),["rev-parse","HEAD"]);
    if(existsSync(targetPath)&&!opts.overwrite&&!authorizedUpdateTarget&&(!resumedPrepare||git(repoRoot(),["ls-files","--error-unmatch","--",targetRel]).ok))throw Error("target appeared upstream; reconcile existing publication");
    // Re-verify the authorized update target AFTER the lock, fetch and fast-forward: the
    // target must still exist at its path and still match the originally authorized digest
    // (or our own prepared write from a previous verify-failed attempt).
    if(authorizedUpdateTarget&&!selfWritten){
      if(!existsSync(targetPath))throw Error("target article was deleted upstream since authorization; re-check before revising: "+targetRel);
      if(updateIdentity.original_target_sha256&&digest(readFileSync(targetPath))!==updateIdentity.original_target_sha256)throw Error("target article changed upstream since authorization; re-check before revising: "+targetRel);
    }
    // The authorized update target itself is the only article allowed to be overwritten;
    // any other same-source article still blocks publication.
    assertNoDuplicateSource(repoRoot(),targetPath,sourceUrls);
    // After syncing, the target slug must still be unique: an upstream-added sibling .mdx
    // with the same slug is an ambiguity and blocks the overwrite.
    if(authorizedUpdateTarget&&isAmbiguousArticleSlug(repoRoot(),slug))throw Error("target slug is now ambiguous (both .md and .mdx exist); re-check before revising: "+slug);
    saveState(dateSlug,{...readState(dateSlug),blog_target:targetRel,blog_content_sha256:contentHash,blog_base_commit:baseCommit});
  }
}catch(error){preflightError(error);}

// No content change: only when the COMMITTED HEAD blob of the target already equals the
// prepared bytes (e.g. byte-identical article). A working-tree file that matches because an
// earlier verify-failed attempt wrote it is a recovery, not "unchanged": it must still be
// verified, committed and pushed.
// Strip the managed `updated:` field only inside the frontmatter block (never a body line
// that happens to start with `updated:`).
const stripUpdatedLine=(text)=>{
  const source=String(text);
  const m=/^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/u.exec(source);
  if(!m)return source;
  const front=m[1].split(/\r?\n/u).filter(line=>!/^updated\s*:/u.test(line)).join("\n");
  return "---\n"+front+"\n---"+source.slice(m[0].length);
};
const headBlob=git(repoRoot(),["show","HEAD:"+targetRel]);
const headMatchesContent=headBlob.ok&&digest(headBlob.stdout)===contentHash;
// Substantive equality ignores the managed `updated` line: a revision that only changes
// `updated` (e.g. auto revision date) is not a content change and must not create a commit.
const headSubstantivelyMatches=headBlob.ok&&stripUpdatedLine(headBlob.stdout)===stripUpdatedLine(blogContent);
if (authorizedUpdateTarget && (headMatchesContent||headSubstantivelyMatches) && existsSync(targetPath) && (digest(readFileSync(targetPath)) === digest(blogContent) || (headSubstantivelyMatches&&stripUpdatedLine(readFileSync(targetPath,"utf8"))===stripUpdatedLine(blogContent)))) {
  const existingCommit=gitText(repoRoot(),["log","-1","--format=%H","--",targetRel]).trim();
  if(!existingCommit)throw Error("no existing commit for unchanged target: "+targetRel);
  let pushed=false;
  try{const remote=fetchMain(repoRoot());pushed=gitAncestor(repoRoot(),existingCommit,remote);}catch{/* leave pushed=false */}
  // Save the digest of the ACTUAL committed blob (which may carry an older/missing
  // `updated` field), not the candidate content — deployment reconciliation checks the
  // strict byte identity against this commit.
  const committedBlobSha=digest(headBlob.stdout);
  markBlogPushed(dateSlug,{
    commit:existingCommit,
    blog_slug:slug,
    pushed,
    unchanged:true,
    blog_target:targetRel,
    blog_content_sha256:committedBlobSha,
    blog_base_commit:existingCommit,
    publish_result:{blog:{verify_passed:null,build_passed:null,commit_created:false,remote_pushed:pushed,site_deployed:null,unchanged:true}},
  });
  process.stdout.write(JSON.stringify({ slug, target: targetPath, unchanged: true, commit: existingCommit, pushed, blog_state: pushed?"pending":"blocked", next_action: pushed?"reconcile-blog-deploy":null }) + "\n");
  process.exit(0);
}

if (existsSync(targetPath) && !opts.overwrite && !resumedPrepare && !authorizedUpdateTarget) {
  process.stderr.write(`publish-blog: ${targetPath} 已存在（使用 --overwrite 强制覆盖）\n`);
  process.exit(5);
}

// 覆盖前自动备份已有文件
// 备份放在 posts/.backups/（gitignore 的管线中间产物区），
// 避免落在 src/content/docs/ 里被 Starlight 当作页面渲染。
let backupPath = null;
if (existsSync(targetPath) && (opts.overwrite || authorizedUpdateTarget) && !resumedPrepare) {
  const ts = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "").replace("T", "T");
  const backupsRoot = resolve(repoRoot(), "posts/.backups");
  mkdirSync(backupsRoot, { recursive: true });
  const baseName = `${basename(relativePath)}.backup-${ts}.md`;
  backupPath = resolve(backupsRoot, baseName);
  copyFileSync(targetPath, backupPath);
  process.stdout.write(`backup: ${backupPath}\n`);
}

// 确保目标目录存在（自定义 targetPath 可能指向新目录）
mkdirSync(dirname(targetPath), { recursive: true });

writeFileSync(targetPath, blogContent);
process.stdout.write(`written: ${targetPath}\n`);

// 发布前仓库级验证：复用 package.json 的唯一 verify 契约，避免本地 Gate 与 Pages CI 漂移。
if (!opts.noVerify) {
  const verification=verifyRepo(repoRoot(),post);
  if(!verification.ok){process.stderr.write("publish-blog: VERIFY_FAILED "+JSON.stringify({log:verification.log,summary:verification.summary,error:verification.error})+"\n");process.exit(3);}
  process.stdout.write("verify: passed (log: "+verification.log+")\n");
}

// git: commit 与 push 必须分离 —— push 失败时 commit 仍然有效，状态写 blocked 而非 failed
let pushed = false;
let pushBlocked = false;
let pushError = null;

let sha=null;
let verificationPassed = opts.noVerify ? null : true;
if (!opts.noPush) {
  try{
    if(gitText(repoRoot(),["rev-parse","HEAD"])!==baseCommit)throw Error("HEAD changed after verification");
    if(digest(readFileSync(targetPath))!==contentHash)throw Error("target changed after verification");
    requireClean(repoRoot(),targetRel);
    const gitTargetPath=assertTargetNotIgnored(targetPath);
    run("git",["add","--",gitTargetPath],{cwd:repoRoot()});
    if(gitText(repoRoot(),["diff","--cached","--name-only","-z"])!==gitTargetPath+"\0")throw Error("index contains unrelated changes");
    const tmpl=opts.commitTemplate??`post: ${fm.title} (${slug})`;
    run("git",["commit","--only","-m",tmpl,"--",gitTargetPath],{cwd:repoRoot()});
    sha=gitText(repoRoot(),["rev-parse","HEAD"]);
    // Record local commit immediately, before network I/O.
    const record=()=>markBlogCommitted(dateSlug,{commit:sha,blog_slug:slug,pushed:false,blog_target:targetRel,blog_content_sha256:contentHash,blog_base_commit:baseCommit,
      publish_result:{blog:{verify_passed:verificationPassed,build_passed:verificationPassed,commit_created:true,remote_pushed:false,site_deployed:null}}});
    record();
    function assertOwnedCommit(){
      if(gitText(repoRoot(),["rev-parse","HEAD"])!==sha||
         gitText(repoRoot(),["rev-parse",sha+"^"])!==baseCommit||
         gitText(repoRoot(),["diff","--name-only",baseCommit,sha])!==targetRel||
         digest(git(repoRoot(),["show",sha+":"+targetRel]).stdout)!==contentHash)throw Error("commit is not the verified single-article change");
      requireClean(repoRoot());
    }
    assertOwnedCommit();
    const push=()=>git(repoRoot(),["push","origin",sha+":refs/heads/main"],{timeout:60000});
    let result=push();pushed=result.ok;
    if(!pushed){
      let remote=fetchMain(repoRoot());
      if(gitAncestor(repoRoot(),sha,remote))pushed=true; // lost ACK, not a new push
      else if(remote===baseCommit){
        result=push();pushed=result.ok; // one retry, exact commit, no rebase
      }else if(opts.autoRebase&&gitAncestor(repoRoot(),baseCommit,remote)){
        assertOwnedCommit();
        const changed=gitText(repoRoot(),["diff","--name-only",baseCommit,remote]).split("\n");
        if(changed.includes(targetRel)||changed.some(x=>x.startsWith(".agents/skills/wechat-article-write/")))throw Error("remote changes overlap article or pipeline; manual recovery required");
        const rebase=git(repoRoot(),["rebase",remote],{timeout:60000});
        if(!rebase.ok){git(repoRoot(),["rebase","--abort"]);throw Error("safe one-commit rebase failed; original commit preserved");}
        sha=gitText(repoRoot(),["rev-parse","HEAD"]);baseCommit=remote;
        verificationPassed=null;record();assertOwnedCommit();
        assertNoDuplicateSource(repoRoot(),targetPath,sourceUrls);
        if(!opts.noVerify){const check=verifyRepo(repoRoot(),post);if(!check.ok)throw Error("VERIFY_AFTER_REBASE_FAILED "+JSON.stringify({log:check.log,summary:check.summary}));verificationPassed=true;record();}
        assertOwnedCommit();
        result=push();pushed=result.ok;
      }
      if(!pushed){remote=fetchMain(repoRoot());pushed=gitAncestor(repoRoot(),sha,remote);}
      if(!pushed)pushError=(result.error??result.stderr.trim()).slice(-1200)||"git push not confirmed";
    }
  }catch(error){
    if(!sha){process.stderr.write("publish-blog: commit not confirmed: "+error.message+"\n");process.exit(4);}
    pushError=error.message;
  }
  pushBlocked=!pushed;
  if(pushBlocked)process.stderr.write("publish-blog: "+pushError+" — local commit preserved\n");
}

// 写 RESUME.md（push 失败时必须；push 成功时不写）
let resumeFile = null;
if (pushBlocked) {
  const resumePath = resolve(postsRoot(), dateSlug, "RESUME.md");
  const resumeBody = `# 流水线断点续跑指引

> 自动生成于 ${new Date().toISOString()}
> 触发原因：Step 6.1 (publish-blog) git push 失败 — ${pushError}

## 当前状态

- **Step 6.1 (博客发布)**：commit 已创建（${sha}），但 **push 尚未确认**，状态 = \`blocked\`
- **Step 6.2 (微信发布)**：未执行；默认可跳过 sourceUrl 探活并预填微信"阅读原文"链接

## 恢复原则

保留已创建的 commit。检查本地 commit、目标文件及 origin/main；只有确认远端尚未包含该 commit、仓库完整 verify 通过、且该 commit 仍是本次单文章变更时，才推送既有 commit。rebase 后校验失败或同源冲突不能以重试 push 绕过。不要重新运行初始发布、重新创建文章 commit、强制推送或用 repo sync 替代核验。遇到分支冲突时先人工检查并处理，不自动覆盖。

远端确认后，执行 reconcile-blog-deploy.mjs，传入已验证的实际远端 commit（--commit），再用 advance.mjs 恢复原先获授权的发布渠道。只有 Pages workflow 和 URL 核验成功才算博客完成。微信仍须由 native Skill 创建草稿并向控制器确认实际结果，不得直接标记完成。

## 排查 push 失败常见原因

- SSH 端口被阻断 → 核对本机网络与代理配置；不要擅自改变远端身份
- 网络代理未生效 → 确认 \`git config --get http.proxy\`
- GitHub 临时不可用 → 稍后重试
`;
  writeFileSync(resumePath, resumeBody);
  process.stdout.write(`written: ${resumePath}\n`);
  resumeFile = "RESUME.md";
}

// 写 state：push 成功仍为 pending，只有 deployment reconciliation 才能变 done；失败/本地-only 为 blocked
if (opts.noPush) {
  markBlogBlocked(dateSlug, {
    commit: null,
    blog_slug: slug,
    pushed: false,
    no_push: true,
    local_only: true,
    publish_result: { blog: { verify_passed: verificationPassed, build_passed: verificationPassed, commit_created: false, remote_pushed: false, site_deployed: null } },
  });
  process.stderr.write("publish-blog: --no-push enabled; local article written but blog state is blocked until commit/push completes.\n");
} else if (pushBlocked) {
  const stateExtra = {
    commit: sha,
    blog_slug: slug,
    pushed: false,
    push_error: pushError,
    resume_file: resumeFile,
    publish_result: { blog: { verify_passed: verificationPassed, build_passed: verificationPassed, commit_created: true, remote_pushed: false, site_deployed: null } },
  };
  markBlogBlocked(dateSlug, stateExtra);
  process.stderr.write("publish-blog: push failed but commit succeeded. Resolve the push, then run reconcile-blog-deploy.mjs after the remote commit exists.\n");
} else {
  const stateExtra = {
    commit: sha,
    blog_slug: slug,
    pushed,
    push_error: null,
    resume_file: null,
    publish_result: { blog: { verify_passed: verificationPassed, build_passed: verificationPassed, commit_created: true, remote_pushed: pushed, site_deployed: null } },
  };
  markBlogPushed(dateSlug, stateExtra);
  process.stdout.write("publish-blog: push completed; Pages deployment is not yet verified. Run reconcile-blog-deploy.mjs before treating the blog track as done.\n");
}

process.stdout.write(JSON.stringify({
  slug,
  target: targetPath,
  commit: sha,
  pushed,
  verify_passed: verificationPassed,
  build_passed: verificationPassed,
  commit_created: sha !== null,
  remote_pushed: pushed,
  site_deployed: null,
  blog_state: pushed ? "pending" : "blocked",
  no_push: opts.noPush,
  blocked: pushBlocked || opts.noPush,
  next_action: pushed ? "reconcile-blog-deploy" : null,
  resume_file: resumeFile,
  backup: backupPath,
}) + "\n");
