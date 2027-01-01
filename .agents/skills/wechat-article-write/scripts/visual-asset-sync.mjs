/** Integrate explicit native compression outputs; never compress or infer a missing result.
 * Validate all mappings before editing, then use idempotent moves and AST image spans.
 */
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,realpathSync,lstatSync,statSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,relative,sep,dirname,basename,extname} from "node:path";
const sha256=path=>createHash("sha256").update(readFileSync(path)).digest("hex");
import {collectVisualImages,assertVisualTextParity} from "./visual-draft-lib.mjs";
import {imageMime} from "./image-asset-lib.mjs";
import sharp from "sharp";
export function syncCompressionResults(base){
  const resultsPath=resolve(base,"compression-results.json");
  if(!existsSync(resultsPath))return {changed:0};
  const raw=JSON.parse(readFileSync(resultsPath,"utf8"));
  const rows=Array.isArray(raw)?raw:Array.isArray(raw?.files)?raw.files:[raw];
  const visualPath=resolve(base,"visual-draft.md"), outlinePath=resolve(base,"imgs/outline.md");
  const visual=readFileSync(visualPath,"utf8"), draft=readFileSync(resolve(base,"draft.md"),"utf8");
  const previousOutline=readFileSync(outlinePath,"utf8");
  let outline=previousOutline;
  const actualBase=realpathSync(base), imgs=resolve(base,"imgs"), candidates=resolve(imgs,"candidates");
  if(realpathSync(imgs)!==resolve(actualBase,"imgs"))throw Error("imgs directory escapes post");
  if(existsSync(candidates)&&realpathSync(candidates)!==resolve(actualBase,"imgs/candidates"))throw Error("candidates directory escapes post");
  const images=collectVisualImages(visual);
  const mapping=new Map(), moves=new Map(), outputs=new Set();
  function checkedPath(value){
    if(typeof value!=="string"||!value)throw Error("compression result missing input/output");
    const path=resolve(base,value), rel=relative(base,path).split(sep).join("/");
    if(!/^(?:cover\.(?:png|jpg)|imgs\/[^/\\]+\.(?:png|jpe?g|webp|gif))$/iu.test(rel))throw Error("compression result outside root cover / imgs: "+rel);
    if(existsSync(path)&&(lstatSync(path).isSymbolicLink()||!lstatSync(path).isFile()||realpathSync(path)!==resolve(actualBase,rel)))throw Error("unsafe compression path: "+rel);
    return {path,rel};
  }
  function move(path){
    if(!existsSync(path))return;
    if(lstatSync(path).isSymbolicLink()||!lstatSync(path).isFile())throw Error("unsafe original: "+path);
    const target=resolve(candidates,basename(path));
    if(existsSync(target)||[...moves.values()].includes(target))throw Error("candidate collision: "+target);
    moves.set(path,target);
  }
  const skipped=[];
  const byproducts=[];
  for(const row of rows){
    const a=checkedPath(row?.input),b=checkedPath(row?.output);
    if(dirname(a.path)!==dirname(b.path)||outputs.has(b.rel)||mapping.has(a.rel))throw Error("ambiguous compression mapping");
    const samePath=a.path===b.path;
    const sameExt=extname(a.path).toLowerCase()===extname(b.path).toLowerCase();
    if(samePath){
      // In-place native compression. A pre-compression digest and a recoverable backup are
      // required to prove the original is retained.
      if(!existsSync(b.path))throw Error("compression output does not match native result: "+b.rel);
      if(!row.inputSha256)throw Error("in-place compression requires a pre-compression inputSha256 to prove the original is recoverable: "+a.rel);
      const ext=extname(a.path);
      const backupPath=a.path.slice(0,-ext.length)+"_original"+ext;
      const backupCandidates=[backupPath,resolve(candidates,basename(backupPath))];
      const backup=backupCandidates.find(p=>existsSync(p)&&lstatSync(p).isFile()&&sha256(p)===row.inputSha256);
      if(!backup)throw Error("in-place compression original backup not found (expected sha256 "+row.inputSha256+"): "+a.rel);
      const knownSize=row.inputSize;
      if(knownSize!==undefined&&statSync(backup).size!==knownSize)throw Error("in-place compression original size mismatch: "+a.rel);
      const currentSha=sha256(b.path);
      // Already restored by a previous run (current bytes equal the original): idempotent skip.
      if(sameExt&&currentSha===row.inputSha256){skipped.push({input:a.rel,output:b.rel,reason:"no size benefit; original retained"});continue;}
      if(row.outputSha256&&currentSha!==row.outputSha256)throw Error("in-place compression output digest changed after native result: "+b.rel);
      if(!imageMime(b.path)||statSync(b.path).size!==row.outputSize)throw Error("compression output does not match native result: "+b.rel);
      // Compare the actual output size against the measured backup size (not the file that
      // was overwritten). No-benefit same-format output restores the original and is skipped.
      if(sameExt&&statSync(b.path).size>=statSync(backup).size){
        writeFileSync(b.path,readFileSync(backup));
        skipped.push({input:a.rel,output:b.rel,reason:"no size benefit; original restored"});
        continue;
      }
    }else{
      if(!existsSync(b.path)){
        // A previous run may have already moved this known no-benefit byproduct to candidates.
        const moved=resolve(candidates,basename(b.path));
        if(existsSync(moved)&&lstatSync(moved).isFile()&&row.outputSize===statSync(moved).size&&!mapping.has(a.rel)){
          skipped.push({input:a.rel,output:b.rel,reason:"no size benefit; original retained"});continue;
        }
        throw Error("compression output does not match native result: "+b.rel);
      }
      if(!imageMime(b.path)||statSync(b.path).size!==row.outputSize)throw Error("compression output does not match native result: "+b.rel);
      const outputSize=statSync(b.path).size;
      const inputSize=existsSync(a.path)?statSync(a.path).size:null;
      if(inputSize!==null&&sameExt&&outputSize>=inputSize){
        // No benefit: keep the original; treat this known byproduct output as a candidate
        // (move it out of imgs/ top level) so downstream unreferenced-raster checks stay clean.
        byproducts.push(b);
        skipped.push({input:a.rel,output:b.rel,reason:"no size benefit; original retained"});
        continue;
      }
      if(inputSize!==null&&!sameExt&&outputSize>=inputSize){
        if(!row.formatCompatReason)throw Error("format change increases size without an explicit reason; keep original or supply formatCompatReason: "+b.rel);
      }
    }
    outputs.add(b.rel);mapping.set(a.rel,b.rel);
    if(a.rel.startsWith("imgs/")){
      if(!images.some(i=>i.src===a.rel||i.src===b.rel))throw Error("compression mapping is not a referenced image: "+a.rel);
      if(a.rel!==b.rel&&images.some(i=>i.src===a.rel)&&images.some(i=>i.src===b.rel))throw Error("compression would merge distinct referenced images");
    }else if(!/^cover\.(png|jpg)$/u.test(b.rel))throw Error("invalid final cover");
    if(!samePath){
      move(a.path);
      const ext=extname(a.path);move(a.path.slice(0,-ext.length)+"_original"+ext);
    }
  }
  for(const p of byproducts)move(p.path);
  for(const from of moves.keys())if(outputs.has(relative(base,from)))throw Error("compression mapping would move a final output");
  let next=visual;
  for(const i of images.slice().reverse()){
    const dest=mapping.get(i.src);if(!dest||dest===i.src)continue;
    const node=visual.slice(i.index,i.end);
    const marker="]("+i.src;
    if(node.split(marker).length!==2||!/[)\s]/u.test(node[node.indexOf(marker)+marker.length]??""))throw Error("ambiguous Markdown image destination: "+i.src);
    next=next.slice(0,i.index)+node.replace(marker,"]("+dest)+next.slice(i.end);
  }
  for(const [from,to] of mapping){
    if(!from.startsWith("imgs/")||from===to)continue;
    const old=basename(from),newName=basename(to);
    outline=outline.replace(/^(\*\*Filename\*\*:[ \t]*\x60?)([^\x60\r\n]+?)(\x60?[ \t]*)$/gmu,(whole,prefix,name,suffix)=>basename(name.trim())===old?prefix+name.replace(old,newName)+suffix:whole);
  }
  assertVisualTextParity(draft,next);
  mkdirSync(candidates,{recursive:true});
  for(const [from,to] of moves)renameSync(from,to);
  if(next!==visual)writeFileSync(visualPath,next);
  if(outline!==previousOutline)writeFileSync(outlinePath,outline);
  return {changed:moves.size+Number(next!==visual)+Number(outline!==previousOutline),...(skipped.length?{skipped}:{})};
}

/**
 * Pure decision helper: given file metadata { path, size_bytes, width, height, has_alpha, format },
 * return whether compression has a clear benefit reason for the given target channel(s).
 * Never auto-compresses; never forces fixed quality numbers.
 */
export function decideCompressionForFile(info, { targetChannels = ["blog", "wechat"] } = {}) {
  const kb = Math.round((info?.size_bytes ?? 0) / 1024);
  const fmt = String(info?.format ?? "").toLowerCase();
  const reasons = [];
  let compressBenefit = false;
  if (!info?.size_bytes) return { path: info?.path, decision: "missing", reasons: ["file missing"], compress_recommended: false };
  // Multi-frame assets may lose evidence even when already compact.
  const largeThresholdBytes = 600 * 1024;
  if (fmt === "gif" || info.pages > 1) {
    reasons.push("Preserve the original GIF or multi-frame asset. Avoid automatic flattening.");
    if (targetChannels.includes("wechat")) reasons.push("WeChat conversion may keep only a still. Inspect --wechat-body and ensure the claim is understandable without motion before approval.");
  } else if (info.size_bytes <= largeThresholdBytes) {
    reasons.push(`file is already compact (${kb} KB)`);
  } else if (fmt === "webp" || fmt === "jpeg" || fmt === "jpg") {
    reasons.push(`modern/lossy format ${fmt} at ${kb} KB — compress only if a channel rejects size or user requested optimization`);
  } else if (fmt === "png") {
    compressBenefit = true;
    reasons.push(`PNG at ${kb} KB may benefit from lossless/reformat compression if size budget matters`);
  }
  if (targetChannels.includes("wechat") && fmt==="png") {
    compressBenefit=false;
    reasons.push("Keep the original PNG for native WeChat processing. Avoid a lossy WebP intermediate. If needed, use lossless PNG optimization only and inspect --wechat-body before delivery.");
  }
  if (info?.has_alpha) compressBenefit=false;
  if (info?.has_alpha) reasons.push("has alpha transparency — converting to JPEG would drop alpha; require explicit format compatibility reason");
  if (targetChannels.includes("wechat") && fmt === "webp") {
    reasons.push("WeChat native upload path handles accepted body formats at upload time; do not double-transcode blindly");
  }
  return {
    path: info.path, size_bytes: info.size_bytes, size_kb: kb, width: info.width ?? null, height: info.height ?? null, format: fmt,
    has_alpha: Boolean(info?.has_alpha),
    compress_recommended: compressBenefit,
    recommended_action: compressBenefit ? "consider-native-compress-only-if-benefit-confirmed" : "skip-compression",
    reasons,
  };
}

/** Gather actual on-disk size/dimension/format/alpha for current body refs and root cover. */
export async function assessCompressionCandidates(base,targetChannels) {
  const items = [];
  let complete = true;
  const visualPath = resolve(base, "visual-draft.md");
  if (existsSync(visualPath)) {
    for (const img of collectVisualImages(readFileSync(visualPath, "utf8"))) {
      const p = resolve(base, img.src);
      if (!existsSync(p)) { complete=false; continue; }
      const meta = await sharp(process.platform==="win32"?readFileSync(p):p).metadata();
      items.push({ ...decideCompressionForFile({ path: img.src, size_bytes: statSync(p).size, width: meta.width, height: meta.height, has_alpha: meta.hasAlpha, format: meta.format, pages: meta.pages },{targetChannels}), pages:meta.pages??1, role: "body" });
    }
  }
  for (const cover of ["cover.png", "cover.jpg"]) {
    const p = resolve(base, cover);
    if (!existsSync(p)) continue;
    const meta = await sharp(process.platform==="win32"?readFileSync(p):p).metadata();
    items.push({ path:cover, size_bytes:statSync(p).size, size_kb:Math.round(statSync(p).size/1024), has_alpha:Boolean(meta.hasAlpha), width:meta.width, height:meta.height, format:meta.format,
      pages:meta.pages??1, role:"cover", compress_recommended:false, recommended_action:"skip-compression",
      reasons:["Preserve root cover. Resolve explicit channel limits on a separate working copy."] });
  }
  const recommended = items.filter(i => i.compress_recommended);
  return {
    items,
    skip_all_suggested: complete && items.length>0 && recommended.length === 0,
    auto_skip: complete && recommended.length===0 && !existsSync(resolve(base,"compression-results.json"))
      && items.filter(i=>i.role==="cover").length===1 && items.some(i=>i.role==="body")
      && items.every(i=>i.width && i.height && i.pages===1 && ["png","jpeg"].includes(i.format)
        && !i.has_alpha && i.size_bytes>0 && i.size_bytes<=600*1024),
    skip_argv: ["--skip", "<token>"],
    rule: "Skip compression unless user requested it, a channel rejects format/size, or concrete size/performance benefit justifies it. Never compress transparent or text-dense rasters blindly.",
  };
}
