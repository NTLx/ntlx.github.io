#!/usr/bin/env bun
/**
 * Step 2: 文章创作质量门控
 *
 * 校验 draft.md：
 *   - frontmatter 完整（title / date / summary / category / blogSlug / coverImage / sourceUrl）
 *   - 有外部 primary source 时，primarySourceUrls 与 materials.md provenance 完全一致
 *   - blogSlug 为 ASCII kebab-case，且 sourceUrl 与 blogSlug 一致
 *   - 正文无 H1
 *   - 正文无 H1
 *   - ## 参考资料 区块（默认必须，--allow-no-references 可跳过）
 *   - 参考资料区内容验证（至少含 URL 或引用来源）
 *   - materials.md URL 交叉引用检查
 *   - 高相关站内旧文未联动时给出 advisory warning，不阻断写作
 *
 * 字数记录在业务状态中。
 *
 * 用法:
 *   bun run step2-write.mjs <date-slug> [--allow-no-references] [--allow-no-interaction]
 *
 * 退出码: 0 通过；2 frontmatter 缺失；4 内容/参考资料校验失败
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { assertStepPrerequisite, markStepDone, markStepFailed, loadState } from "./state-lib.mjs";
import { classifySourceMatches } from "./same-source-lib.mjs";
import { postsRoot } from "./path-resolver.mjs";
import { VALID_CATEGORIES, ASCII_SLUG_RE, countWords } from "./validation-lib.mjs";
import { readFmValue, extractBody } from "./frontmatter-lib.mjs";
import {
  extractPrimarySourceUrlsFromMaterials,
  normalizeSourceUrlSet,
  parsePrimarySourceUrlsFrontmatter,
  sameNormalizedSourceSet,
} from "./source-provenance-lib.mjs";

import { assertTextOnlyDraft } from "./visual-draft-lib.mjs";

const args = process.argv.slice(2);
// Legacy --allow-no-interaction is accepted as a no-op for resumed commands.
const allowedFlags = new Set(["--allow-no-references", "--allow-no-interaction", "--validate-only"]);
const unknownFlag = args.find((arg) => arg.startsWith("--") && !allowedFlags.has(arg));
if (unknownFlag) {
  process.stderr.write(`step2: FAIL - unknown flag ${unknownFlag}\n`);
  process.exit(1);
}
const allowNoReferences = args.includes("--allow-no-references");
const validateOnly=args.includes("--validate-only");
// Exactly one positional slug is accepted; do not silently ignore extra args.
const positional = args.filter((arg) => !arg.startsWith("--"));
if (positional.length > 1) {
  process.stderr.write(`step2: FAIL - unexpected argument ${positional[1]}\n`);
  process.exit(1);
}
const slug = positional[0] ?? null;
if (!slug) { process.stderr.write("usage: step2-write.mjs <date-slug> [--allow-no-references] [--allow-no-interaction]\n"); process.exit(1); }

try { assertStepPrerequisite(slug, 2); } catch (error) { process.stderr.write(`step2: FAIL - ${error.message}\n`); process.exit(4); }
const draftPath = resolve(postsRoot(), slug, "draft.md");
if (!existsSync(draftPath)) {
  process.stderr.write(`step2: draft.md missing: ${draftPath}\n`);
  process.exit(2);
}

const content = readFileSync(draftPath, "utf8");


function fail(code, msg) {
  process.stderr.write(`step2: FAIL - ${msg}\n`);
  if(!validateOnly) markStepFailed(slug, 2, msg);
  process.exit(code);
}

// 1. Frontmatter completeness
const title = readFmValue(content, "title");
const date = readFmValue(content, "date");
const summary = readFmValue(content, "summary");
const category = readFmValue(content, "category");
const blogSlug = readFmValue(content, "blogSlug");
const coverImage = readFmValue(content, "coverImage");
const sourceUrl = readFmValue(content, "sourceUrl");
const targetPath = readFmValue(content, "targetPath");
const frontmatterBlock = content.match(/^---\r?\n([\s\S]*?)\r?\n---/u)?.[1] ?? "";
const hasPrimarySourceUrls = /^primarySourceUrls\s*:/mu.test(frontmatterBlock);
let primarySourceUrls = [];
if (hasPrimarySourceUrls) {
  try {
    primarySourceUrls = parsePrimarySourceUrlsFrontmatter(readFmValue(content, "primarySourceUrls"));
  } catch (error) {
    fail(2, error.message);
  }
}

if (!title) fail(2, "frontmatter.title 缺失");
if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(2, `frontmatter.date 不合法: ${date}`);
if (!summary) fail(2, "frontmatter.summary 缺失（微信草稿箱 digest 必填，建议不超过 120 字）");

// Advisory only: encourage a specific reader-facing description, not a slogan.
if (/^(本文|这篇文章|这篇文章介绍了|本文介绍了|本文将|本文探讨了)/.test(summary)) {
  process.stderr.write(`step2: WARNING summary 可能仅在预告正文（"本文介绍了…"）。微信推送卡片会展示这句话，请尽量直接说明具体对象、重要事实或有依据的判断；不要求金句或反常识修辞\n`);
}
if (summary.length > 120) {
  process.stderr.write(`step2: WARNING summary 超过 120 字（当前 ${summary.length} 字），微信 digest 字段上限约 120 字，超长会被截断\n`);
}
if (!coverImage) fail(2, "frontmatter.coverImage 缺失");
if (!category) fail(2, "frontmatter.category 缺失");
if (!VALID_CATEGORIES.includes(category)) fail(2, `category=${category} 不在白名单 ${VALID_CATEGORIES.join(",")}`);
if (!blogSlug) fail(2, "frontmatter.blogSlug 缺失");
if (!ASCII_SLUG_RE.test(blogSlug)) fail(2, `frontmatter.blogSlug 不符合 ASCII kebab-case: ${blogSlug}`);
if (!sourceUrl) fail(2, "frontmatter.sourceUrl 缺失");
// sourceUrl 格式和一致性检查：仅在无 targetPath 时执行。
// 有 targetPath 时（教程策略），sourceUrl 指向博文实际地址，不遵循 articles/{blogSlug} 模式。
if (!targetPath) {
  if (!/^https:\/\/ntlx\.github\.io\/articles\/.+/.test(sourceUrl)) fail(2, `frontmatter.sourceUrl 不合法: ${sourceUrl}`);
  const expectedSourceUrl = `https://ntlx.github.io/articles/${blogSlug}`;
  if (sourceUrl.replace(/\/+$/, "") !== expectedSourceUrl) {
    fail(2, `frontmatter.sourceUrl (${sourceUrl}) 与 blogSlug (${blogSlug}) 不一致，应为 ${expectedSourceUrl}`);
  }
} else {
  // 有 targetPath 时只验证 sourceUrl 是合法的 https URL
  if (!/^https?:\/\/.+/.test(sourceUrl)) fail(2, `frontmatter.sourceUrl 不合法（需为合法 URL）: ${sourceUrl}`);
}

// Draft provenance must exactly match the URL set recorded by Research.
// Supporting/background URLs are intentionally excluded by the helper.
const materialsPath = resolve(postsRoot(), slug, "materials.md");
const materialPrimarySourceUrls = existsSync(materialsPath)
  ? extractPrimarySourceUrlsFromMaterials(readFileSync(materialsPath, "utf8"))
  : [];
if (existsSync(materialsPath)) {
  const normalizedMaterialPrimarySourceUrls = normalizeSourceUrlSet(materialPrimarySourceUrls);
  const normalizedDraftPrimarySourceUrls = normalizeSourceUrlSet(primarySourceUrls);
  if (!sameNormalizedSourceSet(normalizedMaterialPrimarySourceUrls, normalizedDraftPrimarySourceUrls)) {
    const missingFromDraft = normalizedMaterialPrimarySourceUrls.filter((url) => !normalizedDraftPrimarySourceUrls.includes(url));
    const extraInDraft = normalizedDraftPrimarySourceUrls.filter((url) => !normalizedMaterialPrimarySourceUrls.includes(url));
    fail(2, `draft.md primarySourceUrls 必须与 materials.md 原始来源 URL 一致（缺少: ${missingFromDraft.join(", ") || "无"}；多出: ${extraInDraft.join(", ") || "无"}）`);
  }
}

// An authorized in-place update must keep the target's original date and primary source set.
const updateIdentity = loadState(slug).update_existing ?? null;
if (updateIdentity) {
  const draftSources = normalizeSourceUrlSet(primarySourceUrls);
  const authorizedSources = normalizeSourceUrlSet(updateIdentity.primary_source_urls ?? []);
  if (JSON.stringify(draftSources) !== JSON.stringify(authorizedSources)) {
    fail(2, "draft.md primarySourceUrls differ from the authorized update target's primary sources; this is a different source, not an in-place revision");
  }
  if (updateIdentity.original_date && date !== updateIdentity.original_date) {
    fail(2, `frontmatter.date (${date}) differs from the authorized update target's original date (${updateIdentity.original_date}); an in-place revision keeps the original date`);
  }
}

// 2. Full-body word count for state consumers.
const body = extractBody(content);
try { assertTextOnlyDraft(content); } catch (error) { fail(4, error.message); }
const { total: wordCount, chineseChars, englishWords } = countWords(body);

if (/^\[[^\]\n]+\]:\s*\S+/m.test(body)) {
  fail(4, "正文使用了 reference-style Markdown 链接。请改用 inline links: [文本](URL)，以便 Step 5 为博客/微信生成不同链接形态");
}

// 3. H1 check
if (/^# /m.test(body)) fail(4, "正文出现 H1 标题（Starlight 会重复渲染 title 为 H1）");

// 5. References check (mandatory for all articles)
const hasRefSection = /^## 参考资料/m.test(body);
if (!hasRefSection && !allowNoReferences) {
  fail(4, "缺少 ## 参考资料 区块（如无需参考文献，使用 --allow-no-references 跳过此检查）");
}

// 5a. Validate reference section has actual content
if (hasRefSection) {
  const refSectionMatch = body.match(/^## 参考资料\s*\n([\s\S]*?)(?=\n## |\n*$)/);
  if (refSectionMatch) {
    const refContent = refSectionMatch[1];
    const hasUrl = /https?:\/\//.test(refContent);
    const hasBlockquoteSource = /^>\s+\S/m.test(refContent);
    if (!hasUrl && !hasBlockquoteSource) {
      process.stderr.write("step2: WARNING ## 参考资料 区块存在但未检测到实际引用内容（URL 或引用来源）\n");
    }
  }
}

// 5b. Cross-check materials.md URLs against draft body
if (existsSync(materialsPath)) {
  const materialsContent = readFileSync(materialsPath, "utf8");
  const materialUrls = materialsContent.match(/https?:\/\/[^\s)\]>"']+/g) ?? [];
  const unreferenced = materialUrls.filter(url => !body.includes(url));
  if (unreferenced.length > 0) {
    process.stderr.write(`step2: WARNING materials.md 中有 ${unreferenced.length} 个 URL 未在 draft.md 中引用:\n`);
    for (const u of unreferenced) {
      process.stderr.write(`  - ${u}\n`);
    }
  }
}

const blogMemoryPath = resolve(postsRoot(), slug, "blog-memory.json");
let blogMemoryUsed = false;
let blogMemoryCandidates = 0;
if (existsSync(blogMemoryPath)) {
  try {
    const memory = JSON.parse(readFileSync(blogMemoryPath, "utf8"));
    const sameSourceMatches = memory.same_source_matches;
    const currentPrimarySourceUrls = existsSync(materialsPath) ? materialPrimarySourceUrls : primarySourceUrls;
    if (currentPrimarySourceUrls.length > 0) {
      if (!Array.isArray(memory.primary_source_urls)) {
        fail(4, "source uniqueness was not verified; blog-memory.json lacks primary_source_urls");
      }
      if (!sameNormalizedSourceSet(memory.primary_source_urls, currentPrimarySourceUrls)) {
        fail(4, "source uniqueness result is stale; blog-memory.json was generated for different primary source URLs. Rerun Step 1.5");
      }
    }
    // Authorized in-place update of an existing article: only that exact target's own
    // match is exempt; any other same-source article remains a conflict.
    const updateIdentity = loadState(slug)?.update_existing ?? null;
    const classification = classifySourceMatches(Array.isArray(sameSourceMatches) ? sameSourceMatches : [], updateIdentity);
    if (classification.conflicts.length > 0) {
      fail(4, "primary source already has published article(s); do not create another article. Review blog-memory.md");
    }
    if (currentPrimarySourceUrls.length > 0 && !Array.isArray(sameSourceMatches)) {
      fail(4, "source uniqueness was not verified; blog-memory.json lacks same_source_matches");
    }
    const highConfidence = (memory.candidates ?? []).filter((c) => c.high_confidence === true || Number(c.score ?? 0) >= 6);
    blogMemoryCandidates = highConfidence.length;
    blogMemoryUsed = highConfidence.some((c) => {
      return (c.url && body.includes(c.url)) || (c.title && body.includes(c.title));
    });
    if (highConfidence.length > 0 && !blogMemoryUsed) {
      process.stderr.write("step2: WARNING 站内记忆包中存在高相关旧文，但 draft.md 未提及候选标题或 URL；由 Main 在 Understanding 阶段判断是否联动\n");
    }
  } catch (err) {
    fail(4, `blog-memory.json 解析失败: ${err.message}`);
  }
} else {
  if ((existsSync(materialsPath) ? materialPrimarySourceUrls : primarySourceUrls).length > 0) {
    fail(4, "source uniqueness was not verified; blog-memory.json is missing");
  }
  process.stderr.write("step2: WARNING 未找到 blog-memory.json；Step 1.5 站内记忆检索可能未执行\n");
}

const stateExtra = {
  title,
  date,
  category,
  blog_slug: blogSlug,
  source_url: sourceUrl,
  primary_source_urls: primarySourceUrls,
  word_count: wordCount,
  allow_no_references: allowNoReferences,
  blog_memory_candidates: blogMemoryCandidates,
  blog_memory_used: blogMemoryUsed,
};
if(!validateOnly) markStepDone(slug, 2, stateExtra);
process.stdout.write(JSON.stringify({ slug, step: 2, title, date, category, blogSlug, sourceUrl, primarySourceUrls, word_count: wordCount }) + "\n");
