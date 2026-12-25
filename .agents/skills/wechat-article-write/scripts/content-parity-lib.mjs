import { extractBody } from "./frontmatter-lib.mjs";
import { collectMarkdownImages, collectSubstantiveSections, normalizeSourceImageKey } from "./markdown-structure-lib.mjs";

const IMAGE_RENDERED_FENCES = new Set(["mermaid", "plantuml"]);

function findClosingBracket(value, start) {
  let depth = 0;
  for (let index = start; index < value.length; index += 1) {
    if (value[index] === "\\") {
      index += 1;
      continue;
    }
    if (value[index] === "[") depth += 1;
    if (value[index] === "]") {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function replaceMarkdownLinks(value) {
  let output = "";
  let index = 0;
  while (index < value.length) {
    if (value[index] !== "[") {
      output += value[index];
      index += 1;
      continue;
    }
    const labelEnd = findClosingBracket(value, index);
    const destinationStart = labelEnd + 1;
    const destinationEnd = value[destinationStart] === "("
      ? value.indexOf(")", destinationStart + 1)
      : -1;
    if (labelEnd !== -1 && destinationEnd !== -1) {
      output += `${value.slice(index + 1, labelEnd)} ${value.slice(destinationStart + 1, destinationEnd)}`;
      index = destinationEnd + 1;
      continue;
    }
    output += value[index];
    index += 1;
  }
  return output;
}

// Inline code spans and URLs carry literal `_`, `*`, `~` and backtick characters.
// They are protected before emphasis stripping so only real Markdown markup is removed.
// The URL branch must stop at CJK/fullwidth punctuation and ideographs: the WeChat
// track renders `label（链接：url）`, so without those exclusions a URL swallows the
// following prose (including `**` emphasis) and the two tracks diverge.
const PROTECTED_SPAN_RE = /`([^`\n]*)`|(https?:\/\/[^\s)\]>"'\u3000-\u303f\uff00-\uffef\u4e00-\u9fff]+)/giu;
const PROTECTED_PLACEHOLDER_RE = /\u0000P(\d+)\u0000/gu;

/** Remove Markdown emphasis/strikethrough markup, keep literal characters. */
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
  const withPlaceholders = text.replace(PROTECTED_SPAN_RE, (_match, code, url) => {
    protectedSpans.push(code ?? url);
    return `\u0000P${protectedSpans.length - 1}\u0000`;
  });
  return stripEmphasisMarkup(replaceMarkdownLinks(withPlaceholders))
    .replace(/<[^>]+>/gu, "")
    .replace(/\\(?=\s|$)/gu, "")
    .replace(PROTECTED_PLACEHOLDER_RE, (_match, index) => protectedSpans[Number(index)])
    .replace(/\s+/gu, " ")
    .trim();
}

export function normalizeVisibleText(value) {
  return normalizeText(value).replace(/\s+/gu, "");
}

/** Split at clause boundaries without dropping their literal punctuation.
 * A theme may move an intact clause to a callout in the same section, but
 * splitting must not silently normalize half/full-width punctuation or omit
 * short source fragments. Commas remain part of the surrounding clause.
 */
export function splitBlockFragments(block) {
  const text = String(block ?? "");
  return (text.match(/[^。！？；：!?;:]+[。！？；：!?;:]*|[。！？；：!?;:]+/gu) ?? [])
    .map(part => part.trim()).filter(Boolean);
}

/**
 * Mask multiline HTML comments before Markdown block extraction while preserving
 * offsets and fenced-code contents. Internal pipeline metadata such as
 * ORIGINALITY_CHECK must not become publishable prose or parity requirements.
 */
function maskHtmlCommentsOutsideFences(body) {
  const lines = String(body ?? "").match(/[^\r\n]*(?:\r?\n|$)/gu) ?? [];
  let inFence = false;
  let inComment = false;
  return lines.map((rawLine) => {
    const newline = rawLine.match(/\r?\n$/u)?.[0] ?? "";
    const line = newline ? rawLine.slice(0, -newline.length) : rawLine;
    if (!inComment && /^\s*```/u.test(line)) {
      inFence = !inFence;
      return rawLine;
    }
    if (inFence) return rawLine;

    let masked = "";
    let cursor = 0;
    while (cursor < line.length) {
      if (inComment) {
        const close = line.indexOf("-->", cursor);
        if (close < 0) {
          masked += " ".repeat(line.length - cursor);
          cursor = line.length;
          continue;
        }
        masked += " ".repeat(close + 3 - cursor);
        cursor = close + 3;
        inComment = false;
        continue;
      }
      const open = line.indexOf("<!--", cursor);
      if (open < 0) {
        masked += line.slice(cursor);
        cursor = line.length;
        continue;
      }
      masked += line.slice(cursor, open);
      masked += " ".repeat(4);
      cursor = open + 4;
      inComment = true;
    }
    return masked + newline;
  }).join("");
}

/**
 * Extract paragraphs, list items and code blocks together with the substantive
 * section each belongs to. Each protected code fence remains one literal
 * sequence so its syntax and line order are checked as a unit. Section indices
 * follow collectSubstantiveSections, so 0 is the lead area before the first
 * substantive H2.
 */
export function extractSubstantiveMarkdownBlockEntries(markdown) {
  const fullText = String(markdown ?? "");
  const body = maskHtmlCommentsOutsideFences(extractBody(fullText));
  // Source line offset of the body relative to the original file, so block `lines`
  // point back into article-wechat-source.md.
  const bodyOffsetInFile = Math.max(0, fullText.length - body.length);
  const lineAtOffset = (offset) => fullText.slice(0, bodyOffsetInFile + offset).split("\n").length;
  const sections = collectSubstantiveSections(body);
  const sectionIndexAt = (offset) => sections.filter((section) => section.start <= offset).length;
  const entries = [];
  let paragraph = [];
  let paragraphStart = 0;
  let fence = null;
  let codeLines = [];
  let codeStart = 0;
  let offset = 0;
  const flush = () => {
    const rawText = paragraph.join("\n");
    const text = normalizeVisibleText(rawText);
    if (text) entries.push({
      text,
      kind: "paragraph",
      display_text: rawText.replace(/\s+/gu, " ").trim(),
      section_index: sectionIndexAt(paragraphStart),
      lines: [lineAtOffset(paragraphStart), lineAtOffset(offset)],
    });
    paragraph = [];
  };
  const flushCode = () => {
    const text = codeLines.join("\n").replace(/\r\n?/gu, "\n");
    if (text.trim()) entries.push({ text, kind: "code", section_index: sectionIndexAt(codeStart), lines: [lineAtOffset(codeStart), lineAtOffset(offset)] });
    codeLines = [];
  };
  for (const rawLine of body.match(/[^\r\n]*(?:\r?\n|$)/gu) ?? []) {
    const lineStart = offset;
    offset += rawLine.length;
    const current = rawLine.replace(/\r?\n$/u, "");
    const fenceMatch = /^\s*```(.*)$/u.exec(current);
    if (fenceMatch) {
      flush();
      if (fence) {
        if (fence.protect) flushCode();
        fence = null;
      } else {
        const lang = fenceMatch[1].trim().toLowerCase();
        // Mermaid/PlantUML are rendered to images downstream, so their fence body
        // legitimately has no text counterpart in the HTML track.
        fence = { protect: !IMAGE_RENDERED_FENCES.has(lang) };
        codeStart = lineStart;
      }
      continue;
    }
    if (fence) {
      if (!fence.protect) continue;
      // Code lines keep their literal characters: only whitespace is folded, so
      // `Array<int>` is not mistaken for an HTML tag the way prose normalization
      // would strip it.
      codeLines.push(current);
      continue;
    }
    const line = current.trim();
    if (!line) { flush(); continue; }
    if (/^#{1,6}\s+/u.test(line)) { flush(); continue; }
    if (/^[-*+]\s+/u.test(line) || /^\d+[.)]\s+/u.test(line)) {
      flush();
      const item = normalizeVisibleText(line.replace(/^(?:[-*+]\s+|\d+[.)]\s+)/u, ""));
      if (item) entries.push({
        text: item,
        kind: "list",
        display_text: line.replace(/^(?:[-*+]\s+|\d+[.)]\s+)/u, "").trim(),
        section_index: sectionIndexAt(lineStart),
        lines: [lineAtOffset(lineStart), lineAtOffset(lineStart)],
      });
      continue;
    }
    if (paragraph.length === 0) paragraphStart = lineStart;
    paragraph.push(line);
  }
  if (fence?.protect) flushCode();
  flush();
  return entries;
}

/** Extract paragraphs and list items; headings and image-only blocks are not text protection targets. */
export function extractSubstantiveMarkdownBlocks(markdown) {
  return extractSubstantiveMarkdownBlockEntries(markdown).map((entry) => entry.text);
}

// wechat-link-normalizer rewrites `[label](url)` as inline `label（链接：url）`;
// older artifacts also split it into two adjacent visible lines (label, then URL).
// Both forms must canonicalize to the blog track's `label url`, otherwise any
// article carrying an external link mismatches at block 1.
// Markdown↔Markdown parity only: the Markdown→HTML gate compares source against
// HTML rendered from that same source, so both sides already carry the wrapper.
// remark-stringify rewrites GFM table delimiter widths while building the WeChat
// source. Delimiter width is presentation syntax, not visible article content,
// so preserve alignment colons but canonicalize the run of dashes before comparing.
function normalizeTableSyntax(value) {
  return value.replace(/\|(:?-{3,}:?)(?=\|)/gu, (_match, cell) => {
    const left = cell.startsWith(":") ? ":" : "";
    const right = cell.endsWith(":") ? ":" : "";
    return `|${left}-${right}`;
  });
}

function canonicalizeSubstantiveBlocks(markdown) {
  const blocks = [];
  for (const raw of extractSubstantiveMarkdownBlocks(markdown)) {
    const block = normalizeTableSyntax(raw.replace(/（链接：([^）]*)）/gu, "$1"));
    if (/^https?:\/\//iu.test(block) && blocks.length > 0) {
      blocks[blocks.length - 1] += block;
    } else {
      blocks.push(block);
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

/** Compare blog Markdown and WeChat source without comparing CDN/local URL spelling. */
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
