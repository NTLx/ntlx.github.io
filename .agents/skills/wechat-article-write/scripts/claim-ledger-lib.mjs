#!/usr/bin/env bun
/**
 * claim-ledger-lib.mjs — 事实账本的共享解析与 claim 抽取
 *
 * 由 validate-understanding.mjs（检查账本内容领域是否存在）与 validate-claims.mjs
 * （检查 draft 的可证伪 claim 是否被账本覆盖）共用。两处必须使用同一常量，
 * 否则「Gate 要求账本」与「Gate 检查账本」会各自漂移。
 *
 * 本模块只做确定性文本处理：不读 state、不写文件、不产生 artifact。
 */

/** 账本节的标题判定。两个 Gate 共用，不得各自维护。 */
export const LEDGER_HEADINGS = /账本|允许援引|可援引|援引清单|ledger/i;

/**
 * claim 类与抽取正则。类标签只用于把失败输出分组，不改变判定。
 * 反事实基线（例：一个团队半年）没有词汇标记，只能靠「从一个 X 压缩到 Y」这类
 * 句式捕捉；这是本 Gate 已知的召回边界，不要假装它完备。
 *
 * v5.8.0 数值口径（必须先于 score 归一化识别，原文坐标由 maskNoise 保持）：
 * - 数字 = 合法千分位分组（`\d{1,3}(?:,\d{3})+`）或普通十进制（`\d+(?:\.\d+)?`）；
 *   千分位只承认三位一组，`2,5` / `1,23` / `1,2,3` 不当作千分位（避免误吞列表分隔）。
 * - 单位包含 `个百分点` 这类多字单位，必须放在 `个` 之前，否则会被截成 `19.3 个`。
 * - 年限 `1.28 年` 属于时长（denominated duration），不是 `year`；`year` 只匹配四位年份
 *   并且排除带小数的数（`1.28 年` 不是年份）。
 * - 英文量纲（million/billion/thousand/percent）同样进入 quantity。
 * - 分数、比值等无单位裸数字不进 quantity；`\b` 英文边界避免把 `1000 万` 之外截断。
 */
const QTY_NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
// 时间单位归 duration 类；quantity 只保留量纲/计数单位，避免同一段文本被两个类重复计数。
// `个` 后紧跟 `月`/`季度` 时属于 duration，不算 quantity。
const QTY_UNIT = String.raw`(?:个百分点|%|％|万|亿|千|百|PB|TB|GB|MB|KB|倍|家|人|名|个(?!\s*[月季])|台|次)`;
const EN_NUMBER = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;
const EN_SCALE = String.raw`(?:million|billion|thousand|M|B|K)`;
const CLAIM_PATTERNS = [
  {
    cls: "quantity",
    source: String.raw`${QTY_NUMBER}\s*${QTY_UNIT}`,
  },
  {
    // 英文量纲：`300 million uses`、`1.5 billion users`、`50 percent`。
    cls: "quantity",
    source: String.raw`${EN_NUMBER}\s+${EN_SCALE}(?:\s+(?:uses?|users?|people|persons?|dollars?|yields?|tokens?|hours?|days?|weeks?|months?|years?))?\b`,
  },
  {
    cls: "quantity",
    source: String.raw`${EN_NUMBER}\s+percent\b`,
  },
  {
    // 时长：`1.28 年`、`10 个月`、`12 个月`。四位整数年份（2024 年）由 year 类负责；
    // `3 个月` 必须整体匹配，不能先被 quantity 的 `个` 吃掉。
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

/** 全角折半角并去掉全部空白，用于覆盖判定；两侧用同一函数保证可比。 */
export function normalizeClaim(text) {
  return text
    .replace(/[！-～]/gu, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    // 仅整串都是合法三位分组（5,414 / 12,345,678）才等价于无逗号写法；
    // `1,2` / `1,23` / `1,2,3` / `1234,567` 的逗号不是千分位，保留原样，不视为同一数值。
    .replace(/\d+(?:,\d+)*/gu, (num) => /^\d{1,3}(?:,\d{3})+$/u.test(num) ? num.replace(/,/gu, "") : num)
    .replace(/\s+/gu, "");
}

/**
 * 扫描前剥离不承载事实主张的片段。
 * 必须剥掉链接 URL：`https://engineering.fb.com/2014/11/14/...` 会伪造 `2014 年` 命中。
 * 围栏代码块必须先于行内代码剥离，否则 ``` 会被当成行内代码对。
 */
export function stripDraftNoise(text) {
  return text
    .replace(/```[\s\S]*?```/gu, "")
    .replace(/`[^`\n]*`/gu, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/gu, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1");
}

/** 按 ATX 标题切分，返回 { heading, body } 列表。两个 Gate 共用的唯一实现。 */
export function contentSections(text) {
  const sections = [];
  let section;
  for (const line of text.split(/\r?\n/u)) {
    const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/u.exec(line);
    if (heading) {
      section = { heading: heading[1], body: "" };
      sections.push(section);
    } else if (section) {
      section.body += line + "\n";
    }
  }
  return sections;
}

export function ledgerSection(briefText) {
  return contentSections(briefText).find((section) => LEDGER_HEADINGS.test(section.heading)) ?? null;
}

/**
 * 解析账本行。每行三选一：来源片段 / derived / rhetoric，claim 侧与来源侧以 ← 分隔。
 * 缺分隔符的行是结构错误，不能默认为「无来源」而放过。
 *
 * claim 侧可以是 `|` 分隔的多个等价表述：同一证据允许中英文、不同量纲写法各登记一个
 * 说法，而不必为每个说法重复登记证据行（避免为通过 Gate 而复制事实的 Goodhart 路径）。
 * 每个表述都按上下文口径参与覆盖判定，不是全局 allowlist。
 */
export function extractLedgerRows(briefText) {
  const section = ledgerSection(briefText);
  if (!section) return { found: false, rows: [], malformed: [] };
  const rows = [];
  const malformed = [];
  const errors = [];
  const facts = new Map();
  // Line numbers are 1-based within the ledger section body so Main can jump to the row.
  const lines = section.body.split(/\r?\n/u);
  const bad = (raw, line, code, fix) => {
    malformed.push(raw);
    errors.push({ line, code, raw, fix });
  };
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const lineNo = index + 1;
    const item = /^\s*[-*]\s+(.*\S)\s*$/u.exec(line);
    if (!item) continue;
    const raw = item[1];
    const arrow = /←|<-/u.exec(raw);
    if (!arrow || !raw.slice(0, arrow.index).trim() || !raw.slice(arrow.index + arrow[0].length).trim() || /^(?:derived|rhetoric)\s*:?\s*$/iu.test(raw.slice(arrow.index + arrow[0].length).trim())) {
      bad(raw, lineNo, "MISSING_SOURCE", "每一行必须是 `<说法> ← <来源原文片段>（<来源>）` / `← derived: 推导式` / `← rhetoric: 标记`；缺来源或来源为空都会被拒绝。");
      continue;
    }
    const left = raw.slice(0, arrow.index).trim();
    const source = raw.slice(arrow.index + arrow[0].length).trim();
    // Inline ID must be uppercase `[F<digits>]`. Any `[F...]`-shaped prefix that is not
    // exactly that form is an invalid ID, reported separately from generic parse errors.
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
      bad(raw, lineNo, "DUPLICATE_ID", "事实 ID 必须全局唯一；同一 ID 已被另一行注册，请改为新 ID 或改用 `fact:` 引用。");
      continue;
    }
    const claimText = identified ? identified[2] : left;
    // `|` splits equivalent phrasings; an empty segment is a malformed row, not a pass.
    const alternatives = claimText.split(/\s*\|\s*/u).map(part => part.trim());
    if (alternatives.some(part => !part) || claimText.includes("|") && alternatives.length === 1) {
      bad(raw, lineNo, "EMPTY_ALTERNATIVE", "`|` 并列别名不能有空项；每个替换写法都必须非空。");
      continue;
    }
    const row = { claim: claimText, alternatives, source, raw, ...(identified ? { id: identified[1] } : {}), ...(alias ? { fact: alias[1] } : {}) };
    if (identified) facts.set(identified[1], row);
    rows.push(row);
  }
  const resolved = rows.filter(row => {
    if (!row.fact) return true;
    const fact = facts.get(row.fact);
    if (!fact) {
      const lineNo = lines.findIndex(line => line.includes(row.raw)) + 1;
      bad(row.raw, lineNo, "UNKNOWN_REFERENCE", `\`fact:${row.fact}\` 引用了不存在的事实 ID；请先登记 \`[${row.fact}] 说法 ← 来源\` 直接证据行。`);
      return false;
    }
    row.source = fact.source; // same evidence; never a rhetoric exemption
    return true;
  });
  return { found: true, rows: resolved, malformed, errors };
}

/**
 * Source types whose attribution must be recoverable from an explicit speaker field.
 * Podcasts, interviews, panels and recorded talks are multi-speaker: a quote is evidence
 * only together with who said it. Plain articles do not need a speaker label.
 */
const MULTI_SPEAKER_SOURCE = /播客|podcast|访谈|interview|圆桌|panel|对谈|录音|实录|视频|video|webinar|播客单集/giu;

/**
 * Return the multi-speaker source types declared in materials.md's primary-source
 * section, so the understanding Gate can require speaker attribution on quote rows.
 */
export function multiSpeakerSourceTypes(materialsText) {
  const text = String(materialsText ?? "");
  const section = contentSections(text).find(section => /原始来源|primary|source/iu.test(section.heading));
  const scope = section ? section.body : text;
  return [...scope.matchAll(MULTI_SPEAKER_SOURCE)].map(match => match[0]);
}

/**
 * Detect ledger rows that attribute a statement to a named speaker. A row is speaker-
 * attributed when its claim side or source side names a speaker ("swyx 说", "Harrison
 * said", "Julia 称") or carries an explicit `speaker:` field. The deterministic Gate
 * checks only that the attribution field is present when the source is multi-speaker;
 * it cannot prove the attribution is true — Main still verifies against the primary
 * source. A row that explicitly says the transcript is unattributed is exempt.
 */
const ATTRIBUTED_CLAIM = /(?:^|[\s，。、])([\p{L}][\p{L}\p{N}.'’_-]{1,40}?)\s*(?:说|称|表示|认为|指出|提到|强调|说|says|said|argues|notes|thinks)/u;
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

/**
 * Check the conditional speaker contract for a ledger against a multi-speaker source.
 * Returns the rows that attribute a statement to a speaker without declaring it through
 * `speaker:`; these are warnings (a reminder for Main to re-verify attribution), never a
 * hard Gate, because a name mentioned in prose is not proof of who spoke.
 */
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

/** Keep offsets/line numbers while masking non-content and approved rhetoric. */
function maskNoise(text) {
  const mask = s => s.replace(/[^\r\n]/g," ");
  return text.replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/gu,mask)
    .replace(/\x60[^\x60\n]*\x60/gu,mask)
    .replace(/!\[[^\]]*\]\([^)]*\)/gu,mask)
    .replace(/\[([^\]]*)\]\([^)]*\)/gu,(s,label)=>" "+label+mask(s.slice(label.length+1)));
}

/** Fold full-width digits/percent/latin to half-width 1:1 so text length and offsets stay stable. */
function foldWidth(text) {
  return text.replace(/[０-９Ａ-Ｚａ-ｚ％．，]/gu, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
}

function occurrences(scanned) {
  scanned = foldWidth(scanned);
  const claims=[];
  for (const {cls,source} of CLAIM_PATTERNS) {
    for (const m of scanned.matchAll(new RegExp(source,"gu"))) {
      let left=m.index,right=m.index+m[0].length;
      while(left>0&&!/[。！？；\r\n]/u.test(scanned[left-1]))left--;
      while(right<scanned.length&&!/[。！？；\r\n]/u.test(scanned[right]))right++;
      const sentence=scanned.slice(left,right);
      claims.push({cls,text:m[0],line:scanned.slice(0,m.index).split("\n").length,
        column:m.index-scanned.lastIndexOf("\n",m.index-1),
        sentence:sentence.trim(),context:normalizeClaim(sentence),
        offset:normalizeClaim(scanned.slice(left,m.index)).length});
    }
  }
  return claims.sort((a,b)=>a.line-b.line||a.column-b.column);
}

export function extractClaims(text) {
  return occurrences(maskNoise(text));
}

// Negation markers that, when they appear in a claim's sentence and are missing from the
// registered phrasing (or vice versa), indicate a polarity conflict.
const NEGATION_RE = /没有|没|未|不|无|并非|绝不|never|not\b|no\b|without|doesn['’]t|don['’]t|didn['’]t|isn['’]t|aren['’]t|won['’]t|can['’]t/iu;

// A number adjacent to a range connector is one endpoint of a range: `10–20人`,
// `95%–100%`. The whole range is the claim; a side covering only one endpoint is not
// equivalent coverage.
const RANGE_CONNECTOR = "–—~-至到";
const NUMBER_TOKEN = String.raw`\d[\d.,]*\s*(?:%|％|个百分点|万|亿|千|百|倍|家|人|名|个|台|次|年|月|天|周|个月|小时|分钟|秒)?`;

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

// Locate the whole range span (start,end in `context`) containing the claim token, if any.
function rangeSpanFor(claim) {
  const context=claim.context;
  const needle=normalizeClaim(claim.text);
  const right=claim.offset+needle.length;
  // Left endpoint: `NN<unit><connector>@claim`
  const leftRe=new RegExp("("+NUMBER_TOKEN+")\\s*["+RANGE_CONNECTOR+"]\\s*$","u");
  const before=context.slice(0,claim.offset);
  const leftMatch=leftRe.exec(before);
  if(leftMatch){
    const start=leftMatch.index;
    // Extend to the right endpoint end (could be this claim's token or beyond).
    const rest=context.slice(claim.offset);
    const rightEnd=claim.offset+rest.match(new RegExp("^"+NUMBER_TOKEN,"u"))?.[0].length||right;
    return [start,Math.max(rightEnd,right)];
  }
  // Right endpoint: `@claim<connector>NN<unit>`
  const afterStart=right;
  const afterRe=new RegExp("^\\s*["+RANGE_CONNECTOR+"]\\s*("+NUMBER_TOKEN+")","u");
  const afterMatch=afterRe.exec(context.slice(afterStart));
  if(afterMatch){
    const end=afterStart+afterMatch[0].length;
    // find the left endpoint start for the left number adjacent to the connector
    const beforeMatch=new RegExp("("+NUMBER_TOKEN+")\\s*$","u").exec(before);
    const start=beforeMatch?beforeMatch.index:claim.offset;
    return [start,end];
  }
  return null;
}

// Punctuation and coordination connectors delimit a local clause. A clause is the scope
// for subject identity and negation: `甲增长29%，乙没有增长` has two clauses, so the
// second clause's negation does not taint the first claim; `甲增长29%而乙增长29%` is two
// coordinated clauses with different subjects.
const CLAUSE_PUNCT = /[，,；;：:、]/u;
const CONNECTOR_RE = /并且|而且|但是|不过|同时|随后|然后|接着|之后|后来|另外|以及|还有|而|却|又|再|也/gu;
function clauseOf(claim) {
  const context = claim.context;
  const boundaryAt = (index) => CLAUSE_PUNCT.test(context[index]) || context[index] === " " || context[index] === "\t";
  let start = claim.offset;
  while (start > 0 && !boundaryAt(start - 1)) start -= 1;
  let end = claim.offset;
  while (end < context.length && !boundaryAt(end)) end += 1;
  // Split the punctuation-bounded segment further at coordination connector words.
  let subStart = start;
  let subEnd = end;
  const scan = context.slice(start, end);
  CONNECTOR_RE.lastIndex = 0;
  for (const m of scan.matchAll(CONNECTOR_RE)) {
    const absStart = start + m.index;
    const absEnd = absStart + m[0].length;
    if (absStart >= claim.offset) { subEnd = Math.min(subEnd, absStart); break; }
    if (absEnd <= claim.offset) subStart = Math.max(subStart, absEnd);
  }
  return { start: subStart, end: subEnd, text: context.slice(subStart, subEnd) };
}

// Approximation qualifiers immediately before a claim token (`约29%`) and approximations
// immediately after it (`29%左右`) must both be preserved by a covering side.
const APPROX_RE = /(?:大约|约|将近|近|超过|不到|逾|不少于|不多于|至多|至少|左右|≈|~|≥|≤|>|<)/u;
const APPROX_POSTFIX_RE = /^(?:左右|上下|前后|以上|以下|以内|以外|之外|出头|开外|余|多|来)/u;

export function uncoveredClaims(draftText, rows) {
  let scanned=maskNoise(draftText);
  const sides=[];
  for(const row of rows){
    if(/^rhetoric\b/iu.test(row.source)){
      // Every equivalent phrasing registered on a rhetoric row is masked; otherwise
      // the unmasked alternative would be falsely reported as an uncovered claim.
      for(const phrasing of row.alternatives ?? [row.claim]) {
        if(phrasing)scanned=scanned.split(phrasing).join(phrasing.replace(/[^\r\n]/g," "));
      }
    }else{
      for(const phrasing of row.alternatives ?? [row.claim]) {
        if(phrasing)sides.push(normalizeClaim(phrasing.replace(/[。！？；]+$/u,"")));
      }
    }
  }
  const claims=occurrences(scanned);
  // A side that matches claims in different clauses with DIFFERENT subjects is a generic
  // phrase (e.g. "增长29%" covering both "甲增长29%" and "乙增长29%" whether separated by
  // 、 而 ， or a sentence end). It cannot cover any of them. Multiple numbers in the same
  // clause (e.g. "用户从10人增至20人") share one clause subject and are not generic, and a
  // full subject+claim phrase repeated on the same subject (e.g. "甲增长29%，随后甲增长29%")
  // has the same clause subject and remains valid.
  const clauseByClaim = new Map();
  for (const claim of claims) clauseByClaim.set(claim, clauseOf(claim));
  // The clause subject is the clause text before the first claim token in that clause
  // (all claims sharing the same context and clause boundaries share its subject).
  const clauseSubject = (claim) => {
    const clause = clauseByClaim.get(claim);
    const first = claims.find((c) => {
      if (c.context !== claim.context) return false;
      const other = clauseByClaim.get(c);
      return other.start === clause.start && other.end === clause.end && c.offset <= claim.offset;
    });
    return clause.text.slice(0, (first ?? claim).offset - clause.start);
  };
  const generic=new Set();
  for(const side of sides){
    const subjects=new Set();
    for(const claim of claims){
      if(sideStart(claim,side)>=0) subjects.add(clauseSubject(claim));
    }
    if(subjects.size>1&&!CLAUSE_PUNCT.test(side))generic.add(side);
  }
  const covered=(claim,side)=>{
    if(generic.has(side))return false;
    const needle=normalizeClaim(claim.text);
    // A bare numeric token (e.g. "29%") is never coverage; a complete English phrase
    // ("300 million uses") that happens to equal the token is. Contextual wording is a
    // side that is longer than the token OR contains non-numeric words.
    if(side.length<=needle.length&&/^[0-9.,%]*(?:个百分点|万|亿|千|百|PB|TB|GB|MB|KB|倍|家|人|名|个|台|次|年|月|天|周|个月|小时|分钟|秒)?$/u.test(side))return false;
    const at=sideStart(claim,side);
    if(at<0)return false;
    // Direction sign: if a sign immediately precedes the claim token, the side must include
    // that sign with the token (a positive phrase cannot cover -29%).
    const beforeChar=claim.context[claim.offset-1];
    if(beforeChar&&/[-−+]/u.test(beforeChar)){
      if(!side.includes(beforeChar+needle))return false;
    }
    // Approximation qualifier immediately before or after the token must be preserved.
    const clause=clauseByClaim.get(claim);
    const clauseBeforeToken=clause.text.slice(0,claim.offset-clause.start);
    const approx=APPROX_RE.test(clauseBeforeToken);
    if(approx&&!APPROX_RE.test(side))return false;
    const afterToken=clause.text.slice(claim.offset-clause.start+needle.length);
    const postfix=APPROX_POSTFIX_RE.exec(afterToken);
    if(postfix&&!side.includes(postfix[0]))return false;
    // Range: a side that covers one endpoint must cover the whole range.
    const range=rangeSpanFor(claim);
    if(range){
      const [start,end]=range;
      if(at>start||at+side.length<end)return false;
    }
    // Explicit negation conflict: the local clause's polarity must match the polarity of
    // the side's overlap with that clause (so an unrelated negation in another clause of
    // a whole-sentence side neither taints nor masks the claim).
    const clauseNeg=NEGATION_RE.test(clause.text);
    const overlap=claim.context.slice(Math.max(at,clause.start),Math.min(at+side.length,clause.end));
    const sideNeg=NEGATION_RE.test(overlap);
    if(clauseNeg!==sideNeg)return false;
    return true;
  };
  const seen=new Map();
  for(const claim of claims){
    if(sides.some(side=>covered(claim,side)))continue;
    const {context,offset,...issue}=claim;
    const key=JSON.stringify([claim.cls,claim.text,context]);
    if(!seen.has(key))seen.set(key,issue);
  }
  return [...seen.values()];
}
/** One deterministic coverage decision, shared by diagnostic and atomic freeze.
 * Coverage is not evidence of truth or of an actual native Skill invocation.
 */
// Pull the numeric value and its unit (`5,414 家`, `19.3 个百分点`, `300 million uses`).
function numericCore(text) {
  const t = normalizeClaim(text);
  const m = /^(\d+(?:\.\d+)?)([a-zA-Z%\u4e00-\u9fff]*)/u.exec(t);
  return m ? m[1] + m[2] : t;
}
function candidatesFor(claim, rows) {
  const core = numericCore(claim.text);
  const out = [];
  const value = /^\d+(?:\.\d+)?/u.exec(core)?.[0] ?? core;
  const valueRe = new RegExp(`(?<![\\d.])${value.replace(/\./g, "\\.")}(?![\\d.])`, "u");
  for (const row of rows) {
    if (/^rhetoric\b/iu.test(row.source)) continue;
    for (const alt of row.alternatives ?? [row.claim]) {
      const a = normalizeClaim(alt);
      // Same numeric value and unit in different context is a candidate to inspect,
      // not an automatic match: a candidate never auto-covers.
      if (valueRe.test(a) && a.includes(core.slice(value.length))) {
        // A candidate that omits the claim's surrounding subject is only a lead, not a
        // same-fact suggestion: the caller must re-check the source before registering
        // an alias. Flag that ambiguity so --suggest never silently recommends reuse.
        const candidateSubject = a.slice(0, Math.max(0, a.indexOf(core))).trim();
        const normalizedSentence = normalizeClaim(claim.sentence ?? "");
        const claimSubject = normalizedSentence.slice(0, Math.max(0, normalizedSentence.indexOf(normalizeClaim(claim.text)))).trim();
        const differentSubject = Boolean(claimSubject) && Boolean(candidateSubject) && candidateSubject !== claimSubject;
        out.push({ id: row.id ?? null, claim: alt, source: row.source, reason: differentSubject ? "same numeric value but different subject context; re-check before reuse" : "same numeric value in different context", ambiguous: differentSubject });
      }
    }
  }
  return out;
}
export function checkClaimCoverage(draft, brief, {all = false, suggest = false} = {}) {
  const ledger = extractLedgerRows(brief);
  const fail = (message, extra = {}) => ({ ok: false, errors: [message], ...extra });
  if (!ledger.found) return fail("understanding-brief.md has no 允许援引的事实 ledger section");
  if (ledger.malformed.length) {
    const first = ledger.errors?.[0];
    const detail = first ? ` (line ${first.line}, ${first.code}: ${first.raw}; fix: ${first.fix})` : " " + ledger.malformed[0];
    return fail("ledger row missing source span / derived / rhetoric:" + detail, {
      ledger_errors: ledger.errors ?? [],
    });
  }
  const uncovered = uncoveredClaims(draft, ledger.rows);
  const byClass = {};
  for (const { cls } of uncovered) byClass[cls] = (byClass[cls] ?? 0) + 1;
  if (uncovered.length) {
    const summary = Object.entries(byClass).map(([cls, count]) => cls + " " + count).join(", ");
    const issues = uncovered.map(claim => {
      const candidates = candidatesFor(claim, ledger.rows);
      return {
        ...claim,
        reason: candidates.length ? "ledger has same numeric value in different context" : "no matching ledger row",
        candidates: candidates.slice(0, 6),
        ambiguous: candidates.some(c => c.ambiguous) || candidates.length > 1,
      };
    });
    const groups = groupIssues(issues);
    return fail(uncovered.length + " claim(s) not covered by the ledger (" + summary + ")", {
      uncovered: (all ? uncovered : uncovered.slice(0, 5)).map(c => c.cls + ": " + c.text),
      issues: all ? issues : issues.slice(0, 5),
      groups: suggest ? groups : groups.slice(0, 5),
      uncovered_count: uncovered.length,
      by_class: byClass,
      ledger_rows: ledger.rows.length,
    });
  }
  return { ok: true, ledger_rows: ledger.rows.length, scanned_claims: extractClaims(draft).length };
}
function groupIssues(issues) {
  const map = new Map();
  for (const issue of issues) {
    const key = numericCore(issue.text) + "|" + issue.cls;
    if (!map.has(key)) map.set(key, { value: issue.text, cls: issue.cls, issues: [], candidates: [], ambiguous: false });
    const group = map.get(key);
    group.issues.push({ line: issue.line, column: issue.column, sentence: issue.sentence, text: issue.text });
    if (issue.candidates?.length) {
      for (const c of issue.candidates) if (!group.candidates.some(x => x.claim === c.claim)) group.candidates.push(c);
    }
    if (issue.ambiguous) group.ambiguous = true;
  }
  return [...map.values()];
}
