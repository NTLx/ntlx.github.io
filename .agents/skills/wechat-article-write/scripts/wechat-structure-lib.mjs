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

function cellHtmlText(cellInner) {
  // Strip REAL markup tags first, then decode entities while shielding literal '<', '>', '&' so code like &lt;lov-write&gt; survives.
  const stripped = String(cellInner ?? "").replace(/<!--[\s\S]*?-->/gu, "").replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ");
  const decoded = decodeHtmlEntities(stripped)
    .replace(/</gu, "\u0002").replace(/>/gu, "\u0003").replace(/&/gu, "\u0004");
  const norm = normalizePlainCellText(decoded).replace(LINK_WRAPPER_RE, "$1");
  return norm.replace(/\u0002/gu, "<").replace(/\u0003/gu, ">").replace(/\u0004/gu, "&");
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
      const t = normalizeVisibleText(decodeHtmlEntities(c[2].replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ")));
      if (t) pieces.push(t);
    }
    if (!pieces.length) {
      const t = normalizeVisibleText(decodeHtmlEntities(m[2].replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ")));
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
    const t = normalizeVisibleText(decodeHtmlEntities(m[2].replace(/<br\b[^>]*>/giu, " ").replace(/<[^>]+>/gu, " ")));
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
function valueTokens(text) {
  const norm = normalizeSign(text).replace(/\s+/gu, "").replace(/\d{1,3}(?:,\d{3})+/gu, (n) => n.replace(/,/gu, ""));
  const re = new RegExp("[-+]?\\d+(?:\\.\\d+)?(?:" + CELL_UNIT_RE + ")?", "g");
  return [...norm.matchAll(re)].map(m => normalizeCell(normalizeSign(m[0])));
}

function pieceHasExactValue(pieceText, value) {
  const p = normalizeCell(normalizeSign(pieceText));
  const v = normalizeCell(normalizeSign(value));
  if (!v) return true;
  if (p === v) return true;
  // For numeric/dimensioned values, match via value tokens with unit awareness: v is 29% vs piece `10k MRR`?
  // Tokenizer keeps `10k MRR` -> `10kMRR`, `10 万美元` -> `10万美元`, `10GB` -> `10GB`, `50ms` -> `50ms`, `-29%` -> `-29%`.
  if (/^[\d\-+]/u.test(v)) {
    return valueTokens(p).some(tok => tok === v);
  }
  return p.includes(v);
}

/**
 * Match one source row to ONE card's ordered pieces.
 * Rules (per reviewer convergence):
 * 1. Every explicit column label present in pieces binds to its IMMEDIATELY ADJACENT following value
 *    (within the same piece before the next label, OR the next piece if it starts with that value without a
 *    conflicting number first). Never skip past a conflicting value to find a later matching one.
 * 2. A label's bound value position is consumed and cannot serve any other column.
 * 3. Remaining unbound non-empty values must match remaining unconsumed pieces: when a card has NO labels at all
 *    and >=2 numeric values, they must appear in the SAME ORDER as the source columns (value-first single-metric
 *    cards like `<section><p>29%</p><p>甲</p></section>` have only ONE numeric value and pass regardless of position).
 */
function rowMatchesCardPieces(pieces, expRow, headerCells) {
  const cells = expRow.map(c => normalizeCell(normalizeSign(c)));
  const labels = headerCells.map(h => normalizeCell(h));
  const consumedPieces = new Array(pieces.length).fill(false);
  const boundCols = new Set();
  const usedValueOccurrences = []; // list of [pieceIndex, tokenIndex] consumed so values cannot be double-allocated

  // Token positions within pieces for exact numeric consumption:
  const tokensByPiece = pieces.map(p => valueTokens(p));
  const consumedTokens = new Set(); // "pieceIdx:tokenIdx"
  const consumeTokenAt = (pi, tokVal) => {
    const arr = tokensByPiece[pi] ?? [];
    for (let ti = 0; ti < arr.length; ti++) {
      const key = `${pi}:${ti}`;
      if (!consumedTokens.has(key) && arr[ti] === tokVal) { consumedTokens.add(key); return true; }
    }
    return false;
  };

  // Helper: find label occurrence and bind ONLY the immediately adjacent value.
  for (let li = 0; li < labels.length; li++) {
    const label = labels[li];
    if (!label) continue;
    const expectedVal = cells[li];
    for (let pi = 0; pi < pieces.length; pi++) {
      const at = pieces[pi].indexOf(label);
      if (at < 0) continue;
      // Immediate text right after the label in the same piece (before any other label or sentence end).
      let immediate = pieces[pi].slice(at + label.length);
      // Cut at first punctuation that separates items (，,、；;。) OR next known label, UNLESS value hasn't started yet (skip leading :： whitespace).
      immediate = immediate.replace(/^[：:,\s]+/u, "");
      const nextLabelIdx = labels.reduce((min, o) => {
        if (!o || o === label) return min;
        const oi = immediate.indexOf(o);
        return oi >= 0 ? Math.min(min, oi) : min;
      }, immediate.length);
      immediate = immediate.slice(0, nextLabelIdx).split(/[，,、；;。]/u)[0].trim();
      let foundHere = false;
      if (immediate && pieceHasExactValue(immediate, expectedVal)) {
        // Consume numeric token from this piece (for numeric values):
        if (!expectedVal || !/^[\d\-+]/u.test(expectedVal) || consumeTokenAt(pi, normalizeCell(normalizeSign(expectedVal)))) {
          foundHere = true;
        }
      }
      // If value is in its own dedicated following piece (`<p>增长率</p><p>15%</p>`), check ONLY the immediately next unconsumed piece:
      if (!foundHere && (!immediate || !/^[\d\-+]/u.test(expectedVal ?? "")) && pi + 1 < pieces.length) {
        const nextP = pieces[pi + 1];
        const hasOtherLabel = labels.some(o => o && o !== label && nextP.includes(o));
        if (!hasOtherLabel && pieceHasExactValue(nextP, expectedVal)) {
          const tok = normalizeCell(normalizeSign(expectedVal));
          if (!expectedVal || !/^[\d\-+]/u.test(expectedVal) || consumeTokenAt(pi + 1, tok)) {
            consumedPieces[pi + 1] = true;
            foundHere = true;
          }
        }
      }
      if (foundHere) { boundCols.add(li); break; }
      else {
        // Label IS present but its adjacent value conflicts -> DO NOT continue searching later pieces to rescue it.
        // However another piece could be a separate row's label — check only within this card: conflict means this card fails this row.
        return false;
      }
    }
  }

  // Every explicitly present label must be bound:
  for (let li = 0; li < labels.length; li++) {
    if (labels[li] && !boundCols.has(li) && pieces.some(p => p.includes(labels[li]))) return false;
  }

  // Remaining unbound columns: if >=2 numeric values remain unbound (multi-value unlabelled card), they must match
  // the remaining unconsumed tokens IN SOURCE ORDER. Single-value cards can be value-first or label-first.
  const unboundNumericCols = [];
  for (let ci = 0; ci < cells.length; ci++) {
    if (boundCols.has(ci)) continue;
    const v = cells[ci];
    if (v && /^[\d\-+]/u.test(v)) unboundNumericCols.push(v);
  }
  if (unboundNumericCols.length) {
    if (unboundNumericCols.length >= 2) {
      // Collect remaining unconsumed tokens in piece order and require exact sequence equality with expected order.
      const remaining = [];
      for (let pi = 0; pi < tokensByPiece.length; pi++) {
        for (let ti = 0; ti < tokensByPiece[pi].length; ti++) {
          if (!consumedTokens.has(`${pi}:${ti}`)) remaining.push(tokensByPiece[pi][ti]);
        }
      }
      for (const ev of unboundNumericCols) {
        const idx = remaining.indexOf(ev);
        if (idx < 0) return false;
        remaining.splice(idx, 1);
      }
      // Also enforce order: positions of expected values in the remaining list must be strictly increasing.
      const orderPos = [];
      const tmp = [...remaining]; // recompute on fresh copy for index checks
      const flat = [];
      for (let pi = 0; pi < tokensByPiece.length; pi++) {
        for (let ti = 0; ti < tokensByPiece[pi].length; ti++) if (!consumedTokens.has(`${pi}:${ti}`)) flat.push(tokensByPiece[pi][ti]);
      }
      let searchFrom = 0;
      for (const ev of unboundNumericCols) {
        const p = flat.indexOf(ev, searchFrom);
        if (p < 0) return false;
        searchFrom = p + 1;
      }
    } else {
      const ev = unboundNumericCols[0];
      let foundOne = false;
      for (let pi = 0; pi < tokensByPiece.length && !foundOne; pi++) {
        if (consumeTokenAt(pi, ev)) foundOne = true;
      }
      if (!foundOne) return false;
    }
  }

  // Non-numeric row label cells (e.g. `甲`, `A`, `AB`) must match an ENTIRE piece or identifier-bounded run in prose —
  // never substring `A` inside `AB`!
  for (let ci = 0; ci < cells.length; ci++) {
    if (boundCols.has(ci)) continue;
    const labelVal = cells[ci];
    if (!labelVal || /^[\d\-+]/u.test(labelVal)) continue;
    const exactInPiece = pieces.some((p, pi) => p === labelVal || p === `产品：${labelVal}` || p === `名称：${labelVal}`);
    const boundedProse = !exactInPiece && pieces.some(p => labelValInProse(p, labelVal, labels));
    if (!exactInPiece && !boundedProse) return false;
  }
  return true;
}

function labelValInProse(piece, labelVal, knownLabels) {
  const isAsciiLabel = /^[A-Za-z0-9_-]+$/u.test(labelVal);
  let at = piece.indexOf(labelVal);
  while (at >= 0) {
    const before = at > 0 ? piece[at - 1] : "";
    const after = at + labelVal.length < piece.length ? piece[at + labelVal.length] : "";
    // `A` inside `AB` has Latin letter after it -> reject. `甲29%` has digit after CJK label -> valid label+value adjacency.
    const badBefore = isAsciiLabel ? /[A-Za-z]/u.test(before) : false;
    const badAfter = /[A-Za-z]/u.test(after);
    // Avoid `B` matching the trailing letter of an English word like `Product B`: also reject ASCII-alphanumeric before for ASCII labels when no separator.
    const badBeforeWord = /^[A-Za-z]$/u.test(labelVal) && /[A-Za-z0-9]/u.test(before) && !/^[\d\u4e00-\u9fff]+$/u.test(labelVal);
    // Simplify: for ASCII label, before cannot be ASCII letter or digit; after cannot be ASCII letter.
    const ok = isAsciiLabel ? (!/[A-Za-z0-9]/u.test(before) && !/[A-Za-z]/u.test(after)) : (!/[A-Za-z]/u.test(after));
    void badBefore; void badAfter; void badBeforeWord;
    if (ok) return true;
    at = piece.indexOf(labelVal, at + 1);
  }
  return false;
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
    // Build plain text + raw-index map of rawSlice once:
    const chars = [], map = [];
    let last = 0;
    for (const m of rawSlice.matchAll(/<[^>]+>/gu)) {
      for (let i = last; i < m.index; i++) { chars.push(rawSlice[i]); map.push(i); }
      last = m.index + m[0].length;
    }
    for (let i = last; i < rawSlice.length; i++) { chars.push(rawSlice[i]); map.push(i); }
    const plainChars = [], plainMap = [];
    for (let i = 0; i < chars.length; i++) if (!/\s/u.test(chars[i])) { plainChars.push(chars[i]); plainMap.push(map[i]); }
    const plainText = plainChars.join("");

    const srcList = sourceBlocksBySection[sIdx] ?? [];
    let searchFromChar = 0;
    const anchored = srcList.map((e) => {
      if (e.kind === "table") return { kind: "table", entry: e };
      if (e.kind === "code") return { kind: "code", entry: e };
      const frag = normalizeVisibleText(String(e.display_text || e.text).slice(0, 24)).slice(0, 24);
      const pos = frag ? plainText.indexOf(frag, searchFromChar) : -1;
      if (pos >= 0) {
        const startRaw = plainMap[pos];
        const endRaw = plainMap[Math.min(plainMap.length - 1, pos + frag.length - 1)] + 1;
        searchFromChar = Math.min(plainMap.length, pos + frag.length);
        return { kind: "anchor", startRaw, endRaw };
      }
      return { kind: "unlocated-anchor", entry: e };
    });
    sectionData[sIdx] = {
      rawSlice, htmlTables, anchored,
      cardContainers: extractHtmlCardContainers(rawSlice, htmlTables),
    };
  }

  let codeIndex = 0;
  // Assign each source table entry a stable [lb, ub) interval bounded by its neighboring non-table source anchors.
  const tableIntervalByEntry = new WeakMap();
  for (const [sIdx, sec] of Object.entries(sectionData)) {
    const list = sec.anchored;
    for (let i = 0; i < list.length; i++) {
      if (list[i].kind !== "table") continue;
      let lb = 0;
      for (let j = i - 1; j >= 0; j--) {
        if (list[j].endRaw !== undefined) { lb = list[j].endRaw; break; }
      }
      let ub = sec.rawSlice.length;
      for (let j = i + 1; j < list.length; j++) {
        if (list[j].startRaw !== undefined) { ub = list[j].startRaw; break; }
      }
      tableIntervalByEntry.set(list[i].entry, { lb, ub });
    }
  }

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
