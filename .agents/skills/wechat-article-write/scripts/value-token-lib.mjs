/**
 * value-token-lib.mjs — 卡片/表格共用的单一「值」解析与规范化层
 *
 * 职责边界：
 * - 把任意一段文本拆成有序的 ValueToken 列表，每个 token 带有在原文中的起止位置（piece 内字符偏移），
 *   后续所有绑定都消费这同一列表中的具体位置，绝不重扫字符串或用相对偏移做 key。
 * - 数值型值规范化（无损、精确十进制、完整单位匹配）：`1,500` ≡ `1500`（仅合法三位分组）、
 *   `1,500 美元` ≡ `1500美元`、`10k MRR` 保持 `10kMRR`（与 `10000 MRR` 是否等价交给账本层，卡片层只按字面规范比较）。
 * - 非数值型文本值用完整标识符边界比较（`A` ≠ `AB`/`A1`，`阿里云` ≠ `阿里云盘`，`支持` ≠ `不支持`）。
 *
 * 本模块为纯函数，不读文件、不写状态。
 */

const UNIT_SUFFIX = [
  "kMRR", "mMRR", "KMRR", "MMRR", "MRR", "ARR",
  "万亿美元", "万亿元", "万亿美元", "亿欧元", "亿美元", "万英镑", "亿美元", "万美元", "万元", "亿元",
  "个百分点", "人民币", "TBps", "GBps", "MBps", "KBps", "Gbps",
  "万亿", "TB", "PB", "GB", "MB", "KB", "ms", "美元", "美金", "美分", "欧元", "英镑", "块钱", "元",
  "%", "万", "亿", "千", "百", "倍", "人", "名", "家", "个", "台", "次", "年", "个月", "月", "天", "小时", "分钟", "秒", "s", "m", "h", "k", "K", "M", "B", "g", "kg",
].sort((a, b) => b.length - a.length);

// 数字主体：合法千分位 `1,500` 或普通十进制（千分位逗号不会匹配成 `1` 然后丢弃 `,500`，因为单位后置后立即检查尾随字符）。
const NUM_CORE = "[-+]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?";

export function foldMinus(text) {
  return String(text ?? "").replace(/[－−–—]/gu, "-");
}

export function normalizeNumberLiteral(rawNum) {
  const s = String(rawNum ?? "").replace(/,/gu, "");
  const neg = s.startsWith("-") ? "-" : s.startsWith("+") ? "" : "";
  const unsigned = s.replace(/^[-+]/u, "");
  const [intPart, fracPart] = unsigned.split(".");
  const cleanInt = intPart.replace(/^0+(?=\d)/u, "");
  if (fracPart === undefined) return neg + cleanInt;
  const cleanFrac = fracPart.replace(/0+$/u, "");
  return cleanFrac ? `${neg}${cleanInt}.${cleanFrac}` : `${neg}${cleanInt}`;
}

/** Parse ONE complete numeric value at `start` of compact text (no whitespace), returning end offset & canonical value, or null. */
function parseNumericAt(text, start) {
  const re = new RegExp(`^${NUM_CORE}`, "u");
  const m = re.exec(text.slice(start));
  if (!m) return null;
  let pos = start + m[0].length;
  let rawNum = m[0];
  // Expand thousand-group if comma groups follow:
  const tailComma = /^((?:,\d{3})+)/u.exec(text.slice(pos));
  if (tailComma && /^[-+]?\d{1,3}$/.test(rawNum.replace(/^[-+]/, "-0") ? rawNum.replace(/^[-+]/, "") : rawNum)) {
    // Only merge `,NNN` when integer part is 1..3 digits (valid thousand group).
    const intOnly = rawNum.replace(/^[-+]/u, "").split(".")[0];
    if (intOnly.length <= 3 && !rawNum.includes(".")) {
      rawNum += tailComma[1];
      pos += tailComma[1].length;
      // Further groups like `1,234,567`:
      let more;
      while ((more = /^,\d{3}(?!\d)/u.exec(text.slice(pos)))) {
        rawNum += more[0];
        pos += more[0].length;
      }
    }
  }
  // Match longest known unit suffix right after number:
  const rest = text.slice(pos);
  for (const u of UNIT_SUFFIX) {
    if (rest.startsWith(u)) { rawNum += u; pos += u.length; break; }
  }
  // Optional `/unit` rate suffix (e.g. `GB/s`, `TB/s`): consume Latin unit letters so `10GB/s` != `10GB`.
  if (text[pos] === "/") {
    const slashM = /^\/[A-Za-z]+/u.exec(text.slice(pos));
    if (slashM) { rawNum += slashM[0]; pos += slashM[0].length; }
  }
  // Right boundary check: if next char is a Latin letter directly glued (unit continuation like `TBps` already matched; unknown Latin unit continuation),
  // consume remaining Latin letters so partial unit prefix never passes (`TB` must not match `TBps`):
  const tailLetters = /^[A-Za-z]+/u.exec(text.slice(pos));
  if (tailLetters) { rawNum += tailLetters[0]; pos += tailLetters[0].length; }

  // Canonicalize numeric part:
  const numPartMatch = /^([-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)([\s\S]*)$/u.exec(rawNum);
  const cleanNum = numPartMatch ? normalizeNumberLiteral(numPartMatch[1]) : rawNum;
  const unitPart = numPartMatch ? numPartMatch[2] : "";
  const unitCanon = unitPart.replace(/\s+/gu, "");
  return { value: `${cleanNum}${unitCanon}`, raw: rawNum, start, end: pos };
}

/**
 * Tokenize a single piece (already plain text, possibly containing a label or `label：value`) into ordered value tokens.
 * Each numeric span is emitted at its exact char start/end; non-numeric text segments between spans (stripped of labels & punctuation)
 * are emitted as text tokens ONLY when caller asks for them (includeTextTokens=true), keeping piece positions exact.
 */
export function extractTokens(piece, { includeTextTokens = true } = {}) {
  const compact = foldMinus(String(piece ?? "")).replace(/\s+/gu, "");
  const spans = [];
  // Alphanumeric product/model IDs like `A1`, `GPT4` are single text tokens — never split `A1` into text `A` + num `1`.
  const protectedIds = [];
  const textForScan = compact.replace(/[A-Za-z][A-Za-z0-9]*-?\d+(?:\.\d+)?[A-Za-z0-9-]*/gu, (idStr, offset) => {
    protectedIds.push({ start: offset, end: offset + idStr.length, value: idStr });
    return "　".repeat(idStr.length); // full-width spaces length-preserving placeholder (not matched as digits)
  });
  let i = 0;
  while (i < compact.length) {
    // Skip protected ID spans (they become whole text tokens below):
    if (protectedIds.some(p => i >= p.start && i < p.end)) { i = protectedIds.find(p => i >= p.start && i < p.end).end; continue; }
    if (/[\d\-+]/u.test(compact[i])) {
      // Skip sign if preceded by digit (`1-2` hyphen separator rather than negative sign): only treat leading [-+] when at start or after non-digit separator.
      if (/[-+]/.test(compact[i]) && i > 0 && /[\d.]/u.test(compact[i - 1])) { i += 1; continue; }
      const p = parseNumericAt(compact, i);
      if (p && p.end > i) { spans.push({ ...p, kind: "num" }); i = p.end; continue; }
    }
    i += 1;
  }
  if (!includeTextTokens) return spans;

  // Fill non-numeric text tokens (each contiguous non-numeric chunk trimmed of pure punctuation and `label:` prefixes) with positions.
  const tokens = [];
  let cursor = 0;
  const pushTextChunk = (from, to) => {
    const rawChunk = compact.slice(from, to);
    // Split on clause delimiters so `搜索，支持` yields separate text tokens 搜索 and 支持 with exact positions:
    const re = /[^，,、；;：:。！？（）()\[\]【】「」『』|\s]+/gu;
    for (const m of rawChunk.matchAll(re)) {
      const val = m[0];
      if (!val || !/[\u4e00-\u9fffA-Za-z0-9]/u.test(val)) continue;
      const sPos = from + m.index;
      tokens.push({ kind: "text", value: val, start: sPos, end: sPos + val.length });
    }
  };
  // Sort spans together with protected ID spans in source position order:
  for (const pid of protectedIds) spans.push({ kind: "id-token", value: pid.value, start: pid.start, end: pid.end, raw: pid.value });
  spans.sort((a, b) => a.start - b.start);
  for (const sp of spans) {
    if (cursor < sp.start) pushTextChunk(cursor, sp.start);
    tokens.push(sp.kind === "id-token" ? { kind: "text", value: sp.value, start: sp.start, end: sp.end } : sp);
    cursor = sp.end;
  }
  if (cursor < compact.length) pushTextChunk(cursor, compact.length);
  return tokens;
}

/** Exact token equality — numeric values compare canonical string (includes full unit), text values require bounded exact string equality. */
export function tokenEquals(a, b) {
  if (!a || !b) return false;
  if (a.kind !== b.kind) return false;
  if (a.kind === "num") return a.value === b.value;
  return textValueEquals(a.value, b.value);
}

/** Exact identifier-bounded text comparison: A ≠ AB/A1, 阿里云 ≠ 阿里云盘, 支持 ≠ 不支持, but tolerates `产品：甲` prefix label wrappers. */
export function textValueEquals(candidateText, expectedText) {
  const e = foldMinus(String(expectedText ?? "")).replace(/\s+/gu, "");
  // Strip a single known leading label prefix like `产品：` / `名称：` / `Product:` from candidate ONLY if label itself is part of wrapper — handled by caller when explicit label bound.
  const c = foldMinus(String(candidateText ?? "")).replace(/\s+/gu, "");
  if (!e) return false;
  if (c === e) return true;
  return false;
}
