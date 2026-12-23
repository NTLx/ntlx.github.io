/** Integrate explicit native compression outputs; never compress or infer a missing result.
 * Validate all mappings before editing, then use idempotent moves and AST image spans.
 */
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,realpathSync,lstatSync,statSync} from "node:fs";
import {resolve,relative,dirname,basename,extname} from "node:path";
import {collectVisualImages,assertVisualTextParity} from "./visual-draft-lib.mjs";
import {imageMime} from "./image-asset-lib.mjs";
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
    const path=resolve(base,value), rel=relative(base,path);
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
  for(const row of rows){
    const a=checkedPath(row?.input),b=checkedPath(row?.output);
    if(dirname(a.path)!==dirname(b.path)||outputs.has(b.rel)||mapping.has(a.rel))throw Error("ambiguous compression mapping");
    if(!existsSync(b.path)||!imageMime(b.path)||statSync(b.path).size!==row.outputSize)throw Error("compression output does not match native result: "+b.rel);
    // Pure shrink requires the real output to be smaller than the input. Same-format
    // output that is not smaller has no benefit -> keep the original, do not switch.
    const inputSize=existsSync(a.path)?statSync(a.path).size:null, outputSize=statSync(b.path).size;
    const sameExt=extname(a.path).toLowerCase()===extname(b.path).toLowerCase();
    if(inputSize!==null&&sameExt&&outputSize>=inputSize){
      skipped.push({input:a.rel,output:b.rel,reason:"no size benefit; original retained"});
      continue;
    }
    if(inputSize!==null&&!sameExt&&outputSize>=inputSize){
      // Format compatibility may require a larger output; accept only when the caller
      // recorded an explicit reason and it will be re-reviewed (not silent).
      if(!row.formatCompatReason)throw Error("format change increases size without an explicit reason; keep original or supply formatCompatReason: "+b.rel);
    }
    outputs.add(b.rel);mapping.set(a.rel,b.rel);
    if(a.rel.startsWith("imgs/")){
      if(!images.some(i=>i.src===a.rel||i.src===b.rel))throw Error("compression mapping is not a referenced image: "+a.rel);
      if(a.rel!==b.rel&&images.some(i=>i.src===a.rel)&&images.some(i=>i.src===b.rel))throw Error("compression would merge distinct referenced images");
    }else if(!/^cover\.(png|jpg)$/u.test(b.rel))throw Error("invalid final cover");
    if(a.path!==b.path)move(a.path);
    const ext=extname(a.path);move(a.path.slice(0,-ext.length)+"_original"+ext);
  }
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
