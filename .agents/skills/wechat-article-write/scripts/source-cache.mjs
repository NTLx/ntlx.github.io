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
    throw Error("usage: source-cache.mjs <date-slug> find <url> | record <url> <material-relative-file> <method> <coverage>");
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
try{main(process.argv.slice(2));}catch(error){console.error("source-cache: "+error.message);process.exitCode=2;}
