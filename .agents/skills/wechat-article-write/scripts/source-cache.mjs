#!/usr/bin/env bun
/** Article-local retrieval index. Exact request URL + immutable content hash; no network.
 * Source truth and freshness still require Main's judgement, not a cache hit.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { resolve, relative, sep, isAbsolute } from "node:path";
import { createHash } from "node:crypto";
import { postDir, assertProjectCwd } from "./path-resolver.mjs";
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
function urlKey(value){
  const u=new URL(value);
  if(!["https:","http:"].includes(u.protocol)||u.username||u.password)throw Error("source must be an HTTP(S) URL without credentials");
  return u.href;
}
function localMaterial(root,path){
  if(isAbsolute(path))throw Error("material path must be relative to material/");
  const file=resolve(root,path),rel=relative(root,file);
  if(!rel||rel===".."||rel.startsWith(".."+sep)||isAbsolute(rel)||realpathSync(file)!==file||!lstatSync(file).isFile())throw Error("unsafe material file");
  return {file,relative:rel,sha256:digest(readFileSync(file))};
}
function main([slug,op,rawUrl,...args]){
  assertProjectCwd();
  if(!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug??"")||!["find","record"].includes(op)||!rawUrl)
    throw Error("usage: source-cache.mjs <date-slug> find <url> | record <url> <material-relative-file> <method> <coverage> | manifest <results.json>");
  if(op==="manifest"){
    const base=realpathSync(postDir(slug));
    const input=JSON.parse(readFileSync(resolve(base,rawUrl),"utf8"));
    console.log(JSON.stringify(summarizeAcquisitionResults(Array.isArray(input)?input:input.results??[])));
    return;
  }
  const url=urlKey(rawUrl),key=digest(url),base=realpathSync(postDir(slug)),root=resolve(base,"material");
  if(op==="find"&&!existsSync(root)){console.log(JSON.stringify({status:"miss",records:[]}));return;}
  mkdirSync(root,{recursive:true,mode:0o700});
  if(realpathSync(root)!==root)throw Error("unsafe material directory");
  const dir=resolve(root,".source-index");
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(realpathSync(dir)!==dir)throw Error("unsafe source index");
  if(op==="record"){
    const [path,method,coverage]=args;
    if(args.length!==3||!path||!method?.trim()||!coverage?.trim()||method.length>120||coverage.length>500)throw Error("record requires file, method and bounded coverage description");
    const material=localMaterial(root,path);
    if(material.relative.startsWith(".source-index"+sep))throw Error("cannot index index records as source material");
    const record={url,path:material.relative,sha256:material.sha256,method,coverage,recorded_at:new Date().toISOString()};
    const name=key+"-"+digest(JSON.stringify(record))+".json";
    writeFileSync(resolve(dir,name),JSON.stringify(record)+"\n",{flag:"wx",mode:0o600});
    console.log(JSON.stringify({status:"recorded",...record}));return;
  }
  if(args.length)throw Error("find accepts only the URL");
  const records=[];
  for(const name of readdirSync(dir).filter(name=>name.startsWith(key+"-")&&name.endsWith(".json"))){
    const file=resolve(dir,name);
    if(!lstatSync(file).isFile())throw Error("invalid source index record");
    const row=JSON.parse(readFileSync(file,"utf8"));
    if(row.url!==url||typeof row.path!=="string")throw Error("invalid source index record");
    let status="unavailable";
    try{status=localMaterial(root,row.path).sha256===row.sha256?"available":"changed";}catch{}
    records.push({...row,status});
  }
  records.sort((a,b)=>String(b.recorded_at).localeCompare(String(a.recorded_at)));
  console.log(JSON.stringify({status:records.some(r=>r.status==="available")?"hit":"miss",records:records.slice(0,8),record_count:records.length,
    instruction:"Check coverage and freshness before reuse; read actual source, not this index, as evidence."}));
}
/**
 * Summarize batch retrieval outcomes. Never treats partial success as full completion; only
 * retries failed/missing items on the next attempt and routes repeated failures to an alternate method.
 */
export function summarizeAcquisitionResults(rows){
  const results=Array.isArray(rows)?rows:[];
  const byStatus={succeeded:[],failed:[],missing:[]};
  const seen=new Set();
  for(const row of results){
    const id=String(row?.id??row?.url??row?.path??"");
    if(!id||seen.has(id))continue; // dedupe by item identity/url
    seen.add(id);
    const ok=row?.status==="ok"||row?.status==="succeeded"||row?.ok===true;
    const hasFile=row?.path?existsSync(row.path):true;
    if(ok&&hasFile){
      // Validate non-empty local file if a path is given (and existence checked synchronously).
      const size=row?.bytes??(row?.path&&existsSync(row.path)?statSync(row.path).size:null);
      if(size===0){byStatus.failed.push({id,reason:"empty file",http_status:row?.http_status??null});continue;}
      byStatus.succeeded.push({id,path:row?.path??null,method:row?.method??null});
    }else{
      const reason=row?.reason??row?.error??(!hasFile?"file missing":"not downloaded");
      byStatus.failed.push({id,reason:String(reason).slice(0,200),http_status:row?.http_status??null});
    }
  }
  const expectedCount=results.length===0?0:seen.size;
  return {
    expected:expectedCount,
    succeeded:byStatus.succeeded.length,
    failed:byStatus.failed.length,
    missing:byStatus.missing.length,
    complete:expectedCount>0&&byStatus.succeeded.length===expectedCount,
    failures:byStatus.failed,
    missing_items:byStatus.missing,
    instruction:byStatus.succeeded.length===expectedCount&&expectedCount>0
      ?"All requested items verified on disk."
      :`Only ${byStatus.succeeded.length}/${expectedCount} acquired. Retry ONLY the failed/missing items; for repeated 403/timeout switch to an evidence-backed alternate route or explicitly mark unverified in materials.md — never report full completion.`,
  };
}
import { statSync } from "node:fs";
if(import.meta.main){try{main(process.argv.slice(2));}catch(error){console.error("source-cache: "+error.message);process.exitCode=2;}}
