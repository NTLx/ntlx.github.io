/** Read-only comparison. A digest identifies inputs, never editorial correctness or publish rights. */
import { collectVisualImages } from "./markdown-structure-lib.mjs";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { extractBody } from "./frontmatter-lib.mjs";
import { extractSubstantiveMarkdownBlockEntries } from "./content-parity-lib.mjs";
import { flattenHtml } from "./delivery-structure.mjs";
import { humanizerBodyPath } from "./humanizer-body-lib.mjs";
import { validateLedgerStructure } from "./ledger-structure.mjs";

const tokens = /https?:\/\/[^\s）)>\]，。]+|(?<!\d)(?:\d{4}-\d{2}-\d{2}(?!\d)|\d{4}[ \t]*年[ \t]*\d{1,2}[ \t]*月[ \t]*\d{1,2}[ \t]*日)|(?:SHA-\d+|OAuth\s+\d+(?:\.\d+)+|v\d+(?:\.\d+)+)|[+−-]?\d+(?:[.,]\d+)*[%％]?/gu;
function draftKey(match){
  const value=match[0],text=match.input;
  if(!/^[+−-]?\d+(?:[.,]\d+)*$/u.test(value))return evidenceKey(value);
  const prefix=text.slice(0,match.index).match(/[$¥￥€£]\s*$/u)?.[0].trim()??"";
  const suffix=text.slice(match.index+value.length).match(/^\s*((?:万亿|亿|万|千)?(?:美元|人民币|欧元|元|人|次|倍|吨|年|天|小时|分钟|秒|[%％]|(?:million|billion|USD|MB|GB|KB|M|B)\b)|万亿|亿|万)/u)?.[1]??"";
  return prefix+evidenceKey(value)+suffix;
}
// Draft only. Do not convert currencies, percentages, scale or sign.
export function evidenceKey(value){
  const date=value.replace(/[ \t]/gu,"").match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/u);
  if(date){
    const iso=[date[1],date[2].padStart(2,"0"),date[3].padStart(2,"0")].join("-");
    const d=new Date(iso+"T00:00:00Z");
    if(Number.isFinite(+d)&&d.toISOString().startsWith(iso))return iso;
  }
  return /^[+−-]?[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?[%％]?$/u.test(value)?value.replaceAll(",",""):value;
}

function differences(source, target, direction, issues) {
  const key=direction==="draft_only"?draftKey:m=>m[0].endsWith("日")?m[0].replace(/[ \t]/gu,""):m[0];
  const known = new Set(Array.from(target.matchAll(tokens),key));
  for (const m of source.matchAll(tokens)) {
    if (known.has(key(m))) continue;
    issues.push({kind: m[0].startsWith("http") ? "url" : "number", direction,
      text:m[0].slice(0,160), offset:m.index, context:source.slice(Math.max(0,m.index-24),m.index+48)});
  }
}

// Keep substantive discrepancies first. Offsets locate every candidate in the compared text.
export function groupReviewHints(issues,source,direction){
  for(const kind of ["inline_urls","figure_labels"]){
    const matches=issues.filter(x=>x.direction===direction && (kind==="inline_urls"
      ? direction==="draft_only" && x.kind==="url"
      : x.kind==="number" && /^\d{1,3}$/u.test(x.text)
        && /(?:\bFig(?:ure)?\.?|图)[ \t]*$/iu.test(source.slice(Math.max(0,x.offset-16),x.offset))
        && /^(?:$|[\s:：、，。)）])/u.test(source.slice(x.offset+x.text.length))));
    if(matches.length<2)continue;
    const grouped=new Set(matches);
    const rest=issues.filter(x=>!grouped.has(x));
    issues.length=0;
    issues.push(...rest,{kind,direction,count:matches.length,offsets:matches.map(x=>x.offset),
      text:kind==="inline_urls"?"Verify every link and its attribution in the draft.":"Check every figure number against its source and caption."});
  }
}

export function layoutIssues(markdown, html) {
  const entries = extractSubstantiveMarkdownBlockEntries(markdown);
  const {normalized,reviewText} = flattenHtml(html);
  const visible = normalized.replace(/\x00(?:IMG|CODE)_\d+\x00/gu," ");
  const issues = [];
  for (const entry of entries) {
    if (entry.kind === "table") {
      // Even equal sets of values may belong to different rows or periods.
      const rows = entry.display_rows ?? entry.rows;
      const absent = rows.slice(1).flat().filter(c=>c && !visible.includes(c.replace(/\s+/gu,"")));
      issues.push({kind:"table",lines:entry.lines,rows:rows.length-1,
        absent_count:absent.length,examples:absent.slice(0,3).map(c=>c.slice(0,80))});
    }
    for (const code of entry.code_spans ?? []) {
      if (!visible.includes(code.replace(/\s+/gu,""))) issues.push({kind:"inline_code",lines:entry.lines,text:code.slice(0,120)});
    }
  }
  const text = entries.filter(e=>e.kind!=="code").map(e=>e.kind==="table"?(e.display_rows??e.rows).flat().join(" "):e.kind==="html"?e.text:e.review_text||e.text).join("\n");
  const readable = reviewText.replace(/\x00CODE_\d+\x00/gu," ");
  differences(text,readable,"source_only",issues);
  differences(readable,text,"html_only",issues);
  const captions=new Set(collectVisualImages(markdown).map(m=>(m.alt??"").trim()));
  const notes=issues.filter(x=>{
    if(x.direction!=="html_only"||x.kind!=="number")return false;
    const line=readable.slice(readable.lastIndexOf("\n",x.offset-1)+1).split("\n",1)[0].trim();
    return captions.has(line)||/^(?:\d{1,2}:)?\d{1,2}:[0-5]\d$/u.test(line);
  });
  if(notes.length){
    const grouped=new Set(notes);
    const rest=issues.filter(x=>!grouped.has(x));
    issues.length=0;
    issues.push(...rest,{kind:"caption_or_time",direction:"html_only",count:notes.length,
      offsets:notes.map(x=>x.offset),text:"Verify caption values and standalone timestamps against the source."});
  }
  // Group isolated short labels only. Never auto-approve or hide changed quantities.
  const labels=issues.filter(x=>x.direction==="html_only" && x.kind==="number" && /^\d{1,2}$/u.test(x.text)
    && /^\s*$/u.test(readable.slice(readable.lastIndexOf("\n",x.offset-1)+1,x.offset))
    && /^[ \t]*$/u.test(readable.slice(x.offset+x.text.length).split("\n",1)[0]));
  if(labels.length>1){
    const grouped=new Set(labels);
    const rest=issues.filter(x=>!grouped.has(x));
    issues.length=0;
    issues.push(...rest,{kind:"possible_labels",direction:"html_only",count:labels.length,
      text:"Check isolated labels against headings, lists and numeric claims.",offsets:labels.map(x=>x.offset),values:[...new Set(labels.map(x=>x.text))]});
  }
  groupReviewHints(issues,readable,"html_only");
  return issues;
}

export function reviewTask(base, id, token, reviewed, {persist=true}={}) {
  const files = {};
  function read(path) { return files[path] = readFileSync(resolve(base,path),"utf8"); }
  const issues = [];
  if (id === "build.layout") {
    const names = readdirSync(base).filter(n=>/^article-wechat-source_排版_.+\([^()]+\)\.html$/u.test(n));
    if (names.length !== 1) return null; // Native discovery rejects absent/ambiguous pairs.
    for (const item of layoutIssues(read("article-wechat-source.md"),read(names[0]))) issues.push(item);
    const preview = names[0].replace(/\.html$/u,"_预览.html");
    if (existsSync(resolve(base,preview))) read(preview);
  } else if (id === "draft.write" || id === "humanization.humanize") {
    const brief = read("understanding-brief.md");
    const ledger = validateLedgerStructure(brief);
    if (!ledger.ok) return ledger;
    const draft = read("draft.md");
    if (id === "draft.write") {
      const title = draft.match(/^(?:title|summary):.*$/gm) ?? [];
      const comparison=[...title,extractBody(draft).replace(/^[ \t]{0,3}\d{1,2}[.)][ \t]+/gmu,"")].join("\n");
      differences(comparison,ledger.speaker_check_rows.map(r=>r.claim).join("\n"),"draft_only",issues);
      // Group only trailing bibliography links; preserve the complete list for review.
      const heading=[...comparison.matchAll(/^##[ \t]+(.+?)\s*$/gmu)].at(-1);
      if (heading?.[1]==="参考资料") {
        const links=issues.filter(x=>x.kind==="url" && x.offset>heading.index);
        if(links.length>1){
          const linkSet=new Set(links);
          const other=issues.filter(x=>!linkSet.has(x));
          issues.length=0;
          issues.push(...other,{kind:"reference_urls",direction:"draft_only",count:links.length,
            text:"Verify every bibliography link in draft.md against the collected sources.",offset:heading.index});
        }
      }
      groupReviewHints(issues,comparison,"draft_only");
    } else {
      const body = read(humanizerBodyPath(base,token));
      differences(body,extractBody(draft),"added",issues);
      differences(extractBody(draft),body,"removed",issues);
    }
  } else return null;
  const digest = createHash("sha256").update(JSON.stringify([id,token,files])).digest("hex");
  if (reviewed === digest || (!reviewed && !issues.length)) return null;
  const report = {code:"AGENT_REVIEW",action:id,review_digest:digest,issue_count:issues.length,
    message:"Inspect source and output, including subject, timing, attribution, links and every table row. Correct defects and retry. If faithful, repeat completion with --reviewed DIGEST. Never acknowledge unresolved uncertainty.",
    issues:issues.slice(0,6)};
  if (persist && issues.length > 6) {
    report.details_file = resolve(base,".agent-review.json");
    writeFileSync(report.details_file,JSON.stringify({...report,issues},null,2)+"\n",{mode:0o600});
  }
  return report;
}
