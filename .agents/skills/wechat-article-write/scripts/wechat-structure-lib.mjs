/**
 * Structural parity between article-wechat-source.md and gzh-design HTML.
 *
 * This intentionally ignores presentation. It protects only substantive H2
 * order and body image topology (count, basename order, and section index).
 */

import { extractBody } from "./frontmatter-lib.mjs";
import { collectMarkdownImages, collectSubstantiveSections } from "./markdown-structure-lib.mjs";
import { extractSubstantiveMarkdownBlockEntries, normalizeVisibleText, splitBlockFragments } from "./content-parity-lib.mjs";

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
  return normalizeVisibleText(decodeHtmlEntities(String(cellInner ?? "").replace(/<br\b[^>]*>/giu, " ").replace(/<!--[\s\S]*?-->/gu, "").replace(/<[^>]+>/gu, "")));
}

/**
 * Parse HTML <table> blocks with their section affiliation. Locating them in the section window uses
 * each table's normalized row text concatenation in document order.
 */
function extractHtmlBlockSegments(html) {
  const segments = [];
  const re = /<(p|div|li|td|th|section)\b[^>]*>([\s\S]*?)<\/\1>/giu;
  for (const m of String(html ?? "").matchAll(re)) {
    if (m[1].toLowerCase() === "section") continue; // avoid huge nested wrappers; inner blocks cover text
    const t = normalizeVisibleText(decodeHtmlEntities(m[2].replace(/<br\b[^>]*>/giu, " ").replace(/<!--[\s\S]*?-->/gu, "").replace(/<[^>]+>/gu, "")));
    if (t) segments.push(t);
  }
  return segments;
}

function extractHtmlTablesForScope(html, scopeWindow, flattenedNormalized) {
  const source = String(html ?? "");
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/giu;
  const all = [];
  for (const m of source.matchAll(tableRe)) {
    const inner = m[1];
    const hasThead = /<thead\b/iu.test(inner);
    const rows = [];
        const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/giu;
    for (const tr of inner.matchAll(trRe)) {
      const cells = [];
      for (const c of tr[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/giu)) cells.push(cellHtmlText(c[2]));
      if (cells.length) rows.push(cells);
    }
    if (!rows.length) continue;
    // Determine whether the first row is header (inside thead or uses th).
    const firstTrMatch = /<tr\b[^>]*>([\s\S]*?)<\/tr>/iu.exec(inner)?.[1] ?? "";
    const hasHeader = hasThead || /<th\b/iu.test(firstTrMatch);
    const header = hasHeader ? rows[0] : [];
    const bodyRows = hasHeader ? rows.slice(1) : rows;
    all.push({ rawIndex: m.index, rawEnd: m.index + m[0].length, hasHeader, header, rows: bodyRows, allRows: rows });
  }
  // Assign normalized position by walking tables in order and searching their flattened text.
  let cursor = 0;
  const positioned = all.map((t) => {
    const tokens = t.allRows.flat().filter(Boolean);
    const anchor = tokens.slice(0, Math.min(4, tokens.length)).join("");
    let pos = anchor ? flattenedNormalized.indexOf(anchor, cursor) : -1;
    if (pos < 0 && anchor) pos = flattenedNormalized.indexOf(tokens[0] ?? "", cursor);
    if (pos >= 0) cursor = pos + Math.max(1, anchor.length);
    return { ...t, normPos: pos >= 0 ? pos : -1 };
  });
  if (!scopeWindow) return positioned;
  return positioned.filter((t) => t.normPos >= scopeWindow.start && t.normPos < scopeWindow.end);
}

/** Check relational row/column consistency between a Markdown table and HTML table(s) or card rows. */
function orderedSubsequenceWithinLimit(segment, cells, maxGap = 200) {
  let pos = 0;
  for (const cell of cells) {
    const at = segment.indexOf(cell, pos);
    if (at < 0 || at - pos > maxGap) return false;
    pos = at + cell.length;
  }
  return true;
}
function rowSequencePresent(expRow, blockSegments, scopeText) {
  const nonEmpty = expRow.filter(Boolean);
  if (blockSegments.some((seg) => orderedSubsequenceWithinLimit(seg, nonEmpty))) return true;
  // Fallback: the row's first cell and last cell within a bounded window, with non-empty cells ordered.
  let anchor = scopeText.indexOf(nonEmpty[0]);
  while (anchor >= 0) {
    const win = scopeText.slice(anchor, anchor + 360);
    if (orderedSubsequenceWithinLimit(win, nonEmpty, 240)) return true;
    anchor = scopeText.indexOf(nonEmpty[0], anchor + Math.max(1, nonEmpty[0].length));
  }
  return false;
}

function tableRelationError(entry, tableModel, htmlTablesInScope, scopeText, blockSegments = []) {
  const expectedHeader = tableModel.header.map(normalizeCell);
  const expectedRows = tableModel.rows.map((r) => r.map(normalizeCell));
  const displayRows = tableModel.display_rows;
  const headerLabels = displayRows[0].map(normalizeCell);
  const mismatches = [];
  const labelOf = (i) => `row ${i + 1} (${displayRows[i + 1]?.[0]?.replace(/\s+/gu, " ").slice(0, 24) || "unnamed"})`;

  if (htmlTablesInScope.length) {
    // Match the HTML table whose header best matches the expected header; otherwise use the closest in-scope table.
    const best = [...htmlTablesInScope].sort((a, b) => scoreHeaderMatch(b.header.map(normalizeCell), expectedHeader) - scoreHeaderMatch(a.header.map(normalizeCell), expectedHeader))[0];
    const actualHeader = best.header.map(normalizeCell);
    if (expectedHeader.length && best.hasHeader && JSON.stringify(actualHeader) !== JSON.stringify(expectedHeader)) {
      // Reordering columns is acceptable ONLY if all cell mappings move consistently with the header.
      const perm = expectedHeader.map((h) => actualHeader.indexOf(h));
      if (expectedHeader.every(h => actualHeader.includes(h)) && new Set(perm).size === expectedHeader.length) {
        for (let i = 0; i < expectedRows.length; i++) {
          const mapped = perm.map((col) => (best.rows[i] ?? [])[col] ?? "");
          if (JSON.stringify(mapped) !== JSON.stringify(expectedRows[i] ?? [])) {
            mismatches.push(`${labelOf(i)} cells do not align with reordered header (expected [${expectedRows[i].join(", ")}], got [${mapped.join(", ")}])`);
          }
        }
        return mismatches.length ? mismatches[0] : null;
      }
      return `table header relationship mismatch: expected [${displayRows[0].join(" | ")}], found [${best.header.join(" | ")}]`;
    }
    if (best.rows.length < expectedRows.length) {
      return `table rows missing: expected ${expectedRows.length} data rows, found ${best.rows.length}`;
    }
    for (let i = 0; i < expectedRows.length; i++) {
      const expRow = expectedRows[i] ?? [];
      const actRow = (best.rows[i] ?? []).map(normalizeCell);
      // Compare cell-by-cell (padded to max width) so swapped values in the same column are caught.
      const width = Math.max(expRow.length, actRow.length);
      for (let c = 0; c < width; c++) {
        const e = expRow[c] ?? "", a = actRow[c] ?? "";
        if (e !== a) {
          mismatches.push(`${labelOf(i)} column "${displayRows[0]?.[c] ?? c}" expected "${displayRows[i + 1]?.[c] ?? ""}" but found "${(best.rows[i] ?? [])[c] ?? "(missing)"}"`);
          break;
        }
      }
      if (mismatches.length) break;
    }
    return mismatches[0] ?? null;
  }

  // No native <table>: allow card / prose-per-row conversion ONLY when each row's cells appear IN ORDER
  // (and non-swapped) inside a bounded local text span (a single HTML block or a short window containing
  // at least one cell and the row label). A section-wide bag of values or swapped rows cannot satisfy this.
  for (let i = 0; i < expectedRows.length; i++) {
    const expRow = expectedRows[i] ?? [];
    const nonEmpty = expRow.filter(Boolean);
    if (!nonEmpty.length) continue;
    if (!rowSequencePresent(expRow, blockSegments, scopeText)) {
      mismatches.push(`${labelOf(i)} row correspondence missing or values mixed/swapped across rows (expected [${displayRows[i + 1].join(" | ")}] to appear in order within one row/card/paragraph)`);
      break;
    }
  }
  return mismatches[0] ?? null;
}

function normalizeCell(value) {
  return normalizeVisibleText(String(value ?? "").replace(LINK_WRAPPER_RE, "$1"));
}
function scoreHeaderMatch(actual, expected) {
  if (!expected.length) return 1;
  return expected.filter((h) => actual.includes(h)).length / expected.length;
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
  let codeIndex = 0;
  for (const [index, entry] of sourceEntries.entries()) {
    // Code fences are literal syntax, not prose. In particular, applying the
    // prose HTML-tag cleanup here would erase C++ generics such as `<int>`.
    const isCode = entry.kind === "code";
    if (isCode) {
      const actual = htmlCodeBlocks[codeIndex++];
      if (actual && actual.text === entry.text &&
          (actual.section_index === null || actual.section_index === entry.section_index)) continue;
      if (actual && !unicodeMismatch) unicodeMismatch = firstUnicodeMismatch(entry.text, actual.text, { sectionIndex: entry.section_index, blockIndex: index + 1 });
      errors.push(`substantive block ${index + 1} (code) missing or reordered in ${formatSection(entry.section_index)}`);
      continue;
    }
    // entry.text is already whitespace-stripped by normalizeVisibleText at extraction
    // time. Re-normalizing it here would run the prose HTML-tag cleanup a second time
    // with no inline-code protection left, erasing literal angle-bracket code spans
    // such as `<lov-write>` from the needle while the HTML track preserves them.
    const needle = entry.text;
    if (!needle) continue;
    const scope = windows?.[entry.section_index];
    const scopeText = scope ? flattened.normalized.slice(scope.start, scope.end) : flattened.normalized;
    const tableModel = extractMarkdownTableModel(entry);
    if (tableModel) {
      const htmlTables = scope
        ? extractHtmlTablesForScope(html, scope, flattened.normalized)
        : [];
      // Remove table regions from scope text so card-fallback doesn't accidentally match header/other tables.
      const tableErr = tableRelationError(entry, tableModel, htmlTables, scopeText, extractHtmlBlockSegments(html));
      if (!tableErr) continue;
      unicodeMismatch ??= tryUnicode(tableModel.rows[0]?.join("") || tableModel.header.join(""), scopeText, { sectionIndex: entry.section_index, blockIndex: index + 1 });
      errors.push(`substantive block ${index + 1} (table) ${tableErr}`);
      continue;
    }
    if (scopeText.includes(needle)) continue;
    // Bottom citations legitimately relocate a URL to the document tail, so URLs are
    // document-scoped; prose stays confined to the section it was written in.
    const urls = needle.match(URL_RE) ?? [];
    const prose = needle.replace(LINK_WRAPPER_RE, "").replace(URL_RE, "");
    const missing = [
      ...splitBlockFragments(prose).filter((fragment) => !scopeText.includes(fragment)),
      ...urls.filter((url) => !flattened.normalized.includes(url)),
    ];
    if (missing.length === 0) continue;
    unicodeMismatch ??= tryUnicode(needle, scopeText, { sectionIndex: entry.section_index, blockIndex: index + 1 });
    const label = `substantive block ${index + 1}${linesInfo(entry)}`;
    // Separate "lost" from "moved into another section" so the failure is actionable.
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
