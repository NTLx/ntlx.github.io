import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import { extractBody } from "./frontmatter-lib.mjs";
import { collectMarkdownImages, collectSubstantiveSections, normalizeSourceImageKey } from "./markdown-structure-lib.mjs";

const mdParser = unified().use(remarkParse).use(remarkFrontmatter, ["yaml"]).use(remarkGfm);
const IMAGE_RENDERED_FENCES = new Set(["mermaid", "plantuml"]);
const LINK_WRAPPER_INLINE_RE = /（链接：([^）]*)）/gu;

function stripEmphasisMarkup(text) {
  return text
    .replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/gu, "$1")
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/gu, "$1")
    .replace(/___(?=\S)([\s\S]*?\S)___/gu, "$1")
    .replace(/__(?=\S)([\s\S]*?\S)__/gu, "$1")
    .replace(/~~(?=\S)([\s\S]*?\S)~~/gu, "$1")
    .replace(/(^|[\s(（\[【"'“‘<])_(?=\S)([^_\n]*?\S)_(?=[\s)）\]】"'”’>.,;:!?。，；：！？]|$)/gu, "$1$2")
    .replace(/(^|[\s(（\[【，"'“‘<])\*(?=\S)([^*\n]*?\S)\*(?=[\s(（)）\]】"'”’>.,;:!?。，；：！？]|$)/gu, "$1$2");
}

function normalizeText(value) {
  const text = String(value ?? "")
    .replace(/<!--[^]*?-->/gu, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/gu, "");
  const protectedSpans = [];
  const withPlaceholders = text.replace(/`([^`\n]*)`|(https?:\/\/[^\s)\]>"'　-〿＀-￯一-鿿]+)/giu, (_match, code, url) => {
    protectedSpans.push(code ?? url);
    return `\u0000P${protectedSpans.length - 1}\u0000`;
  });
  return stripEmphasisMarkup(withPlaceholders)
    .replace(/<[^>]+>/gu, "")
    .replace(/\\(?=\s|$)/gu, "")
    .replace(/\u0000P(\d+)\u0000/gu, (_match, index) => protectedSpans[Number(index)])
    .replace(/\s+/gu, " ")
    .trim();
}

/** Plain-text normalization for ALREADY-EXTRACTED cell text: folds width/commas/whitespace but NEVER strips '<...>' (cell code like `<lov-write>` is literal content, not markup). */
export function normalizePlainCellText(value) {
  // Plain literal text extracted from AST or decoded HTML: preserve literal characters (no tag stripping,
  // no full-width operator folding, no comma deletion inside code like `max(1,100)`). Only normalize CRLF
  // and outer/duplicate spaces between tokens minimally: collapse runs of ASCII spaces to single space,
  // and trim leading/trailing whitespace. Adjacent CJK has no spaces so unaffected; `max(1,100)` stays exact.
  return String(value ?? "").replace(/\s+/gu, "");
}

export function normalizeVisibleText(value) {
  return normalizeText(value).replace(/\s+/gu, "");
}

export function splitBlockFragments(block) {
  const text = String(block ?? "");
  return (text.match(/[^。！？；：!?;:]+[。！？；：!?;:]*|[。！？；：!?;:]+/gu) ?? [])
    .map(part => part.trim()).filter(Boolean);
}

function maskHtmlCommentsOutsideFences(body) {
  const lines = String(body ?? "").match(/[^\r\n]*(?:\r?\n|$)/gu) ?? [];
  let inFence = false;
  let inComment = false;
  return lines.map((rawLine) => {
    const newline = rawLine.match(/\r?\n$/u)?.[0] ?? "";
    const line = newline ? rawLine.slice(0, -newline.length) : rawLine;
    if (!inComment && /^\s*(?:```|~~~)/u.test(line)) {
      inFence = !inFence;
      return rawLine;
    }
    if (inFence) return rawLine;
    let masked = "";
    let cursor = 0;
    while (cursor < line.length) {
      if (inComment) {
        const close = line.indexOf("-->", cursor);
        if (close < 0) { masked += " ".repeat(line.length - cursor); cursor = line.length; continue; }
        masked += " ".repeat(close + 3 - cursor);
        cursor = close + 3;
        inComment = false;
        continue;
      }
      const open = line.indexOf("<!--", cursor);
      if (open < 0) { masked += line.slice(cursor); cursor = line.length; continue; }
      masked += line.slice(cursor, open) + " ".repeat(4);
      cursor = open + 4;
      inComment = true;
    }
    return masked + newline;
  }).join("");
}

function decodeEntitiesHtml(v) {
  return String(v ?? "").replace(/&nbsp;/giu, " ").replace(/&amp;/giu, "&").replace(/&lt;/giu, "<").replace(/&gt;/giu, ">").replace(/&quot;/giu, '"').replace(/&#39;/gu, "'");
}

function linkDestinationOf(n, definitions) {
  if (n.type === "link") return n.url ?? "";
  if (n.type === "linkReference") {
    const key = String(n.identifier ?? n.label ?? "").trim().toLowerCase();
    return definitions?.get(key)?.url ?? n.url ?? "";
  }
  return null;
}

function collectLinkDefinitions(tree) {
  const map = new Map();
  // CommonMark: link reference definitions are document-scoped even inside blockquotes or list items.
  // First definition wins when duplicates exist; code/html are leaf nodes and never yield definition AST nodes.
  const visit = (n) => {
    if (!n || typeof n !== "object") return;
    if (n.type === "definition") {
      const key = String(n.identifier ?? n.label ?? "").trim().toLowerCase();
      if (key && !map.has(key)) map.set(key, n);
      return;
    }
    for (const c of n.children ?? []) visit(c);
  };
  visit(tree);
  return map;
}

export function astTableCellText(node, definitions = null) {
  function collect(n) {
    if (!n) return "";
    if (n.type === "inlineCode") return String(n.value ?? "");
    if (n.type === "html") return "";
    if (n.type === "text") return n.value ?? "";
    if (n.type === "break") return " ";
    if (n.type === "image") return "";
    const dest = linkDestinationOf(n, definitions);
    if (dest !== null) {
      const label = (n.children ?? []).map(collect).join("");
      const url = dest;
      if (!url || label.trim() === url) return url || label;
      return `${label}（链接：${url}）`;
    }
    if (n.children) return n.children.map(collect).join("");
    return typeof n.value === "string" ? n.value : "";
  }
  return collect(node);
}
export function extractCodeSpansList(node) { return extractCellCodeSpans(node); }
export function extractCellCodeSpans(node) {
  const spans = [];
  (function walk(n) {
    if (!n) return;
    if (n.type === "inlineCode") { spans.push(String(n.value ?? "")); return; }
    for (const c of n.children ?? []) walk(c);
  })(node);
  return spans;
}

function nodeHasInlineCode(node) {
  if (!node) return false;
  if (node.type === "inlineCode") return true;
  return (node.children ?? []).some(nodeHasInlineCode);
}

export function astInlineVisible(node, { linkStyle = "wechat", definitions = null } = {}) {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  if (node.type === "inlineCode") return node.value ?? "";
  if (node.type === "break") return " ";
  if (node.type === "image") return "";
  const dest = linkDestinationOf(node, definitions);
  if (dest !== null) {
    const label = (node.children ?? []).map((c) => astInlineVisible(c, { linkStyle, definitions })).join("");
    const url = dest;
    if (!url || label.trim() === url) return url || label;
    return linkStyle === "wechat" ? `${label}（链接：${url}）` : `${label} ${url}`;
  }
  if (node.children) return node.children.map((c) => astInlineVisible(c, { linkStyle, definitions })).join("");
  return typeof node.value === "string" ? node.value : "";
}

const INLINE_CODE_MARK = (i) => `\u0005C${i}E\u0005`;

function inlineTextForVisible(node, linkStyle = "wechat", keepCodeSpaces = false, definitions = null) {
  const codeSpans = [];
  const urlSpans = [];
  const URL_MARK = (i) => `\u0006U${i}U\u0006`;
  function collect(n) {
    if (!n) return "";
    if (n.type === "inlineCode") {
      codeSpans.push(String(n.value ?? "").replace(/\r?\n/gu, " ").trim());
      return ` ${INLINE_CODE_MARK(codeSpans.length - 1)} `;
    }
    if (n.type === "html") return ""; // inline HTML tags (<strong> etc.) are markup, not literal text
    if (n.type === "text") return n.value ?? "";
    if (n.type === "break") return " ";
    if (n.type === "image") return "";
    const dest = linkDestinationOf(n, definitions);
    if (dest !== null) {
      const label = (n.children ?? []).map(collect).join("");
      const url = dest;
      // Protect ONLY the clean URL head (up to fullwidth `）` / CJK / `*` from bare-URL autolink over-capture),
      // so literal `~~` inside the URL survives while adjacent `**粗体**` emphasis is still parsed normally.
      const cleanUrlHead = url.match(/^https?:\/\/[^\s\u4e00-\u9fff\uff00-\uffef*]+/iu)?.[0] ?? "";
      const tailAfterHead = url.slice(cleanUrlHead.length);
      const protectedHead = cleanUrlHead ? (urlSpans.push(cleanUrlHead), URL_MARK(urlSpans.length - 1)) : "";
      const protectedUrl = protectedHead + tailAfterHead;
      if (!url || label.trim() === url) return protectedUrl || label;
      return linkStyle === "wechat" ? `${label}（链接：${protectedUrl}）` : `${label} ${protectedUrl}`;
    }
    if (n.children) return n.children.map(collect).join("");
    return typeof n.value === "string" ? n.value : "";
  }
  const joined = collect(node)
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/gu, "$1")
    .replace(/~~(?=\S)([\s\S]*?\S)~~/gu, "$1");
  // Strip spaces OUTSIDE code/url markers; restore URLs AFTER emphasis/space cleanup so URL chars (`~~`, etc.) stay literal:
  const tokens = joined.split(/(\u0005C\d+E\u0005|\u0006U\d+U\u0006)/u);
  return tokens.map((part) => {
    const cm = /^\u0005C(\d+)E\u0005$/u.exec(part);
    if (cm) { const cs = codeSpans[Number(cm[1])] ?? ""; return keepCodeSpaces ? cs : cs.replace(/\s+/gu, ""); }
    const um = /^\u0006U(\d+)U\u0006$/u.exec(part);
    if (um) return urlSpans[Number(um[1])] ?? "";
    return part.replace(/\s+/gu, "");
  }).join("");
}

function lineRangeFor(node, bodyFirstLine) {
  const s = node.position?.start?.line ?? 1;
  const e = node.position?.end?.line ?? s;
  return [bodyFirstLine + s - 1, bodyFirstLine + e - 1];
}

export function extractSubstantiveMarkdownBlockEntries(markdown) {
  const fullText = String(markdown ?? "");
  const rawBody = extractBody(fullText);
  const bodyPrefixLen = fullText.length - rawBody.length;
  const bodyFirstLine = fullText.slice(0, bodyPrefixLen).split("\n").length;
  const body = maskHtmlCommentsOutsideFences(rawBody);
  const sections = collectSubstantiveSections(body);
  const sectionIndexAtOffset = (bodyOffset) => sections.filter((s) => s.start <= bodyOffset).length;
  const tree = mdParser.parse(body);
  const linkDefs = collectLinkDefinitions(tree);
  const entries = [];

  const pushEntry = (node, kind, text, extra = {}, rangeNode = node) => {
    if (!text) return;
    const reviewText = kind === "code"
      ? String(extra.code ?? text)
      : astInlineVisible(node, { definitions: linkDefs }).replace(/\s+/gu, " ").trim();
    const displayText=kind==="code"?reviewText:reviewText.slice(0,200);
    entries.push({
      text, kind, display_text: displayText, review_text: reviewText,
      section_index: sectionIndexAtOffset(node.position?.start?.offset ?? 0),
      lines: lineRangeFor(rangeNode, bodyFirstLine),
      ...extra,
    });
  };

  function visitBlock(node, insideListItem = false) {
    if (!node) return;
    if (node.type === "code") {
      const lang = (node.lang ?? "").trim().toLowerCase();
      if (IMAGE_RENDERED_FENCES.has(lang)) return;
      const literal = String(node.value ?? "").replace(/\r\n?/gu, "\n");
      pushEntry(node, "code", literal, { code: literal, lang: node.lang ?? null });
      return;
    }
    if (node.type === "table") {
      const rows = (node.children ?? []).map((row) => (row.children ?? []).map((cell) => astTableCellText(cell, linkDefs)));
      const codeFlags = (node.children ?? []).map((row) => (row.children ?? []).map((cell) => nodeHasInlineCode(cell)));
      const codeSpansByCell = (node.children ?? []).map((row) => (row.children ?? []).map((cell) => extractCellCodeSpans(cell)));
      const displayRows = (node.children ?? []).map((row) => (row.children ?? []).map((cell) => astInlineVisible(cell, { definitions: linkDefs }).replace(/\s+/gu, " ").trim()));
      const flat = rows.flat();
      if (flat.length) pushEntry(node, "table", flat.map(c => c.replace(/\s+/gu, "")).join(" "), { rows, display_rows: displayRows, code_flags: codeFlags, code_spans_by_cell: codeSpansByCell });
      return;
    }
    if (node.type === "html") {
      // Raw HTML blocks carry visible text; strip real markup FIRST, then decode entities while protecting
      // decoded literal `<`/`>` (from &lt;/&gt;) so they are never re-interpreted and deleted as HTML tags.
      const raw = String(node.value ?? "");
      const tagsStripped = raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/giu, "").replace(/<style\b[^>]*>[\s\S]*?<\/style>/giu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ");
      const decodedProtected = decodeEntitiesHtml(tagsStripped)
        .replace(/</gu, "\u0002").replace(/>/gu, "\u0003").replace(/&/gu, "\u0004");
      const text = normalizeVisibleText(decodedProtected)
        .replace(/\u0002/gu, "<").replace(/\u0003/gu, ">").replace(/\u0004/gu, "&");
      if (text) pushEntry(node, "paragraph", text, { display_text: text.replace(/\s+/gu, " ").trim().slice(0, 200), review_text: text });
      return;
    }
    if (node.type === "heading" || node.type === "thematicBreak") return;
    if (node.type === "paragraph") {
      const meaningful = (node.children ?? []).filter((c) => !(c.type === "text" && String(c.value ?? "").trim() === ""));
      if (meaningful.length === 1 && meaningful[0].type === "image") return;
      pushEntry(node, insideListItem ? "list" : "paragraph", inlineTextForVisible(node, "wechat", false, linkDefs), { code_spans: extractCellCodeSpans(node), parity_text: inlineTextForVisible(node, "wechat", true, linkDefs) });
      return;
    }
    if (node.type === "list") {
      for (const item of node.children ?? []) {
        const blocks = (item.children ?? []).filter((c) => c.type !== "paragraph" || c.children?.some((x) => !(x.type === "text" && x.value.trim() === "")));
        if (blocks.length === 1 && blocks[0].type === "paragraph") {
          pushEntry(blocks[0], "list", inlineTextForVisible(blocks[0], "wechat", false, linkDefs), { code_spans: extractCellCodeSpans(blocks[0]), parity_text: inlineTextForVisible(blocks[0], "wechat", true, linkDefs) }, item);
        } else {
          for (const child of blocks) visitBlock(child, true);
        }
      }
      return;
    }
    if (node.children) for (const child of node.children) visitBlock(child, insideListItem || node.type === "listItem");
  }
  for (const child of tree.children ?? []) visitBlock(child, false);
  return entries;
}

export function extractSubstantiveMarkdownBlocks(markdown) {
  return extractSubstantiveMarkdownBlockEntries(markdown).map((entry) => entry.text);
}

function normalizeTableSyntax(value) {
  return value.replace(/\|(:?-{3,}:?)(?=\|)/gu, (_match, cell) => {
    const left = cell.startsWith(":") ? ":" : "";
    const right = cell.endsWith(":") ? ":" : "";
    return `|${left}-${right}`;
  });
}

function canonicalizeSubstantiveBlocks(markdown) {
  const blocks = [];
  const entries = extractSubstantiveMarkdownBlockEntries(markdown);
  for (const entry of entries) {
    if (entry.kind === "table" && entry.rows) {
      for (const row of entry.rows) {
        // entry.rows contains AST-extracted inline text (inlineCode values preserved verbatim, '<lov-write>' intact).
        // Never run tag-stripping normalizeVisibleText on already-extracted cell text.
        const rIdx = entry.rows.indexOf(row);
        const flags = entry.code_flags?.[rIdx] ?? [];
        const key = row.map((cell, ci) => flags[ci] ? String(cell).replace(LINK_WRAPPER_INLINE_RE, "$1").trim() : String(cell).replace(LINK_WRAPPER_INLINE_RE, "$1").replace(/\s+/gu, "")).join("|");
        if (key) blocks.push(key);
      }
      continue;
    }
    // Use the FULL normalized block text (entry.text), never truncated display_text,
    // so long paragraphs differing after char 200 still fail parity.
    const text = (entry.parity_text ?? entry.text).replace(LINK_WRAPPER_INLINE_RE, "$1");
    if (/^https?:\/\//iu.test(text) && blocks.length > 0) {
      blocks[blocks.length - 1] += text;
    } else if (text) {
      blocks.push(text);
    }
  }
  return blocks;
}

function mapEntries(imageMap) {
  const raw = imageMap?.files ?? imageMap ?? {};
  return Object.entries(raw).filter(([, value]) => typeof value === "string");
}

function canonicalImageName(src, imageMap) {
  const exact = mapEntries(imageMap).find(([, value]) => value === src);
  return normalizeSourceImageKey(exact?.[0] ?? src);
}

function imageTopology(markdown, imageMap) {
  const body = extractBody(markdown);
  const sections = collectSubstantiveSections(body);
  const sectionIndexAt = (position) => sections.filter((section) => section.start <= position).length;
  return collectMarkdownImages(body).map((image) => ({
    basename: canonicalImageName(image.src, imageMap),
    section_index: sectionIndexAt(image.index),
  }));
}

export function validateMarkdownParity(articleMarkdown, wechatSourceMarkdown, imageMap = {}) {
  const errors = [];
  const articleBody = extractBody(articleMarkdown);
  const sourceBody = extractBody(wechatSourceMarkdown);
  const articleSections = collectSubstantiveSections(articleBody).map((section) => section.heading);
  const sourceSections = collectSubstantiveSections(sourceBody).map((section) => section.heading);
  if (JSON.stringify(articleSections) !== JSON.stringify(sourceSections)) {
    errors.push(`substantive H2 sequence mismatch: article=${articleSections.join(" → ")}, source=${sourceSections.join(" → ")}`);
  }

  const articleImages = imageTopology(articleMarkdown, imageMap);
  const sourceImages = imageTopology(wechatSourceMarkdown, imageMap);
  if (articleImages.length !== sourceImages.length) errors.push(`body image count mismatch: article=${articleImages.length}, source=${sourceImages.length}`);
  for (let index = 0; index < Math.max(articleImages.length, sourceImages.length); index += 1) {
    const left = articleImages[index];
    const right = sourceImages[index];
    if (!left || !right || left.basename !== right.basename) {
      errors.push(`body image sequence mismatch at position ${index + 1}: article=${left?.basename ?? "(missing)"}, source=${right?.basename ?? "(missing)"}`);
      break;
    }
    if (left.section_index !== right.section_index) errors.push(`body image ${left.basename} section mismatch at position ${index + 1}: article=${left.section_index}, source=${right.section_index}`);
  }

  const articleBlocks = canonicalizeSubstantiveBlocks(articleMarkdown);
  const sourceBlocks = canonicalizeSubstantiveBlocks(wechatSourceMarkdown);
  if (JSON.stringify(articleBlocks) !== JSON.stringify(sourceBlocks)) {
    const max = Math.max(articleBlocks.length, sourceBlocks.length);
    let mismatch = 0;
    while (mismatch < max && articleBlocks[mismatch] === sourceBlocks[mismatch]) mismatch += 1;
    errors.push(`substantive block mismatch at position ${mismatch + 1}: article=${articleBlocks[mismatch] ?? "(missing)"}, source=${sourceBlocks[mismatch] ?? "(missing)"}`);
  }
  return { ok: errors.length === 0, errors, article: { headings: articleSections, images: articleImages, blocks: articleBlocks }, source: { headings: sourceSections, images: sourceImages, blocks: sourceBlocks } };
}

export function assertMarkdownParity(articleMarkdown, wechatSourceMarkdown, imageMap = {}) {
  const result = validateMarkdownParity(articleMarkdown, wechatSourceMarkdown, imageMap);
  if (!result.ok) throw new Error(result.errors.join("; "));
  return result;
}
