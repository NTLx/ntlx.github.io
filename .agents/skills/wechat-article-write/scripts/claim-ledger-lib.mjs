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
 */
const CLAIM_PATTERNS = [
  { cls: "quantity", source: String.raw`\d+(?:\.\d+)?\s*(?:%|％|万|亿|千|百|PB|TB|GB|MB|倍|个|名|人|台|次)` },
  { cls: "duration", source: String.raw`[几数半][周月年天日]|\d+\s*(?:周|月|天|小时|分钟|秒|个?季度)` },
  { cls: "year", source: String.raw`\d{4}\s*年` },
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
  const facts = new Map();
  for (const line of section.body.split(/\r?\n/u)) {
    const item = /^\s*[-*]\s+(.*\S)\s*$/u.exec(line);
    if (!item) continue;
    const raw = item[1];
    const arrow = /←|<-/u.exec(raw);
    if (!arrow || !raw.slice(0,arrow.index).trim() || !raw.slice(arrow.index+arrow[0].length).trim() || /^(?:derived|rhetoric)\s*:?\s*$/iu.test(raw.slice(arrow.index+arrow[0].length).trim())) {
      malformed.push(raw);
      continue;
    }
    const left=raw.slice(0,arrow.index).trim(), source=raw.slice(arrow.index+arrow[0].length).trim();
    const identified=/^\[(F[0-9]+)\]\s+(.+)$/u.exec(left);
    const alias=/^fact:(F[0-9]+)$/u.exec(source);
    if ((left.startsWith("[F")&&!identified)||(source.startsWith("fact:")&&!alias)||(identified&&(alias||/^rhetoric\b/iu.test(source)||facts.has(identified[1])))){
      malformed.push(raw);continue;
    }
    const claimText=identified?identified[2]:left;
    // `|` splits equivalent phrasings; an empty segment is a malformed row, not a pass.
    const alternatives=claimText.split(/\s*\|\s*/u).map(part=>part.trim());
    if (alternatives.some(part=>!part) || claimText.includes("|") && alternatives.length===1) { malformed.push(raw); continue; }
    const row={claim:claimText,alternatives,source,raw,...(identified?{id:identified[1]}:{}),...(alias?{fact:alias[1]}:{})};
    if(identified)facts.set(identified[1],row);
    rows.push(row);
  }
  const resolved=rows.filter(row=>{
    if(!row.fact)return true;
    const fact=facts.get(row.fact);
    if(!fact){malformed.push(row.raw);return false;}
    row.source=fact.source; // same evidence; never a rhetoric exemption
    return true;
  });
  return { found: true, rows:resolved, malformed };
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

function occurrences(scanned) {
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

function coversOccurrence(claim,side) {
  const needle=normalizeClaim(claim.text);
  // Require contextual wording at this occurrence, never a global marker allowlist.
  if(side.length<=needle.length)return false;
  let at=claim.context.indexOf(side);
  while(at>=0){
    if(at<=claim.offset&&at+side.length>=claim.offset+needle.length)return true;
    at=claim.context.indexOf(side,at+1);
  }
  return false;
}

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
  const seen=new Map();
  for(const claim of occurrences(scanned)){
    if(sides.some(side=>coversOccurrence(claim,side)))continue;
    const {context,offset,...issue}=claim;
    const key=JSON.stringify([claim.cls,claim.text,context]);
    if(!seen.has(key))seen.set(key,issue);
  }
  return [...seen.values()];
}
/** One deterministic coverage decision, shared by diagnostic and atomic freeze.
 * Coverage is not evidence of truth or of an actual native Skill invocation.
 */
export function checkClaimCoverage(draft, brief, {all=false}={}) {
  const ledger = extractLedgerRows(brief);
  const fail = (message, extra={}) => ({ok:false,errors:[message],...extra});
  if (!ledger.found) return fail("understanding-brief.md has no 允许援引的事实 ledger section");
  if (ledger.malformed.length) return fail("ledger row missing source span / derived / rhetoric: " + ledger.malformed[0]);
  const uncovered = uncoveredClaims(draft, ledger.rows);
  const byClass = {};
  for (const {cls} of uncovered) byClass[cls] = (byClass[cls] ?? 0) + 1;
  if (uncovered.length) {
    const summary=Object.entries(byClass).map(([cls,count])=>cls+" "+count).join(", ");
    return fail(uncovered.length+" claim(s) not covered by the ledger ("+summary+")", {
      uncovered:(all?uncovered:uncovered.slice(0,5)).map(c=>c.cls+": "+c.text),
      issues:all?uncovered:uncovered.slice(0,5),
      uncovered_count:uncovered.length,by_class:byClass,ledger_rows:ledger.rows.length
    });
  }
  return {ok:true,ledger_rows:ledger.rows.length,scanned_claims:extractClaims(draft).length};
}
