#!/usr/bin/env bun
/** Article-local retrieval index. Exact request URL + immutable content hash; no network.
 * Source truth and freshness still require Main's judgement, not a cache hit.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, unlinkSync, writeFileSync } from "node:fs";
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
  if(!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug??"")||!["find","record","forget","manifest"].includes(op)||!rawUrl)
    throw Error("usage: source-cache.mjs <date-slug> find <url> | record <url> <material-relative-file> <method> <coverage> | forget <url> <id> | manifest <results.json>");
  if(op==="manifest"){
    if(args.length)throw Error("manifest accepts only <results.json> relative to post directory");
    const base=realpathSync(postDir(slug));
    const input=JSON.parse(readFileSync(resolve(base,rawUrl),"utf8"));
    console.log(JSON.stringify(summarizeAcquisitionResults(Array.isArray(input)?input:input.results??[],{baseDir:base})));
    return;
  }
  const url=urlKey(rawUrl),key=digest(url),base=realpathSync(postDir(slug)),root=resolve(base,"material");
  if(op==="find"&&!existsSync(root)){console.log(JSON.stringify({status:"miss",records:[]}));return;}
  mkdirSync(root,{recursive:true,mode:0o700});
  if(realpathSync(root)!==root)throw Error("unsafe material directory");
  const dir=resolve(root,".source-index");
  mkdirSync(dir,{recursive:true,mode:0o700});
  if(realpathSync(dir)!==dir)throw Error("unsafe source index");
  if(op==="forget"){
    const [id]=args;
    if(args.length!==1||!/^[a-f0-9]{64}$/u.test(id??"")) throw Error("forget requires the exact record id from find");
    const file=resolve(dir,key+"-"+id+".json");
    if(!lstatSync(file).isFile() || JSON.parse(readFileSync(file,"utf8")).url!==url) throw Error("invalid source index record");
    unlinkSync(file);
    console.log(JSON.stringify({status:"forgotten",id}));return;
  }
  if(op==="record"){
    const [path,method,coverage]=args;
    if(args.length!==3||!path||!method?.trim()||!coverage?.trim()||method.length>120||coverage.length>500)throw Error("record requires file, method and bounded coverage description");
    const material=localMaterial(root,path);
    if(material.relative.startsWith(".source-index"+sep))throw Error("cannot index index records as source material");
    const record={url,path:material.relative,sha256:material.sha256,method,coverage,recorded_at:new Date().toISOString()};
    const id=digest(JSON.stringify([url,record.path,record.sha256,method,coverage]));
    const file=resolve(dir,key+"-"+id+".json");
    if(!existsSync(file))writeFileSync(file,JSON.stringify(record)+"\n",{flag:"wx",mode:0o600});
    if(!lstatSync(file).isFile())throw Error("invalid source index record");
    console.log(JSON.stringify({status:"recorded",id,...JSON.parse(readFileSync(file,"utf8"))}));return;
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
    records.push({...row,status,id:name.slice(key.length+1,-5)});
  }
  records.sort((a,b)=>String(b.recorded_at).localeCompare(String(a.recorded_at)));
  console.log(JSON.stringify({status:records.some(r=>r.status==="available")?"hit":"miss",records:records.slice(0,8),record_count:records.length,
    instruction:"Check coverage and freshness before reuse; read actual source, not this index, as evidence."}));
}
/**
 * Summarize batch retrieval outcomes. Never treats partial success as full completion; only
 * retries failed/missing items on the next attempt and routes repeated failures to an alternate method.
 */
export function summarizeAcquisitionResults(rows, { baseDir } = {}){
  const results=Array.isArray(rows)?rows:[];
  const byStatus={succeeded:[],failed:[],missing:[]};
  const seen=new Set();
  const checkedFile=(relPath)=>{
    if(typeof relPath!=="string"||!relPath.trim())return {ok:false,reason:"no local file path recorded"};
    const root=baseDir?resolve(baseDir):process.cwd();
    const abs=resolve(root,relPath);
    const rel=relative(root,abs);
    if(!rel||rel===".."||rel.startsWith(".."+sep)||isAbsolute(rel))return {ok:false,reason:"path escapes baseDir"};
    try{
      const st=lstatSync(abs);
      if(!st.isFile())return {ok:false,reason:"not a regular file"};
      if(st.size<=0)return {ok:false,reason:"empty file on disk"};
      return {ok:true,path:abs,size_bytes:st.size};
    }catch{return {ok:false,reason:"file not present on disk"};}
  };
  const unindexed=[];
  for(let rowIdx=0;rowIdx<results.length;rowIdx++){
    const row=results[rowIdx];
    const rawId=String(row?.id??row?.url??"").trim()||(typeof row?.path==="string"?row.path.trim():"");
    if(!rawId){
      // Records without an identifier cannot be verified or deduplicated: keep as unindexed failures, never skip.
      unindexed.push({ index: rowIdx, row_no: rowIdx + 1, reason: "record has no id/url/path identifier" });
      byStatus.failed.push({ id: `(no-id row ${rowIdx + 1})`, reason: `unverifiable row without identifier (status=${String(row?.status??"unknown")}, http_status=${row?.http_status??"n/a"})` });
      continue;
    }
    if(seen.has(rawId))continue;
    const id=rawId;
    seen.add(id);
    const declared=String(row?.status??"").toLowerCase();
    const claimedOk=declared==="ok"||declared==="succeeded"||row?.ok===true;
    // Missing / not downloaded is a distinct category from attempted-and-failed.
    if(declared==="missing"||declared==="not_downloaded"||declared==="unattempted"){
      byStatus.missing.push({id,reason:String(row?.reason??"not downloaded").slice(0,200)});
      continue;
    }
    if(claimedOk){
      const disk=checkedFile(row?.path);
      if(disk.ok){byStatus.succeeded.push({id,path:row.path,absolute_path:disk.path,verified_size_bytes:disk.size_bytes});}
      else if(disk.reason==="file not present on disk"||disk.reason==="no local file path recorded"){
        // Claimed downloaded but not on disk -> missing deliverable, never complete.
        byStatus.missing.push({id,path:row?.path??null,reason:"claimed success but file missing on disk"});
      }else{
        byStatus.failed.push({id,path:row?.path??null,reason:disk.reason});
      }
      continue;
    }
    byStatus.failed.push({id,reason:String(row?.reason??row?.error??"download failed").slice(0,200),http_status:row?.http_status??null});
  }
  const expectedCount=seen.size+unindexed.length;
  return {
    expected:expectedCount,
    succeeded:byStatus.succeeded.length,
    failed:byStatus.failed.length,
    missing:byStatus.missing.length,
    complete:expectedCount>0&&byStatus.succeeded.length===expectedCount&&byStatus.failed.length===0&&byStatus.missing.length===0,
    succeeded_items:byStatus.succeeded,
    failures:byStatus.failed,
    missing_items:byStatus.missing,
    missing_ids:byStatus.missing.map(m=>m.id),
    unindexed_records:unindexed,
    failed_ids:byStatus.failed.map(f=>f.id),
    instruction:expectedCount>0&&byStatus.succeeded.length===expectedCount
      ?"All requested items verified on disk as non-empty regular files."
      :`Only ${byStatus.succeeded.length}/${expectedCount} verified on disk (${byStatus.failed.length} failed, ${byStatus.missing.length} missing). Retry ONLY missing/failed items; switch route after repeated 403/timeout or mark unverified — never report full completion.`,
  };
}
if(import.meta.main){try{main(process.argv.slice(2));}catch(error){console.error("source-cache: "+error.message);process.exitCode=2;}}
