#!/usr/bin/env bun

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, resolve } from "node:path";
import { postsRoot, repoRoot } from "./path-resolver.mjs";
import { parseFrontmatter, extractBody } from "./frontmatter-lib.mjs";
import { loadState } from "./state-lib.mjs";
import { classifySourceMatches } from "./same-source-lib.mjs";
import {
  extractPrimarySourceUrlsFromMaterials,
  findSameSourceMatches,
  inferLegacyPrimarySource,
  parsePrimarySourceUrlsFrontmatter,
} from "./source-provenance-lib.mjs";

const DEFAULT_LIMIT = 8;
const HIGH_CONFIDENCE_SCORE = 6;

function fail(code, msg) {
  process.stderr.write(`select-related-articles: ${msg}\n`);
  process.exit(code);
}

// Remove transport/formatting noise while retaining visible link labels and inline terms.
function proseText(text) {
  return String(text ?? "")
    .replace(/!\[[^\]]*\]\([^)\n]*\)/gu, " ")
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/gu, "$1")
    .replace(/https?:\/\/[^\s<>"\])]+/giu, " ")
    .replace(/<[^>\n]+>/gu, " ")
    .replace(/\S+\.(?:png|jpe?g|webp|gif|svg|avif|html?|md|json|srt|txt|pdf)\b/giu, " ");
}

const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
const stop = new Set([
  "https", "http", "www", "com", "org", "net", "the", "and", "for",
  "with", "from", "that", "this", "article", "draft", "markdown",
  "png", "jpg", "jpeg", "webp", "svg", "transcript", "github", "url",
  "source", "sources", "reference", "references", "image", "images",
  "pdf", "mp3", "rss", "srt", "webvtt", "podcast",
  "材料", "背景", "调研", "原文", "来源", "文章", "这个", "一个",
  "以及", "可以", "需要", "通过", "相关", "进行", "我们", "他们", "作者",
  "以上", "例如", "同一", "中的", "本次", "核对", "核实", "原始", "正文", "下载", "附件", "节目",
  "指向", "标记", "展示", "当作", "对应", "使用", "来源", "读取", "全文", "内容", "事实", "说明",
]);

function words(text) {
  const lower = proseText(text).toLowerCase();
  const english = lower.match(/[a-z][a-z0-9-]{2,}/g) ?? [];
  const cjk = (lower.match(/[\u4e00-\u9fff]+/gu) ?? []).flatMap((run) =>
    Array.from(segmenter.segment(run), ({ segment }) => segment)
      .filter((word) => word.length >= 2)
  );
  return [...english, ...cjk].filter((t) => !stop.has(t));
}

export function tokenize(text) {
  return [...new Set(words(text))];
}

function termCounts(text) {
  const counts = new Map();
  for (const word of words(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

// Exclude research logistics from lexical retrieval, not from source provenance.
function topicText(materials) {
  const lines = [];
  let skipSection = false;
  for (const line of String(materials ?? "").split(/\r?\n/u)) {
    if (/^##\s/u.test(line)) {
      skipSection = /^##\s+(?:原图|配图|图片|媒体|多媒体|补充多媒体|站内引用候选|素材文件|附件)(?:\s|与|及|核|资|记|$)/u.test(line);
    }
    if (skipSection || /^\s*[-*]\s*(?:url|file|类型|页面可见主图|多媒体|原图|媒体验证|官方 WebVTT|不写入文章|记录及原图|一手链接)\s*[:：]/iu.test(line)) continue;
    lines.push(line);
  }
  return lines.join("\n");
}

// Editorial excerpts omit fenced examples, image nodes, and trailing references.
function editorialBody(body) {
  const lines = [];
  let fence = null;
  for (const line of String(body ?? "").split(/\r?\n/u)) {
    const marker = line.match(/^\s*(\x60{3,}|~{3,})/u)?.[1];
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length &&
          line.trim() === marker) fence = null;
      continue;
    }
    if (marker) {
      fence = marker;
      continue;
    }
    if (/^#{1,6}\s+(?:参考资料|参考文献|参考来源|References|Sources)\s*#*\s*$/iu.test(line)) break;
    if (/^\s*!\[/u.test(line)) continue;
    lines.push(line);
  }
  return lines.join("\n").trim();
}

function excerpt(text, limit = 240) {
  const normalized = proseText(text).replace(/\s+/gu, " ").trim();
  const chars = Array.from(normalized);
  return chars.length > limit ? chars.slice(0, limit).join("") + "…" : normalized;
}

export function recentEditorialContext(articles, limit = 5) {
  return [...articles]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) ||
      String(a.slug).localeCompare(String(b.slug)))
    .slice(0, limit)
    .map((article) => {
      const body = editorialBody(article.body);
      const headings = [...body.matchAll(/^##[ \t]+(.+)$/gmu)].map((m) => m[1].trim());
      const paragraphs = body.split(/\n\s*\n/u).filter((p) =>
        p.trim() && !/^\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|\||---\s*$)/u.test(p)
      );
      return {
        slug: article.slug, title: article.title, date: article.date,
        url: "https://ntlx.github.io/articles/" + article.slug,
        summary: excerpt(article.description, 160),
        opening: excerpt(paragraphs[0] ?? ""),
        headings,
        ending: excerpt(paragraphs.at(-1) ?? ""),
      };
    });
}

export function loadPublishedArticles(rootDir) {
  const articlesDir = resolve(rootDir, "src/content/docs/articles");
  if (!existsSync(articlesDir)) return [];

  return readdirSync(articlesDir)
    .filter((file) => /\.mdx?$/u.test(file))
    .filter((file) => !file.includes(".backup-"))
    .map((file) => {
      const fullPath = resolve(articlesDir, file);
      const raw = readFileSync(fullPath, "utf8");
      const fm = parseFrontmatter(raw) ?? {};
      const body = extractBody(raw);
      const hasExplicitProvenance = Object.prototype.hasOwnProperty.call(fm, "primarySourceUrls");
      let primarySourceUrls = [];
      let primarySourceProvenance = null;
      if (hasExplicitProvenance) {
        try {
          primarySourceUrls = parsePrimarySourceUrlsFrontmatter(fm.primarySourceUrls);
          primarySourceProvenance = "frontmatter";
        } catch (error) {
          throw new Error(`${file}: ${error.message}`);
        }
      } else {
        const inferred = inferLegacyPrimarySource(body);
        if (inferred) {
          primarySourceUrls = [inferred.normalizedUrl];
          primarySourceProvenance = inferred.provenance;
        }
      }
      const slug = basename(file).replace(/\.mdx?$/u, "");
      return {
        slug,
        title: fm.title ?? slug,
        description: fm.description ?? fm.summary ?? "",
        date: fm.date ?? "",
        category: fm.category ?? "",
        tags: fm.tags ?? "",
        primarySourceUrls,
        primarySourceProvenance,
        body,
      };
    })
    .filter((article) => article.title && article.date);
}

function articleTerms(article) {
  return {
    prominent: termCounts([article.title, article.description, article.tags].join(" ")),
    body: termCounts(editorialBody(article.body)),
  };
}

// TF-IDF cosine normalizes both the long research input and each article field,
// preventing long documents and numerous unrelated words from winning by volume.
function weightedVector(counts, idf) {
  const vector = new Map();
  let norm = 0;
  for (const [term, count] of counts) {
    const weight = (1 + Math.log(count)) * idf(term);
    if (!weight) continue;
    vector.set(term, weight);
    norm += weight * weight;
  }
  return { vector, norm: Math.sqrt(norm) };
}

function similarity(query, field) {
  if (!query.norm || !field.norm) return 0;
  let dot = 0;
  for (const [term, weight] of query.vector) dot += weight * (field.vector.get(term) ?? 0);
  return dot / (query.norm * field.norm);
}

function scoreArticle(query, terms, idf) {
  const prominent = weightedVector(terms.prominent, idf);
  const body = weightedVector(terms.body, idf);
  const relevance = 0.45 * similarity(query, prominent) + 0.55 * similarity(query, body);
  const matches = [...query.vector]
    .map(([term, weight]) => ({
      term, weight: weight * ((prominent.vector.get(term) ?? 0) / (prominent.norm || 1) +
        (body.vector.get(term) ?? 0) / (body.norm || 1)),
    }))
    .filter((item) => item.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8)
    .map((item) => item.term);
  return { score: Math.round(relevance * 1000) / 10, matches };
}

export function selectRelated({ materials, articles, limit = DEFAULT_LIMIT, updateIdentity = undefined }) {
  const primarySourceUrls = extractPrimarySourceUrlsFromMaterials(materials);
  const indexed = articles.map((article) => ({ article, terms: articleTerms(article) }));
  const frequencies = new Map();
  for (const { terms } of indexed) {
    for (const token of new Set([...terms.prominent.keys(), ...terms.body.keys()])) {
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    }
  }
  const idf = (token) => {
    const df = frequencies.get(token) ?? 0;
    if (!df || (indexed.length >= 20 && df / indexed.length > 0.3)) return 0;
    return 1 + Math.log((indexed.length + 1) / (df + 1));
  };
  const query = weightedVector(termCounts(topicText(materials)), idf);
  const queryTokens = [...query.vector].sort((a, b) => b[1] - a[1]).map(([term]) => term);
  const candidates = indexed
    .map(({ article, terms }) => {
      const scored = scoreArticle(query, terms, idf);
      return {
        slug: article.slug,
        title: article.title,
        url: `https://ntlx.github.io/articles/${article.slug}`,
        date: article.date,
        category: article.category,
        score: scored.score,
        high_confidence: scored.score >= HIGH_CONFIDENCE_SCORE,
        reason: scored.matches.length
          ? `Shares terms: ${scored.matches.join(", ")}`
          : "Weak lexical relation",
      };
    })
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date)))
    .slice(0, limit);

  return {
    queryTokens,
    candidates,
    primarySourceUrls,
    sameSourceMatches: findSameSourceMatches(primarySourceUrls, articles),
    ...(updateIdentity !== undefined ? { updateIdentity } : {}),
    recentArticles: recentEditorialContext(articles),
  };
}

export function renderMemoryMarkdown(data) {
  const lines = ["# 站内记忆包", ""];
  lines.push("## Primary Source Uniqueness", "");
  if (data.same_source_matches.length === 0) {
    lines.push("未发现同源已发布文章。", "");
  } else {
    lines.push("发现当前 primary source 已经用于以下已发布文章：", "");
    for (const [index, item] of data.same_source_matches.entries()) {
      lines.push(`${index + 1}. 《${item.title}》`);
      lines.push(`   URL: ${item.url}`);
      lines.push(`   Primary Source: ${item.source}`);
      lines.push(`   Provenance: ${item.provenance}`);
      lines.push("");
    }
    lines.push("结论：不得创建新的独立文章。", "");
  }
  if (data.candidates.length === 0) {
    lines.push("未找到明显相关的站内旧文。写作时可以跳过站内联动。");
  } else {
    lines.push("## 高相关旧文（词汇候选，须由 Main 复核）", "");
    for (const [index, item] of data.candidates.entries()) {
      lines.push(`${index + 1}. 《${item.title}》`);
      lines.push(`   URL: ${item.url}`);
      lines.push(`   分类: ${item.category || "unknown"}; 日期: ${item.date || "unknown"}; 分数: ${item.score}`);
      lines.push(`   关联理由: ${item.reason}`);
      lines.push("   建议用法: 正文自然联动或文末延伸阅读。");
      lines.push("");
    }
  }

  lines.push("## 最近文章的编辑上下文", "");
  for (const [index, item] of (data.recent_articles ?? []).entries()) {
    lines.push(`${index + 1}. 《${item.title}》（${item.date}）`);
    lines.push(`   URL: ${item.url}`);
    lines.push(`   摘要: ${item.summary || "无"}`);
    lines.push(`   开头: ${item.opening || "无可提取段落"}`);
    lines.push(`   正文 H2（${item.headings.length}）: ${item.headings.join(" / ") || "无"}`);
    lines.push(`   结尾: ${item.ending || "无可提取段落"}`, "");
  }
  if (!(data.recent_articles ?? []).length) lines.push("暂无近期文章。", "");
  lines.push("以上是原文摘录，不是修辞分类或写作模板；Main 判断实质重复与表达惯性。", "");
  return lines.join("\n");
}

function parseArgs(argv) {
  const o = { slug: null, limit: DEFAULT_LIMIT };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--limit") o.limit = Number(argv[++i]);
    else if (argv[i].startsWith("--")) fail(1, `unknown flag ${argv[i]}`);
    else if (!o.slug) o.slug = argv[i];
  }
  if (!o.slug) fail(1, "usage: select-related-articles.mjs <date-slug> [--limit N]");
  return o;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  const base = resolve(postsRoot(), opts.slug);
  const materialsPath = resolve(base, "materials.md");
  if (!existsSync(materialsPath)) fail(2, `materials.md missing: ${materialsPath}`);

  const materials = readFileSync(materialsPath, "utf8");
  const articles = loadPublishedArticles(repoRoot());
  // An authorized update target lets same-source matches against that exact article be
  // exempted; every other match is still a conflict.
  const state = loadState(opts.slug);
  const updateIdentity = state?.update_existing ?? null;
  const selected = selectRelated({ materials, articles, limit: opts.limit, updateIdentity });
  const classification = classifySourceMatches(selected.sameSourceMatches, updateIdentity);
  const data = {
    slug: opts.slug,
    generated_at: new Date().toISOString(),
    materials_sha256: createHash("sha256").update(materials,"utf8").digest("hex"),
    primary_source_urls: selected.primarySourceUrls,
    same_source_matches: selected.sameSourceMatches,
    ...(updateIdentity ? { authorized_update_target: classification.authorized_target, source_conflicts: classification.conflicts } : {}),
    query_terms: selected.queryTokens.slice(0, 20),
    candidates: selected.candidates,
    recent_articles: selected.recentArticles,
  };

  mkdirSync(base, { recursive: true });
  writeFileSync(resolve(base, "blog-memory.json"), JSON.stringify(data, null, 2) + "\n");
  writeFileSync(resolve(base, "blog-memory.md"), renderMemoryMarkdown(data));
  process.stdout.write(JSON.stringify({
    slug: opts.slug,
    primary_source_urls: data.primary_source_urls.length,
    same_source_matches: data.same_source_matches.length,
    conflicts: classification.conflicts.length,
    authorized_target: classification.authorized_target?.target_blog_slug ?? classification.authorized_target?.slug ?? null,
    candidates: data.candidates.length,
    high_confidence: data.candidates.filter((c) => c.high_confidence).length,
    blog_memory_json: "blog-memory.json",
    blog_memory_md: "blog-memory.md",
  }) + "\n");
  if (classification.conflicts.length > 0) {
    process.stderr.write(
      "select-related-articles: BLOCKED - primary source already has published article(s); do not create another article. Review blog-memory.md.\n",
    );
    for (const item of classification.conflicts) {
      process.stderr.write(`  - 《${item.title}》: ${item.url} (${item.provenance})\n`);
    }
    process.exit(4);
  }
}
