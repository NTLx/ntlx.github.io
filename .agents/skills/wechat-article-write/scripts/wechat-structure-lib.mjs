/**
 * Structural parity between article-wechat-source.md and gzh-design HTML.
 *
 * This intentionally ignores presentation. It protects only substantive H2
 * order and body image topology (count, basename order, and section index).
 */

import { extractBody } from "./frontmatter-lib.mjs";
import { collectMarkdownImages, collectSubstantiveSections } from "./markdown-structure-lib.mjs";
import { extractSubstantiveMarkdownBlockEntries, normalizeVisibleText, normalizePlainCellText, splitBlockFragments } from "./content-parity-lib.mjs";

const LEAD_INFOGRAPHIC = "00-infographic-core-summary";
/** wechat-link-normalizer 的内联包裹形态，以及裸 URL。 */
const LINK_WRAPPER_RE = /（链接：[^）]*）/gu;
const URL_RE = /https?:\/\/[^\s）)]+/giu;

function decodeHtmlEntities(value) {
  return String(value ?? "")
    .replace(/&#x([0-9a-f]+);/giu, (_match, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/gu, (_match, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&nbsp;/giu, " ")
    .replace(/&amp;/giu, "&")
    .replace(/&lt;/giu, "<")
    .replace(/&gt;/giu, ">")
    .replace(/&quot;/giu, '"')
    .replace(/&apos;/giu, "'");
}

function basenameWithoutExtension(value) {
  let source = String(value ?? "").trim();
  try { source = decodeURIComponent(source); } catch {}
  source = source.split(/[?#]/u, 1)[0];
  const basename = source.split("/").at(-1) ?? "";
  return basename.replace(/\.(?:png|jpe?g|webp|gif)$/iu, "").toLowerCase();
}

function normalizeHeadingForSearch(value) {
  return decodeHtmlEntities(String(value ?? ""))
    .replace(/<[^>]*>/gu, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/gu, "")
    .replace(/[\*_~`]/gu, "")
    .replace(/\s+/gu, "");
}

function normalizeHeadingForCompare(value) {
  return normalizeHeadingForSearch(value)
    .replace(/^(?:\d{1,3}|∞)[.、:：\s-]*/u, "");
}

/**
 * Strip paired emphasis/strikethrough markup from flattened HTML text. The source
 * side removes the same paired markers as presentation, so an HTML track that keeps
 * `**粗体**` literally is carrying the same content as `<strong>粗体</strong>`. A run
 * of two or more identical markers with a non-space character on both sides is a pair;
 * a lone `*`, `_` or `~` (like `~300`) and unbalanced markers stay literal.
 */
function stripPairedEmphasis(text) {
  return text
    .replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/gu, "$1")
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/gu, "$1")
    .replace(/___(?=\S)([\s\S]*?\S)___/gu, "$1")
    .replace(/__(?=\S)([\s\S]*?\S)__/gu, "$1")
    .replace(/~~(?=\S)([\s\S]*?\S)~~/gu, "$1");
}

function sectionIndexAtPosition(position, sections) {
  let sectionIndex = 0;
  for (const section of sections) {
    if (section.start > position) break;
    sectionIndex = section.section_index;
  }
  return sectionIndex;
}

function sourceEvents(sourceBody, sections, images) {
  return [
    ...sections.map((section) => ({ type: "heading", heading: section.heading, index: section.start })),
    ...images.map((image, imageIndex) => ({
      type: "image",
      image: basenameWithoutExtension(image.src),
      imageIndex,
      index: image.index,
      section_index: sectionIndexAtPosition(image.index, sections),
    })),
  ].sort((left, right) => left.index - right.index);
}

export function extractMarkdownStructure(markdown) {
  const body = extractBody(markdown);
  const sections = collectSubstantiveSections(body);
  const images = collectMarkdownImages(body).map((image) => ({
    basename: basenameWithoutExtension(image.src),
    index: image.index,
    section_index: sectionIndexAtPosition(image.index, sections),
  }));
  return {
    headings: sections.map((section) => section.heading),
    images,
    events: sourceEvents(body, sections, images.map((image) => ({ src: image.basename, index: image.index }))),
  };
}

function normalizeCodeText(value) {
  return String(value ?? "").replace(/\r\n?/gu, "\n");
}

function htmlAttributeValue(tag, name) {
  return String(tag).match(new RegExp(`\\b${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "iu"))?.[2] ?? null;
}

function visibleCodeText(value) {
  return normalizeCodeText(
    decodeHtmlEntities(
      String(value ?? "")
        .replace(/<!--[\s\S]*?-->/gu, "")
        .replace(/<br\b[^>]*>/giu, "\n")
        .replace(/<[^>]+>/gu, ""),
    ),
  ).replace(/^\n/gu, "").replace(/\n$/gu, "");
}

function maskHtmlCodeBlocks(html) {
  const source = String(html ?? "");
  const codeBlocks = [];
  let masked = "";
  let cursor = 0;
  const preRe = /<pre\b[^>]*>[\s\S]*?<\/pre>/giu;
  let match;
  while ((match = preRe.exec(source)) !== null) {
    masked += source.slice(cursor, match.index);
    const pre = match[0];
    const codeOpen = pre.match(/<code\b[^>]*>/iu)?.[0] ?? "";
    const rawCode = htmlAttributeValue(codeOpen, "data-raw-code");
    const codeInner = pre.match(/<code\b[^>]*>([\s\S]*?)<\/code>/iu)?.[1] ?? pre;
    const text = rawCode === null
      ? visibleCodeText(codeInner)
      : normalizeCodeText(decodeHtmlEntities(rawCode));
    const marker = `\u0000CODE_${codeBlocks.length}\u0000`;
    codeBlocks.push({ text, marker });
    masked += marker;
    cursor = match.index + match[0].length;
  }
  masked += source.slice(cursor);
  return { html: masked, codeBlocks };
}

function flattenHtml(html) {
  const masked = maskHtmlCodeBlocks(html);
  const source = masked.html;
  let normalized = "";
  const images = [];
  const headingPositions = [];
  const tagRe = /<!--[\s\S]*?-->|<img\b[^>]*>|<[^>]+>/giu;
  let cursor = 0;
  // HTML text is compared verbatim except for paired emphasis markup: the source
  // side strips `**`/`__`/`~~` as presentation, so an HTML track that leaves the same
  // paired markers as literal characters is carrying equivalent content and must not
  // be reported missing. Single literal `*`, `_` and `~` (e.g. `~300`) are not pairs
  // and survive untouched, and code spans were masked before this function runs.
  const appendText = (text) => {
    normalized += stripPairedEmphasis(decodeHtmlEntities(text).replace(/\s+/gu, ""));
  };
  let match;
  while ((match = tagRe.exec(source)) !== null) {
    appendText(source.slice(cursor, match.index));
    if (/^<h[2-6]\b/iu.test(match[0])) headingPositions.push(normalized.length);
    if (/^<img\b/iu.test(match[0])) {
      const src = match[0].match(/\bsrc\s*=\s*["']([^"']+)["']/iu)?.[1] ?? "";
      const image = {
        basename: basenameWithoutExtension(src),
        index: normalized.length,
      };
      images.push(image);
      normalized += `\u0000IMG_${images.length - 1}\u0000`;
    }
    cursor = match.index + match[0].length;
  }
  appendText(source.slice(cursor));
  return {
    normalized,
    images,
    headingPositions,
    codeBlocks: masked.codeBlocks.map((block) => ({
      text: block.text,
      index: normalized.indexOf(block.marker),
    })),
  };
}

function headingTagSequence(html) {
  const headings = [];
  const re = /<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/giu;
  let match;
  while ((match = re.exec(String(html ?? ""))) !== null) {
    const text = decodeHtmlEntities(match[1]).replace(/<!--[\s\S]*?-->/gu, "").replace(/<[^>]+>/gu, "");
    headings.push(text);
  }
  return headings;
}

function substantiveHtmlHeadings(htmlHeadings, sourceHeadings) {
  const expected = new Set(sourceHeadings.map(normalizeHeadingForCompare));
  return htmlHeadings.filter((heading) => expected.has(normalizeHeadingForCompare(heading)));
}

function findOccurrence(text, needle, start) {
  if (!needle) return -1;
  return text.indexOf(needle, start);
}

function fallbackHeadingPositions(normalizedHtml, headings) {
  const positions = [];
  let cursor = 0;
  for (const heading of headings) {
    const needle = normalizeHeadingForSearch(heading);
    const position = findOccurrence(normalizedHtml, needle, cursor);
    if (position < 0) return null;
    positions.push(position);
    cursor = position + needle.length;
  }
  return positions;
}

function formatSection(sectionIndex) {
  return sectionIndex === 0 ? "lead section" : `section ${sectionIndex}`;
}

function linesInfo(entry) {
  const lines = entry?.lines;
  if (!Array.isArray(lines) || lines.length !== 2 || !lines[0]) return "";
  return ` (lines ${lines[0]}-${lines[1]})`;
}

// Return a short slice of the HTML section text near where the expected fragment
// should have appeared, as a locating hint (not an automatic fix).
function nearbyActualText(scopeText, needle) {
  if (!scopeText) return "";
  const cleanNeedle = String(needle ?? "").slice(0, 24);
  let index = cleanNeedle ? scopeText.indexOf(cleanNeedle.slice(0, 8)) : -1;
  if (index < 0) index = 0;
  const start = Math.max(0, index - 12);
  return scopeText.slice(start, start + 60);
}

/**
 * Markdown tables are rendered as HTML tables by gzh-design, so the Markdown
 * delimiter row has no visible counterpart in the flattened HTML text. Return
 * the visible cell values for table-specific coverage checks, excluding the
 * alignment-only row.
 */
function extractMarkdownTableModel(entry) {
  if (entry.kind !== "table" || !Array.isArray(entry.rows) || entry.rows.length < 1) return null;
  return { header: entry.rows[0] ?? [], rows: entry.rows.slice(1), display_rows: entry.display_rows ?? entry.rows };
}

function decodePlainHtmlText(cellInner) {
  const stripped = String(cellInner ?? "").replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ");
  const decoded = decodeHtmlEntities(stripped)
    .replace(/</gu, "\u0002").replace(/>/gu, "\u0003").replace(/&/gu, "\u0004");
  return normalizePlainCellText(decoded).replace(/\u0002/gu, "<").replace(/\u0003/gu, ">").replace(/\u0004/gu, "&");
}

function cellHtmlText(cellInner) {
  return decodePlainHtmlText(cellInner).replace(LINK_WRAPPER_RE, "$1").trim();
}


function extractHtmlTablesInSlice(rawSlice) {
  const source = String(rawSlice ?? "");
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/giu;
  const all = [];
  for (const m of source.matchAll(tableRe)) {
    const inner = m[1];
    const hasThead = /<thead\b/iu.test(inner);
    const rows = [];
    for (const tr of inner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/giu)) {
      const cells = [];
      for (const c of tr[1].matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/giu)) cells.push(cellHtmlText(c[2]));
      if (cells.length) rows.push(cells);
    }
    if (!rows.length) continue;
    const firstTrMatch = /<tr\b[^>]*>([\s\S]*?)<\/tr>/iu.exec(inner)?.[1] ?? "";
    const hasHeader = hasThead || /<th\b/iu.test(firstTrMatch);
    all.push({
      rawIndex: m.index, rawEnd: m.index + m[0].length,
      hasHeader, header: hasHeader ? rows[0] : [], rows: hasHeader ? rows.slice(1) : rows,
    });
  }
  return all;
}

// Extract non-table CARD CONTAINERS (<section> or <div> without nested containers) with inner blocks kept as
// SEPARATE PIECES (`<p>A</p><p>29%</p>` -> pieces ["A","29%"], never fused into "A29%").
function extractHtmlCardContainers(rawSlice, htmlTables) {
  const src = String(rawSlice ?? "");
  let masked = src;
  for (const t of [...htmlTables].reverse()) {
    masked = masked.slice(0, t.rawIndex) + " ".repeat(t.rawEnd - t.rawIndex) + masked.slice(t.rawEnd);
  }
  const containers = [];
  const contRe = /<(section|div)\b[^>]*>((?:(?!<\/?(?:section|div)\b)[\s\S])*?)<\/\1>/giu;
  for (const m of masked.matchAll(contRe)) {
    // Prefer leaf child blocks (<p>, <li>, <span> with leaf text, direct text nodes).
    const pieces = [];
    const childRe = /<(p|li|h[3-6])\b[^>]*>([\s\S]*?)<\/\1>/giu;
    for (const c of m[2].matchAll(childRe)) {
      const t = decodePlainHtmlText(c[2]);
      if (t) pieces.push(t);
    }
    if (!pieces.length) {
      const t = decodePlainHtmlText(m[2]);
      if (t) pieces.push(t);
    }
    if (pieces.length) containers.push({ start: m.index, end: m.index + m[0].length, pieces });
  }
  // Also allow standalone unlabelled-row / labelled-row <p> lines AFTER the current cursor (ordinary prose paragraphs
  // already consumed by preceding source text sit BEFORE sec.cursor and are never re-used as card evidence).
  const contPiecesMask = containers.map(c => ({ start: c.start, end: c.end }));
  for (const m of masked.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/giu)) {
    const inside = contPiecesMask.some(c => c.start <= m.index && (m.index + m[0].length) <= c.end);
    if (inside) continue;
    const t = decodePlainHtmlText(m[2]);
    if (t) containers.push({ start: m.index, end: m.index + m[0].length, pieces: [t] });
  }
  containers.sort((a, b) => a.start - b.start);
  return containers;
}

function normalizeCell(value) {
  return normalizePlainCellText(String(value ?? "").replace(LINK_WRAPPER_RE, "$1"));
}
function normalizeSign(s) {
  return String(s ?? "").replace(/[－−–]/gu, "-");
}

/** Units kept intact inside a single value token: 10k MRR, 10GB, 10 万美元, 50ms, 29%, -29%. */
const CELL_UNIT_RE = "(?:kMRR|mMRR|kmrr|mmrr|万亿元|亿美元|万英镑|万欧元|万亿美元|万亿元人民币|万美元|万元|亿元|万英镑|亿欧元|万亿|MRR|ARR|个百分点|人民币|美元|美金|美分|欧元|英镑|块钱|TB|PB|GB|MB|KB|TBps|Gbps|ms|%|万|亿|千|百|元|倍|人|名|家|个|台|次|年|个月|月|天|小时|分钟|秒|s|m|h|k|K|M|B)";
const UNIT_TOK = "(?:kMRR|mMRR|MRR|ARR|个百分点|万美元|亿元|万元|美元|美金|美分|欧元|英镑|块钱|人民币|TBps|GBps|MBps|Gbps|TB|PB|GB|MB|KB|ms|%|万|亿|千|百|元|倍|人|名|家|个|台|次|年|个月|月|天|小时|分钟|秒|k|K|M|B|s|m|h|g|kg)";
// Extract complete value spans (with full suffix units like TBps, ms, GB/s, 万美元) AND their character offsets in text.
function valueSpansIn(rawText) {
  const rawS = normalizeSign(String(rawText ?? "")).replace(/\s+/gu, "");
  // Canonicalize ONLY valid three-digit comma groups so 1,500 -> 1500 while max(1,100) is NEVER treated as thousand (1 followed by 3 digits is a list comma,
  // so require comma groups to be separated from leading 1 by... actually 1,500 IS a valid thousand group vs max(1,100) is inside parentheses!
  // Since we check code separately via raw literal compare, for numeric span values accept both canonical form with or without comma:
  const text = rawS;
  const out = [];
  const re = new RegExp("[-+]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?(?:" + UNIT_TOK + ")?(?:/[A-Za-z]+)?", "g");
  for (const m of text.matchAll(re)) {
    void m;
    // Reject partial unit truncation: check character right after match — if it is a Latin letter (unit continuation like `s` in `TBps`), skip?
    // Since UNIT_TOK is longest-first above (TBps before TB, ms before m), regex takes longest match; for unknown suffix like `10GB/s`
    // our optional `/[A-Za-z]+` captures `/s` so `10GB/s` != `10GB`!
    const start = m.index, end = start + m[0].length;
    const before = start > 0 ? text[start - 1] : "";
    const after = end < text.length ? text[end] : "";
    // Skip match starting inside an alphanumeric identifier (e.g. `v5` in `v5.2` or `win10`) when preceded by a Latin letter.
    if (/[A-Za-z]/u.test(before)) continue;
    // If next char is a Latin letter directly attached, extend to consume the full Latin unit run so `10TBps` never matches `10TB`:
    let realEnd = end;
    let unitExt = m[0];
    const tailLetters = /^[A-Za-z/]+/u.exec(text.slice(end));
    if (tailLetters) { unitExt += tailLetters[0]; realEnd += tailLetters[0].length; }
    void after;
    const normU = normalizeSign(unitExt);
    const numPart = /^[-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/u.exec(normU)?.[0] ?? "";
    const cleanNum = /^[-+]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/u.test(numPart) ? numPart.replace(/,/gu, "") : numPart;
    out.push({ text: normalizeCell(cleanNum + normU.slice(numPart.length)), start, end: realEnd });
  }
  return out;
}

// Unified EXACT text-value equality for non-numeric labels (no substring `支持` inside `不支持`, no `A` inside `AB`):
function textEqualsBounded(piece, expectedLabel) {
  const p = normalizeCell(piece), e = normalizeCell(expectedLabel);
  if (!p || !e) return false;
  if (p === e) return true;
  // Allow surrounding context punctuation/labels in prose like "产品：甲，" or "Product: AB,":
  // Find e bounded by non-identifier delimiters on BOTH sides.
  let at = p.indexOf(e);
  while (at >= 0) {
    const before = at > 0 ? p[at - 1] : "";
    const after = at + e.length < p.length ? p[at + e.length] : "";
    // Preceding negative word check: if the char right before is 不/未/无/非 (e.g. 不支持), reject!
    const negBefore = /[不未无非没]/u.test(before);
    const asciiBefore = /[A-Za-z0-9]/u.test(before);
    // After cannot be ASCII letter (AB vs A) or negate/invert meaning? After for CJK: allow punctuation/digit/space/end,
    // reject another CJK word character directly glued to the label unless after is punctuation/digit? `不支持` starts with 不 so negBefore catches.
    // For `不支持` when searching `支持`: before = `不` -> negBefore catches! Also `支持率` would have 率 after -> reject if directly glued CJK letter:
    const cjkAfter = /[\u4e00-\u9fff]/u.test(after);
    const badAfter = /^[A-Za-z]/u.test(e) ? /[A-Za-z0-9]/u.test(after) || cjkAfter : /[A-Za-z]/u.test(after) || (cjkAfter && e.length <= 2);
    // Before CJK letter (like `不支持` handled by negBefore; `状态支持`? Not likely in value scope which is cut at label boundary).
    const cjkBefore = /[\u4e00-\u9fff]/u.test(before);
    if (!negBefore && !asciiBefore && !badAfter && !(cjkBefore && !/[：:,，、\s]/u.test(before))) return true;
    at = p.indexOf(e, at + 1);
  }
  return false;
}

/**
 * Find the SINGLE adjacent value slot immediately after a label occurrence inside a piece (and optionally next piece).
 * Returns { kind: "value", value, tokenIndex } | { kind: "text", value } | { kind: "none" } — never skips past a conflicting value!
 */
function adjacentValueAfterLabel(pieces, labelIdx, labelPos, expectedVal) {
  const label = pieces[labelIdx].slice(Math.max(0, labelPos - pieces[labelIdx].length));
  void label;
  const fullPiece = pieces[labelIdx];
  const labelStr = String(arguments.length >= 5 ? "" : "");
  void labelStr;
  return null;
}

function bindLabelToAdjacent(pieces, labelStr, expectedVal, consumedTokens) {
  for (let pi = 0; pi < pieces.length; pi++) {
    const p = pieces[pi];
    const at = p.indexOf(labelStr);
    if (at < 0) continue;
    // Slice text right after this label up to the next label in the piece:
    const after = p.slice(at + labelStr.length).replace(/^[：:\s]+/u, "");
    // First value segment: before the first comma/parenthesis (so `（上期 29%）` NEVER becomes the value for the current label!).
    const firstClause = after.split(/[，、；;。]|,(?!\d{3}(?:\D|$))/u)[0].replace(/[（(].*$/u, "").trim();
    const nextLabelCut = headerLabelsCutIndex(firstClause, labelStr);
    const slotText = firstClause.slice(0, nextLabelCut >= 0 ? nextLabelCut : firstClause.length).trim();

    if (slotText) {
      // Slot has text: it MUST match expectedVal exactly in THIS slot (never look later in this piece).
      if (matchesValueInSlot(slotText, expectedVal, consumedTokens, pi)) return { ok: true, boundPi: pi, matchedPieces: [pi] };
      return { ok: false }; // Conflict in adjacent slot -> reject immediately!
    }
    // Empty slot in this piece (e.g. `<p>增长率</p><p>15%</p>`): look ONLY at the immediately next piece (its FIRST value/clause).
    if (pi + 1 < pieces.length) {
      const nextP = pieces[pi + 1];
      // If next piece begins with another column label, then this label has NO value -> conflict.
      if (allLabels.some(l => l && l !== labelStr && nextP.startsWith(l))) return { ok: false };
      const nextSlot = nextP.split(/[，,、；;。]/u)[0].replace(/^[（(]|[）)]$/gu, "").trim();
      if (matchesValueInSlot(nextSlot, expectedVal, consumedTokens, pi + 1)) return { ok: true, boundPi: pi + 1, matchedPieces: [pi, pi + 1] };
      return { ok: false };
    }
    return { ok: false };
  }
  return { ok: null }; // label not present in this card
}

function headerLabelsCutIndex(text, selfLabel) {
  let best = -1;
  for (const l of allLabels) {
    if (!l || l === selfLabel) continue;
    const i = text.indexOf(l);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  return best;
}
let allLabels = [];

function matchesValueInSlot(slot, expectedVal, consumedTokens, pieceIdx) {
  const cleanSlot = slot.replace(/^\s*(?:指标|数值|值)\s*[：:]\s*/u, "").trim();
  const eRaw = normalizeCell(normalizeSign(expectedVal));
  const eNorm = eRaw.replace(/\s+/gu, "");
  if (/^[\d\-+]/u.test(eNorm)) {
    const spans = valueSpansIn(cleanSlot);
    if (!spans.length) return false;
    if (spans[0].text !== eNorm.replace(/,/gu, "")) return false;
    const exactKey = `${pieceIdx}:${spans[0].start}:${spans[0].end}:${spans[0].text}`;
    if (consumedTokens.has(exactKey)) return false;
    consumedTokens.add(exactKey);
    return true;
  }
  const tail = cleanSlot.includes("：") || cleanSlot.includes(":") ? cleanSlot.split(/[：:]/u).pop().trim() : cleanSlot;
  if (tail === eNorm) return true;
  return textEqualsBounded(cleanSlot, eRaw);
}

function labelValInProse(piece, labelVal) {
  return textEqualsBounded(piece, labelVal);
}

function rowMatchesCardPieces(pieces, expRow, headerCells) {
  allLabels = headerCells.map(h => normalizeCell(h));
  const cells = expRow.map(c => normalizeCell(normalizeSign(c)));
  const labels = allLabels;
  const consumedTokens = new Set();
  const boundCols = new Set();
  const claimedPieces = new Set();

  // 1) Explicit labels bind ONLY their immediately adjacent value slot.
  for (let li = 0; li < labels.length; li++) {
    const label = labels[li];
    if (!label) continue;
    const res = bindLabelToAdjacent(pieces, label, cells[li], consumedTokens);
    if (res.ok === true) { boundCols.add(li); for (const p of res.matchedPieces) claimedPieces.add(p); }
    else if (res.ok === false) return false;
  }

  // 2) Build remaining value pool per piece = numeric spans NOT already bound to an explicit label.
  const numericUnbound = [], labelUnbound = [];
  for (let ci = 0; ci < cells.length; ci++) {
    if (boundCols.has(ci) || !cells[ci]) continue;
    if (/^[\d\-+]/u.test(cells[ci])) numericUnbound.push(ci); else labelUnbound.push(ci);
  }
  const remainingSpansByPiece = pieces.map((p) => {
    const remaining = [...valueSpansIn(p)];
    for (const li of boundCols) {
      const label = labels[li], bVal = cells[li];
      if (!/[\d]/u.test(bVal)) continue;
      for (let at = p.indexOf(label); at >= 0; at = p.indexOf(label, at + 1)) {
        const m = valueSpansIn(p.slice(at + label.length))[0];
        if (m && m.text === bVal.replace(/,/gu, "")) {
          const absStart = at + label.length + m.start;
          const kIdx = remaining.findIndex(sp => sp.start === absStart && sp.text === m.text);
          if (kIdx >= 0) { remaining.splice(kIdx, 1); break; }
        }
      }
    }
    return remaining;
  });

  const normNum = (v) => normalizeCell(normalizeSign(v)).replace(/^(\d{1,3}(?:,\d{3})+)(.*)$/u, (full, p1, p2) => p1.replace(/,/gu, "") + p2);

  if (numericUnbound.length >= 2) {
    // Unlabelled multiple numeric columns: respect source order in remaining spans (per single-card sequence).
    const flat = remainingSpansByPiece.flat().map(sp => sp.text);
    let from = 0;
    for (const ci of numericUnbound) {
      const at = flat.indexOf(normNum(cells[ci]), from);
      if (at < 0) return false;
      from = at + 1;
    }
  } else if (numericUnbound.length === 1) {
    // Single unbound numeric cell: must appear as the leading numeric span of some unconsumed scope in the card.
    const vNorm = normNum(cells[numericUnbound[0]]);
    let found = false;
    for (let pi = 0; pi < pieces.length && !found; pi++) {
      // Match against first clause of piece (before comma separating parenthetical/secondary metrics), after row-key prefix:
      const firstClause = remainingSpansByPiece[pi][0];
      if (firstClause && firstClause.text === vNorm) found = true;
    }
    if (!found) return false;
  }

  // Row-key labels: match before any column label in each piece (or whole piece when no label claimed it).
  const usedRowPieces = new Set();
  for (const ci of labelUnbound) {
    const vNorm = cells[ci];
    let found = false;
    for (let pi = 0; pi < pieces.length && !found; pi++) {
      if (usedRowPieces.has(pi)) continue;
      let scope = pieces[pi];
      if (claimedPieces.has(pi)) {
        const cutIdx = labels.reduce((m, lb) => { const i = scope.indexOf(lb); return i >= 0 && (m < 0 || i < m) ? i : m; }, -1);
        if (cutIdx >= 0) scope = scope.slice(0, cutIdx);
      }
      const stripped = scope.replace(/^\s*(?:产品|名称|项目|功能)\s*[：:]\s*/u, "").trim();
      const ok = (stripped === vNorm || (stripped.startsWith(vNorm) && (stripped.length === vNorm.length || !/[A-Za-z]/u.test(stripped[vNorm.length] ?? "")))) || textEqualsBounded(stripped, vNorm);
      if (ok) { usedRowPieces.add(pi); found = true; }
    }
    if (!found) return false;
  }
  return true;
}

function checkHtmlTableModel(tableModel, actual) {
  const expectedHeader = tableModel.header.map(normalizeCell);
  const expectedRows = tableModel.rows.map((r) => r.map(normalizeCell));
  const displayRows = tableModel.display_rows;
  const labelOf = (i) => `row ${i + 1} (${(displayRows[i + 1]?.[0] ?? "unnamed").slice(0, 24)})`;
  if (expectedHeader.length > 0 && !actual.hasHeader) return `table header missing in HTML (expected [${displayRows[0].join(" | ")}])`;
  const actualHeader = actual.header.map(normalizeCell);
  if (actualHeader.length !== expectedHeader.length) return `table column count mismatch: expected ${expectedHeader.length}, found ${actualHeader.length}`;
  if (actual.rows.length !== expectedRows.length) return `table row count mismatch: expected ${expectedRows.length}, found ${actual.rows.length}`;
  for (let i = 0; i < actual.rows.length; i++) {
    if ((actual.rows[i] ?? []).length !== expectedHeader.length) return `${labelOf(i)} column count mismatch`;
  }
  const perm = findPermutation(expectedHeader, actualHeader);
  if (!perm) return `table header relationship mismatch: expected [${displayRows[0].join(" | ")}], found [${actual.header.join(" | ")}]`;
  for (let i = 0; i < expectedRows.length; i++) {
    const mapped = perm.map((actCol) => normalizeCell(actual.rows[i]?.[actCol] ?? ""));
    for (let c = 0; c < expectedRows[i].length; c++) {
      if (mapped[c] !== expectedRows[i][c]) {
        return `${labelOf(i)} column "${displayRows[0]?.[c] ?? c}" expected "${displayRows[i + 1]?.[c] ?? ""}" but found "${actual.rows[i]?.[perm[c]] ?? "(missing)"}"`;
      }
    }
  }
  return null;
}
function findPermutation(expected, actual) {
  if (expected.length !== actual.length || !expected.length) return null;
  const perm = expected.map((h) => actual.indexOf(h));
  if (perm.some((p) => p < 0) || new Set(perm).size !== expected.length) return null;
  return perm;
}

const DIAGNOSTIC_SAMPLE_LIMIT = 3;
const DIAGNOSTIC_SAMPLE_LENGTH = 160;
const STRUCTURAL_FRAGMENT_LENGTH = 80;
const DIAGNOSTIC_ISSUE_LIMIT = 24;

/**
 * Stable identity for one structural defect so the controller can compare defect sets
 * across repair attempts. The id is derived from the category and the bounded fragment
 * (or heading/image/block index), never from HTML byte offsets that shift when the
 * layout changes; a defect that persists across a repair keeps its id, a repaired one
 * disappears, and a newly exposed one gets a new id.
 */
function structuralIssueId(error, category, index) {
  const missing = /^substantive block \d+(?: \([^)]*\))? missing from HTML:\s*"(.*?)"(?:\s.*)?$/iu.exec(error);
  if (missing) return `missing:${truncateFragment(missing[1]).slice(0, 60)}`;
  const moved = /^substantive block \d+(?: \([^)]*\))? moved outside [^:]+:\s*"(.*?)"(?:\s.*)?$/iu.exec(error);
  if (moved) return `moved:${truncateFragment(moved[1]).slice(0, 60)}`;
  const image = /^image (.+?) expected in (.+?) but found in (.+)$/iu.exec(error);
  if (image) return `image:${image[1]}:${image[2]}:${image[3]}`;
  const imageSeq = /^image basename sequence mismatch at position (\d+): expected ([^,]+), found (.+)$/iu.exec(error);
  if (imageSeq) return `image-seq:${imageSeq[1]}:${imageSeq[2]}:${imageSeq[3]}`;
  const heading = /^substantive heading missing or out of order in HTML:\s*(.+)$/iu.exec(error);
  if (heading) return `heading:${truncateFragment(heading[1]).slice(0, 60)}`;
  const headingSeq = /^substantive heading sequence mismatch/iu.test(error);
  if (headingSeq) return `heading-seq:${index}`;
  return `${category}:${truncateFragment(error).slice(0, 80)}`;
}

function truncateFragment(value) {
  const compact = String(value ?? "").replace(/\s+/gu, " ").trim();
  if (compact.length <= STRUCTURAL_FRAGMENT_LENGTH) return compact;
  return `${compact.slice(0, STRUCTURAL_FRAGMENT_LENGTH - 3)}...`;
}

function diagnosticFragment(entry, normalizedFragment) {
  const displayFragments = splitBlockFragments(entry.display_text ?? "");
  return displayFragments.find((fragment) => normalizeVisibleText(fragment) === normalizedFragment)
    ?? normalizedFragment;
}

function truncateDiagnostic(value) {
  const compact = String(value ?? "").replace(/\s+/gu, " ").trim();
  if (compact.length <= DIAGNOSTIC_SAMPLE_LENGTH) return compact;
  return `${compact.slice(0, DIAGNOSTIC_SAMPLE_LENGTH - 3)}...`;
}

const UNICODE_CONTEXT_RADIUS = 12;
const UNICODE_DIFF_MAX_CELLS = 2_000_000;

/** Find a close visible-text substring using Unicode code points, not UTF-16 units. */
function nearestUnicodeCandidate(expectedText, actualScope) {
  const expected = Array.from(String(expectedText ?? ""));
  const actual = Array.from(String(actualScope ?? ""));
  if (expected.length < 8 || actual.length === 0 || expected.length * actual.length > UNICODE_DIFF_MAX_CELLS) return null;
  let previous = new Array(actual.length + 1).fill(0);
  let previousStarts = Array.from({ length: actual.length + 1 }, (_value, index) => index);
  for (let i = 1; i <= expected.length; i += 1) {
    const current = new Array(actual.length + 1);
    const currentStarts = new Array(actual.length + 1);
    current[0] = i;
    currentStarts[0] = 0;
    for (let j = 1; j <= actual.length; j += 1) {
      let cost = previous[j - 1] + (expected[i - 1] === actual[j - 1] ? 0 : 1);
      let start = previousStarts[j - 1];
      const deletion = previous[j] + 1;
      if (deletion < cost) { cost = deletion; start = previousStarts[j]; }
      const insertion = current[j - 1] + 1;
      if (insertion < cost) { cost = insertion; start = currentStarts[j - 1]; }
      current[j] = cost;
      currentStarts[j] = start;
    }
    previous = current;
    previousStarts = currentStarts;
  }
  let best = null;
  for (let end = 1; end <= actual.length; end += 1) {
    const start = previousStarts[end];
    const candidate = { distance: previous[end], start, end, length_delta: Math.abs((end - start) - expected.length) };
    if (!best || candidate.distance < best.distance
      || candidate.distance === best.distance && candidate.length_delta < best.length_delta
      || candidate.distance === best.distance && candidate.length_delta === best.length_delta && candidate.start < best.start) best = candidate;
  }
  const tolerance = Math.min(6, Math.max(1, Math.ceil(expected.length * 0.06)));
  if (!best || best.distance > tolerance) return null;
  return { ...best, text: actual.slice(best.start, best.end).join("") };
}

function unicodeLabel(character) {
  if (character === null) return "(missing)";
  const codePoint = character.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
  return JSON.stringify(character) + " U+" + codePoint;
}

function unicodeContext(characters, offset) {
  const start = Math.max(0, offset - UNICODE_CONTEXT_RADIUS);
  const end = Math.min(characters.length, offset + UNICODE_CONTEXT_RADIUS + 1);
  return (start > 0 ? "…" : "") + characters.slice(start, end).join("") + (end < characters.length ? "…" : "");
}

/** Offsets count Unicode code points in normalized visible text, not UTF-16 code units. */
function firstUnicodeMismatch(expectedText, actualText, { sectionIndex = 0, blockIndex = 0, htmlOffset = 0 } = {}) {
  const expected = Array.from(String(expectedText ?? ""));
  const actual = Array.from(String(actualText ?? ""));
  let offset = 0;
  while (offset < expected.length && offset < actual.length && expected[offset] === actual[offset]) offset += 1;
  if (offset === expected.length && offset === actual.length) return null;
  let expectedCharacter = expected[offset] ?? null;
  let actualCharacter = actual[offset] ?? null;
  let operation = "replace";
  if (expectedCharacter !== null && actualCharacter !== null
    && expected.slice(offset + 1).join("") === actual.slice(offset).join("")) {
    operation = "delete-from-html"; actualCharacter = null;
  } else if (expectedCharacter !== null && actualCharacter !== null
    && expected.slice(offset).join("") === actual.slice(offset + 1).join("")) {
    operation = "insert-in-html"; expectedCharacter = null;
  } else if (expectedCharacter === null) operation = "insert-in-html";
  else if (actualCharacter === null) operation = "delete-from-html";
  return {
    section: formatSection(sectionIndex), block: blockIndex, operation,
    offset_unit: "Unicode code points; source block / HTML comparison scope (not raw file offsets)",
    source_offset: offset, html_offset: htmlOffset + offset,
    expected: unicodeLabel(expectedCharacter), actual: unicodeLabel(actualCharacter),
    source_context: unicodeContext(expected, offset), html_context: unicodeContext(actual, offset),
  };
}

function findNearestUnicodeMismatch(expectedText, actualScope, metadata) {
  const candidate = nearestUnicodeCandidate(expectedText, actualScope);
  if (!candidate) return null;
  return firstUnicodeMismatch(expectedText, candidate.text, { ...metadata, htmlOffset: candidate.start });
}

/**
 * Keep parity diagnostics useful to the parent without returning the full error set.
 * The validator still computes every error before this presentation boundary.
 */
export function summarizeStructuralErrors(errors, sampleLimit = DIAGNOSTIC_SAMPLE_LIMIT, unicodeMismatch = null) {
  const all = Array.from(errors ?? [], error => String(error));
  const counts = {
    missing_blocks: all.filter(error => /^substantive block \d+(?: \([^)]*\))? missing/iu.test(error)).length,
    moved_blocks: all.filter(error => /\bmoved\b|搬移/iu.test(error)).length,
    heading_mismatch: all.filter(error => /heading|H2|structural position/iu.test(error)).length,
    image_mismatch: all.filter(error => /image|图片/iu.test(error)).length,
  };
  const categoryOf = (error) => {
    if (/image|图片/iu.test(error)) return "image";
    if (/heading|H2|structural position/iu.test(error)) return "heading";
    if (/\bmoved\b|搬移/iu.test(error)) return "moved";
    if (/^substantive block \d+(?: \([^)]*\))? missing/iu.test(error)) return "missing";
    return "other";
  };
  const categoryCounts = {
    missing: counts.missing_blocks,
    moved: counts.moved_blocks,
    heading: counts.heading_mismatch,
    image: counts.image_mismatch,
  };
  const activeCategories = Object.entries(categoryCounts)
    .filter(([, count]) => count > 0)
    .map(([category]) => category);
  const failureClass = activeCategories.length === 1
    ? `structural-parity/${activeCategories[0]}`
    : activeCategories.length > 1
      ? "structural-parity/mixed"
      : "structural-parity/other";
  const candidates = [];
  for (const category of ["image", "heading", "moved", "missing", "other"]) {
    const candidate = all.find(error => categoryOf(error) === category);
    if (candidate) {
      candidates.push(candidate);
    }
  }
  for (const error of all) {
    if (!candidates.includes(error)) candidates.push(error);
  }
  const samples = candidates
    .slice(0, Math.max(0, sampleLimit))
    .map(truncateDiagnostic)
    .filter(Boolean);
  // Defect-level identities for progress-aware recovery: computed from every error,
  // bounded so the diagnostic stays small across the parent/child boundary.
  const issues = all
    .map((error, index) => ({ id: structuralIssueId(error, categoryOf(error), index), reason: truncateDiagnostic(error) }))
    .filter((issue, index, list) => list.findIndex(other => other.id === issue.id) === index)
    .slice(0, DIAGNOSTIC_ISSUE_LIMIT);
  const lines = [
    "WECHAT_STRUCTURAL_PARITY_FAIL",
    `failure_class: ${failureClass}`,
    `missing_blocks: ${counts.missing_blocks}`,
    `moved_blocks: ${counts.moved_blocks}`,
    `heading_mismatch: ${counts.heading_mismatch}`,
    `image_mismatch: ${counts.image_mismatch}`,
    "samples:",
    ...samples.map(sample => `- ${sample}`),
  ];
  if (unicodeMismatch) {
    lines.push(
      "first_unicode_mismatch:",
      `  section: ${unicodeMismatch.section}`,
      `  block: ${unicodeMismatch.block}`,
      `  offset_unit: ${unicodeMismatch.offset_unit}`,
      `  source_offset: ${unicodeMismatch.source_offset}`,
      `  html_offset: ${unicodeMismatch.html_offset}`,
      `  expected: ${unicodeMismatch.expected}`,
      `  actual: ${unicodeMismatch.actual}`,
      `  source_context: ${JSON.stringify(unicodeMismatch.source_context)}`,
      `  html_context: ${JSON.stringify(unicodeMismatch.html_context)}`,
    );
  }
  return { failure_class: failureClass, counts, samples, issues, message: lines.join("\n"), ...(unicodeMismatch ? { unicode_mismatch: unicodeMismatch } : {}) };
}

/** Turn HTML heading positions into per-section text windows; index 0 is the lead area. */
function sectionWindows(totalLength, headingPositions) {
  if (!headingPositions) return null;
  const bounds = [...headingPositions, totalLength];
  return bounds.map((end, index) => ({ start: index === 0 ? 0 : bounds[index - 1], end }));
}

/**
 * Return a diagnostic result instead of throwing so Step 5 can report all
 * content-topology differences before marking the step complete.
 */
export function validateWechatStructuralParity(sourceMarkdown, html) {
  const source = extractMarkdownStructure(sourceMarkdown);
  const flattened = flattenHtml(html);
  const htmlHeadingTags = headingTagSequence(html);
  const htmlSubstantiveHeadings = substantiveHtmlHeadings(htmlHeadingTags, source.headings);
  const errors = [];
  let unicodeMismatch = null;
  let unicodeSearches = 0;
  const tryUnicode = (expected, actual, metadata) => unicodeSearches++ < 4 ? findNearestUnicodeMismatch(expected, actual, metadata) : null;

  // Heading positions are needed both to window body text and to place images, so
  // resolve them once up front.
  const headingsForPositions = htmlSubstantiveHeadings.length > 0 ? htmlSubstantiveHeadings : source.headings;
  const actualHeadingPositions = htmlSubstantiveHeadings.length > 0
    ? htmlHeadingTags.flatMap((heading, index) =>
      substantiveHtmlHeadings([heading], source.headings).length ? [flattened.headingPositions[index]] : [])
    : fallbackHeadingPositions(flattened.normalized, headingsForPositions);
  // Only window body text when the heading sequences agree. Otherwise the windows are
  // misaligned and would cascade into spurious block errors on top of the
  // heading-sequence error reported below.
  const headingSequencesAgree = htmlHeadingTags.length === 0
    || JSON.stringify(source.headings.map(normalizeHeadingForCompare))
      === JSON.stringify(htmlSubstantiveHeadings.map(normalizeHeadingForCompare));
  const windows = headingSequencesAgree ? sectionWindows(flattened.normalized.length, actualHeadingPositions) : null;

  // Body text must survive into the HTML inside its own section. gzh-design legitimately
  // re-orders clauses within a section (for example hoisting one into a callout card),
  // so coverage is checked per punctuation-preserving clause fragment instead of
  // as one contiguous needle. This preserves literal delimiters and short clauses.
  const sourceEntries = extractSubstantiveMarkdownBlockEntries(sourceMarkdown);
  const sourceCodeEntries = sourceEntries.filter((entry) => entry.kind === "code");
  const htmlCodeBlocks = flattened.codeBlocks.map((block) => ({
    ...block,
    section_index: actualHeadingPositions
      ? actualHeadingPositions.filter((position) => position < block.index).length
      : null,
  }));
  if (sourceCodeEntries.length !== htmlCodeBlocks.length) {
    errors.push(`code block count mismatch: source=${sourceCodeEntries.length}, html=${htmlCodeBlocks.length}`);
  }
  const rawH2Positions = [];
  {
    const htmlRaw = String(html ?? "");
    const tagRe = /<(h[2-6])\b[^>]*>([\s\S]*?)<\/\1>/giu;
    const normHeads = source.headings.map(normalizeHeadingForCompare);
    const found = [];
    for (const m of htmlRaw.matchAll(tagRe)) {
      const hText = normalizeHeadingForCompare(decodeHtmlEntities(m[2]).replace(/<[^>]+>/gu, ""));
      if (normHeads.includes(hText)) found.push({ raw: m.index, text: hText });
    }
    let cursorIdx = 0;
    for (const h of normHeads) {
      const hitIdx = found.findIndex((f, idx) => idx >= cursorIdx && f.text === h);
      if (hitIdx >= 0) { rawH2Positions.push(found[hitIdx].raw); cursorIdx = hitIdx + 1; }
      else rawH2Positions.push(Math.max(0, htmlRaw.length));
    }
  }
  const sectionData = {};
  const sectionCountMax = Math.max(1, source.headings.length + 1);
  // Source block order per section (paragraphs, lists, code, tables) so each source table knows its nearest
  // preceding and following NON-TABLE source text anchors.
  const sourceBlocksBySection = {};
  for (const e of sourceEntries) {
    (sourceBlocksBySection[e.section_index] = sourceBlocksBySection[e.section_index] ?? []).push(e);
  }
  for (let sIdx = 0; sIdx < sectionCountMax; sIdx++) {
    const rawStart = sIdx === 0 ? 0 : Math.max(0, rawH2Positions[sIdx - 1] ?? 0);
    const rawEnd = sIdx < rawH2Positions.length && rawH2Positions[sIdx] >= rawStart ? rawH2Positions[sIdx] : String(html ?? "").length;
    const rawSlice = String(html ?? "").slice(rawStart, rawEnd);
    const htmlTables = extractHtmlTablesInSlice(rawSlice);
    // Monotonically map non-table source blocks to raw HTML positions (never wrap backward to 0).
    // Decode HTML to plain text with exact raw-index mapping (handles &amp; -> &, &lt; -> <, entities decoded identically to entries).
    const rawCharMap = []; // each plain char has { ch, rawIndex }
    {
      let cursor = 0;
      const cleanHtml = rawSlice.replace(/<!--[\s\S]*?-->/gu, (m) => " ".repeat(m.length));
      const tagRe = /<[^>]+>/gu;
      const emitSegment = (seg, segRawStart) => {
        for (const m of decodeHtmlEntities(seg).matchAll(/[\s\S]/gu)) { void m; }
        // Character-level entity decoding with source-position tracking:
        let i = 0;
        while (i < seg.length) {
          if (seg[i] === "&") {
            const semi = seg.indexOf(";", i + 1);
            if (semi > i && semi - i <= 12) {
              const ent = seg.slice(i, semi + 1);
              const dec = decodeHtmlEntities(ent);
              for (const ch of dec) rawCharMap.push({ ch, raw: segRawStart + i });
              i = semi + 1;
              continue;
            }
          }
          rawCharMap.push({ ch: seg[i], raw: segRawStart + i });
          i += 1;
        }
      };
      for (const m of cleanHtml.matchAll(tagRe)) {
        emitSegment(cleanHtml.slice(cursor, m.index), cursor);
        cursor = m.index + m[0].length;
      }
      emitSegment(cleanHtml.slice(cursor), cursor);
    }
    const plainChars = rawCharMap.map(c => c.ch).filter(ch => !/\s/u.test(ch));
    const plainMap = rawCharMap.filter(c => !/\s/u.test(c.ch)).map(c => c.raw);
    const plainText = plainChars.join("");

    // HTML paragraph/list blocks in raw order (preferred anchors for source prose — NEVER card <section> wrappers):
    // Build card container spans first so <p> inside a card is NEVER used as a prose anchor.
    const cardSpans = [];
    for (const cm of rawSlice.matchAll(/<(?:section|div)\b[^>]*>(?:(?!<\/?(?:section|div)\b)[\s\S])*?<\/(?:section|div)>/giu)) {
      cardSpans.push([cm.index, cm.index + cm[0].length]);
    }
    const htmlParaBlocks = [];
    for (const m of rawSlice.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/giu)) {
      const insideCard = cardSpans.some(([cs, ce]) => cs <= m.index && (m.index + m[0].length) <= ce);
      if (insideCard) continue;
      const txt = decodePlainHtmlText(m[2]).replace(/\s+/gu, "");
      if (txt) htmlParaBlocks.push({ start: m.index, end: m.index + m[0].length, text: txt });
    }

    const srcList = sourceBlocksBySection[sIdx] ?? [];
    let paraIdx = 0;
    let globalFrom = 0;
    const anchored = srcList.map((e) => {
      if (e.kind === "table") return { kind: "table", entry: e };
      if (e.kind === "code") return { kind: "code", entry: e };
      const needlePlain = String(e.text ?? "").replace(/\s+/gu, "");
      // Find the next unconsumed HTML <p>/<li> block whose text contains this source paragraph's plain text.
      for (let pi = paraIdx; pi < htmlParaBlocks.length; pi++) {
        if (htmlParaBlocks[pi].text.includes(needlePlain)) {
          const hit = htmlParaBlocks[pi];
          paraIdx = pi + 1;
          globalFrom = Math.max(globalFrom, plainText.indexOf(needlePlain, globalFrom) + needlePlain.length);
          // Expand startRaw back to enclosing <section> if `<p>` is inside a card wrapper so [lb, ub) bounds the whole card:
          const beforeP = rawSlice.slice(0, hit.start);
          const lastSecOpen = beforeP.lastIndexOf("<section");
          const lastSecClose = beforeP.lastIndexOf("</section>");
          let anchorStart = hit.start;
          if (lastSecOpen > lastSecClose) {
            const gt = rawSlice.indexOf(">", lastSecOpen);
            if (gt >= 0 && gt < hit.start) anchorStart = lastSecOpen;
          }
          return { kind: "anchor", startRaw: anchorStart, endRaw: hit.end };
        }
      }
      const gPos = plainText.indexOf(needlePlain, globalFrom);
      if (gPos >= 0) {
        const sRaw = plainMap[gPos], eRaw = plainMap[Math.min(plainMap.length - 1, gPos + needlePlain.length - 1)] + 1;
        globalFrom = gPos + needlePlain.length;
        return { kind: "anchor", startRaw: sRaw, endRaw: eRaw };
      }
      return { kind: "unlocated-anchor", entry: e };
    });
    sectionData[sIdx] = {
      rawSlice, htmlTables, anchored,
      cardContainers: extractHtmlCardContainers(rawSlice, htmlTables),
    };
  }

  // Assign each source table entry a stable [lb, ub) interval bounded by its neighboring non-table source anchors.
  const tableIntervalByEntry = new WeakMap();
  for (const [sIdx, sec] of Object.entries(sectionData)) {
    const list = sec.anchored;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind !== "table") continue;
      let lb = 0, hasLb = true;
      for (let j = i - 1; j >= 0; j--) {
        if (list[j].endRaw !== undefined) { lb = list[j].endRaw; break; }
        if (list[j].kind === "unlocated-anchor") { hasLb = false; break; }
      }
      let ub = sec.rawSlice.length;
      for (let j = i + 1; j < list.length; j++) {
        if (list[j].startRaw !== undefined) { ub = list[j].startRaw; break; }
        if (list[j].kind === "unlocated-anchor") { ub = lb; break; }
      }
      if (!hasLb) ub = lb;
      tableIntervalByEntry.set(list[i].entry, { lb, ub });
    }
  }

  let codeIndex = 0;
  for (const [index, entry] of sourceEntries.entries()) {
    if (entry.kind === "code") {
      const actual = htmlCodeBlocks[codeIndex++];
      if (actual && actual.text === entry.text &&
          (actual.section_index === null || actual.section_index === entry.section_index)) continue;
      if (actual && !unicodeMismatch) unicodeMismatch = firstUnicodeMismatch(entry.text, actual.text, { sectionIndex: entry.section_index, blockIndex: index + 1 });
      errors.push(`substantive block ${index + 1} (code) missing or reordered in ${formatSection(entry.section_index)}`);
      continue;
    }
    const needle = entry.text;
    if (!needle) continue;
    const scope = windows?.[entry.section_index];
    const scopeText = scope ? flattened.normalized.slice(scope.start, scope.end) : flattened.normalized;
    const tableModel = extractMarkdownTableModel(entry);
    if (tableModel) {
      const sec = sectionData[entry.section_index];
      if (!sec) { errors.push(`substantive block ${index + 1} (table) cannot be section-matched`); continue; }
      const interval = tableIntervalByEntry.get(entry) ?? { lb: 0, ub: sec.rawSlice.length };
      const key = `${interval.lb}:${interval.ub}`;
      sec.intervalState = sec.intervalState ?? new Map();
      let st = sec.intervalState.get(key);
      if (!st) { st = { cursor: interval.lb, consumedRanges: [] }; sec.intervalState.set(key, st); }
      const notConsumed = (a, b) => !st.consumedRanges.some(([rs, re]) => a < re && b > rs);

      // Forward in-order consumption within [interval.lb, interval.ub):
      // Choose the EARLIEST-positioned unconsumed item (native table or card candidate) at or after st.cursor,
      // preferring cards ONLY when they start before the next unconsumed native table; never skip a mismatched native table.
      const nextNative = sec.htmlTables.find(t => t.rawIndex >= st.cursor && t.rawEnd <= interval.ub && notConsumed(t.rawIndex, t.rawEnd));
      const rowsNorm = tableModel.rows.map(r => r.map(normalizeCell));
      const candidates = sec.cardContainers.filter(c => c.start >= st.cursor && c.end <= interval.ub && notConsumed(c.start, c.end));

      // Try match all source rows to distinct cards at the front of the interval (before nextNative):
      const beforeLimit = nextNative ? nextNative.rawIndex : interval.ub;
      const frontCards = [];
      const usedIdx = new Set();
      let frontCardOk = rowsNorm.length > 0;
      for (let r = 0; r < rowsNorm.length; r++) {
        const ci = candidates.findIndex((c, idx) => !usedIdx.has(idx) && c.end <= beforeLimit && rowMatchesCardPieces(c.pieces, rowsNorm[r], tableModel.header));
        if (ci < 0) { frontCardOk = false; break; }
        usedIdx.add(ci); frontCards.push(candidates[ci]);
      }

      let tableErr = null;
      if (frontCardOk) {
        let maxEnd = st.cursor;
        for (const c of frontCards) { st.consumedRanges.push([c.start, c.end]); maxEnd = Math.max(maxEnd, c.end); }
        st.cursor = maxEnd;
        continue;
      }
      if (nextNative) {
        tableErr = checkHtmlTableModel(tableModel, nextNative);
        if (tableErr === null) { st.consumedRanges.push([nextNative.rawIndex, nextNative.rawEnd]); st.cursor = nextNative.rawEnd; continue; }
      } else {
        // All rows matching cards anywhere after st.cursor inside interval:
        const allCards = [];
        const used2 = new Set();
        let okAll = rowsNorm.length > 0;
        for (let r = 0; r < rowsNorm.length; r++) {
          const ci = candidates.findIndex((c, idx) => !used2.has(idx) && rowMatchesCardPieces(c.pieces, rowsNorm[r], tableModel.header));
          if (ci < 0) { okAll = false; break; }
          used2.add(ci); allCards.push(candidates[ci]);
        }
        if (okAll) {
          let maxEnd = st.cursor;
          for (const c of allCards) { st.consumedRanges.push([c.start, c.end]); maxEnd = Math.max(maxEnd, c.end); }
          st.cursor = maxEnd;
          continue;
        }
        tableErr = `table/card rows missing or misaligned in ${formatSection(entry.section_index)} (expected rows [${tableModel.display_rows.slice(1).map(r => r.join(" | ")).join(" ; ")}] within one unconsumed card/row)`;
      }
      unicodeMismatch ??= tryUnicode(tableModel.rows[0]?.join("") || tableModel.header.join(""), scopeText, { sectionIndex: entry.section_index, blockIndex: index + 1 });
      errors.push(`substantive block ${index + 1} (table) ${tableErr}`);
      continue;
    }
    if (scopeText.includes(needle)) continue;
    const urls = needle.match(URL_RE) ?? [];
    const prose = needle.replace(LINK_WRAPPER_RE, "").replace(URL_RE, "");
    const missing = [
      ...splitBlockFragments(prose).filter((fragment) => !scopeText.includes(fragment)),
      ...urls.filter((url) => !flattened.normalized.includes(url)),
    ];
    if (missing.length === 0) continue;
    unicodeMismatch ??= tryUnicode(needle, scopeText, { sectionIndex: entry.section_index, blockIndex: index + 1 });
    const label = `substantive block ${index + 1}${linesInfo(entry)}`;
    const moved = scope ? missing.filter((fragment) => flattened.normalized.includes(fragment)) : [];
    const nearby = nearbyActualText(scopeText, needle);
    const suffix = nearby ? ` (nearest: "${truncateFragment(nearby)}")` : "";
    if (moved.length > 0) {
      errors.push(`${label} moved outside ${formatSection(entry.section_index)}: "${truncateFragment(diagnosticFragment(entry, moved[0]))}"${suffix}`);
    } else {
      errors.push(`${label} missing from HTML: "${truncateFragment(diagnosticFragment(entry, missing[0]))}"${suffix}`);
    }
  }

  if (source.images.length !== flattened.images.length) {
    errors.push(`body image count mismatch: source=${source.images.length}, html=${flattened.images.length}`);
  }

  const sourceImageNames = source.images.map((image) => image.basename);
  const htmlImageNames = flattened.images.map((image) => image.basename);
  if (JSON.stringify(sourceImageNames) !== JSON.stringify(htmlImageNames)) {
    const max = Math.max(sourceImageNames.length, htmlImageNames.length);
    for (let index = 0; index < max; index++) {
      if (sourceImageNames[index] !== htmlImageNames[index]) {
        errors.push(`image basename sequence mismatch at position ${index + 1}: expected ${sourceImageNames[index] ?? "(missing)"}, found ${htmlImageNames[index] ?? "(missing)"}`);
        break;
      }
    }
  }

  const matchedImageSections = [];
  const headingPositions = [];
  let cursor = 0;
  let imageIndex = 0;
  let sectionIndex = 0;
  for (const event of source.events) {
    if (event.type === "image") {
      const actual = flattened.images[imageIndex++];
      if (!actual) continue;
      if (actual.index < cursor) {
        errors.push(`image ${event.image} moved before its expected structural position`);
      } else {
        matchedImageSections.push({ basename: actual.basename, section_index: sectionIndex });
        cursor = actual.index + `\u0000IMG_${imageIndex - 1}\u0000`.length;
      }
      continue;
    }

    const needle = normalizeHeadingForSearch(event.heading);
    const position = findOccurrence(flattened.normalized, needle, cursor);
    if (position < 0) {
      errors.push(`substantive heading missing or out of order in HTML: ${event.heading}`);
      continue;
    }
    headingPositions.push(position);
    sectionIndex += 1;
    cursor = position + needle.length;
  }

  if (htmlHeadingTags.length > 0) {
    const expected = source.headings.map(normalizeHeadingForCompare);
    const actual = htmlSubstantiveHeadings.map(normalizeHeadingForCompare);
    if (JSON.stringify(expected) !== JSON.stringify(actual)) {
      errors.push(`substantive heading sequence mismatch: expected ${expected.join(" → ") || "(none)"}, found ${actual.join(" → ") || "(none)"}`);
    }
  }

  // Section affiliation must be derived from the final HTML's actual heading
  // positions, even when event matching stopped early. This catches a single
  // lead infographic moved after all headings: image count and order alone
  // would otherwise look unchanged.
  let imageSections = matchedImageSections;
  if (actualHeadingPositions) {
    imageSections = flattened.images.map((image) => ({
      basename: image.basename,
      section_index: actualHeadingPositions.filter((position) => position < image.index).length,
    }));
  } else if (imageSections.length !== source.images.length) {
    const fallback = fallbackHeadingPositions(flattened.normalized, source.headings);
    if (fallback) {
      imageSections = flattened.images.map((image) => ({
        basename: image.basename,
        section_index: fallback.filter((position) => position < image.index).length,
      }));
    }
  }

  if (source.images.length === flattened.images.length && sourceImageNames.join("\u0001") === htmlImageNames.join("\u0001")) {
    for (let index = 0; index < source.images.length; index++) {
      const expected = source.images[index];
      const actual = imageSections[index];
      if (!actual) continue;
      if (expected.section_index !== actual.section_index) {
        if (expected.basename === LEAD_INFOGRAPHIC && expected.section_index === 0) {
          errors.push(`${LEAD_INFOGRAPHIC} expected in lead section but found after section ${actual.section_index}`);
        } else {
          errors.push(`image ${expected.basename} expected in ${formatSection(expected.section_index)} but found in ${formatSection(actual.section_index)}`);
        }
      }
    }
  }

  const sourceHeadInfo = source.images.filter((image) => image.basename === LEAD_INFOGRAPHIC);
  const htmlHeadInfo = imageSections.filter((image) => image.basename === LEAD_INFOGRAPHIC);
  if (sourceHeadInfo.length === 1 && sourceHeadInfo[0].section_index === 0 && htmlHeadInfo.length === 1 && htmlHeadInfo[0].section_index !== 0 && !errors.some((error) => error.includes(LEAD_INFOGRAPHIC))) {
    errors.push(`${LEAD_INFOGRAPHIC} expected in lead section but found after section ${htmlHeadInfo[0].section_index}`);
  }

  const diagnostic = errors.length > 0 ? summarizeStructuralErrors(errors, DIAGNOSTIC_SAMPLE_LIMIT, unicodeMismatch) : null;
  return {
    ok: errors.length === 0,
    // Keep the public error surface bounded. The complete `errors` array is
    // intentionally not returned across the parent/child boundary.
    errors: errors.length > 0 ? [diagnostic.message] : [],
    diagnostic,
    source: {
      headings: source.headings,
      images: source.images.map(({ basename, section_index }) => ({ basename, section_index })),
    },
    html: {
      headings: htmlSubstantiveHeadings.length > 0 ? htmlSubstantiveHeadings : source.headings,
      images: imageSections.map(({ basename, section_index }) => ({ basename, section_index })),
    },
  };
}

export function assertWechatStructuralParity(sourceMarkdown, html) {
  const result = validateWechatStructuralParity(sourceMarkdown, html);
  if (!result.ok) throw new Error(result.errors.join("; "));
  return result;
}
