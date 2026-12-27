/**
 * Structural parity between article-wechat-source.md and gzh-design HTML.
 *
 * This intentionally ignores presentation. It protects only substantive H2
 * order and body image topology (count, basename order, and section index).
 */

import { extractBody } from "./frontmatter-lib.mjs";
import { collectMarkdownImages, collectSubstantiveSections } from "./markdown-structure-lib.mjs";
import { extractSubstantiveMarkdownBlockEntries, normalizeVisibleText, normalizePlainCellText, splitBlockFragments } from "./content-parity-lib.mjs";
import { normalizeNumberLiteral, foldMinus } from "./value-token-lib.mjs";

const LEAD_INFOGRAPHIC = "00-infographic-core-summary";
/** wechat-link-normalizer 的内联包裹形态，以及裸 URL。 */
const LINK_WRAPPER_RE = /（链接：[^）]*）/gu;
const LINK_WRAPPER_CAP_RE = /（链接：([^）]*)）/gu;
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
  let normalized = "";
  let normalizedCodeSpaces = "";
  const images = [];
  const headingPositions = [];
  const htmlCodeSpans = [];
  const tagRe = /<!--[\s\S]*?-->|<img\b[^>]*>|<code\b[^>]*>[\s\S]*?<\/code>|<[^>]+>/giu;
  let cursor = 0;
  const appendText = (rawText) => {
    const decoded = decodeHtmlEntities(rawText);
    const keptUrls = [];
    const urlProtected = decoded
      .replace(/（链接：[^）]*）/gu, (m) => { keptUrls.push(m); return `\u0006U${keptUrls.length - 1}U\u0006`; })
      .replace(/https?:\/\/[^\s）)]+/giu, (m) => { keptUrls.push(m); return `\u0006U${keptUrls.length - 1}U\u0006`; });
    const norm = stripPairedEmphasis(urlProtected.replace(/\s+/gu, ""))
      .replace(/\u0006U(\d+)U\u0006/gu, (_m, i) => keptUrls[Number(i)] ?? "");
    normalized += norm;
    normalizedCodeSpaces += norm;
  };
  let match;
  while ((match = tagRe.exec(masked.html)) !== null) {
    appendText(masked.html.slice(cursor, match.index));
    if (/^<h[2-6]\b/iu.test(match[0])) headingPositions.push(normalized.length);
    if (/^<img\b/iu.test(match[0])) {
      const src = match[0].match(/\bsrc\s*=\s*["']([^"']+)["']/iu)?.[1] ?? "";
      images.push({ basename: basenameWithoutExtension(src), index: normalized.length });
      const tagM = `\u0000IMG_${images.length - 1}\u0000`;
      normalized += tagM; normalizedCodeSpaces += tagM;
    } else if (/^<code\b/iu.test(match[0])) {
      // Inline code in prose: keep literal chars ('*' not emphasis), whitespace-free like surrounding prose track.
      const rawInner = visibleCodeInner(match[0].replace(/^<code\b[^>]*>/iu, "").replace(/<\/code>$/iu, ""));
      htmlCodeSpans.push(rawInner);
      normalized += rawInner.replace(/\s+/gu, "");
      normalizedCodeSpaces += rawInner;
    }
    cursor = match.index + match[0].length;
  }
  appendText(masked.html.slice(cursor));
  return {
    normalized,
    normalizedCodeSpaces,
    htmlCodeSpans,
    images,
    headingPositions,
    codeBlocks: masked.codeBlocks.map((block, i) => ({
      text: block.text,
      index: normalized.indexOf(`\u0000CODE_${i}\u0000`),
    })),
  };
}
function visibleCodeInner(inner) {
  return decodeHtmlEntities(String(inner ?? "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, "")).trim();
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
  return { header: entry.rows[0] ?? [], rows: entry.rows.slice(1), display_rows: entry.display_rows ?? entry.rows, code_flags: entry.code_flags ?? [], code_spans_by_cell: entry.code_spans_by_cell ?? [] };
}

function cellHtmlText(cellInner) {
  const codeParts = [];
  const masked = String(cellInner ?? "").replace(/<code\b[^>]*>([\s\S]*?)<\/code>/giu, (_f, inner) => {
    codeParts.push(visibleCodeInner(inner));
    return `\u0005C${codeParts.length - 1}\u0005`;
  });
  const plain = decodeHtmlEntities(masked.replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, ""));
  return plain.replace(/ {2,}/gu, " ").trim().replace(/\u0005C(\d+)\u0005/gu, (_m, i) => codeParts[Number(i)] ?? "");
}

function decodePlainHtmlText(cellInner) {
  const codeParts = [];
  const masked = String(cellInner ?? "").replace(/<code\b[^>]*>([\s\S]*?)<\/code>/giu, (_f, inner) => {
    codeParts.push(visibleCodeInner(inner));
    return `\u0005D${codeParts.length - 1}\u0005`;
  });
  const stripped = masked.replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, "");
  const plain = decodeHtmlEntities(stripped).replace(/ {2,}/gu, " ").trim();
  return plain.replace(/\u0005D(\d+)\u0005/gu, (_m, i) => codeParts[Number(i)] ?? "");
}

function normalizeCellSpace(s) {
  // Collapse runs of spaces to single space; drop spaces between CJK characters (rendered HTML vs Markdown convention),
  // keep spaces inside ASCII code/expressions (between quotes/parens/digits/operators) so `print("a b")` keeps `"a b"` space.
  return String(s).replace(/ {2,}/gu, " ")
    .replace(/([\u4e00-\u9fff]) +/gu, "$1").replace(/ +([\u4e00-\u9fff])/gu, "$1")
    .replace(/([\u4e00-\u9fff]) +([\u4e00-\u9fff])/gu, "$1$2").trim();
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
  const makeObj = (innerHtml, absStart, absEnd) => {
    const codes = [];
    const stripped = decodePlainHtmlTextWithCodes(innerHtml, codes);
    return { text: stripped, codes, start: absStart, end: absEnd };
  };
  const contRe = /<(section|div)\b[^>]*>((?:(?!<\/?(?:section|div)\b)[\s\S])*?)<\/\1>/giu;
  for (const m of masked.matchAll(contRe)) {
    const pieceObjs = [];
    const childRe = /<(p|li|h[3-6])\b[^>]*>([\s\S]*?)<\/\1>/giu;
    const innerBase = m[0].indexOf(m[2]);
    for (const c of m[2].matchAll(childRe)) {
      const obj = makeObj(c[2], m.index + innerBase + c.index, m.index + innerBase + c.index + c[0].length);
      if (obj.text) pieceObjs.push(obj);
    }
    if (!pieceObjs.length) {
      const obj = makeObj(m[2], m.index, m.index + m[0].length);
      if (obj.text) pieceObjs.push(obj);
    }
    if (pieceObjs.length) containers.push({
      start: m.index, end: m.index + m[0].length,
      pieces: pieceObjs.map(p => p.text),
      pieceObjs, isStandaloneP: false,
    });
  }
  // Standalone <p> outside containers:
  for (const m of masked.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/giu)) {
    const inside = containers.some(c => c.start <= m.index && (m.index + m[0].length) <= c.end);
    if (inside) continue;
    const obj = makeObj(m[2], m.index, m.index + m[0].length);
    if (obj.text) containers.push({ start: m.index, end: m.index + m[0].length, pieces: [obj.text], pieceObjs: [obj], isStandaloneP: true });
  }
  containers.sort((a, b) => a.start - b.start);
  return containers;
}

function decodePlainHtmlTextWithCodes(cellInner, codesOut) {
  // Protect <code> contents from outer space collapsing, THEN record each code span for downstream literal checks:
  const parts = [];
  const masked = String(cellInner ?? "").replace(/<code\b[^>]*>([\s\S]*?)<\/code>/giu, (_f, inner) => {
    parts.push(visibleCodeInner(inner));
    codesOut.push(visibleCodeInner(inner));
    return `\u0005D${parts.length - 1}\u0005`;
  });
  const stripped = masked.replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, "");
  const plain = decodeHtmlEntities(stripped).replace(/ {2,}/gu, " ").trim();
  return plain.replace(/\u0005D(\d+)\u0005/gu, (_m, i) => parts[Number(i)] ?? "");
}
function proseAlreadyMarked(ranges, s, e) { return (ranges ?? []).some(([rs, re]) => s < re && e > rs); }
function normalizeSign(s) { return foldMinus(s); }
function normalizeCell(value) { return String(value ?? "").replace(/[\u4e00-\u9fff] +/gu, m => m[0]).replace(/ {2,}/gu, " ").trim(); }

/** Normalize a field value into { kind: "num"|"text", value, completeNum: boolean }. */
/** Exact field equality: numeric fields compare normalized numeric+unit; everything else compares full literal strings (no substring). */
const PERIOD_WORDS = /^(?:上期|上一期|本期|当期|去年同期|去年|上年|上月)$/u;

/**
 * Extract ordered `(labelIdx | null, rawValue, startPiece, endPiece)` entries from a card's ordered inner block pieces.
 * - Finds header labels ONLY at label positions (start of piece OR preceded by ：,，,、 or whitespace, and NOT part of a value number).
 * - Binds each label to its value slot up to next label / clause separator (parentheses `（...）` directly after label ARE part of the slot).
 * - Label-only piece (`<p>增长率</p><p>29%</p>`) takes the next unconsumed non-label piece's leading value, UNLESS that next piece is
 *   itself a period-only label (`上期`, `本期`, `去年同期` — handled as period context below).
 */
// Placeholder helpers so inline code spans inside card pieces are NEVER split on prose punctuation (，；、:) and never lose spaces:
const CODE_SLOT_MARK = (i) => `\u0007K${i}\u0007`;
function maskCodesInText(text) {
  const codes = [];
  const masked = String(text ?? "").replace(/<code\b[^>]*>([\s\S]*?)<\/code>/giu, (_f, inner) => {
    codes.push(visibleCodeInner(inner));
    return CODE_SLOT_MARK(codes.length - 1);
  });
  // Also support callers that pass ALREADY-extracted text with explicit backtick spans? extractHtmlCardContainers strips HTML tags except <code>;
  return { masked, codes };
}

function restoreCodeMarks(text, codes) {
  return String(text ?? "").replace(/\u0007K(\d+)\u0007/gu, (_m, i) => codes[Number(i)] ?? "");
}

/**
 * Extract ordered `(labelIdx | null, rawValue, startPiece, endPiece)` entries from a card's ordered inner block pieces.
 * - Inline code spans are masked with placeholders BEFORE punctuation splitting so `git status; git diff` or `print("a，b")` stays ONE value.
 * - Explicit period markers (`本期`, `上期`, `当期`, `去年同期` etc.) are recognized uniformly even after `：` or `（` or `/`, with `-`/`−`/`－`/`+` signs intact.
 */
function extractCardBindings(pieces, headerCells, pieceCodesList = null, rowCells = null) {
  const labels = headerCells.map(h => normalizeCell(h));
  const PERIOD_ALT = "(?:上期|上一期|去年同期|本期|当期|去年|上年)";
  const PERIOD_ONLY_RE = new RegExp("^(" + PERIOD_ALT + ")$", "u");
  const entries = []; // { labelIdx: number|null, period: string|null, value: string, rawPieceIdx: number, labelOnly?: boolean }

  for (let pi = 0; pi < pieces.length; pi++) {
    const raw0 = String(pieces[pi] ?? "");
    if (!raw0.trim()) continue;
    // Prefer caller-supplied code spans aligned with the piece (decoded text); if none supplied, mask <code> tags:
    const localCodes = [];
    let raw = raw0;
    if (pieceCodesList && Array.isArray(pieceCodesList[pi]) && pieceCodesList[pi].length) {
      for (const cs of pieceCodesList[pi]) {
        const pos = raw.indexOf(cs);
        if (pos >= 0) {
          raw = raw.slice(0, pos) + CODE_SLOT_MARK(localCodes.length) + raw.slice(pos + cs.length);
          localCodes.push(cs);
        }
      }
    } else if (raw.includes("<code")) {
      const m = maskCodesInText(raw);
      raw = m.masked;
      localCodes.push(...m.codes);
    }
    const restore = (v) => restoreCodeMarks(v, localCodes);
    const isCodeMarkToken = (s) => /^\u0007K\d+\u0007$/u.test(s.trim());

    // Find header label occurrences (skip empty labels, keep original li):
    const occ = [];
    for (let li = 0; li < labels.length; li++) {
      const lb = labels[li];
      if (!lb) continue;
      let at = raw.indexOf(lb);
      while (at >= 0) {
        const before = at > 0 ? raw[at - 1] : "";
        const afterChar = at + lb.length < raw.length ? raw[at + lb.length] : "";
        const badBefore = /[A-Za-z0-9]/u.test(before);
        const okAfter = !afterChar || /[：:\s\d（(（／/，,、；;。\-−－+%$]/u.test(afterChar) || new RegExp("^" + PERIOD_ALT).test(raw.slice(at + lb.length));
        if (!badBefore && okAfter) occ.push({ li, label: lb, start: at, end: at + lb.length });
        at = raw.indexOf(lb, at + 1);
      }
    }
    occ.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const kept = [];
    for (const o of occ) {
      if (kept.some(k => o.start < k.end && k.start < o.end)) continue;
      // A token immediately after an already-found label's colon is that label's VALUE (`名称：名称` -> second `名称` is value, not a new label):
      const prevLabel = [...kept].reverse().find(k => k.end <= o.start);
      if (prevLabel && /^\s*[：:]\s*$/u.test(raw.slice(prevLabel.end, o.start))) continue;
      kept.push(o);
    }
    kept.sort((a, b) => a.start - b.start);

    const pushValueClean = (part, labelIdx, inheritPeriod) => {
      let clean = part.replace(/^[\s：:，,、／/]+|[\s，,、]+$/gu, "").trim();
      if (!clean) {
        if (labelIdx !== null) entries.push({ labelIdx, period: inheritPeriod, value: "", labelOnly: true, rawPieceIdx: pi });
        return;
      }
      if (PERIOD_ONLY_RE.test(clean)) {
        entries.push({ labelIdx, period: clean, value: "", labelOnly: labelIdx !== null, periodOnly: labelIdx === null, rawPieceIdx: pi });
        return;
      }
      // Leading explicit period keyword (allow separators like `：` or spaces between period and value, e.g. `本期：29%`, `本期−15%`):
      const pm = new RegExp("^(" + PERIOD_ALT + ")[\\s：:]*([\\s\\S]+)$", "u").exec(clean);
      if (pm && !isCodeMarkToken(clean)) {
        entries.push({ labelIdx, period: pm[1], value: restore(extractPrimarySlotValue(pm[2].trim())), rawPieceIdx: pi });
        return;
      }
      entries.push({ labelIdx, period: inheritPeriod, value: restore(extractPrimarySlotValue(clean)), rawPieceIdx: pi });
    };

    const pushUnlabelledText = (frag) => {
      const clean0 = frag.trim().replace(/^[\s，,、／/]+|[\s，,、／/]+$/gu, "").trim();
      if (!clean0) return;
      // Split on Chinese comma / 、 / semicolon / non-digit comma — code spans are masked so their punctuation is never split here.
      const parts = clean0.split(/[，、；;。]|,(?!\d)|\s+[/／]\s+|^[/／]\s+/u).map(x => x.trim()).filter(Boolean);
      for (const part0 of parts) {
        // Strip leading separators like `/` (`甲 / 本期：29%`):
        const part = part0.replace(/^[\s：:／/]+/u, "").trim();
        if (!part) continue;
        // Row-key + value combined in one slot (`甲29%` -> key 甲 + value 29%):
        // Protect values that equal an explicit rowKey only at caller level; here split CJK prefix + numeric-with-unit ONLY when suffix starts with digit and is a %/currency/measurement value,
        // and rowKey is NOT itself a model name with digits (never split `小米14` here — caller decides; see also explicit period label).

        pushValueClean(part, null, null);
      }
    };

    let cursor = 0;
    for (let k = 0; k < kept.length; k++) {
      const o = kept[k];
      if (o.start > cursor) pushUnlabelledText(raw.slice(cursor, o.start));
      const segEnd = k + 1 < kept.length ? kept[k + 1].start : raw.length;
      let seg = raw.slice(o.end, segEnd);
      // Cut at top-level clause separators (`，`/`；`/`、`/`。`) NOT inside code markers, NOT after an explicit period label with its value:
      const cutM = /[，、；;。]|,(?!\d)/u.exec(seg);
      const primary = (cutM ? seg.slice(0, cutM.index) : seg).trim();
      const trailingAfterComma = cutM ? seg.slice(cutM.index + 1).trim() : "";
      pushValueClean(primary, o.li, null);
      if (trailingAfterComma && new RegExp("^" + PERIOD_ALT).test(trailingAfterComma)) {
        // Trailing explicit period segment like `，本期−15%` or `，本期：29%` -> belongs to same label li with its explicit period and full sign:
        pushValueClean(trailingAfterComma, o.li, null);
      } else if (trailingAfterComma && kept.length > 0 && k + 1 === kept.length) {
        // Non-period trailing note: keep as unlabelled trailing info only if not pure punctuation (usually ignored via parenthesis in extractPrimarySlotValue).
      }
      cursor = segEnd;
    }
    if (cursor < raw.length) pushUnlabelledText(raw.slice(cursor));
  }

  // Track active period context across adjacent pieces (`<p>上期</p><p>15%</p><p>本期</p><p>29%</p>`):
  let activePeriod = null;
  const passPeriod = [];
  for (const e of entries) {
    if (e.periodOnly) { activePeriod = e.period; continue; }
    if (e.labelIdx === null && !e.period && PERIOD_ONLY_RE.test(e.value)) { activePeriod = e.value; continue; }
    const effPeriod = e.period ?? activePeriod;
    passPeriod.push({ ...e, period: effPeriod });
  }

  // Resolve labelOnly entries (`<p>增长率</p><p>29%</p>`) with immediately next unlabelled value entry:
  const resolved = [];
  const used = new Set();
  for (let i = 0; i < passPeriod.length; i++) {
    if (used.has(i)) continue;
    const e = passPeriod[i];
    if (e.labelIdx !== null && e.labelOnly) {
      // Disambiguate a standalone bare piece whose text IS exactly the source value for that column
      // (e.g. header `名称` and rowKey `名称` both render `<p>名称</p>`, or a value equal to its column label):
      // keep it as an unlabelled value slot for ordered slot matching instead of swallowing the next value.
      // Explicit `<label>：<value>` (non-empty value) or colon-labelled `<label>：` never enter here with equality,
      // so genuine column labels still bind to their labels and mismatches are rejected downstream.
      const pieceRaw = String(pieces[e.rawPieceIdx] ?? "").trim();
      const pieceClean = pieceRaw.replace(/^[\s：:，,、／/]+|[\s，,、]+$/gu, "").trim();
      const expForLabel = normalizeCell(String(rowCells?.[e.labelIdx] ?? ""));
      const matchesAnyCellValue = Array.isArray(rowCells) && rowCells.some(c => normalizeCell(String(c ?? "")) === pieceClean && pieceClean !== "");
      if (e.period === null && !/[：:]/.test(pieceRaw) && pieceClean !== "" && (matchesAnyCellValue || pieceClean === expForLabel)) {
        used.add(i);
        resolved.push({ kind: "value", value: pieceClean, period: e.period });
        continue;
      }
      const nxt = passPeriod[i + 1];
      if (nxt && !used.has(i + 1) && nxt.labelIdx === null && !(nxt.value === "")) {
        used.add(i + 1); used.add(i);
        resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: nxt.value, period: nxt.period ?? e.period });
      } else {
        resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: "", missing: true, period: e.period });
      }
    } else if (e.labelIdx !== null) {
      used.add(i);
      resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: e.value, period: e.period });
    } else {
      used.add(i);
      resolved.push({ kind: "value", value: e.value, period: e.period });
    }
  }
  return { resolved };
}
function extractPrimarySlotValue(raw) {
  // Preserve substantive parentheses like `O(n)` or `支持（实验性）` by default; only unwrap a bare paren value `（29%）` or strip trailing `（上期...）` period note:
  const s = String(raw ?? "").trim();
  const bareParen = /^[（(]\s*([^（）()]+?)\s*[）)]$/u.exec(s);
  if (bareParen && /^[-+$\d]/.test(bareParen[1].trim())) return bareParen[1].trim();
  const periodNote = /^(.*?)\s*[（(](?:上期|去年同期|上一年|上期值)[^）)]*[）)]\s*$/u.exec(s);
  if (periodNote) return periodNote[1].trim();
  return s;
}

/**
 * Complete field comparison:
 * - If the field is a SINGLE complete numeric value (currency prefix + valid digits + unit suffix with NO digits): normalize numeric value (1,500 ≡ 1500, 1,234,567 ≡ 1234567) + compare full unit & prefix.
 * - Malformed comma grouping (`1,5000`, `1,234`) or multi-number/range/model text (`15–20%`, `GPT-4o`, `O(n)`) compares FULL literal string (never prefix).
 */
function fieldDescriptor(raw) {
  const rawS = normalizeSign(String(raw ?? "")).trim();
  // Pure Chinese / numeric fields tolerate spacing; mixed/code strings keep internal spaces verbatim (`git status` != `gitstatus`).
  const s = /^[\u4e00-\u9fff\s，,、]+$/.test(rawS) || /^[-+$€£¥\d]/.test(rawS) ? rawS.replace(/\s+/gu, "") : rawS.replace(/ {2,}/gu, " ");
  if (!s) return { kind: "empty", value: "" };
  const m = /^([$€£¥+-]*)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/u.exec(s);
  if (m) {
    const prefix = m[1], numRaw = m[2], unit = m[3] ?? "";
    // If `unit` starts with digits or `.`? unit must NOT contain digits -> `1,5000` leaves `0` in unit (contains digit) -> literal compare!
    if (!/[0-9]/u.test(unit)) {
      // Validate comma grouping ONLY on the integer part of numRaw:
      const intPart = numRaw.replace(/^[-+]/u, "").split(".")[0];
      if (intPart.includes(",")) {
        if (!/^\d{1,3}(?:,\d{3})+$/.test(intPart)) return { kind: "text", value: s, completeNum: false };
      }
      // Also reject commas in `unit` (`1,500,` weird -> literal):
      if (unit.includes(",")) return { kind: "text", value: s, completeNum: false };
      const cleanNum = normalizeNumberLiteral(numRaw);
      const pNorm = prefix === "+" ? "" : prefix; return { kind: "num", value: `${pNorm}${cleanNum}${unit}`, completeNum: true };
    }
  }
  return { kind: "text", value: s, completeNum: false };
}
function slotMatchesExpected(slot, expected, headerLabel = "", rowKey = "") {
  // Value comparison stage compares COMPLETE field values — never strip rowKey digits or colons from a value!
  // Only strip a leading `<headerLabel>：` wrapper when it is followed by `：` (structural label marker, never digit/colon inside value):
  const rawSlot = String(slot ?? "").trim();
  const cleanSlot = headerLabel ? rawSlot.replace(new RegExp("^" + String(headerLabel).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&") + "[：:]\\s*", "u"), "") : rawSlot;
  return fieldEquals(cleanSlot, expected);
}

function fieldEquals(a, b) {
  const da = fieldDescriptor(a), db = fieldDescriptor(b);
  if (da.kind === "empty" || db.kind === "empty") return da.kind === db.kind;
  if (da.kind === "num" && db.kind === "num") return da.value === db.value;
  return da.value === db.value;
}

function normalizeCodeExact(s) { return String(s ?? "").replace(/\r\n/gu, "\n").trim(); }

/** Check a card's row against expected source row cells (by ORIGINAL column index li). */
function matchUnboundBySlots(cols, cells, slots, labels, rowKey, codeMeta = null) {
  const orderedCols = [...cols].sort((a, b) => a - b);
  const consumed = new Set();
  const satisfiedCols = new Set();
  let dataCursor = 0;
  const slotEq = (slot, ci) => {
    if (codeMeta?.flags?.[ci]) {
      return literalCodeCellEquals(slot, cells[ci], codeMeta.spans?.[ci] ?? []);
    }
    return fieldEquals(slot, cells[ci]) || slotMatchesLabelWrapperOnly(slot, cells[ci], labels[ci], codeMeta, ci);
  };
  for (const ci of orderedCols) {
    if (satisfiedCols.has(ci)) continue;
    const isRowKey = ci === 0 && orderedCols.length > 1;
    let found = -1;
    const scanFrom = isRowKey ? 0 : dataCursor;
    for (let si = scanFrom; si < slots.length; si++) {
      if (consumed.has(si)) continue;
      if (slotEq(slots[si], ci)) { found = si; break; }
    }
    if (found < 0 && isRowKey) {
      // Combined slot containing EXACT rowKey + next data value (`甲29%`): left side must equal rowKey exactly,
      // remainder must equal an unconsumed data column's complete value — and that data column is then satisfied by THIS slot.
      for (let si = 0; si < slots.length; si++) {
        if (consumed.has(si)) continue;
        const rawSlotTrim = String(slots[si] ?? "").trim();
        // Never split a value that EXACTLY equals rowKey itself (protects `小米14` when source rowKey is `小米`? source rowKey is `小米14` so exact match already passed above).
        const ns = rawSlotTrim.replace(/\s+/gu, ""), nrk = String(rowKey ?? "").replace(/\s+/gu, "");
        if (!nrk || !ns.startsWith(nrk)) continue;
        const rest = ns.slice(nrk.length);
        if (/^[-+−－]?\d/.test(rest)) {
          const nextCols = orderedCols.filter(c => c > ci && !satisfiedCols.has(c));
          const nextDc = nextCols[0];
          if (nextDc !== undefined && slotEq(rest, nextDc)) { found = si; satisfiedCols.add(nextDc); }
          if (found >= 0) break;
        }
      }
    }
    if (found < 0) return false;
    consumed.add(found);
    satisfiedCols.add(ci);
    if (!isRowKey) dataCursor = found + 1;
  }
  for (let si = 0; si < slots.length; si++) {
    if (consumed.has(si)) continue;
    const v = slots[si].trim();
    if (!v || PERIOD_WORDS.test(v.replace(/\s+/gu, ""))) continue;
    return false;
  }
  return true;
}

function slotMatchesLabelWrapperOnly(slot, expected, headerLabel, codeMeta = null, ci = 0) {
  if (!headerLabel) return false;
  const re = new RegExp("^" + String(headerLabel).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&") + "\\s*[：:]\\s*(.+)$", "u");
  const m = re.exec(String(slot ?? "").trim());
  if (!m) return false;
  return codeMeta?.flags?.[ci]
    ? literalCodeCellEquals(m[1], expected, codeMeta.spans?.[ci] ?? [])
    : fieldEquals(m[1], expected);
}

function literalCodeFieldEquals(actualStr, expectedStr) {
  return foldMinus(String(actualStr ?? "").trim()) === foldMinus(String(expectedStr ?? "").trim());
}

// Compare COMPLETE mixed cell (prose outside code + code spans verbatim): code spans must match character-for-character
// (including internal spaces, commas, full-width operators); prose outside code is compared whitespace-free.
function literalCodeCellEquals(actualStr, expectedCell, expectedSpans = []) {
  const act = String(actualStr ?? "").trim();
  const exp = String(expectedCell ?? "").trim();
  const spans = (expectedSpans ?? []).map(s => String(s ?? ""));
  // Outside-prose sequence from source cell: remove the source spans in order and keep remaining literal text (also strip label prefix handled by caller):
  const nonCodeExpected = (() => {
    let r = exp;
    for (const cs of spans) r = r.replace(cs, "\u0005SEP\u0005");
    return r;
  })();
  const partsExp = nonCodeExpected.split("\u0005SEP\u0005").map(x => x.replace(/\s+/gu, ""));
  // Match each expected code span in order inside actual; between consecutive spans, non-code text must equal partsExp[k]:
  let cursor = 0;
  const consumedAct = [];
  for (let k = 0; k < spans.length; k++) {
    const cs = spans[k];
    // Find occurrence after cursor; if multiple spaces variants exist, require exact span text `cs`:
    const p = act.indexOf(cs, cursor);
    if (p < 0) return false;
    const between = act.slice(cursor, p).replace(/\s+/gu, "");
    if (between !== partsExp[k]) return false;
    cursor = p + cs.length;
    consumedAct.push(cs);
  }
  if (act.slice(cursor).replace(/\s+/gu, "") !== partsExp[spans.length]) return false;
  return true;
}

function rowMatchesCardPieces(pieces, expRow, headerCells, codeMeta = null, pieceCodes = null) {
  const cells = expRow.map(c => String(c ?? ""));
  const { resolved } = extractCardBindings(pieces, headerCells, pieceCodes, cells);
  if (!resolved.length) return expRow.every(c => !c);

  const boundByColPeriod = new Map();
  const explicitUnlabelled = [];
  for (const r of resolved) {
    if (r.kind === "bound") {
      if (r.missing) return false;
      const isCurrent = !r.period || /^(?:本期|当期)$/u.test(r.period);
      const key = isCurrent ? `current|${r.labelIdx}` : `period:${r.period}|${r.labelIdx}`;
      if (!boundByColPeriod.has(key)) boundByColPeriod.set(key, []);
      boundByColPeriod.get(key).push({ value: r.value, explicitCurrent: Boolean(r.period && /^(?:本期|当期)$/u.test(r.period)) });
    } else {
      explicitUnlabelled.push(r);
    }
  }

  for (const [key, vals] of boundByColPeriod.entries()) {
    if (!key.startsWith("current|")) continue;
    const li = Number(key.split("|")[1]);
    if (li < 0 || li >= cells.length || !cells[li]) return false;
    const explicitItems = vals.filter(v => v.explicitCurrent);
    const implicitItems = vals.filter(v => !v.explicitCurrent);
    if (explicitItems.length > 1 || implicitItems.length > 1) return false;
    const checkItem = explicitItems[0] ?? implicitItems[0];
    if (!checkItem) return false;
    for (const item of vals) {
      // Strip only structural `<label>：` wrapper if present in value:
      const lb = normalizeCell(headerCells[li] ?? "");
      const rawV = lb ? item.value.replace(new RegExp("^" + lb.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&") + "\\s*[：:]\\s*", "u"), "") : item.value;
      const ok = codeMeta?.flags?.[li]
        ? literalCodeCellEquals(rawV, cells[li], codeMeta.spans?.[li] ?? [])
        : fieldEquals(rawV, cells[li]);
      if (!ok) return false;
    }
  }

  const unlabelled = [];
  for (const u of explicitUnlabelled) {
    if (u.period && !/^(?:本期|当期)$/u.test(u.period)) continue;
    unlabelled.push(u.value);
  }

  const labelsNorm = headerCells.map(h => normalizeCell(h));
  const rowKeyVal = cells[0] ?? "";
  const unboundCols = [];
  for (let ci = 0; ci < cells.length; ci++) {
    if (boundByColPeriod.has(`current|${ci}`)) continue;
    unboundCols.push(ci);
  }

  // Model-name guard (小米14 / 荣耀90 / 方案2 / 第1组):
  // If the FIRST unlabelled slot equals the EXACT source rowKey (or `label:rowKey`), it must never be split into CJK+digits.
  // Conversely, only treat `甲29%` as rowKey+value when its left CJK part is NOT a full standalone source rowKey with digits...
  return matchUnboundBySlots(unboundCols, cells, unlabelled, labelsNorm, rowKeyVal, codeMeta);
}

function checkHtmlTableModel(tableModel, actual) {
  const expectedHeader = tableModel.header.map(c => normalizeCellSpace(c).replace(/\s+/gu, ""));
  const expectedRows = tableModel.rows.map((r) => r.map(normalizeCell));
  const displayRows = tableModel.display_rows;
  const labelOf = (i) => `row ${i + 1} (${(displayRows[i + 1]?.[0] ?? "unnamed").slice(0, 24)})`;
  if (expectedHeader.length > 0 && !actual.hasHeader) return `table header missing in HTML (expected [${displayRows[0].join(" | ")}])`;
  const actualHeader = actual.header.map(c => normalizeCellSpace(c).replace(/\s+/gu, ""));
  if (actualHeader.length !== expectedHeader.length) return `table column count mismatch: expected ${expectedHeader.length}, found ${actualHeader.length}`;
  if (actual.rows.length !== expectedRows.length) return `table row count mismatch: expected ${expectedRows.length}, found ${actual.rows.length}`;
  for (let i = 0; i < actual.rows.length; i++) {
    if ((actual.rows[i] ?? []).length !== expectedHeader.length) return `${labelOf(i)} column count mismatch`;
  }
  const perm = findPermutation(expectedHeader, actualHeader);
  if (!perm) return `table header relationship mismatch: expected [${displayRows[0].join(" | ")}], found [${actual.header.join(" | ")}]`;
  for (let i = 0; i < expectedRows.length; i++) {
    for (let c = 0; c < expectedRows[i].length; c++) {
      const expStr = String(tableModel.rows[i][c] ?? "");
      const actStr = String(actual.rows[i]?.[perm[c]] ?? "");
      const isCodeCell = Boolean(tableModel.code_flags?.[i + 1]?.[c]);
      let okCell;
      if (isCodeCell) {
        // Compare COMPLETE cell content: non-code prose outside code spans must ALSO be present (e.g. 不要执行 + code, not just code).
        // Build canonical pattern by extracting code spans from HTML cell text? HTML cell lost <code> tags inside cellHtmlText? cellHtmlText preserves literal chars of code.
        // So check: removing whitespace OUTSIDE code spans from BOTH expStr and actStr gives identical strings, AND code spans' internal spaces match when HTML used <code>:
        const normOutside = (str) => {
          // Split by expected code spans to compare surrounding non-code text exactly (whitespace-insensitive):
          const spans = (tableModel.code_spans_by_cell?.[i + 1]?.[c]) ?? [];
          let rest = str;
          let okSurround = true;
          for (const cs of spans) {
            const p = rest.indexOf(cs);
            if (p < 0) { okSurround = false; break; }
            const before = rest.slice(0, p);
            rest = rest.slice(p + cs.length);
            // Store surrounding non-code text:
            okSurround = okSurround && true;
          }
          return okSurround ? rest : null;
        };
        if (isCodeCell) {
          // Require exact match of whole cell ignoring outer boundary spaces only (strict literal including prose):

          // Stricter: compare by replacing expected code spans with exact values and comparing surrounding non-code whitespace-free:
          const spans = tableModel.code_spans_by_cell[i + 1][c];
          let ea = expStr, aa = actStr, ok = true;
          for (const cs of spans) {
            const ei = ea.indexOf(cs), ai = aa.indexOf(cs);
            if (ei < 0 || ai < 0) { ok = false; break; }
            if (ea.slice(0, ei).replace(/\s+/gu, "") !== aa.slice(0, ai).replace(/\s+/gu, "")) { ok = false; break; }
            ea = ea.slice(ei + cs.length); aa = aa.slice(ai + cs.length);
          }
          if (ea.replace(/\s+/gu, "") !== aa.replace(/\s+/gu, "")) ok = false;
          okCell = ok;
        } else {
          okCell = actStr.replace(/\s+/gu, "") === expStr.replace(/\s+/gu, ""); // no-space code tokens: characters and order must match
        }
      } else {
        okCell = actStr.replace(/\s+/gu, "") === expStr.replace(/\s+/gu, "");
      }
      if (!okCell) {
        return `${labelOf(i)} column "${displayRows[0]?.[c] ?? c}" expected "${displayRows[i + 1]?.[c] ?? ""}" but found "${actStr}"`;
      }
    }
  }
  return null;
}
function findPermutation(expected, actual) {
  if (expected.length !== actual.length || !expected.length) return null;
  // Fast path identity when header sequences are identical (including repeated column headings `指标 | 值 | 指标 | 值`):
  if (expected.every((h, i) => h === actual[i])) return expected.map((_, i) => i);
  // Ordered position matching: match each expected heading to the next unconsumed equal heading in actual (by document order, or first unused):
  const used = new Set();
  const perm = [];
  for (let i = 0; i < expected.length; i++) {
    let hit = -1;
    for (let j = 0; j < actual.length; j++) {
      if (!used.has(j) && actual[j] === expected[i]) { hit = j; break; }
    }
    if (hit < 0) return null;
    used.add(hit); perm.push(hit);
  }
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

// Map HTML's whitespace-free visible text (excluding <pre> blocks, which are checked separately) to raw HTML positions,
// tagging whether each character lies inside a <code> element. Container-agnostic: <p>, <section>, <div>, <blockquote> all map identically.
function buildVisibleTextCursorMap(html) {
  const masked = maskHtmlCodeBlocks(html);
  const rawSlice = masked.html;
  const chars = []; // { ch, raw, isCode }
  const codeRanges = []; // [startRaw, endRaw, text]
  // Collect <code> element spans first (inline <code>, not <pre><code> — masked removed <pre>):
  const codeSpansRaw = [];
  for (const m of rawSlice.matchAll(/<code\b[^>]*>([\s\S]*?)<\/code>/giu)) {
    codeSpansRaw.push([m.index, m.index + m[0].length, visibleCodeInner(m[1])]);
  }
  const isInsideCode = (idx) => codeSpansRaw.some(([cs, ce]) => idx >= cs && idx < ce);
  const emit = (seg, base) => {
    let i = 0;
    while (i < seg.length) {
      if (seg[i] === "&") {
        const semi = seg.indexOf(";", i + 1);
        if (semi > i && semi - i <= 12) {
          const ent = seg.slice(i, semi + 1);
          for (const ch of decodeHtmlEntities(ent).split("")) if (!/\s/u.test(ch)) chars.push({ ch, raw: base + i, isCode: isInsideCode(base + i) });
          i = semi + 1;
          continue;
        }
      }
      if (!/\s/u.test(seg[i])) chars.push({ ch: seg[i], raw: base + i, isCode: isInsideCode(base + i) });
      i += 1;
    }
  };
  let cursor = 0;
  const tagRe = /<!--[\s\S]*?-->|<[^>]+>/gu;
  for (const m of rawSlice.matchAll(tagRe)) {
    emit(rawSlice.slice(cursor, m.index), cursor);
    cursor = m.index + m[0].length;
  }
  emit(rawSlice.slice(cursor), cursor);
  const plainNoSpaceChars = chars; // chars already exclude whitespace; every char carries its raw position and isCode flag
  return {
    plain: plainNoSpaceChars.map(c => c.ch).join(""),
    chars: plainNoSpaceChars,
    codeSpans: codeSpansRaw,
  };
}

function localCodeSpansInRange(codeSpans, firstRaw, lastRaw) {
  return codeSpans.filter(([cs, ce]) => cs <= lastRaw && ce > firstRaw).map(([, , txt]) => txt);
}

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
          return { kind: "anchor", startRaw: hit.start, endRaw: hit.end };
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

  // Build ordered source structure boundaries (H3 headings + AST table blocks + prose paragraphs) and map non-table items monotonically to HTML positions:
  {
    const body = extractBody(String(sourceMarkdown ?? ""));
    const lines = body.split(/\r?\n/u);
    const bodyPrefixLines = String(sourceMarkdown ?? "").length - body.length;
    const bodyFirstLine = String(sourceMarkdown ?? "").slice(0, bodyPrefixLines).split("\n").length;
    const lineOffset = bodyFirstLine - 1; // entry.lines are 1-based in full markdown -> convert to body 0-based index

    // Build table line spans in body coordinates DIRECTLY from AST entries (handles optional leading/trailing pipes!):
    const astTableSpans = (sourceBlocksBySection && Object.values(sourceBlocksBySection).flat())
      ? sourceEntries.filter(e => e.kind === "table" && Array.isArray(e.lines)).map(e => ({ start: e.lines[0] - lineOffset - 1, end: e.lines[1] - lineOffset - 1, entry: e }))
      : [];
    astTableSpans.sort((a, b) => a.start - b.start);
    const lineInAstTable = new Uint32Array(lines.length);
    astTableSpans.forEach((t, idx) => { for (let ln = Math.max(0, t.start); ln <= Math.min(lines.length - 1, t.end); ln++) lineInAstTable[ln] = idx + 1; });

    const sourceStructural = [];
    let curSec = 0, inFence = false, inTable = false;
    let paraBuf = [];
    const flushPara = () => {
      if (!paraBuf.length) return;
      {
        const t = paraBuf.join("");
        sourceStructural.push({ secIdx: curSec, type: "prose", textPlain: t.replace(/\s+/gu, "") });
      }
      paraBuf = [];
    };
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      if (/^\s*```/u.test(line)) { flushPara(); inFence = !inFence; inTable = false; continue; }
      if (inFence) { paraBuf.push(line); continue; }
      if (!line.trim()) { flushPara(); inTable = false; continue; }
      if (/^##\s+/u.test(line)) { flushPara(); curSec += 1; inTable = false; continue; }
      const h3 = /^###\s+(.+?)\s*$/u.exec(line);
      if (h3) { flushPara(); sourceStructural.push({ secIdx: curSec, type: "h3", text: h3[1].trim(), textPlain: normalizeVisibleText(h3[1]).replace(/\s+/gu, "") }); inTable = false; continue; }
      if (/^#{1,6}\s+/u.test(line)) { flushPara(); inTable = false; continue; }
      const astIdx = lineInAstTable[li];
      if (astIdx > 0 || (!inTable && /^\s*\|/u.test(line))) {
        flushPara();
        if (astIdx > 0) {
          const span = astTableSpans[astIdx - 1];
          // Only push once per AST table span:
          if (!sourceStructural.some(it => it.type === "table" && it.astEntry === span.entry)) {
            sourceStructural.push({ secIdx: curSec, type: "table", astEntry: span.entry });
          }
          // Advance li to span end:
          li = span.end;
          inTable = false;
        } else if (!inTable) {
          inTable = true;
        }
      } else {
        inTable = false;
        paraBuf.push(line);
      }
    }
    flushPara();

    // Associate each AST table entry to sectionData[sIdx].anchored table entries in order:
    const astTablesBySec = {};
    for (const it of sourceStructural) {
      if (it.type === "table" && it.astEntry) (astTablesBySec[it.secIdx] = astTablesBySec[it.secIdx] ?? []).push(it);
    }

    for (const [sIdxStr, sec] of Object.entries(sectionData)) {
      const sIdx = Number(sIdxStr);
      const items = sourceStructural.filter(it => it.secIdx === sIdx);
      const htmlTags = [];
      for (const m of sec.rawSlice.matchAll(/<(h[3-6]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/giu)) {
        const pos = m.index, end = m.index + m[0].length;
        if (sec.htmlTables.some(t => t.rawIndex <= pos && end <= t.rawEnd)) continue;
        const inCard = sec.cardContainers.some(c => !c.isStandaloneP && c.start <= pos && end <= c.end);
        const txt = decodePlainHtmlText(m[2]).replace(/\s+/gu, "");
        htmlTags.push({ tag: m[1].toLowerCase(), textPlain: txt, start: pos, end, inCard });
      }
      let cursorTag = 0;
      for (const it of items) {
        if (it.type === "table") continue;
        let foundIdx = -1;
        // Pass 1: exact match on non-card <p>/<li>/<h3> tags (a card's own inner pieces never serve as prose/H3 anchors).
        for (let ti = cursorTag; ti < htmlTags.length; ti++) {
          const normWant = it.textPlain;
          const normHave = htmlTags[ti].textPlain.replace(/^(?:\d{1,2}[.、]\s*)/u, "");
          if (!htmlTags[ti].inCard && normHave === normWant) { foundIdx = ti; break; }
        }
        // Pass 2 (fallback for prose wrapped inside an outer <section> with a card): exact text match on any <p>/<li> tag.
        if (foundIdx < 0) {
          for (let ti = cursorTag; ti < htmlTags.length; ti++) {
            if (htmlTags[ti].textPlain === it.textPlain) { foundIdx = ti; break; }
          }
        }
        if (foundIdx >= 0) {
          it.startRaw = htmlTags[foundIdx].start;
          it.endRaw = htmlTags[foundIdx].end;
          cursorTag = foundIdx + 1;
        }
      }
      sec.orderedStructure = items;
      // Map table items to actual AST table entry objects used in sourceEntries loop:
      const secAnchors = sec.anchored.filter(a => a.kind === "table").map(a => a.entry);
      let tOrd = 0;
      sec.entryToStructIdx = new Map();
      for (let ti = 0; ti < items.length; ti++) {
        if (items[ti].type === "table") {
          // Match by identity first (from AST), fallback to ordinal among AST tables:
          let targetEntry = items[ti].astEntry && secAnchors.includes(items[ti].astEntry)
            ? items[ti].astEntry
            : secAnchors[tOrd];
          if (targetEntry) sec.entryToStructIdx.set(targetEntry, ti);
          tOrd += 1;
        }
      }
    }
  }

  let codeIndex = 0;
  const rawHtmlString = String(html ?? "");
  const rawHtmlLength = rawHtmlString.length;
  const textCursorMap = buildVisibleTextCursorMap(rawHtmlString);
  let textPlainCursor = 0;
  let htmlCodeBlockCursor = 0;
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
      sec.monoCursor = sec.monoCursor ?? 0;
      sec.allConsumed = sec.allConsumed ?? [];
      const structItems = sec.orderedStructure ?? [];
      if (!sec.entryToStructIdx) sec.entryToStructIdx = new Map();
      const myStructIdx = sec.entryToStructIdx.get(entry) ?? -1;

      // Lower bound: previous located anchor's endRaw AND sec.monoCursor (strictly forward-only across tables):
      let lb = sec.monoCursor;
      if (myStructIdx >= 0) {
        for (let j = myStructIdx - 1; j >= 0; j--) {
          const prevIt = structItems[j];
          if (prevIt.endRaw !== undefined) { lb = Math.max(lb, prevIt.endRaw); break; }
        }
      }
      const lowerBound = Math.max(lb, sec.monoCursor);

      // Upper bound: the NEXT located structure item in orderedStructure after myStructIdx (H3 heading OR prose paragraph),
      // plus any subsequent unlocated H3 whose position we can locate directly in rawSlice after myStructIdx:
      let ub = sec.rawSlice.length;
      if (myStructIdx >= 0) {
        for (let j = myStructIdx + 1; j < structItems.length; j++) {
          const nextIt = structItems[j];
          if (nextIt.type === "h3" && nextIt.startRaw !== undefined) { ub = Math.min(ub, nextIt.startRaw); break; }
          if (nextIt.type === "prose" && nextIt.startRaw !== undefined) { ub = Math.min(ub, nextIt.startRaw); break; }
          // Fallback: locate an unlocated H3 directly by its heading text in rawSlice at/after lowerBound:
          if (nextIt.type === "h3" && nextIt.startRaw === undefined) {
            const hRe = /<h3\b[^>]*>([\s\S]*?)<\/h3>/giu;
            let hm;
            while ((hm = hRe.exec(sec.rawSlice)) !== null) {
              if (hm.index < lowerBound || hm.index >= ub) continue;
              const ht = decodeHtmlEntities(hm[1]).replace(/<[^>]+>/gu, "").trim();
              if (ht === nextIt.text) { ub = Math.min(ub, hm.index); break; }
            }
            if (ub < sec.rawSlice.length) break;
          }
        }
      }
      const notConsumedGlobal = (a, b) => !(sec.allConsumed ?? []).some(([rs, re]) => a < re && b > rs);
      const proseUsed = (a, b) => (sec.proseConsumed ?? []).some(([ps, pe]) => a < pe && b > ps);
      const nativeInRange = sec.htmlTables.filter(t => t.rawIndex >= lowerBound && t.rawEnd <= ub && !sec.allConsumed.some(([rs, re]) => t.rawIndex < re && t.rawEnd > rs));
      const cardLimitEnd = nativeInRange.length ? Math.min(nativeInRange[0].rawIndex, ub) : ub;

      // Build atomic candidate units (independent containers never merge; standalone <p> groups merge contiguously within bounds):
      const units = [];
      for (const c of sec.cardContainers) {
        if (c.isStandaloneP) {
          if (c.start >= lowerBound && c.end <= cardLimitEnd && notConsumedGlobal(c.start, c.end) && !proseUsed(c.start, c.end)) {
            units.push({ start: c.start, end: c.end, pieces: c.pieces, pieceObjs: c.pieceObjs, isStandaloneP: true });
          }
        } else {
          const usable = c.pieceObjs.filter(po => po.start >= lowerBound && po.end <= cardLimitEnd && !proseUsed(po.start, po.end) && notConsumedGlobal(po.start, po.end));
          if (usable.length > 0) {
            const complete = usable.length === c.pieceObjs.length;
            const uStart = complete ? c.start : usable[0].start;
            const uEnd = complete ? c.end : usable.at(-1).end;
            units.push({ start: uStart, end: uEnd, pieces: usable.map(po => po.text), pieceObjs: usable, isStandaloneP: false });
          }
        }
      }
      units.sort((a, b) => a.start - b.start);

      const rowsNorm = tableModel.rows;
      let matchedEnd = -1;
      let matchedRanges = [];

      if (rowsNorm.length === 0) {
        if (nativeInRange.length > 0 && checkHtmlTableModel(tableModel, nativeInRange[0]) === null) {
          matchedEnd = nativeInRange[0].rawEnd;
          matchedRanges = [[nativeInRange[0].rawIndex, nativeInRange[0].rawEnd]];
        }
      } else {
        // Sequential per-row consumption from unit 0 forward (strict monotonic — row 2 can NEVER match a unit before row 1's end):
        const usedIdx = new Set();
        let allOk = true;
        const tmpRanges = [];
        for (let r = 0; r < rowsNorm.length; r++) {
          const rowCodeMeta = { flags: tableModel.code_flags?.[r + 1] ?? [], spans: tableModel.code_spans_by_cell?.[r + 1] ?? [] };
          let found = null;
          for (let i = 0; i < units.length && !found; i++) {
            if (usedIdx.has(i)) continue;
            const codes = units[i].pieceObjs ? units[i].pieceObjs.map(po => po.codes ?? []) : null;
            if (rowMatchesCardPieces(units[i].pieces, rowsNorm[r], tableModel.header, rowCodeMeta, codes)) {
              found = { idxs: [i], start: units[i].start, end: units[i].end };
              break;
            }
          }
          if (!found) {
            const maxWindow = Math.min(64, Math.max(24, units.length));
            for (let i = 0; i < units.length && !found; i++) {
              if (usedIdx.has(i) || !units[i].isStandaloneP) continue;
              let acc = [], accObjs = [];
              for (let j = i; j < units.length && j < i + maxWindow; j++) {
                if (usedIdx.has(j) || !units[j].isStandaloneP) break;
                acc = [...acc, ...units[j].pieces];
                accObjs = [...accObjs, ...(units[j].pieceObjs ?? [])];
                const codes = accObjs.map(po => po.codes ?? []);
                if (rowMatchesCardPieces(acc, rowsNorm[r], tableModel.header, rowCodeMeta, codes)) {
                  const idxs = [];
                  for (let k = i; k <= j; k++) idxs.push(k);
                  found = { idxs, start: units[i].start, end: units[j].end };
                  break;
                }
              }
            }
          }
          if (!found) { allOk = false; break; }
          for (const bi of found.idxs) usedIdx.add(bi);
          tmpRanges.push([found.start, found.end]);
        }
        if (allOk && tmpRanges.length === rowsNorm.length) {
          matchedRanges = tmpRanges;
          matchedEnd = Math.max(...tmpRanges.map(r => r[1]));
        } else if (nativeInRange.length > 0) {
          const first = nativeInRange[0];
          const nErr = checkHtmlTableModel(tableModel, first);
          if (nErr === null) {
            matchedRanges = [[first.rawIndex, first.rawEnd]];
            matchedEnd = first.rawEnd;
          } else {
            errors.push(`substantive block ${index + 1} (table) ${nErr}`);
            continue;
          }
        }
      }

      if (matchedEnd >= 0) {
        for (const [rs, re] of matchedRanges) (sec.allConsumed = sec.allConsumed ?? []).push([rs, re]);
        sec.monoCursor = Math.max(sec.monoCursor, matchedEnd); // monotonic forward movement ONLY
        continue;
      }
      errors.push(`substantive block ${index + 1} (table) table/card rows missing or misaligned in ${formatSection(entry.section_index)} (expected rows [${tableModel.display_rows.slice(1).map(r => r.join(" | ")).join(" ; ")}])`);
      continue;
    }
    {
      const secP = sectionData[entry.section_index];
      if (secP) {
        secP.proseConsumed = secP.proseConsumed ?? [];
        const fromRaw = secP.lastProseRaw ?? 0;
        const needleP = String(entry.text ?? "").replace(/\s+/gu, "");
        const paras = [...secP.rawSlice.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/giu)]
          .map(m => ({ s: m.index, e: m.index + m[0].length, t: decodePlainHtmlText(m[2]).replace(/\s+/gu, "") }))
          .filter(p => !proseAlreadyMarked(secP.proseConsumed, p.s, p.e) && !proseAlreadyMarked(secP.consumedTableRanges ?? [], p.s, p.e));
        const hit = paras.find(p => p.e > fromRaw && p.t === needleP) ?? paras.find(p => p.e > fromRaw && p.t.includes(needleP));
        if (hit) { secP.proseConsumed.push([hit.s, hit.e]); secP.lastProseRaw = hit.e; }
      }
    }
    if (entry.code_spans?.length) {
      // Check inline code literal fidelity ONLY in the HTML block actually matched by THIS occurrence:
      // - If that block contains explicit <code> elements, they must match `entry.code_spans` 1-to-1 in order
      //   (blocks are consumed forward-only via htmlCodeBlockCursor so block N+1 cannot borrow block N's code).
      // - If the block renders inline code via styled <span> (gzh-design default), fall back to the normal
      //   whitespace-free visible-text / fragment coverage below (79 historical pairs preserved).
      const needlePlain = needle; // already whitespace-free
      const startPlainIdx = textCursorMap.plain.indexOf(needlePlain, textPlainCursor);
      if (startPlainIdx >= 0) {
        const endPlainIdx = startPlainIdx + needlePlain.length;
        textPlainCursor = endPlainIdx;
        const firstRaw = textCursorMap.chars[startPlainIdx].raw;
        const lastRaw = textCursorMap.chars[endPlainIdx - 1].raw;
        // Expand raw bounds to enclosing block element (`<p>`/`<li>`/`<blockquote>`/`<section>`/`<div>`):
        const openM = /<(?:p|li|blockquote|section|div)\b[^>]*>(?:(?!<\/?(?:p|li|blockquote|section|div)\b)[\s\S])*$/iu.exec(rawHtmlString.slice(0, firstRaw));
        const blockStart = openM ? openM.index + openM[0].lastIndexOf("<") : firstRaw;
        const closeM = /<\/(?:p|li|blockquote|section|div)\s*>/iu.exec(rawHtmlString.slice(lastRaw));
        const blockEnd = closeM ? lastRaw + closeM.index + closeM[0].length : lastRaw + 1;
        const enclosingHasCode = textCursorMap.codeSpans.some(([cs]) => cs >= blockStart && cs <= blockEnd);
        if (blockEnd > htmlCodeBlockCursor || localCodeSpansInRange(textCursorMap.codeSpans, firstRaw, lastRaw).length > 0) {
          const localCodes = localCodeSpansInRange(textCursorMap.codeSpans, firstRaw, lastRaw);
          if (localCodes.length > 0) {
            htmlCodeBlockCursor = Math.max(htmlCodeBlockCursor, blockEnd);
            const spansMatch = localCodes.length === entry.code_spans.length
              && localCodes.every((c, idx) => c === entry.code_spans[idx]);
            if (!spansMatch) {
              const wrongIdx = entry.code_spans.findIndex((cs, idx) => (localCodes[idx] ?? "") !== cs);
              errors.push(`substantive block ${index + 1}${linesInfo(entry)} inline code literal mismatch: expected "${truncateFragment(entry.code_spans[wrongIdx < 0 ? 0 : wrongIdx])}", found "${truncateFragment(localCodes[wrongIdx < 0 ? 0 : wrongIdx] ?? "")}"`);
              continue;
            }
          }
        }
      } else if (textCursorMap.codeSpans.length > 0 && scopeText.includes(needle)) {
        // HTML uses <code> tags in scope, yet fewer forward occurrences of this code-bearing paragraph were found
        // than in source (e.g. a repeated paragraph was deleted): reject rather than passing on plain text.
        errors.push(`substantive block ${index + 1}${linesInfo(entry)} inline code paragraph occurrence missing in HTML`);
        continue;
      }
    }
    if (scopeText.includes(needle)) {
      continue;
    }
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
