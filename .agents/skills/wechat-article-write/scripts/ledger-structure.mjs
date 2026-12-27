#!/usr/bin/env bun
/**
 * ledger-structure.mjs — 事实账本结构、位置与说话人字段，不裁决事实含义
 *
 * 理解 Gate（validate-understanding.mjs）、草稿交接（advance.mjs）、写作只读诊断
 * （validate-claims.mjs）和原子冻结（step3-polish.mjs）全部复用这里的同一套解析器，
 * 保证「定位哪个账本节」「哪些行是事实」「错误行号在哪」完全一致。
 *
 * 本模块只做确定性文本处理：不读 state、不写文件、不产生 artifact。
 */

/** 兼容导出：既有代码用于匹配标题文本的宽松正则；正式定位使用 findLedgerSections。 */
export const LEDGER_HEADINGS = /账本|允许援引|可援引|援引清单|ledger/i;

const EXACT_LEDGER_TITLE = "允许援引的事实";
// 有边界的既有别名（去掉可选节序号后整标题匹配，避免「信任账本」等叙述标题混入）。
const BOUNDED_LEDGER_ALIAS_RE = /^(?:(?:事实)?账本|(?:允许|可)援引(?:的事实)?(?:清单)?|援引清单|事实清单|fact\s+ledger|ledger)$/iu;
const EXACT_LEDGER_ALIAS_SET = new Set([EXACT_LEDGER_TITLE]);
function isExplicitNoAssertion(text) {
  const t = String(text ?? "").trim();
  if (!t || /[?？]/u.test(t)) return false;
  if (/^["'“‘「『>]/u.test(t) || /^[-*]/u.test(t)) return false;
  // Strictly separate conclusion statement from explicit reason clause.
  const colonSplit = /^(.*?)[，,；;]?\s*(?:判断依据|理由|依据)\s*[:：]([\s\S]*)$/u.exec(t);
  const refSplit = !colonSplit ? /^(.*?)[，,；;]\s*(?:判断依据|理由|依据)\s*(?:见|详见)([\s\S]+)$/u.exec(t) : null;
  let statement = t, reason = null;
  if (colonSplit) { statement = colonSplit[1]; reason = colonSplit[2]; }
  else if (refSplit) { statement = refSplit[1]; reason = "见" + refSplit[2]; }
  statement = statement.trim().replace(/[。.]+$/u, "").trim();
  // Conclusion statement must be affirmative and not question/pending/negated.
  if (/待确认|是否|不确定|尚未确认|并非无|不是无|不无可证伪|待定/u.test(statement)) return false;
  const positiveConclusion = /^(?:(?:本项目|本文|本篇|该教程|此教程|本教程|全文|这篇教程)\s*)?(?:(?:不产生|不包含|不涉及|不含)[^\n。]{0,12}可证伪(?:断言|主张)|无(?:额外)?可证伪(?:断言|主张))$/u.test(statement);
  if (!positiveConclusion) return false;
  // If a reason clause was explicitly introduced, its payload must contain substantive content (not just ":" or punctuation,
  // and not a placeholder like 待确认 / 待定 / 稍后再补).
  if (colonSplit) {
    const rawReason = String(reason ?? "");
    // Comparison-only compact form strips ALL internal whitespace and Unicode punctuation/symbols
    // (so `T.B.D.`, `T.O.D.O.`, `待 定` cannot evade pure-placeholder detection). Original reason is
    // left intact for diagnostics and substantive-explanation acceptance.
    const compactAll = rawReason.replace(/[\s\p{P}\p{S}]+/gu, "");
    if (compactAll.length < 2 || !/[\u4e00-\u9fffA-Za-z0-9]/u.test(compactAll)) return false;
    const clauses = rawReason.split(/[，,、；;。！!？?…]+/u).map(c => c.replace(/[\s\p{P}\p{S}]+/gu, "")).filter(Boolean);
    if (!clauses.length) return false;
    const isPlaceholderClause = (c) => /^(?:待确认(?:后补充)?|待定(?:后补充)?|待补充|待补|稍后(?:补充|再补)?|稍候|TODO|TBD)$/iu.test(c);
    if (clauses.every(isPlaceholderClause)) return false;
  } else if (refSplit) {
    const cleanRef = String(refSplit[2] ?? "").replace(/[\s:：,，、。.；;]/gu, "");
    if (cleanRef.length < 1) return false;
  }
  return true;
}

function stripOptionalNumbering(title) {
  return title.trim().replace(/^(?:#{1,6}\s*)?(?:\d{1,2}[.、）)]?\s*)/u, "").trim();
}

/** 行扫描预处理：屏蔽围栏代码和 HTML 注释（保留换行与行号位置），返回逐行可解析掩码。 */
function maskFencesAndComments(text) {
  const lines = String(text ?? "").split(/\r?\n/u);
  let fence = null; // { marker, len }
  let inComment = false;
  return lines.map((line) => {
    if (inComment) {
      const close = line.indexOf("-->");
      if (close >= 0) { inComment = false; return line.slice(close + 3).replace(/./gu, " "); }
      return line.replace(/[^\r]/gu, " ");
    }
    const trimmed = line.trimStart();
    if (fence) {
      const m = /^(`{3,}|~{3,})\s*$/.exec(trimmed);
      if (m && m[1][0] === fence.ch && m[1].length >= fence.len) fence = null;
      return line.replace(/[^\r]/gu, " ");
    }
    const openFence = /^(`{3,}|~{3,})/.exec(trimmed);
    if (openFence) { fence = { ch: openFence[1][0], len: openFence[1].length }; return line.replace(/[^\r]/gu, " "); }
    const openComment = line.indexOf("<!--");
    if (openComment >= 0) {
      const closeComment = line.indexOf("-->", openComment + 4);
      if (closeComment >= 0) return line.slice(0, openComment) + line.slice(openComment, closeComment + 3).replace(/[^\r]/gu, " ") + line.slice(closeComment + 3);
      inComment = true;
      return line.slice(0, openComment) + line.slice(openComment).replace(/[^\r]/gu, " ");
    }
    return line;
  });
}

function parseHeadingLine(line) {
  const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/u.exec(line);
  if (!m) return null;
  return { depth: m[1].length, heading: m[2].trim(), level: m[1].length };
}

/** 按 ATX 标题切分（排除 H1 以外的围栏/注释干扰），返回 { heading, body, depth, line } 列表。 */
export function contentSections(text) {
  const masked = maskFencesAndComments(text);
  const rawLines = String(text ?? "").split(/\r?\n/u);
  const sections = [];
  let section = null;
  for (let i = 0; i < masked.length; i += 1) {
    const heading = parseHeadingLine(masked[i]);
    if (heading) {
      section = { heading: heading.heading, body: "", depth: heading.depth, line: i + 1 };
      sections.push(section);
    } else if (section) {
      section.body += rawLines[i] + "\n";
    }
  }
  return sections;
}

function ledgerTitleTier(heading) {
  const clean = stripOptionalNumbering(heading);
  if (EXACT_LEDGER_ALIAS_SET.has(clean)) return 2;
  if (BOUNDED_LEDGER_ALIAS_RE.test(clean)) return 1;
  return 0;
}

/**
 * 定位正式账本节：排除 H1、围栏与注释；优先精确「允许援引的事实」（含可选节序号），
 * 其次有边界别名。只在选中的最高优先级层内判断冲突——若有 >=2 个同级候选则返回冲突，
 * 绝不静默取第一节。节体范围延续到下一个同级或更高级标题（H3 子节包含在内）。
 */
export function findLedgerSections(briefText) {
  const masked = maskFencesAndComments(briefText);
  const rawLines = String(briefText ?? "").split(/\r?\n/u);
  const headings = [];
  for (let i = 0; i < masked.length; i += 1) {
    const h = parseHeadingLine(masked[i]);
    if (h) headings.push({ ...h, index: i, line: i + 1 });
  }
  const candidates = headings
    .filter((h) => h.depth >= 2 && ledgerTitleTier(h.heading) > 0)
    .map((h) => ({ ...h, tier: ledgerTitleTier(h.heading) }));
  if (!candidates.length) return { sections: [], maxTier: 0, ambiguous: false };
  const maxTier = Math.max(...candidates.map((c) => c.tier));
  const top = candidates.filter((c) => c.tier === maxTier);
  const sections = top.map((c) => {
    const nextBoundary = headings.find((h) => h.index > c.index && h.depth <= c.depth);
    const endIndex = nextBoundary ? nextBoundary.index : rawLines.length;
    const bodyLines = rawLines.slice(c.index + 1, endIndex);
    return {
      heading: c.heading,
      depth: c.depth,
      line: c.line,
      endLine: endIndex,
      bodyStartLine: c.index + 2,
      body: bodyLines.map((l, offset) => ({ text: l, line: c.index + 2 + offset })),
    };
  });
  return { sections, maxTier, ambiguous: sections.length > 1 };
}

export function ledgerSection(briefText) {
  const found = findLedgerSections(briefText);
  if (!found.sections.length || found.ambiguous) return null;
  const s = found.sections[0];
  return { heading: s.heading, body: s.body.map((b) => b.text).join("\n"), depth: s.depth, line: s.line };
}

/**
 * 解析账本行。每行三选一：来源片段 / derived / rhetoric，claim 侧与来源侧以 ← 分隔。
 * 支持：
 * - 列表符行 `- ...`（结构错误一律报 MISSING_SOURCE 等明确 code）；
 * - 节内无列表符的完整箭头行 `<说法> ← <来源>` 或嵌套 H3 下的完整箭头行（既有简写兼容）；
 * - 绝对 1-based 文件行号；坏行带 code / fix。
 * 普通叙述说明、围栏示例和注释不会被登记为事实行；显式无断言理由写入 no_assertion。
 */
export function extractLedgerRows(briefText) {
  const found = findLedgerSections(briefText);
  if (!found.sections.length) return { found: false, rows: [], malformed: [], errors: [], no_assertion: null };
  if (found.ambiguous) {
    const lines = found.sections.map((s) => s.line);
    return {
      found: false,
      conflict: true,
      rows: [],
      malformed: [],
      no_assertion: null,
      errors: found.sections.slice(1).map((s) => ({
        line: s.line,
        code: "AMBIGUOUS_LEDGER_SECTION",
        raw: s.heading,
        fix: `发现多个同优先级正式账本标题（文件行号 ${lines.join(", ")}）；请合并为一个「## 允许援引的事实」或消除同名歧义后重试。`,
      })),
    };
  }
  const section = found.sections[0];
  const maskedLines = maskFencesAndComments(section.body.map((b) => b.text).join("\n"));
  const rows = [];
  const malformed = [];
  const errors = [];
  const facts = new Map();
  const rowLineByRaw = new Map();
  let noAssertion = null;
  const bad = (raw, line, code, fix) => {
    malformed.push(raw);
    errors.push({ line, code, raw, fix });
  };
  for (let index = 0; index < section.body.length; index += 1) {
    const rawLine = section.body[index].text;
    const lineNo = section.body[index].line;
    const visible = maskedLines[index] ?? "";
    if (!visible.trim()) continue;
    if (parseHeadingLine(visible)) continue; // H3+ subheading inside the ledger section
    if (!noAssertion && isExplicitNoAssertion(rawLine)) noAssertion = { reason: rawLine.trim(), line: lineNo };
    const item = /^\s*[-*+]\s+(.*\S)\s*$/u.exec(visible);
    const plainArrow = !item && /←|<-/u.test(visible) ? /^\s*(.*\S)\s*$/u.exec(visible) : null;
    const bracketRow = !item && !plainArrow && /^\s*\[F[^\]]*\]/u.test(visible) ? /^\s*(.*\S)\s*$/u.exec(visible) : null;
    const selected = item ?? plainArrow ?? bracketRow;
    if (!selected) continue; // ordinary narrative note in ledger section, not a fact row
    const raw = selected[1];
    const arrow = /←|<-/u.exec(raw);
    if (!arrow || !raw.slice(0, arrow.index).trim() || !raw.slice(arrow.index + arrow[0].length).trim() || /^(?:derived|rhetoric)\s*:?\s*$/iu.test(raw.slice(arrow.index + arrow[0].length).trim())) {
      bad(raw, lineNo, "MISSING_SOURCE", "每一行必须是 `<说法> ← <来源原文片段>（<来源>）` / `← derived: 推导式` / `← rhetoric: 标记`；缺来源或来源为空都会被拒绝。");
      continue;
    }
    const left = raw.slice(0, arrow.index).trim();
    const source = raw.slice(arrow.index + arrow[0].length).trim();
    const idShaped = /^\[F[^\]]*\]/u.exec(left);
    const identified = /^\[(F[0-9]+)\]\s+(.+)$/u.exec(left);
    const alias = /^fact:(F[0-9]+)$/u.exec(source);
    if (idShaped && !identified) {
      bad(raw, lineNo, "INVALID_ID", "事实 ID 必须是大写 F 加数字（如 [F31]），不能带后缀或小写；例如 `[F31b]`、`[f31]` 应写为 `[F31]`。");
      continue;
    }
    if (left.startsWith("[f") || /^\[[A-Za-z]+\]/.test(left) && !identified) {
      bad(raw, lineNo, "INVALID_ID", "事实 ID 必须是大写 F 加数字（如 [F31]）；小写 f 或其它前缀不被识别。");
      continue;
    }
    if (source.startsWith("fact:") && !alias) {
      bad(raw, lineNo, "INVALID_ALIAS", "`fact:` 别名必须精确指向 `fact:F<数字>`（如 fact:F31）；未知 ID 或带后缀的引用都会被拒绝。");
      continue;
    }
    if (identified && alias) {
      bad(raw, lineNo, "SELF_ALIAS", "直接证据行 `[F..]` 不能再作为 `fact:` 别名；别名行不能同时带 `[F..]` ID。");
      continue;
    }
    if (identified && /^rhetoric\b/iu.test(source)) {
      bad(raw, lineNo, "ID_ON_RHETORIC", "rhetoric 行不能注册事实 ID；只有来源证据行可以使用 `[F..]`。");
      continue;
    }
    if (identified && facts.has(identified[1])) {
      bad(raw, lineNo, "DUPLICATE_ID", `事实 ID 必须全局唯一；同一 ID 已被文件第 ${facts.get(identified[1]).line} 行注册，请改为新 ID 或改用 fact: 引用。`);
      continue;
    }
    const claimText = identified ? identified[2] : left;
    const alternatives = claimText.split(/\s*\|\s*/u).map(part => part.trim());
    if (alternatives.some(part => !part) || claimText.includes("|") && alternatives.length === 1) {
      bad(raw, lineNo, "EMPTY_ALTERNATIVE", "`|` 并列别名不能有空项；每个替换写法都必须非空。");
      continue;
    }
    const row = {
      claim: claimText, alternatives, source, raw, line: lineNo,
      ...(identified ? { id: identified[1] } : {}),
      ...(alias ? { fact: alias[1] } : {}),
    };
    // Direct statement is ONLY the first alternative of a direct [F..] evidence row (never the `|` aliases),
    // so an inline alias with a wrong timing cannot lend its own milestone to another phrasing.
    row.directClaim = identified ? alternatives[0] : claimText.split(/\s*\|\s*/u)[0];
    row.originClaim = row.directClaim;
    if (identified) facts.set(identified[1], row);
    if (!rowLineByRaw.has(raw)) rowLineByRaw.set(raw, lineNo);
    rows.push(row);
  }
  const resolved = rows.filter(row => {
    if (!row.fact) return true;
    const fact = facts.get(row.fact);
    if (!fact) {
      bad(row.raw, row.line, "UNKNOWN_REFERENCE", `\`fact:${row.fact}\` 引用了不存在的事实 ID；请先登记 \`[${row.fact}] 说法 ← 来源\` 直接证据行。`);
      return false;
    }
    row.source = fact.source; // same evidence; never a rhetoric exemption
    row.directClaim = fact.directClaim ?? fact.claim; // original direct statement owns timing evidence
    row.originClaim = row.directClaim;
    row.originId = fact.id ?? null;
    row.originLine = fact.line ?? row.line;
    return true;
  });
  return { found: true, section_heading: section.heading, section_line: section.line, rows: resolved, malformed, errors, no_assertion: noAssertion };
}

/**
 * Source types whose attribution must be recoverable from an explicit speaker field.
 */
const MULTI_SPEAKER_SOURCE = /播客|podcast|访谈|interview|圆桌|panel|对谈|录音|实录|视频|video|webinar|播客单集/giu;

export function multiSpeakerSourceTypes(materialsText) {
  const text = String(materialsText ?? "");
  const section = contentSections(text).find(section => /原始来源|primary|source/iu.test(section.heading));
  const scope = section ? section.body : text;
  return [...scope.matchAll(MULTI_SPEAKER_SOURCE)].map(match => match[0]);
}

const ATTRIBUTED_CLAIM = /(?:^|[\s，。、])([\p{L}][\p{L}\p{N}.'’_-]{1,40}?)\s*(?:说|称|表示|认为|指出|提到|强调|says|said|argues|notes|thinks)/u;
const SPEAKER_FIELD = /speaker\s*[:：]\s*([^\s；;）)]+)/iu;
const UNATTRIBUTED_NOTE = /未明确标注说话人|未标注说话人|unattributed|speaker unknown|无法确认说话人/iu;

export function speakerAttribution(row) {
  const source = String(row?.source ?? "");
  const claim = String(row?.claim ?? "");
  const field = SPEAKER_FIELD.exec(source)?.[1] ?? null;
  const fieldInClaim = SPEAKER_FIELD.exec(claim)?.[1] ?? null;
  const claimMatch = ATTRIBUTED_CLAIM.exec(claim);
  const sourceMatch = ATTRIBUTED_CLAIM.exec(source);
  const named = field ?? fieldInClaim ?? claimMatch?.[1] ?? sourceMatch?.[1] ?? null;
  const explicitUnattributed = UNATTRIBUTED_NOTE.test(source) || UNATTRIBUTED_NOTE.test(claim);
  return {
    named,
    field: field ?? fieldInClaim ?? null,
    attributed: Boolean(named) || Boolean(claimMatch) || Boolean(sourceMatch),
    exempt: explicitUnattributed,
  };
}

export function checkSpeakerContract(rows, sourceTypes) {
  const multi = Array.isArray(sourceTypes) && sourceTypes.length > 0;
  const missing = [];
  for (const row of rows ?? []) {
    const attribution = speakerAttribution(row);
    if (attribution.exempt) continue;
    if (!attribution.attributed) continue;
    if (multi && !attribution.field) {
      missing.push({ claim: row.claim, named: attribution.named });
    }
  }
  return { multi_source: multi, source_types: sourceTypes ?? [], missing, ok: missing.length === 0 };
}

export function validateLedgerStructure(briefText) {
  const ledger = extractLedgerRows(briefText);
  if (ledger.errors.length) {
    const first = ledger.errors[0];
    return { ok: false, code: ledger.conflict ? "LEDGER_AMBIGUOUS" : first.code, line: first.line, message: `understanding-brief.md line ${first.line} [${first.code}]: ${first.fix}`, ledger_errors: ledger.errors };
  }
  if (!ledger.found) {
    return { ok: false, code: "LEDGER_MISSING", line: null, message: "understanding-brief.md 缺少「## 允许援引的事实」正式账本标题（H2–H6）。" };
  }
  if (ledger.rows.length === 0 && !ledger.no_assertion) {
    const line = ledger.section_line ?? 1;
    return { ok: false, code: "LEDGER_NO_ROWS", line, message: `「${ledger.section_heading}」节未解析到有效事实行，也无明确无断言理由（文件第 ${line} 行起）；请登记 <说法> ← <来源/derived/rhetoric>，或写明「本项目不产生外部可证伪断言，理由：…」。` };
  }
  return { ok: true, ledger_rows: ledger.rows.length, no_assertion: Boolean(ledger.no_assertion), speaker_check_rows: ledger.rows };
}

// Advisory-only structural count hints (e.g. "三次转向" vs enumerated items). Never blocks.
const COUNT_WORDS = new Map([["一", 1], ["两", 2], ["二", 2], ["三", 3], ["四", 4], ["五", 5], ["六", 6], ["七", 7], ["八", 8], ["九", 9], ["十", 10]]);
export function checkEditorialConsistencyHints(text) {
  const hints = [];
  const lines = String(text ?? "").split(/\r?\n/u);
  for (let i = 0; i < lines.length; i += 1) {
    const m = /([一两二三四五六七八九十])次(?:技术)?转向/u.exec(lines[i]);
    if (!m) continue;
    const n = COUNT_WORDS.get(m[1]);
    const nextWindow = lines.slice(i + 1, i + 12).join("\n");
    const ordinalCount = new Set([...nextWindow.matchAll(/第([一二三四五六七八九十]{1,2})[次轮]/gu)].map((x) => x[1])).size;
    if (n >= 3 && ordinalCount > 0 && ordinalCount < n) {
      hints.push({ line: i + 1, text: m[0], kind: "enumeration-count", suggestion: `本句声称「${m[0]}」，后续附近出现 ${ordinalCount} 个明确序号；请按事件实际起止点统一口径（如改为「几次技术转向」或列清各次节点），不要靠段落数量自动裁定。` });
    }
  }
  return hints;
}
