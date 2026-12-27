// Optional v5 evidence suggestions. Never imported by the production controller or freeze.
import { extractLedgerRows, validateLedgerStructure } from "./ledger-structure.mjs";
export * from "./ledger-structure.mjs";
/** Keep offsets/line numbers while masking non-content (code, link URLs, bare URLs, versions). */
function maskNoise(text) {
  const mask = s => s.replace(/[^\r\n]/g," ");
  return text.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/gu,mask)
    .replace(/~~~[\s\S]*?~~~/gu,mask)
    .replace(/<!--[\s\S]*?-->/gu,mask)
    .replace(/\x60[^\x60\n]*\x60/gu,mask)
    .replace(/!\[[^\]]*\]\([^)]*\)/gu,mask)
    .replace(/https?:\/\/[^\s)\]>"'\u3000-\u303f\uff00-\uffef]+/giu,mask)
    .replace(/\bv\d+(?:\.\d+)+(?:[-+][\w.-]+)?\b/giu,mask)
    .replace(/\[([^\]]*)\]\([^)]*\)/gu,(s,label)=>" "+label+mask(s.slice(label.length+1)));
}

export function normalizeClaim(text) {
  return text
    .replace(/[！-～]/gu, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\d+(?:,\d+)*/gu, (num) => /^\d{1,3}(?:,\d{3})+$/u.test(num) ? num.replace(/,/gu, "") : num)
    .replace(/\s+/gu, "");
}

export function stripDraftNoise(text) {
  return text
    .replace(/```[\s\S]*?```/gu, "")
    .replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/`[^`\n]*`/gu, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/gu, "")
    .replace(/https?:\/\/[^\s)\]>"'\u3000-\u303f\uff00-\uffef]+/giu, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1");
}

function foldWidth(text) {
  return text.replace(/[０-９Ａ-Ｚａ-ｚ％．，￥]/gu, (ch) => ch === "￥" ? "¥" : String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

const QTY_NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const EN_NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const QTY_UNIT = String.raw`(?:个百分点|%|％|万|亿|千|百|PB|TB|GB|MB|KB|倍|家|人|名|个(?!\s*[月季])|台|次)`;
const EN_SCALE = String.raw`(?:million|billion|thousand|M|B|K)`;
const MONEY_SYMBOL = String.raw`[$€£¥]`;
const MONEY_SUFFIX_UNIT = String.raw`(?:美元|美金|美分|欧元|英镑|人民币|块钱|元)`;
const MONEY_MAGNITUDE = String.raw`(?:万|亿|千|百|k|K|M|B|million|billion|thousand)`;
const CN_NUMERAL = String.raw`[一二三四五六七八九十百千万亿零两]{1,}`;

// Explicit range expressions first so the complete range is one span (e.g. `15 到 20 美元`,
// `$20–$30`, `10–20%`), never emitted as a separate right-endpoint unit match.
const MONEY_RANGE = String.raw`(?:${MONEY_SYMBOL}\s*)?${QTY_NUMBER}\s*(?:${MONEY_MAGNITUDE})?\s*(?:到|至|[-–—~])\s*(?:${MONEY_SYMBOL}\s*)?${QTY_NUMBER}\s*(?:${MONEY_MAGNITUDE}\s*)?${MONEY_SUFFIX_UNIT}|${MONEY_SYMBOL}\s*${QTY_NUMBER}\s*(?:${MONEY_MAGNITUDE})?\s*(?:到|至|[-–—~])\s*${MONEY_SYMBOL}\s*${QTY_NUMBER}(?:\s*${MONEY_MAGNITUDE})?`;

const CLAIM_PATTERNS = [
  { cls: "quantity", source: MONEY_RANGE },
  { cls: "quantity", source: String.raw`${MONEY_SYMBOL}\s*${QTY_NUMBER}\s*(?:${MONEY_MAGNITUDE})?` },
  { cls: "quantity", source: String.raw`${QTY_NUMBER}\s*(?:万|亿|千|百)\s*${MONEY_SUFFIX_UNIT}|${QTY_NUMBER}\s*${MONEY_SUFFIX_UNIT}` },
  { cls: "quantity", source: String.raw`${CN_NUMERAL}\s*${MONEY_SUFFIX_UNIT}` },
  { cls: "quantity", source: String.raw`${EN_NUMBER}\s*(?:(?:k|K|M|B)\s*)?(?:MRR|ARR)\b` },
  { cls: "quantity", source: String.raw`${QTY_NUMBER}\s*(?:多|余)\s*(?:名|个)\s*(?:开发者|工程师|用户|客户|研究员|员工)?` },
  { cls: "quantity", source: String.raw`${QTY_NUMBER}\s*(?:(?:个|条|项)?\s*PRs?|(?:个|条|项)?\s*Bug(?:s)?|代码仓库|仓库|缺陷)` },
  {
    cls: "quantity",
    source: String.raw`${QTY_NUMBER}\s*${QTY_UNIT}`,
  },
  {
    cls: "quantity",
    source: String.raw`${EN_NUMBER}\s+${EN_SCALE}(?:\s+(?:uses?|users?|people|persons?|dollars?|yields?|tokens?|hours?|days?|weeks?|months?|years?))?\b`,
  },
  {
    cls: "quantity",
    source: String.raw`${EN_NUMBER}\s+percent\b`,
  },
  {
    cls: "duration",
    source: String.raw`[几数半][周月年天日]|\d+(?:\.\d+)?\s*(?:周|个月|月|天|小时|分钟|秒|个?季度)|\d+\.\d+\s*年|(?<![\d.])(?!(?:1[89]|2\d)\d{2}\s*年)\d+\s*年`,
  },
  {
    cls: "year",
    source: String.raw`(?<![\d.])(?:1[89]|2\d)\d{2}\s*年`,
  },
  {
    cls: "state",
    source: String.raw`都[^，。；\n]{0,8}了|已经[^，。；\n]{0,10}(?:还清|完成|下线|弃用|上线|发布)|即将|尚未|仍未|全部|唯一|首个|首次`,
  },
  { cls: "identity", source: String.raw`是同一件事|两种叫法|等同于|就是同一个|同一种东西` },
  {
    cls: "counterfactual",
    source: String.raw`从[^，。\n]{0,25}压缩到|本可以|本来需要|原本需要|从[^，。\n]{0,25}变成`,
  },
];

const NUMERIC_CLASSES = new Set(["quantity", "duration", "year"]);

function occurrences(scanned) {
  scanned = foldWidth(scanned);
  const collected=[];
  for (const {cls,source} of CLAIM_PATTERNS) {
    for (const m of scanned.matchAll(new RegExp(source,"gu"))) {
      if (/PR|Bug/u.test(m[0]) && m.index > 0 && /[\w-]/u.test(scanned[m.index - 1])) continue;
      collected.push({ cls, text: m[0], start: m.index, end: m.index + m[0].length });
    }
  }
  // Resolve overlapping numeric spans by longest complete expression first so unit substrings
  // (`20 个` inside `20 个 PR`, `20 美元` inside `15 到 20 美元`) are never double-reported.
  const ordered = [...collected].sort((a, b) => {
    if (NUMERIC_CLASSES.has(a.cls) && NUMERIC_CLASSES.has(b.cls)) {
      const lenDiff = (b.end - b.start) - (a.end - a.start);
      if (lenDiff !== 0) return lenDiff;
    }
    return a.start - b.start;
  });
  const kept = [];
  for (const c of ordered) {
    if (NUMERIC_CLASSES.has(c.cls) && kept.some((k) => NUMERIC_CLASSES.has(k.cls) && c.start < k.end && k.start < c.end)) continue;
    kept.push(c);
  }
  kept.sort((a, b) => a.start - b.start);
  return kept.map((m) => {
    let left=m.start,right=m.end;
    while(left>0&&!/[。！？；\r\n]/u.test(scanned[left-1]))left--;
    while(right<scanned.length&&!/[。！？；\r\n]/u.test(scanned[right]))right++;
    const sentence=scanned.slice(left,right);
    return {cls:m.cls,text:m.text,line:scanned.slice(0,m.start).split("\n").length,
      column:m.start-scanned.lastIndexOf("\n",m.start-1),
      sentence:sentence.trim(),context:normalizeClaim(sentence),
      offset:normalizeClaim(scanned.slice(left,m.start)).length};
  }).sort((a,b)=>a.line-b.line||a.column-b.column);
}

export function extractClaims(text) {
  return occurrences(maskNoise(text));
}

const NEGATION_RE = /没有|没|未|不|无|并非|绝不|never|not\b|no\b|without|doesn['’]t|don['’]t|didn['’]t|isn['’]t|aren['’]t|won['’]t|can['’]t/iu;
const RANGE_CONNECTOR = "–—~-至到";
const NUMBER_TOKEN = String.raw`(?:[$€£¥]\s*)?\d[\d.,]*\s*(?:个百分点|%|％|万|亿|千|百|美元|美金|美分|欧元|英镑|块钱|元|PB|TB|GB|MB|KB|倍|家|人|名|个|台|次|年|月|天|周|个月|小时|分钟|秒)?(?:\s*(?:million|billion|thousand|MRR|ARR))?`;

function sideStart(claim,side) {
  const needle=normalizeClaim(claim.text);
  if(side.length<needle.length)return -1;
  let at=claim.context.indexOf(side);
  while(at>=0){
    if(at<=claim.offset&&at+side.length>=claim.offset+needle.length)return at;
    at=claim.context.indexOf(side,at+1);
  }
  return -1;
}

// Controlled numeric-literal equivalence: ONLY the numeric magnitude inside a dimensioned
// token is folded (1万 ≡ 10000 ≡ 10k; 一万美元 ≡ 1万美元). Units, verbs, subjects, negation,
// ranges and milestones still have to match literally in the same order. Never matches a
// bare numeric-only side (checked separately).
const CN_SMALL_NUM = new Map([["零",0],["一",1],["二",2],["两",2],["三",3],["四",4],["五",5],["六",6],["七",7],["八",8],["九",9]]);
function cnNumberToInt(raw) {
  if (!raw) return null;
  if (CN_SMALL_NUM.has(raw)) return CN_SMALL_NUM.get(raw);
  if (raw === "十") return 10;
  const m = /^([一二三四五六七八九])?十([一二三四五六七八九])?$/.exec(raw);
  if (!m) return null;
  return (m[1] ? CN_SMALL_NUM.get(m[1]) : 1) * 10 + (m[2] ? CN_SMALL_NUM.get(m[2]) : 0);
}

function normalizeDecimalString(dec) {
  // dec is non-negative digits with at most one '.', e.g. "0.00002", "10.50".
  let [intPart, fracPart = ""] = String(dec).split(".");
  intPart = intPart.replace(/^0+(?=\d)/u, "");
  fracPart = fracPart.replace(/0+$/u, "");
  return fracPart.length ? `${intPart}.${fracPart}` : intPart;
}
function shiftDecimalPow10(dec, places) {
  // Multiply exact decimal by 10^places without IEEE-754 rounding loss.
  let [intPart, fracPart = ""] = String(dec).split(".");
  let digits = intPart + fracPart;
  let point = intPart.length + places;
  if (point <= 0) { digits = "0".repeat(1 - point) + digits; point = 1; }
  if (point >= digits.length) digits = digits + "0".repeat(point - digits.length);
  return normalizeDecimalString(digits.slice(0, point) + "." + digits.slice(point));
}
function tokenValueAndUnit(rawNumber, rawUnit) {
  const clean = rawNumber.replace(/,/gu, "");
  let dec = null;
  if (/^\d+(?:\.\d+)?$/.test(clean)) dec = normalizeDecimalString(clean);
  else {
    const cn = cnNumberToInt(clean);
    if (cn === null) return null;
    dec = String(cn);
  }
  let unit = (rawUnit ?? "").toLowerCase();
  const factorMap = [
    ["million", 6], ["billion", 9], ["thousand", 3],
    ["百万", 6], ["千万", 7], ["万", 4], ["亿", 8], ["千", 3], ["k", 3],
  ];
  for (const [prefix, pow] of factorMap) {
    if (unit.startsWith(prefix)) {
      // Only treat `m` as million when unit is exactly `m` / `mrr` / `m美元` etc. (handled below for k/m/b)
      if (prefix === "k" || !/^[a-z]/u.test(prefix)) { dec = shiftDecimalPow10(dec, pow); unit = unit.slice(prefix.length); }
      break;
    }
  }
  const mPrefix = /^(k|m|b|thousand|million|billion)/iu.exec(unit);
  if (mPrefix) {
    const key = mPrefix[1].toLowerCase();
    const pow = { k: 3, m: 6, b: 9, thousand: 3, million: 6, billion: 9 }[key];
    const rest = unit.slice(mPrefix[1].length);
    if (rest === "" || /^(?:mrr|arr|美元|美金|元|dollars?)$/u.test(rest)) {
      dec = shiftDecimalPow10(dec, pow);
      unit = rest;
    }
  }
  const unitCanon = { "美金": "美元", "块钱": "元", "rmb": "元", "人民币": "元", "％": "%" }[unit] ?? unit;
  return `<${dec}:${unitCanon}>`;
}

// Replace dimensioned numeric expressions with <value:unit> placeholders while keeping other text.
// `back` maps each position in `text` (template string) back to an index in `normalizeClaim(text)`.
function numericTemplate(text) {
  const src = normalizeClaim(text);
  const outParts = [];
  const back = [];
  const re = /(\d+(?:\.\d+)?|[一二三四五六七八九十]{1,3})(亿美元|万美元|万元|亿元|kMRR|KMRR|mMRR|KM|MB|GB|MRR|ARR|million|billion|万|亿|k|K|M|B|美元|美金|美分|欧元|英镑|块钱|元|%|个百分点|倍|人|名|家|个|台|次|年|个月|月|天|小时|分钟|秒)(?![A-Za-z])/gu;
  let cursor = 0;
  for (const m of src.matchAll(re)) {
    const start = m.index, end = start + m[0].length;
    if (/^[一二三四五六七八九十]/.test(m[1]) && !/(?:美元|美金|美分|块钱|万元|亿元)/.test(m[2])) continue;
    let unit = m[2], fullEnd = end;
    if (unit.toLowerCase() === "kmrr") unit = "kMRR";
    if (unit.toLowerCase() === "mmrr") unit = "mMRR";
    if (unit.toLowerCase() === "k" && src.slice(end, end + 3).toUpperCase() === "MRR") { unit = "kMRR"; fullEnd = end + 3; }
    if (unit.toLowerCase() === "m" && src.slice(end, end + 3).toUpperCase() === "MRR") { unit = "mMRR"; fullEnd = end + 3; }
    const tv = tokenValueAndUnit(m[1], unit);
    if (!tv) continue;
    for (let i = cursor; i < start; i += 1) { outParts.push(src[i]); back.push(i); }
    outParts.push(tv);
    for (let i = 0; i < tv.length; i += 1) back.push(fullEnd - 1);
    cursor = fullEnd;
  }
  for (let i = cursor; i < src.length; i += 1) { outParts.push(src[i]); back.push(i); }
  return { text: outParts.join(""), back, srcLen: src.length };
}

function templateSideStart(claim, sideTemplate) {
  const ctx = numericTemplate(claim.context);
  let pos = ctx.text.indexOf(sideTemplate.text);
  while (pos >= 0) {
    const origAt = ctx.back[pos] ?? 0;
    const origEnd = (ctx.back[pos + sideTemplate.text.length - 1] ?? origAt) + 1;
    const needle = normalizeClaim(claim.text);
    if (origAt <= claim.offset && origEnd >= claim.offset + needle.length) {
      return { at: origAt, end: origEnd };
    }
    pos = ctx.text.indexOf(sideTemplate.text, pos + 1);
  }
  return null;
}

function rangeSpanFor(claim) {
  const context=claim.context;
  const needle=normalizeClaim(claim.text);
  const right=claim.offset+needle.length;
  const leftRe=new RegExp("("+NUMBER_TOKEN+")\\s*["+RANGE_CONNECTOR+"]\\s*$","u");
  const before=context.slice(0,claim.offset);
  const leftMatch=leftRe.exec(before);
  if(leftMatch){
    const start=leftMatch.index;
    const rest=context.slice(claim.offset);
    const rightEnd=claim.offset+(rest.match(new RegExp("^"+NUMBER_TOKEN,"u"))?.[0].length||0);
    return [start,Math.max(rightEnd,right)];
  }
  const afterStart=right;
  const afterRe=new RegExp("^\\s*["+RANGE_CONNECTOR+"]\\s*("+NUMBER_TOKEN+")","u");
  const afterMatch=afterRe.exec(context.slice(afterStart));
  if(afterMatch){
    const end=afterStart+afterMatch[0].length;
    const beforeMatch=new RegExp("("+NUMBER_TOKEN+")\\s*$","u").exec(before);
    const start=beforeMatch?beforeMatch.index:claim.offset;
    return [start,end];
  }
  return null;
}

const SUBJECT_BOUNDARY_RE = /[，,、；;：:]|并且|而且|但是|不过|同时|随后|然后|接着|之后|后来|另外|以及|还有|而|却|又/gu;
const APPROX_RE = /(?:大约|约|将近|近|超过|不到|逾|不少于|不多于|至多|至少|左右|≈|~|≥|≤|>|<)/u;
const APPROX_POSTFIX_RE = /^(?:左右|上下|前后|以上|以下|以内|以外|之外|出头|开外|余|多|来)/u;

function precedingSubject(context, at) {
  const left = context.slice(0, at);
  let lastEnd = 0;
  SUBJECT_BOUNDARY_RE.lastIndex = 0;
  for (const m of left.matchAll(SUBJECT_BOUNDARY_RE)) lastEnd = m.index + m[0].length;
  return left.slice(lastEnd);
}

// Closed set of high-signal event milestones for timing-conflict protection. Deliberately
// narrow (YC admission vs Demo Day, acquisition, IPO, launch, funding, founding) so ordinary
// prose never gets fuzzy-matched on timing; semantic/attribution review stays with Main.
const MILESTONE_PATTERNS = [
  ["demo-day", /demo\s*day|毕业路演|路演当天/giu],
  ["yc-admission", /(?:进|进入|加入|入选|进入|入营|进营)\s*(?:了\s*)?(?:yc(?![A-Za-z])|Y\s*Combinator)|yc\s*入营|入营时|进营时/giu],
  ["acquisition", /被收购|收购后|收购时|并购/giu],
  ["ipo", /上市|IPO/giu],
  ["launch", /上线时|发布时|正式发布/giu],
  ["funding", /种子轮|A\s*轮|B\s*轮|C\s*轮融资?时?|拿到融资/giu],
  ["founded", /创立时|成立时|刚成立|创办时/giu],
];

function milestonesInText(text) {
  const set = new Set();
  for (const [id, re] of MILESTONE_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(text)) set.add(id);
  }
  return set;
}

// Associate each claim token with the milestones of ITS clause (split on ，,、；;).
// Cross-sentence or sibling-clause milestones (e.g. "进 YC 时…，Demo Day 时…") belong to their own clause
// and never become a requirement on the other clause's claim.
// Segment is a pure prepositive time/milestone adverbial iff it carries a known milestone anchor
// (reusing MILESTONE_PATTERNS via milestonesInText), contains NO dimensioned claim token of its own,
// and is short enough to be a modifier rather than a separate narrative clause.
function isPureTimeAdverbial(seg) {
  if (!seg || seg.length > 24) return false;
  if (milestonesInText(seg).size === 0) return false;
  // Must not carry its own numeric claim (e.g. "进 YC 拿了 100 万美元" is an independent event clause).
  if (occurrences(seg).length > 0) return false;
  return true;
}

// Pure milestone span extractor (reuse milestonesInText with location info):
function milestoneSpansIn(text) {
  const spans = [];
  for (const [id, re] of MILESTONE_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) spans.push({ id, start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.start);
  return spans;
}

// Source-disclosure phrase spans and relative-time benchmark spans (milestones inside them do NOT date the metric):
function nonEventMilestoneRanges(sentence) {
  const ranges = [];
  // Source phrase: (根据|据|依据) ... up to 披露动词+名词 or 名词 (财报/数据/报告/显示) — match flexibly so
  // `据 Demo Day 公布的财报显示` and `根据 Demo Day 当天公布的财报` are fully covered.
  for (const re of [
    /(?:根据|依据|据)[^，。；,：:]{0,20}?(?:公布|披露|发布|公开|提供)(?:[^，。；,：:]{0,8}?(?:财报|数据|报告|资料)|的?[^，。；,：:]{0,6}?显示|财报)(?:显示|表明)?/gu,
    /(?:根据|依据|据)[^，。；,：:]{0,20}?(?:财报|报表|数据|报告)(?:显示|表明)?/gu,
  ]) {
    for (const m of sentence.matchAll(re)) ranges.push([m.index, m.index + m[0].length]);
  }
  // Relative-time phrase: (距离|距|离) <milestone> (还有|还剩|尚有|只差|仅|不到|不足|只差|只剩|相差|过去) ...
  const relRe = /(?:距离|距|离)[^，。；,]{0,30}?(?:还有|还剩|尚有|只差|只剩|仅|不到|不足|相差|过去)/gu;
  for (const m of sentence.matchAll(relRe)) ranges.push([m.index, m.index + m[0].length]);
  return ranges;
}

// A segment that ONLY discloses a source (`据 Demo Day 财报显示`) or states a relative offset to a
// milestone (`距 Demo Day 不到两个月`) is NOT itself a direct event-time anchor; it must be skipped
// when inheriting a preceding event time (`进 YC 时`) for a following metric clause.
// Attribution wrappers (`据称` / `据他透露`) that directly precede a milestone (`据称进 YC 时`) are NOT
// pure source clauses — that check runs AFTER directSpansInSeg so the inner milestone is kept.
function isSourceOrRelativeSegment(segText, segStart, segEnd, nonEventRanges) {
  const t = segText.trim();
  if (!t) return false;
  if (nonEventRanges.some(([rs, re]) => segStart >= rs - 2 && segEnd <= re)) return true;
  if (/^(?:根据|依据|据)[^，。；,]{0,24}?(?:财报|报表|数据|报告|显示)/u.test(t)) return true;
  if (/^(?:距离|距|离).{0,24}?(?:还有|还剩|尚有|只差|只剩|仅|不到|不足|相差|过去)/u.test(t)) return true;
  return false;
}

function nearbyMilestones(claim) {
  const context = claim.context;
  const segments = [];
  let segStart = 0;
  for (let i = 0; i < context.length; i++) {
    if (/[，,、；;：:]/u.test(context[i])) {
      segments.push({ text: context.slice(segStart, i), start: segStart, end: i });
      segStart = i + 1;
    }
  }
  if (segStart < context.length) segments.push({ text: context.slice(segStart), start: segStart, end: context.length });

  let claimIdx = segments.findIndex((s, idx) => {
    const nextStart = idx + 1 < segments.length ? segments[idx + 1].start : context.length;
    return claim.offset >= s.start && claim.offset < nextStart;
  });
  if (claimIdx < 0) claimIdx = Math.max(0, segments.findIndex(s => s.end > claim.offset));

  const nonEventRanges = nonEventMilestoneRanges(context);
  const isNonEventMs = (s, sp) => {
    const a = s.start + sp.start, b = s.start + sp.end;
    return nonEventRanges.some(([rs, re]) => a < re && b > rs);
  };
  const directSpansInSeg = (s) => milestoneSpansIn(s.text).filter(sp => !isNonEventMs(s, sp));

  const ownSeg = segments[claimIdx];
  const ownDirect = ownSeg ? directSpansInSeg(ownSeg) : [];
  if (ownDirect.length) {
    const relPos = claim.offset - ownSeg.start;
    const before = ownDirect.filter(sp => sp.start <= relPos);
    const chosen = before.length ? before.at(-1) : ownDirect[0];
    return new Set([chosen.id]);
  }

  const inherited = new Set();
  for (let i = claimIdx - 1; i >= 0; i--) {
    const s = segments[i];
    const txt = s.text.trim();
    if (!txt) continue;
    const d = directSpansInSeg(s);
    if (d.length) {
      if (occurrences(s.text).some(c => c.cls === "quantity")) break;
      inherited.add(d.at(-1).id);
      break;
    }
    if (isSourceOrRelativeSegment(s.text, s.start, s.end, nonEventRanges)) continue;
    const cleanS = txt.replace(/[\s:：,，、]/gu, "");
    const isAttrPrefix = /^(?:据[^：:]{0,12}(?:回忆|称|透露|说法)?|根据.+|依据.+)$/u.test(cleanS);
    if (isAttrPrefix) continue;
    const isShortMod = txt.length <= 14 && !occurrences(txt).some(c => c.cls === "quantity")
      && !/(?:说|称|认为|推出|发布|收购|融资|增长|下降|增加|减少|上线|创立|成立|打磨|仍有|仍在)/u.test(txt);
    if (isShortMod) continue;
    break;
  }
  return inherited;
}

function bareNumericSide(side, needle) {
  if (side.length > needle.length) return false;
  return /^[0-9.,%$€£¥+\-~≈<>]*(?:个百分点|%|万|亿|千|百|美元|美金|美分|欧元|英镑|元|块钱|PB|TB|GB|MB|KB|倍|家|人|名|个|台|次|年|月|天|周|个月|小时|分钟|秒|k|K|M|B|million|billion|thousand|MRR|ARR)*$/iu.test(side);
}

function rowSupportsMilestone(row, side, milestoneId) {
  // Evidence of timing comes from the original direct statement and source span ONLY.
  const evidenceScope = String(row?.directClaim ?? row?.claim ?? "") + " " + String(row?.source ?? "");
  if (!milestonesInText(evidenceScope).has(milestoneId)) return false;
  // A side (or alias phrasing) that explicitly asserts a milestone must ALSO be supported by that evidence:
  // e.g. side "进 YC 时…" (yc-admission) cannot be covered by evidence whose only milestone is demo-day.
  const sideMs = milestonesInText(side);
  if (sideMs.size > 0) {
    const evMs = milestonesInText(evidenceScope);
    for (const sm of sideMs) if (!evMs.has(sm)) return false;
  }
  return true;
}

export function uncoveredClaims(draftText, rows) {
  let scanned=maskNoise(draftText);
  const sides=[];
  for(const row of rows){
    if(/^rhetoric\b/iu.test(row.source)){
      for(const phrasing of row.alternatives ?? [row.claim]) {
        if(phrasing)scanned=scanned.split(phrasing).join(phrasing.replace(/[^\r\n]/g," "));
      }
    }else{
      for(const phrasing of row.alternatives ?? [row.claim]) {
        if(phrasing){
          const text = normalizeClaim(phrasing.replace(/[。！？；]+$/u,""));
          sides.push({ text, template: numericTemplate(text).text, row });
        }
      }
    }
  }
  const claims=occurrences(scanned);
  const findMatch = (claim, sideObj) => {
    const direct = sideStart(claim, sideObj.text);
    if (direct >= 0) return { at: direct };
    if (!sideObj.template.includes("<")) return null;
    return templateSideStart(claim, { text: sideObj.template });
  };
  // A short side that matches at multiple independent positions with different preceding
  // subjects is a generic phrase (cannot cover cross-subject claims).
  const generic=new Set();
  for(const sideObj of sides){
    const side = sideObj.text;
    const subjects=new Set();
    for(const claim of claims){
      const direct = sideStart(claim, side);
      const m = direct >= 0 ? { at: direct } : (sideObj.template.includes("<") ? templateSideStart(claim, { text: sideObj.template }) : null);
      if(m && m.at >= 0) subjects.add(precedingSubject(claim.context, m.at));
    }
    if(subjects.size>1)generic.add(side);
  }
  const covered=(claim,sideObj)=>{
    const side = sideObj.text;
    if(generic.has(side))return false;
    const needle=normalizeClaim(claim.text);
    if(bareNumericSide(side, needle))return false;
    const match = findMatch(claim, sideObj);
    if(!match)return false;
    const at = match.at;
    const left=precedingSubject(claim.context,at);
    const beforeChar=claim.context[claim.offset-1];
    if(beforeChar&&/[-−+]/u.test(beforeChar)){
      if(!side.includes(beforeChar+needle))return false;
    }
    if(APPROX_RE.test(left)&&!APPROX_RE.test(side))return false;
    const afterToken=claim.context.slice(claim.offset+needle.length);
    const postfix=APPROX_POSTFIX_RE.exec(afterToken);
    if(postfix&&!side.includes(postfix[0]))return false;
    const range=rangeSpanFor(claim);
    if(range){
      const [start,end]=range;
      if(at>start||at+side.length<end)return false;
    }
    const leftNeg=NEGATION_RE.test(left);
    const sideNeg=NEGATION_RE.test(side);
    if(leftNeg&&!sideNeg)return false;
    // Timing milestone check: an explicit nearby milestone in the draft must be supported by
    // the matched evidence row (e.g. Demo Day MRR cannot cover an "at YC admission" claim).
    const originRow = { directClaim: sideObj.row.directClaim, claim: sideObj.row.directClaim, source: sideObj.row.source };
    // (a) Milestones of the claim's clause must be supported by the origin evidence.
    for (const milestoneId of nearbyMilestones(claim)) {
      if (!rowSupportsMilestone(originRow, side, milestoneId)) return false;
    }
    // (b) Milestones asserted inside the matched side phrasing itself must also be supported by origin evidence.
    for (const sm of milestonesInText(side)) {
      const evMs = milestonesInText(String(originRow.directClaim ?? "") + " " + String(originRow.source ?? ""));
      if (!evMs.has(sm)) return false;
    }
    return true;
  };
  // Keep EVERY independent position in diagnostics (no sentence-level dedupe that would
  // collapse 甲增长29% and 乙增长29% inside the same sentence).
  const seen=new Set();
  const issues = [];
  for(const claim of claims){
    if(sides.some(sideObj=>covered(claim,sideObj)))continue;
    const key = JSON.stringify([claim.cls, claim.text, claim.line, claim.column, claim.offset]);
    if(seen.has(key))continue;
    seen.add(key);
    const {context,offset,...issue}=claim;
    // Minimal complete phrase hint: local subject + claim token (+ immediate postfix qualifier).
    const localSubj = precedingSubject(context, offset);
    const after = context.slice(offset + normalizeClaim(claim.text).length);
    const postfix = APPROX_POSTFIX_RE.exec(after)?.[0] ?? "";
    const phrase = (localSubj + claim.text + postfix).trim();
    const milestoneIds = [...nearbyMilestones(claim)];
    issues.push({ ...issue, phrase: phrase || claim.text, ...(milestoneIds.length ? { milestones: milestoneIds } : {}) });
  }
  return issues;
}

function numericCore(text) {
  const tpl = numericTemplate(text).text;
  const m = /^<([^>]+)>/u.exec(tpl);
  if (m) return m[1];
  const t = normalizeClaim(text);
  const n = /(\d+(?:\.\d+)?)/u.exec(t);
  return n ? n[1] : t;
}

function numericTokens(text) {
  const tpl = numericTemplate(text).text;
  const tokens = [];
  for (const m of tpl.matchAll(/<([^:>]+):([^>]+)>/gu)) tokens.push({ value: Number(m[1]), unit: m[2] });
  if (!tokens.length) {
    const n = normalizeClaim(text).match(/(?<![\d.])\d+(?:\.\d+)?(?![\d.])/gu);
    for (const v of n ?? []) tokens.push({ value: Number(v), unit: "" });
  }
  return tokens;
}

function evMsSafe(row) { return milestonesInText(String(row.directClaim ?? row.claim ?? "") + " " + String(row.source ?? "")); }
function candidatesFor(claim, rows) {
  const core = numericCore(claim.text);
  const claimTokens = numericTokens(claim.text);
  const out = [];
  for (const row of rows) {
    if (/^rhetoric\b/iu.test(row.source)) continue;
    for (const alt of row.alternatives ?? [row.claim]) {
      const a = normalizeClaim(alt);
      const altTokens = numericTokens(alt);
      const shared = claimTokens.some((ct) => altTokens.some((at) => ct.value === at.value));
      if (!shared) continue;
      const sameUnit = claimTokens.some((ct) => altTokens.some((at) => ct.value === at.value && ct.unit === at.unit));
      const candidateSubject = a.slice(0, Math.max(0, a.indexOf(core))).trim();
      const normalizedSentence = normalizeClaim(claim.sentence ?? "");
      const claimSubject = normalizedSentence.slice(0, Math.max(0, normalizedSentence.indexOf(normalizeClaim(claim.text)))).trim();
      const differentSubject = Boolean(claimSubject) && Boolean(candidateSubject) && candidateSubject !== claimSubject;
      const claimMs = new Set(claim.milestones ?? []);
      const rowMs = milestonesInText(row.claim + " " + row.source);
      const milestoneConflict = claimMs.size > 0 && [...claimMs].some(m => !evMsSafe(row).has(m));
      const ambiguous = true; // a candidate is always a lead to verify, never auto-proof
      const reason = milestoneConflict
        ? "same numeric value at a different event timing (milestone conflict)"
        : !sameUnit
          ? "same numeric magnitude with different unit/expression (e.g. 10k MRR vs 1 万美元); verify equivalence before adding alias"
          : differentSubject
            ? "same numeric value but different subject context; re-check before reuse"
            : "same numeric value in different context";
      const evMs = milestonesInText(String(row.directClaim ?? row.claim) + " " + String(row.source ?? ""));
      const msConflictByEvidence = claimMs.size > 0 && [...claimMs].some(m => !evMs.has(m));
      out.push({
        id: row.originId ?? row.id ?? null,
        originId: row.originId ?? null,
        line: row.originLine ?? row.line ?? null,
        ...(row.originId ? { via_alias: alt } : {}),
        claim: row.originId ? (row.directClaim ?? alt) : alt,
        source: row.source,
        reason, ambiguous,
        ...(milestoneConflict ? { milestone_conflict: true } : {}),
      });
    }
  }
  return out;
}


function classifyIssueReason(issue, candidates) {
  if (!candidates.length) return { reason_code: "no-evidence", reason: "no matching ledger row" };
  const nonMilestoneConflict = candidates.filter(c => !c.milestone_conflict);
  if ((issue.milestones ?? []).length > 0 && nonMilestoneConflict.length === 0) {
    // KEEP conflicting evidence rows (with milestone_conflict:true, id and line) for source verification;
    // they still cannot auto-cover the claim because coverage decision ran before this classification.
    return {
      reason_code: "timing-or-qualifier-conflict",
      reason: "same value appears in the ledger at a different event timing; verify milestone against primary source (listed candidates conflict and never auto-cover)",
      candidates: candidates.map(c => ({ ...c, milestone_conflict: true, do_not_reuse_without_reverification: true })),
    };
  }
  if (issue.milestones?.length) {
    return { reason_code: "qualifier-or-subject-conflict", reason: "ledger has a related phrasing at the matching milestone but different wording/context; re-check equivalence or add a reviewed alias", candidates: nonMilestoneConflict };
  }
  return { reason_code: "qualifier-or-subject-conflict", reason: "ledger has same numeric value with different subject/qualifier/expression context; re-check equivalence or add a reviewed alias", candidates: nonMilestoneConflict.length ? nonMilestoneConflict : candidates };
}

export function checkClaimCoverage(draft, brief, {all = false, suggest = false} = {}) {
  const structure = validateLedgerStructure(brief);
  const ledger = extractLedgerRows(brief);
  const fail = (message, extra = {}) => ({ ok: false, errors: [message], ...extra });
  if (!structure.ok) {
    // Single shared structure decision across Step 1.8, draft confirmation and Step 3 freeze.
    const isStructureAreaMessage = structure.code === "LEDGER_MISSING";
    if (isStructureAreaMessage) {
      return fail("understanding-brief.md has no 允许援引的事实 ledger section", { diagnostic_code: "LEDGER_MISSING" });
    }
    const prefix = ledger.errors?.length ? `ledger row missing source span / derived / rhetoric (${structure.code}): ` : "";
    return fail(prefix + structure.message, {
      diagnostic_code: ledger.conflict ? "LEDGER_AMBIGUOUS" : (ledger.malformed?.length || ledger.errors.length ? "LEDGER_INVALID" : structure.code),
      code: structure.code,
      owner: "research.understand",
      ...(structure.line ? { line: structure.line } : {}),
      ...(structure.ledger_errors ? { ledger_errors: structure.ledger_errors } : {}),
    });
  }
  if (!ledger.found) return fail("understanding-brief.md has no 允许援引的事实 ledger section", { diagnostic_code: "LEDGER_MISSING" });
  const uncovered = uncoveredClaims(draft, ledger.rows);
  const byClass = {};
  for (const { cls } of uncovered) byClass[cls] = (byClass[cls] ?? 0) + 1;
  if (uncovered.length) {
    const summary = Object.entries(byClass).map(([cls, count]) => cls + " " + count).join(", ");
    const issues = uncovered.map(claim => {
      const candidates = candidatesFor(claim, ledger.rows);
      const classified = classifyIssueReason(claim, candidates);
      const chosen = classified.candidates ?? candidates;
      delete classified.candidates;
      return {
        ...claim,
        ...classified,
        candidates: chosen.slice(0, 6),
        ambiguous: classified.reason_code !== "no-evidence" && classified.reason_code !== "expression-mismatch" || candidates.length > 1,
      };
    });
    const groups = groupIssues(issues);
    return fail(uncovered.length + " claim(s) not covered by the ledger (" + summary + ")", {
      diagnostic_code: "CLAIM_EVIDENCE_MISSING",
      uncovered: (all ? uncovered : uncovered.slice(0, 5)).map(c => c.cls + ": " + c.text),
      issues: all ? issues : issues.slice(0, 5),
      groups: suggest || all ? groups : groups.slice(0, 5),
      uncovered_count: uncovered.length,
      group_count: groups.length,
      by_class: byClass,
      by_reason: byReasonCode(issues),
      ledger_rows: ledger.rows.length,
    });
  }
  return { ok: true, ledger_rows: ledger.rows.length, scanned_claims: extractClaims(draft).length, ...(ledger.no_assertion ? { no_assertion: true } : {}) };
}

function byReasonCode(issues) {
  const out = {};
  for (const i of issues) out[i.reason_code] = (out[i.reason_code] ?? 0) + 1;
  return out;
}

function groupIssues(issues) {
  const map = new Map();
  for (const issue of issues) {
    const key = numericCore(issue.text) + "|" + issue.cls + "|" + issue.reason_code;
    if (!map.has(key)) map.set(key, { value: issue.text, cls: issue.cls, reason_code: issue.reason_code, issues: [], candidates: [], ambiguous: false });
    const group = map.get(key);
    group.issues.push({ line: issue.line, column: issue.column, sentence: issue.sentence, text: issue.text, phrase: issue.phrase });
    if (issue.candidates?.length) {
      for (const c of issue.candidates) if (!group.candidates.some(x => x.claim === c.claim)) group.candidates.push(c);
    }
    if (issue.ambiguous) group.ambiguous = true;
  }
  return [...map.values()];
}

/**
 * Shared structural check for the ledger (read-only). Returns null when structurally valid,
 * or a single root-cause diagnostic { code, message, line, fix } so callers never emit dozens
 * of downstream "no candidate" errors for one broken ledger.
 */