#!/usr/bin/env bun
/**
 * wechat-content-blocks.mjs — read-only content blocks for native gzh-design.
 *
 * Reuses the project's existing Markdown parser and structural extractors so the layout
 * Specialist can work from stable, theme-less content blocks instead of re-authoring a
 * per-article assembly script. Blocks carry a stable position, owning section, type,
 * literal text, visible URLs, hard breaks, images and code. Each structural node is
 * escaped exactly once; a hard break inside a list item is a break node, never literal
 * text (`\`). No theme, presentation, or gzh-design decision lives here.
 *
 * CLI:
 *   bun run wechat-content-blocks.mjs <date-slug> [--json] [--no-lines]
 *   bun run wechat-content-blocks.mjs <path-to-source.md> [--json]
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import { themeRegistration } from "./gzh-fidelity-lib.mjs";
import { postDir } from "./path-resolver.mjs";
import { collectSubstantiveSections, NON_SUBSTANTIVE_HEADINGS } from "./markdown-structure-lib.mjs";

const parser = unified().use(remarkParse).use(remarkFrontmatter, ["yaml"]).use(remarkGfm);

// Stop URLs at ASCII whitespace AND full-width/CJK punctuation so `label（链接：url）`
// does not swallow the trailing `）`.
const URL_RE = /https?:\/\/[^\s)\]>"'\u3000-\u303f\uff00-\uffef\u4e00-\u9fff]+/giu;

// Text nodes only. Keep theme selection and semantic emphasis with the designer.
export function displayHtml(text) {
  return text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replace(/\r?\n/gu,"<br>");
}

function inlineText(node, urls = [], display = false) {
  if (!node) return "";
  if (node.type === "text") {
    for (const match of String(node.value ?? "").matchAll(URL_RE)) urls.push(match[0]);
    return String(node.value ?? "");
  }
  if (node.type === "inlineCode") return display ? String(node.value ?? "") : "`" + String(node.value ?? "") + "`";
  if (node.type === "break") return "\n";
  if (node.type === "image") {
    if (node.url) urls.push(node.url);
    return `![${node.alt ?? ""}](${node.url ?? ""})`;
  }
  if (node.type === "link") {
    const label = (node.children ?? []).map((child) => inlineText(child, urls, display)).join("");
    if (node.url) urls.push(node.url);
    // Normalized wechat source has no ordinary Markdown links, but keep a stable
    // literal form if a link survives so the block text is still exact.
    return label === node.url ? node.url : `${label}（链接：${node.url}）`;
  }
  if (node.children) return node.children.map((child) => inlineText(child, urls, display)).join("");
  return "";
}

function visibleUrls(node) {
  const urls = [];
  const walk = (n) => {
    if (!n) return;
    if (n.type === "text") for (const match of String(n.value ?? "").matchAll(URL_RE)) urls.push(match[0]);
    if (n.type === "image" && n.url) urls.push(n.url);
    for (const child of n.children ?? []) walk(child);
  };
  walk(node);
  return [...new Set(urls)];
}

function hasHardBreak(node) {
  let found = false;
  const walk = (n) => {
    if (!n || found) return;
    if (n.type === "break") { found = true; return; }
    for (const child of n.children ?? []) walk(child);
  };
  walk(node);
  return found;
}

function lineRange(node) {
  const start = node.position?.start?.line;
  const end = node.position?.end?.line;
  return [start ?? null, end ?? null];
}

function substantiveCount(tree, beforeHeading) {
  let count = 0;
  for (const n of tree.children ?? []) {
    if (n.type === "heading" && n.depth === 2) {
      const title = (n.children ?? []).map(c => c.value ?? "").join("");
      if (title === beforeHeading) break;
      if (!NON_SUBSTANTIVE_HEADINGS.has(title)) count += 1;
    }
  }
  return count;
}

function blockType(node) {
  if (node.type === "heading") return "heading";
  if (node.type === "list") return "list";
  if (node.type === "code") return "code";
  if (node.type === "table") return "table";
  if (node.type === "blockquote") return "quote";
  if (node.type === "thematicBreak") return "rule";
  if (node.type === "html") return "html";
  // A paragraph whose only substantive child is an image is an image block.
  if (node.type === "paragraph") {
    const meaningful = (node.children ?? []).filter((child) => !(child.type === "text" && String(child.value ?? "").trim() === ""));
    if (meaningful.length === 1 && meaningful[0].type === "image") return "image";
  }
  return "paragraph";
}

function childBlocks(node) {
  if (node.type === "list") {
    return (node.children ?? []).map((item) => {
      const text = (item.children ?? []).map((child) => inlineText(child)).join("\n");
      const urls = visibleUrls(item);
      return {
        type: "list_item",
        text, markdown_text:text,
        display_text:(item.children ?? []).map(child=>inlineText(child,[],true)).join("\n"),
        urls,
        hard_breaks: hasHardBreak(item),
        lines: lineRange(item),
      };
    });
  }
  return [];
}

/**
 * Build theme-less read-only content blocks for a wechat source Markdown.
 */
export function buildWechatContentBlocks(markdown, { includeLines = true } = {}) {
  const text = String(markdown ?? "");
  const tree = parser.parse(text);
  const blocks = [];
  let sectionHeading = null;
  let sectionDepth = 0;
  let currentSection = -1;
  let substantiveSectionIndex = 0; // 0 = lead; 1..N = substantive H2 (matches parity lib)
  for (const node of tree.children ?? []) {
    if (node.type === "yaml") continue;
    if (node.type === "heading") {
      sectionHeading = (node.children ?? []).map((child) => inlineText(child)).join("");
      sectionDepth = node.depth ?? 2;
      currentSection += 1;
      const level = sectionDepth;
      if (level === 2) {
        if (NON_SUBSTANTIVE_HEADINGS.has(sectionHeading)) substantiveSectionIndex = -1; // tail non-substantive
        else substantiveSectionIndex += 1;
      }
      const role = level === 2 ? (NON_SUBSTANTIVE_HEADINGS.has(sectionHeading) ? "references" : "substantive-h2") : "subheading";
      blocks.push({
        index: blocks.length,
        section_index: currentSection,
        substantive_section_index: substantiveSectionIndex < 0 ? substantiveCount(tree, sectionHeading) : substantiveSectionIndex,
        section_role: role,
        section: sectionHeading,
        type: "heading",
        depth: level,
        text: sectionHeading, markdown_text:sectionHeading, display_text:inlineText(node,[],true),
        urls: [],
        hard_breaks: false,
        ...(includeLines ? { lines: lineRange(node) } : {}),
      });
      continue;
    }
    const lines = lineRange(node);
    const block = {
      index: blocks.length,
      section_index: Math.max(0, currentSection),
      substantive_section_index: substantiveSectionIndex < 0 ? substantiveCount(tree, sectionHeading) : substantiveSectionIndex,
      section_role: sectionHeading === null ? "lead" : sectionDepth === 2 ? (substantiveSectionIndex < 0 ? "references" : "substantive-h2") : "subheading",
      section: sectionHeading,
      type: blockType(node),
      text: inlineText(node),
      urls: visibleUrls(node),
      hard_breaks: hasHardBreak(node),
      ...(includeLines ? { lines } : {}),
    };
    if (node.type === "code") {
      block.lang = node.lang ?? null;
      block.code = String(node.value ?? "");
    }
    if (block.type === "image") {
      const imageNode = (node.children ?? []).find((child) => child.type === "image");
      block.image = { src: imageNode?.url ?? null, alt: imageNode?.alt ?? "" };
    }
    if (node.type === "list") {
      block.items = childBlocks(node);
      // Keep each list item separate in the parent text; do not glue items together.
      block.text = block.items.map((item) => item.text).join("\n");
    }
    if (node.type === "table") {
      block.rows = (node.children ?? []).map((row) => (row.children ?? []).map((cell) => inlineText(cell)));
    }
    block.markdown_text=block.text;
    block.display_text=block.items ? block.items.map(item=>item.display_text).join("\n")
      : node.type==="code" ? block.code : inlineText(node,[],true);
    if (block.items) for (const item of block.items) item.display_html=displayHtml(item.display_text);
    if (["paragraph","quote"].includes(block.type)) block.display_html=displayHtml(block.display_text);
    blocks.push(block);
  }
  return { blocks, section_count: Math.max(0, currentSection + 1) };
}

// Expand the installed basic paragraph only. Never synthesize theme CSS or emphasis.
export function nativeParagraphs(blocks, themeId) {
  if (!/^[a-z0-9-]+$/u.test(themeId)) throw Error("invalid theme id");
  const {themeText}=themeRegistration(themeId);
  const section=themeText.split(/^## 组件 \d+ 正文段落/mu)[1]?.split(/^## /mu)[0];
  const template=section?.match(/```html\r?\n([\s\S]*?)```/u)?.[1].trim();
  if (!template || !/^<(?:section|p) /u.test(template) ||
      (template.match(/<span leaf="">[^<]*<\/span>/gu)??[]).length!==1 ||
      (template.match(/<p /gu)??[]).length!==1 ||
      template.replace("{{正文内容}}","").includes("{{")) return false;
  const slot=/<span leaf="">(?:\{\{正文内容\}\}|正文内容，[^<]+)<\/span>/u;
  if (!slot.test(template)) return false;
  for (const block of blocks) {
    if (block.type!=="paragraph" || block.image || /!\[.*?\]\(/u.test(block.display_text)) continue;
    const frame=/https?:\/\//iu.test(block.display_text)
      ? template.replace('<p style="','<p style="overflow-wrap:anywhere;word-break:break-word;') : template;
    block.native_html=frame.replace(slot,()=>'<span leaf="">'+block.display_html+'</span>');
  }
  return true;
}

function parseArgs(argv) {
  const o = { input: null, json: false, includeLines: true };
  for (const [i,arg] of argv.entries()) {
    if (arg==="--theme") { if(!argv[i+1] || argv[i+1].startsWith("--")) throw Error("missing theme"); o.theme=argv[i+1]; continue; }
    if (argv[i-1]==="--theme") continue;
    if (arg === "--json") o.json = true;
    else if (arg === "--no-lines") o.includeLines = false;
    else if (!o.input) o.input = arg;
    else {
      process.stderr.write(`wechat-content-blocks: unknown arg ${arg}\n`);
      process.exit(1);
    }
  }
  return o;
}

function resolveInput(input) {
  if (input && existsSync(input)) return input;
  if (input && /^\d{4}-\d{2}-\d{2}-/.test(input)) {
    const p = resolve(postDir(input), "article-wechat-source.md");
    if (existsSync(p)) return p;
  }
  return null;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.input) {
    process.stderr.write("usage: wechat-content-blocks.mjs <date-slug|source.md> [--json] [--no-lines]\n");
    process.exit(1);
  }
  const path = resolveInput(opts.input);
  if (!path) {
    process.stderr.write(`wechat-content-blocks: article-wechat-source.md not found for ${opts.input}\n`);
    process.exit(2);
  }
  const result = buildWechatContentBlocks(readFileSync(path, "utf8"), { includeLines: opts.includeLines });
  if (opts.theme && !nativeParagraphs(result.blocks,opts.theme)) process.stderr.write("No compatible native basic paragraph. Use the installed component manually.\n");
  if (opts.json) process.stdout.write(JSON.stringify({ source: path, ...result }) + "\n");
  else {
    for (const block of result.blocks) {
      process.stdout.write(JSON.stringify(block) + "\n");
    }
  }
}
