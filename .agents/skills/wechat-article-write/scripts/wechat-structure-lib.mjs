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
function pieceStartsWithin(card, pieceIndex) {
  // Approximate character position of piece start inside card's raw span via rawSlice lookup is not needed when un-clipped;
  // for clipped cards compute relative positions of pieces in card text:
  const approx = card.pieces.slice(0, pieceIndex).reduce((n, p) => n + p.length + 4, 0);
  return card.start + approx;
}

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
    const norm = stripPairedEmphasis(decoded.replace(/\s+/gu, ""));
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
      normalized += rawInner.replace(/\s+/gu, "");
      normalizedCodeSpaces += rawInner;
      htmlCodeSpans.push(rawInner);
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

function decodePlainHtmlText(cellInner) {
  const stripped = String(cellInner ?? "").replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ");
  const decoded = decodeHtmlEntities(stripped)
    .replace(/</gu, "\u0002").replace(/>/gu, "\u0003").replace(/&/gu, "\u0004");
  return normalizePlainCellText(decoded).replace(/\u0002/gu, "<").replace(/\u0003/gu, ">").replace(/\u0004/gu, "&");
}

function cellHtmlText(cellInner) {
  // Strip real HTML tags WITHOUT inserting spaces (`<code>git status</code>即可` must become `git status即可`, not `git status 即可`).
  // Trim outer leading/trailing whitespace and collapse runs, preserving internal spaces of code (`git status`).
  const stripped = String(cellInner ?? "").replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, "\n").replace(/<[^>]+>/gu, "");
  return decodeHtmlEntities(stripped).replace(/\n+/gu, " ").replace(/ {2,}/gu, " ").trim();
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
  const contRe = /<(section|div)\b[^>]*>((?:(?!<\/?(?:section|div)\b)[\s\S])*?)<\/\1>/giu;
  for (const m of masked.matchAll(contRe)) {
    const pieceObjs = [];
    const childRe = /<(p|li|h[3-6])\b[^>]*>([\s\S]*?)<\/\1>/giu;
    const innerBase = m[0].indexOf(m[2]);
    for (const c of m[2].matchAll(childRe)) {
      const t = decodePlainHtmlText(c[2]);
      if (t) {
        const absS = m.index + innerBase + c.index;
        pieceObjs.push({ text: t, start: absS, end: absS + c[0].length });
      }
    }
    if (!pieceObjs.length) {
      const t = decodePlainHtmlText(m[2]);
      if (t) pieceObjs.push({ text: t, start: m.index, end: m.index + m[0].length });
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
    const t = decodePlainHtmlText(m[2]);
    if (t) containers.push({ start: m.index, end: m.index + m[0].length, pieces: [t], pieceObjs: [{ text: t, start: m.index, end: m.index + m[0].length }], isStandaloneP: true });
  }
  containers.sort((a, b) => a.start - b.start);
  return containers;
}

function proseAlreadyMarked(ranges, s, e) { return (ranges ?? []).some(([rs, re]) => s < re && e > rs); }
function normalizeSign(s) { return foldMinus(s); }
function normalizeCell(value) { return String(value ?? "").replace(/\s+/gu, "").trim(); }

/** Normalize a field value into { kind: "num"|"text", value, completeNum: boolean }. */
const FULL_NUM_FIELD_RE = /^([$€£¥+-]*)?(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/u;
function fieldDescriptor(raw) {
  const s = normalizeSign(String(raw ?? "")).replace(/\s+/gu, "");
  if (!s) return { kind: "empty", value: "" };
  // Must be ENTIRELY a single numeric token with optional currency prefix and unit suffix (NO extra digits after unit, NO second number/range).
  const m = /^([$€£¥+-]*)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/u.exec(s);
  if (m) {
    const prefix = m[1], numRaw = m[2], unit = m[3] ?? "";
    // Unit part must contain NO digits and NO second value connector (`-` range endpoints have digits anyway):
    if (!/[0-9]/u.test(unit)) {
      // Validate thousand-grouping consistency: strip valid commas -> compare normalized; `1,5000` fails regex grouping so reject partial merge.
      // Note: our regex `\d[\d,]*` greedily eats `1,500` and leaves `0` in unit for `1,5000` -> unit `0` has digit -> falls to literal `text` (correct!).
      // Also ensure comma format valid if commas exist in numRaw: if numRaw includes ',' and not valid thousand grouping -> literal compare.
      if (numRaw.includes(",") && !/^(?:\d{1,3},\d{3})+$/.test(numRaw.replace(/\.\d+$/, ""))) {
        return { kind: "text", value: s, completeNum: false };
      }
      const cleanNum = normalizeNumberLiteral(numRaw);
      return { kind: "num", value: `${prefix}${cleanNum}${unit}`, completeNum: true };
    }
  }
  return { kind: "text", value: s, completeNum: false };
}

/** Exact field equality: numeric fields compare normalized numeric+unit; everything else compares full literal strings (no substring). */
function fieldEquals(actualRaw, expectedRaw) {
  const a = fieldDescriptor(actualRaw), b = fieldDescriptor(expectedRaw);
  if (a.kind === "empty" || b.kind === "empty") return a.kind === b.kind;
  if (a.kind === "num" && b.kind === "num") return a.value === b.value;
  return a.value === b.value; // literal full-field comparison (GPT-4o vs GPT, 15–20% vs 15)
}

const PERIOD_WORDS = /^(?:上期|上一期|本期|当期|去年同期|去年|上年|上月)$/u;

/**
 * Extract ordered `(labelIdx | null, rawValue, startPiece, endPiece)` entries from a card's ordered inner block pieces.
 * - Finds header labels ONLY at label positions (start of piece OR preceded by ：,，,、 or whitespace, and NOT part of a value number).
 * - Binds each label to its value slot up to next label / clause separator (parentheses `（...）` directly after label ARE part of the slot).
 * - Label-only piece (`<p>增长率</p><p>29%</p>`) takes the next unconsumed non-label piece's leading value, UNLESS that next piece is
 *   itself a period-only label (`上期`, `本期`, `去年同期` — handled as period context below).
 */
function splitUnlabelledSegment(text, pieceIdx) {
  const clean = String(text ?? "").replace(/^[\s，,、]+|[\s，,、]+$/gu, "").trim();
  if (!clean) return [];
  // Split on Chinese comma / 、 / ASCII comma NOT part of thousand group:
  const parts = clean.split(/[，、；;]|,(?!\d{3}(?:\D|$))/u).map(x => x.trim()).filter(Boolean);
  const out = [];
  for (const part of parts) {
    // Also split leading row-label + adjacent numeric value like `甲29%` or `阿里云盘15%` (CJK or letters followed directly by digits):
    const m = /^([\u4e00-\u9fff]{1,10})([-+]?\d.*)$/u.exec(part);
    // Split ONLY CJK row label immediately followed by a percentage or currency-unit value (never model names like Qwen2.5 or A1):
    const unitVal = Boolean(m && /^(?:\d+%|\d+\.\d+%|\d+(?:\.\d+)?(?:美元|美金|块钱|元|万|亿))/.test(m[2]));
    if (m && unitVal) {
      out.push({ kind: "value", labelIdx: null, value: m[1], pieceIdx });
      out.push({ kind: "value", labelIdx: null, value: m[2], pieceIdx });
    } else {
      out.push({ kind: "value", labelIdx: null, value: part, pieceIdx });
    }
  }
  return out;
}

function extractCardBindings(pieces, headerCells) {
  const labels = headerCells.map(h => normalizeCell(h)).filter(Boolean);
  // Build ordered slot descriptors per piece: { labelIdx | null, text, rangeStartInPiece } and track explicit labels.
  // First identify explicit label occurrences in each piece:
  const pieceItems = pieces.map((p, pi) => {
    const raw = String(p ?? "");
    // Find non-overlapping label occurrences (longest label first on overlap):
    const occ = [];
    for (let li = 0; li < labels.length; li++) {
      const lb = labels[li];
      if (!lb) continue;
      let at = raw.indexOf(lb);
      while (at >= 0) {
        // Label boundary: must not be preceded by a Latin letter/number (avoids matching inside model names),
        // and not immediately followed by another Chinese char forming a different word unless colon/digit/paren follows
        // (e.g. `增长率29%` has digit `2` after -> valid label!).
        const before = at > 0 ? raw[at - 1] : "";
        const afterChar = at + lb.length < raw.length ? raw[at + lb.length] : "";
        const badBefore = /[A-Za-z0-9]/u.test(before);
        const okAfter = !afterChar || /[：:\s\d（(，,、；;。\-+%$]/u.test(afterChar) || (li === 0 && /^[A-Za-z0-9%]/.test(afterChar));
        if (!badBefore && okAfter) occ.push({ li, label: lb, start: at, end: at + lb.length });
        at = raw.indexOf(lb, at + 1);
      }
    }
    occ.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const kept = [];
    for (const o of occ) if (!kept.some(k => o.start < k.end && k.start < o.end)) kept.push(o);
    kept.sort((a, b) => a.start - b.start);

    const slots = []; // [{ kind: "label-value"|"value", labelIdx, value, text, prefixPeriod }]
    let cursor = 0;
    for (let k = 0; k < kept.length; k++) {
      const o = kept[k];
      if (o.start > cursor) {
        const pre = raw.slice(cursor, o.start).trim();
        if (pre) slots.push(...splitUnlabelledSegment(pre, pi));
      }
      // Value after label up to next label start or clause separator (protect `1,500` comma):
      const segEnd = k + 1 < kept.length ? kept[k + 1].start : raw.length;
      let seg = raw.slice(o.end, segEnd).replace(/^[：:\s]+/u, "");
      // Cut at Chinese comma / 、 / 。 OR ASCII comma NOT part of thousand grouping:
      const cutMatch = /[，、；;。]|,(?!\d{3}(?:\D|$))/u.exec(seg);
      if (cutMatch) seg = seg.slice(0, cutMatch.index);
      seg = seg.trim();
      slots.push({ kind: "label-value", labelIdx: o.li, value: seg, pieceIdx: pi, labelOnly: !seg });
      cursor = segEnd;
    }
    if (cursor < raw.length) {
      const tail = raw.slice(cursor).replace(/[，,\s]+$/u, "").trim();
      if (tail) {
        // If tail is after last label's cut-off comma (`其余 29%`), record as leftover value so it can't be ignored:
        slots.push(...splitUnlabelledSegment(tail, pi));
      }
    }
    if (!slots.length) {
      const whole = raw.trim();
      if (whole) slots.push({ kind: PERIOD_WORDS.test(whole) ? "period-label" : "value", labelIdx: null, value: whole, pieceIdx: pi });
    }
    return { slots };
  });

  // Flatten into an entry list with explicit piece indices; resolve label-only bindings using next available value:
  const flat = [];
  for (let pi = 0; pi < pieceItems.length; pi++) for (const s of pieceItems[pi].slots) flat.push({ ...s, pieceIdx: pi });

  // Mark period labels (`上期`, `本期`) and attach to following value entries:
  let currentPeriod = null;
  const enriched = [];
  for (let i = 0; i < flat.length; i++) {
    const e = flat[i];
    if (e.kind === "period-label" || (e.kind === "value" && PERIOD_WORDS.test(e.value.replace(/\s+/gu, "")))) {
      currentPeriod = e.value.replace(/\s+/gu, "");
      continue; // period label itself is context, not a metric value
    }
    enriched.push({ ...e, period: currentPeriod });
  }

  // Resolve labelOnly (`label` piece with empty value) by pairing with the immediately next unconsumed non-label-value entry:
  const consumedIdx = new Set();
  const resolved = [];
  for (let i = 0; i < enriched.length; i++) {
    if (consumedIdx.has(i)) continue;
    const e = enriched[i];
    if (e.kind === "label-value" && e.labelOnly) {
      // Look for immediately next non-label-value entry in same or next piece, stopping at another label-value entry:
      let j = i + 1;
      while (j < enriched.length && enriched[j].kind === "label-value" && enriched[j].labelOnly) j++;
      const nxt = enriched[j];
      if (j === i + 1 && nxt && nxt.kind === "value" && nxt.labelIdx === null) {
        consumedIdx.add(j);
        // Period of value entry OR period of label entry: if value piece itself is `上期 29%`, extract `上期` prefix into period!
        const vParsed = parsePeriodPrefixedValue(nxt.value);
        resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: vParsed.value, period: vParsed.period ?? e.period ?? nxt.period });
      } else if (nxt && nxt.kind === "value" && j === i + 1) {
        consumedIdx.add(j);
        const vParsed = parsePeriodPrefixedValue(nxt.value);
        resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: vParsed.value, period: vParsed.period ?? e.period });
      } else {
        resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: "", missing: true, period: e.period });
      }
      consumedIdx.add(i);
      continue;
    }
    if (e.kind === "label-value") {
      const vParsed = parsePeriodPrefixedValue(e.value);
      resolved.push({ kind: "bound", labelIdx: e.labelIdx, value: vParsed.value, period: vParsed.period ?? e.period });
    } else {
      // Unlabelled value entry: may contain `，`-separated multiple values if already split; also check if it itself is `label:value` for a label
      // that wasn't recognized due to punctuation (already split above).
      resolved.push({ kind: "value", labelIdx: null, value: parsePeriodPrefixedValue(e.value).value, period: parsePeriodPrefixedValue(e.value).period ?? e.period });
    }
    consumedIdx.add(i);
  }

  return { resolved, headerLen: labels.length };
}

function extractPrimarySlotValue(raw) {
  const s = String(raw ?? "").trim();
  // Leading parenthesized value `（29%）` right after label -> inner value is the current metric:
  const leadParen = /^[（(]\s*([^）)]+?)\s*[）)]\s*(.*)$/u.exec(s);
  if (leadParen) {
    const inner = leadParen[1], rest = leadParen[2].trim();
    // If inner contains period marker `上期` use inner after stripping period, else inner IS value:
    if (!PERIOD_WORDS.test(inner.replace(/\s+/gu, ""))) return inner;
  }
  // Value followed by trailing parenthetical note `29%（上期 15%）` -> take text before `（`:
  const beforeParen = s.replace(/[（(][^）)]*[）)]\s*$/u, "").trim();
  return beforeParen || s;
}
function parsePeriodPrefixedValue(raw) {
  const cleaned = extractPrimarySlotValue(raw);
  const s = cleaned;
  const m = /^(上期|上一期|本期|当期|去年同期|去年)\s*(.*)$/u.exec(s);
  if (m && m[2].trim()) return { period: m[1], value: m[2].trim() };
  return { period: null, value: s };
}

/**
 * Match ONE source row (header + cells) against ONE candidate card's pieces.
 * Uses ALL explicit label bindings across the WHOLE card first (no short-circuiting at 1 piece):
 * - Every bound label pair with an explicit `labelIdx` MUST belong to a column of this source row and match its value for the CURRENT period.
 * - If a label is bound to the wrong column's value (`增长率` bound twice while `流失率` missing), `流失率` cannot claim the second `增长率` value because it is explicitly labelled!
 * - After all explicit label pairs are matched, ONLY genuinely unlabelled entries (`kind === "value"`, no `labelIdx`, no `上期` period) participate in ordered column matching.
 */
function rowMatchesCardPieces(pieces, expRow, headerCells) {
  const { resolved } = extractCardBindings(pieces, headerCells);
  if (!resolved.length) return false;
  const cells = expRow.map(c => normalizeCell(normalizeSign(c)));
  const boundExpected = new Map(); // li -> value string (first binding wins; extra bindings of same label tracked below)
  const consumedEntryIdx = new Set();
  const explicitLeftovers = [];

  for (let ei = 0; ei < resolved.length; ei++) {
    const r = resolved[ei];
    if (r.kind !== "bound") continue;
    if (r.missing) return false; // label present with no value anywhere
    if (boundExpected.has(r.labelIdx)) {
      // Duplicate explicit label entry -> cannot be silently consumed as an unlabelled value for another column!
      explicitLeftovers.push(r);
      continue;
    }
    boundExpected.set(r.labelIdx, r);
    consumedEntryIdx.add(ei);
  }

  // Match every bound labelIdx to source columns:
  for (const [li, entry] of boundExpected.entries()) {
    // Period mismatch: entry has explicit period `上期` while row column is current (no period requested) -> reject.
    if (entry.period && !/^本期|当期$/u.test(entry.period)) return false;
    if (li < 0 || li >= cells.length) return false;
    if (!fieldEquals(entry.value, cells[li])) return false;
  }
  // Extra explicit labelled values (`explicitLeftovers`) are NEVER available for unlabelled column matching:
  const usableUnlabelled = [];
  for (let ei = 0; ei < resolved.length; ei++) {
    if (consumedEntryIdx.has(ei)) continue;
    const r = resolved[ei];
    if (r.kind === "value") {
      if (r.period && !/^本期|当期$/u.test(r.period)) continue; // `上期 29%` never satisfies an unlabelled current column
      usableUnlabelled.push(r.value);
    }
  }

  // Remaining source cells (those whose header label was NOT bound explicitly):
  const remainingColIndices = [];
  for (let ci = 0; ci < cells.length; ci++) if (!boundExpected.has(ci) && cells[ci]) remainingColIndices.push(ci);

  if (explicitLeftovers.length > 0) {
    // Unconsumed extra explicit-labelled values cannot satisfy other columns' labels -> fail closed UNLESS it is an unlabelled-style
    // duplicate where remaining unlabelled entries can cover all remaining columns AND the leftover label is NOT one of this source row's labels? Strict: reject.
    return false;
  }

  if (!remainingColIndices.length) return usableUnlabelled.length === 0;

  // Consume usableUnlabelled entries in order for remainingColIndices (each entry index used once):
  if (usableUnlabelled.length < remainingColIndices.length) return false;
  // Consume each remaining column against a DISTINCT unlabelled slot: numeric columns consume numeric slots in source order
  // (so swapped unlabelled numbers fail), text/row-key columns consume exact-matching text slots (label-first or value-first both work).
  const usedSlot = new Set();
  const numCols = remainingColIndices.filter(ci => fieldDescriptor(cells[ci]).kind === "num");
  const textCols = remainingColIndices.filter(ci => fieldDescriptor(cells[ci]).kind !== "num");
  // Numeric slots in order:
  const numSlotIdxs = [];
  for (let si = 0; si < usableUnlabelled.length; si++) if (fieldDescriptor(usableUnlabelled[si]).kind === "num") numSlotIdxs.push(si);
  if (numCols.length > numSlotIdxs.length) return false;
  for (let k = 0; k < numCols.length; k++) {
    if (!fieldEquals(usableUnlabelled[numSlotIdxs[k]], cells[numCols[k]])) return false;
    usedSlot.add(numSlotIdxs[k]);
  }
  for (const ci of textCols) {
    let foundIdx = -1;
    for (let si = 0; si < usableUnlabelled.length; si++) {
      if (usedSlot.has(si)) continue;
      if (fieldEquals(usableUnlabelled[si], cells[ci])) { foundIdx = si; break; }
    }
    if (foundIdx < 0) return false;
    usedSlot.add(foundIdx);
  }
  return true;
}

function checkHeaderInCard(pieces, headerCells) {
  const text = pieces.join("").replace(/\s+/gu, "");
  return headerCells.every(h => !h || text.includes(String(h).replace(/\s+/gu, "")));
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
    const mapped = perm.map((actCol) => normalizeCell(actual.rows[i]?.[actCol] ?? ""));
    for (let c = 0; c < expectedRows[i].length; c++) {
      const isCodeCell = Boolean(tableModel.code_flags?.[i + 1]?.[c]);
      const expStr = String(tableModel.rows[i][c] ?? "");
      const actStr = String(actual.rows[i]?.[perm[c]] ?? "");
      const codeSpans = isCodeCell ? (tableModel.code_spans_by_cell?.[i + 1]?.[c] ?? []) : [];
      let expCmp, actCmp, isCodeCmp = isCodeCell;
      if (isCodeCell) {
        // Every expected code span must appear VERBATIM (with internal spaces/operators) in actStr; remaining non-code text ignores whitespace.
        expCmp = codeSpans.join("\u0000");
        actCmp = codeSpans.every(cs => actStr.includes(cs)) ? expCmp : `MISMATCH:${actStr}`;
        if (codeSpans.length === 1 && codeSpans[0] === expStr) actCmp = actStr.trim() === codeSpans[0] ? expCmp : `MISMATCH:${actStr}`;
      } else {
        expCmp = expStr.replace(/\s+/gu, "");
        actCmp = actStr.replace(/\s+/gu, "");
      }
      void isCodeCmp;
      if (expCmp !== actCmp) {
        return `${labelOf(i)} column "${displayRows[0]?.[c] ?? c}" expected "${displayRows[i + 1]?.[c] ?? ""}" but found "${actStr}"`;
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
      const proseUsed = (a, b) => (sec.proseConsumed ?? []).some(([ps, pe]) => a < pe && b > ps);

      // Native tables in this interval:
      const nativeInRange = sec.htmlTables.filter(t => t.rawIndex >= st.cursor && t.rawEnd <= interval.ub && notConsumed(t.rawIndex, t.rawEnd));
      const limitEnd = nativeInRange.length ? Math.min(nativeInRange[0].rawIndex, interval.ub) : interval.ub;
      const lowerBound = Math.max(st.cursor, interval.lb);

      // Build atomic candidate units (never merging two independent containers, never overlapping matched prose):
      const units = [];
      for (const c of sec.cardContainers) {
        if (c.isStandaloneP) {
          if (c.start >= lowerBound && c.end <= limitEnd && notConsumed(c.start, c.end) && !proseUsed(c.start, c.end)) {
            units.push({ start: c.start, end: c.end, pieces: c.pieces, isStandaloneP: true });
          }
        } else {
          // Container unit: include pieces wholly inside [lowerBound, limitEnd) that are NOT consumed prose or previously consumed tables.
          const usable = c.pieceObjs.filter(po =>
            po.start >= lowerBound && po.end <= limitEnd && !proseUsed(po.start, po.end) && notConsumed(po.start, po.end),
          );
          if (usable.length) {
            units.push({ start: usable[0].start, end: usable.at(-1).end, pieces: usable.map(p => p.text), isStandaloneP: false });
          }
        }
      }
      units.sort((a, b) => a.start - b.start);

      // Sequential row matching: each row matches ONE whole container unit OR a run of adjacent standalone <p> units.
      const rowsNorm = tableModel.rows.map(r => r.map(normalizeCell));
      const usedUnitIdx = new Set();
      const matchedSpans = [];
      for (let r = 0; r < rowsNorm.length; r++) {
        let best = null;
        // Pass 1: single unit matches full row:
        for (let i = 0; i < units.length && !best; i++) {
          if (usedUnitIdx.has(i)) continue;
          if (rowMatchesCardPieces(units[i].pieces, rowsNorm[r], tableModel.header)) {
            best = { idxs: [i], start: units[i].start, end: units[i].end };
          }
        }
        // Pass 2: run of adjacent standalone <p> units (never crossing a container boundary):
        if (!best) {
          for (let i = 0; i < units.length && !best; i++) {
            if (usedUnitIdx.has(i) || !units[i].isStandaloneP) continue;
            let acc = [];
            for (let j = i; j < units.length && j < i + 6; j++) {
              if (usedUnitIdx.has(j) || !units[j].isStandaloneP) break;
              acc = [...acc, ...units[j].pieces];
              if (rowMatchesCardPieces(acc, rowsNorm[r], tableModel.header)) {
                const idxs = [];
                for (let k = i; k <= j; k++) idxs.push(k);
                best = { idxs, start: units[i].start, end: units[j].end };
                break;
              }
            }
          }
        }
        if (!best) break;
        for (const bi of best.idxs) usedUnitIdx.add(bi);
        matchedSpans.push([best.start, best.end]);
      }

      let tableErr = null;
      if (rowsNorm.length === 0) {
        // Zero data rows: header must still match an unconsumed native table (or fail).
        if (nativeInRange.length > 0) {
          const e0 = checkHtmlTableModel(tableModel, nativeInRange[0]);
          if (e0 === null) { st.consumedRanges.push([nativeInRange[0].rawIndex, nativeInRange[0].rawEnd]); continue; }
          tableErr = e0;
        } else {
          tableErr = `table header missing in ${formatSection(entry.section_index)}`;
        }
      } else if (matchedSpans.length === rowsNorm.length) {
        for (const [rs, re] of matchedSpans) st.consumedRanges.push([rs, re]);
        continue;
      } else if (nativeInRange.length > 0) {
        // Cards in this interval did not account for the source table: check the first unconsumed native table here!
        const first = nativeInRange[0];
        tableErr = checkHtmlTableModel(tableModel, first);
        if (tableErr === null) { st.consumedRanges.push([first.rawIndex, first.rawEnd]); continue; }
      } else {
        tableErr = `table/card rows missing or misaligned in ${formatSection(entry.section_index)} (expected rows [${tableModel.display_rows.slice(1).map(r => r.join(" | ")).join(" ; ")}] within one unconsumed card/row)`;
      }
      unicodeMismatch ??= tryUnicode(tableModel.rows[0]?.join("") || tableModel.header.join(""), scopeText, { sectionIndex: entry.section_index, blockIndex: index + 1 });
      errors.push(`substantive block ${index + 1} (table) ${tableErr}`);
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
    if (scopeText.includes(needle)) {
      if (entry.code_spans?.some(cs => /\s/.test(cs)) && flattened.htmlCodeSpans?.length) {
        // Verify every source code span containing spaces appears verbatim in one of the HTML <code> elements:
        const missingCodeSpace = entry.code_spans.find(cs => /\s/.test(cs) && !flattened.htmlCodeSpans.includes(cs));
        if (missingCodeSpace) {
          errors.push(`substantive block ${index + 1}${linesInfo(entry)} inline code whitespace changed: expected "${truncateFragment(missingCodeSpace)}"`);
          continue;
        }
      }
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
