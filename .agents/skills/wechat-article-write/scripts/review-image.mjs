#!/usr/bin/env bun
/** Bounded evidence/final-raster inspection, not publication compression.
 * Reads exact source bytes, never modifies them. Preview is not a review receipt.
 */
import {existsSync,mkdirSync,readFileSync,writeFileSync,realpathSync,lstatSync} from "node:fs";
import {resolve,relative,isAbsolute,sep,basename,extname} from "node:path";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {postDir,assertProjectCwd} from "./path-resolver.mjs";
import {collectVisualImages} from "./visual-draft-lib.mjs";

const hash=b=>createHash("sha256").update(b).digest("hex");
function inside(base,path){const rel=relative(base,path);return rel!==""&&!isAbsolute(rel)&&rel!==".."&&!rel.startsWith(".."+sep);}
const HELP=`review-image.mjs — bounded evidence/final-raster inspection (read-only; never modifies source bytes)

usage:
  review-image.mjs <date-slug> <post-relative-image> [--width 320..1200 | --crop left,top,width,height]
  review-image.mjs <date-slug> --files <post-relative-image>... [--width N] [--contact-sheet]
  review-image.mjs <date-slug> --all-final [--width N] [--contact-sheet]
  review-image.mjs <date-slug> <image|--files ...> --meta
  review-image.mjs <date-slug> --wechat-body
  review-image.mjs --help

Options:
  --width <N>         preview max width 320..1200 (default 768)
  --crop l,t,w,h      original-size crop (l,t>=0; 1..1600 px)
  --contact-sheet     L1 whole-set contact sheet (requires --all-final or --files)
  --meta              list only metadata (format, size, dimensions, sha256); writes NO preview and
                      is NOT visual acceptance
  --help              show this help and exit

Common order mistakes:
  x review-image.mjs photo.png <slug>           # slug must be first
  x review-image.mjs <slug> imgs/photo.png --contact-sheet   # contact sheet needs --all-final or --files
  x review-image.mjs <slug> imgs/photo.png --crop ... --width 768   # crop and width are exclusive
Run from the project root: bun run .agents/skills/wechat-article-write/scripts/review-image.mjs <slug> <image>
`;
async function main(argv){
  assertProjectCwd();
  if(argv.includes("--help")||argv[0]==="--help"){process.stdout.write(HELP);return;}
  const positional=[],options=[];
  for(let i=0;i<argv.length;i++){
    const arg=argv[i];
    if(["--width","--crop"].includes(arg)){
      if(!argv[i+1]||argv[i+1].startsWith("--"))throw Error("missing value: "+arg);
      options.push(arg,argv[++i]);
    }else if(["--meta","--contact-sheet"].includes(arg))options.push(arg);
    else if(arg.startsWith("--")&&!["--files","--all-final","--wechat-body"].includes(arg))throw Error("unknown option: "+arg);
    else positional.push(arg);
  }
  const [slug,image,...files]=positional;
  if(files.some(f=>f.startsWith("--")) || (image!=="--files" && files.length))throw Error("invalid image arguments");
  const rest=[...files,...options];
  if(!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug??"")||!image||isAbsolute(image))throw Error(HELP.split("\n").find(line=>line.includes("usage"))??"usage: review-image.mjs <date-slug> <post-relative-image>");
  let width=768,crop=null,seen=new Set(),explicit=[],contactSheet=false,metaOnly=false;
  if(image==="--files"){
    while(rest.length&&!rest[0].startsWith("--"))explicit.push(rest.shift());
    if(!explicit.length||explicit.some(name=>isAbsolute(name)))throw Error("--files requires post-relative image paths");
  }
  while(rest.length){
    const flag=rest.shift();
    if(flag==="--contact-sheet"){if(seen.has(flag))throw Error("duplicate option: "+flag);seen.add(flag);contactSheet=true;continue;}
    if(flag==="--meta"){if(seen.has(flag))throw Error("duplicate option: "+flag);seen.add(flag);metaOnly=true;continue;}
    const value=rest.shift();
    if(seen.has(flag)||!value)throw Error("invalid option: "+flag);seen.add(flag);
    if(flag==="--width"){width=Number(value);if(!Number.isInteger(width)||width<320||width>1200)throw Error("width must be 320..1200");}
    else if(flag==="--crop"){
      const parts=value.split(",").map(Number);
      if(parts.length!==4||parts.some(n=>!Number.isInteger(n)||n<0)||parts[2]<1||parts[3]<1||parts[2]>1600||parts[3]>1600)throw Error("crop must be nonnegative left,top and 1..1600 pixel width,height");
      crop={left:parts[0],top:parts[1],width:parts[2],height:parts[3]};
    }else throw Error("unknown option: "+flag);
  }
  if(crop&&seen.has("--width"))throw Error("crop and width are mutually exclusive");
  if(contactSheet&&crop)throw Error("contact sheet does not support crop");
  if(contactSheet&&image!=="--all-final"&&image!=="--files")throw Error("contact sheet requires --all-final or --files");
  const base=realpathSync(postDir(slug));
  if(image==="--wechat-body"){
    if(options.length)throw Error("--wechat-body takes no review modifiers");
    const names=(await allFinalNames(base)).slice(1);
    const images=[];
    const processor=await import("../../baoyu-post-to-wechat/scripts/wechat-image-processor.ts");
    for(const name of new Set(names))images.push(await prepareBodyPreview(base,name,processor));
    console.log(JSON.stringify({images,notice:"Local native body conversion only. Inspect each preview. No upload or server-side verification."}));
    return;
  }
  if(metaOnly){
    const names=image==="--files"?[...new Set(explicit)]:image==="--all-final"?await allFinalNames(base):[image];
    const rows=[];for(const name of names)rows.push(await metadata(base,name));
    console.log(JSON.stringify({metadata:rows,notice:"Metadata only; this is NOT visual acceptance. A byte change requires re-review."}));return;
  }
  if(image==="--files"){
    if(crop)throw Error("batch review does not support crop");
    const previews=[];for(const name of new Set(explicit))previews.push(await preview(base,name,width,null));
    if(contactSheet)return outputContactSheet(base,previews);
    console.log(JSON.stringify({previews,preview_paths:previews.map(p=>p.preview),review:"Open every exact-byte preview; inspect original detail when necessary. No semantic review performed."}));return;
  }
  if(image==="--all-final"){
    if(crop)throw Error("batch review does not support crop");
    const names=await allFinalNames(base);
    const previews=[];for(const name of new Set(names))previews.push(await preview(base,name,width,null));
    if(contactSheet)return outputContactSheet(base,previews);
    console.log(JSON.stringify({previews,preview_paths:previews.map(p=>p.preview),review:"Open every exact-byte preview; inspect original detail when necessary. No semantic review performed."}));return;
  }
  console.log(JSON.stringify(await preview(base,image,width,crop)));
}
export async function prepareBodyPreview(base,name,processor){
  const source=resolve(base,name);
  if(!inside(base,source)||realpathSync(source)!==source||!lstatSync(source).isFile())throw Error("unsafe image path");
  const buffer=readFileSync(source);
  const detected=processor.detectImageFormatFromBuffer(buffer);
  if(!detected)throw Error("unknown image format: "+name);
  const result=await processor.prepareWechatBodyImageUpload({
    buffer,filename:basename(source),fileSize:buffer.length,...detected
  });
  const digest=hash(result.buffer);
  let preview=source;
  if(result.wasProcessed){
    const dir=resolve(base,".review-previews");
    mkdirSync(dir,{recursive:true,mode:0o700});
    if(realpathSync(dir)!==dir)throw Error("unsafe preview directory");
    const ext=extname(result.filename).toLowerCase();
    if(!/^\.(png|jpe?g)$/u.test(ext))throw Error("unexpected prepared format");
    preview=resolve(dir,"wechat-"+digest+ext);
    try{writeFileSync(preview,result.buffer,{flag:"wx",mode:0o600});}
    catch(error){if(error.code!=="EEXIST"||!lstatSync(preview).isFile()||hash(readFileSync(preview))!==digest)throw error;}
  }
  return {source:name,source_sha256:hash(buffer),preview,sha256:digest,bytes:result.buffer.length,processed:result.wasProcessed,notes:result.processingNotes};
}

async function allFinalNames(base){
  const covers=["cover.png","cover.jpg"].filter(name=>existsSync(resolve(base,name)));
  if(covers.length!==1)throw Error("expected exactly one final root cover");
  const body=collectVisualImages(readFileSync(resolve(base,"visual-draft.md"),"utf8")).map(x=>x.src);
  if(body.some(name=>!/^imgs\/[^/\\]+\.(?:png|jpe?g|webp|gif)$/iu.test(name)))throw Error("invalid final raster reference");
  return [...covers,...body];
}
async function metadata(base,image){
  const source=resolve(base,image);
  if(!inside(base,source)||!inside(base,realpathSync(source))||!lstatSync(source).isFile())throw Error("image must be a regular file inside the post");
  const bytes=readFileSync(source);
  const pipeline=sharp(bytes,{limitInputPixels:80000000,failOn:"error"});
  const meta=await pipeline.metadata();
  return {source,format:meta.format??null,width:meta.width??null,height:meta.height??null,pages:meta.pages??1,size_bytes:bytes.length,sha256:hash(bytes)};
}

/**
 * L1 whole-set review: tile every derived preview into one contact sheet so style, palette
 * and composition coherence across images can be judged in a single bounded visual input.
 * Each tile is a downscaled exact-byte preview (source identity preserved in the index);
 * detail/text legibility still needs the per-image preview or an original-size crop.
 */
async function outputContactSheet(base, previews) {
  const tileWidth = 320, gap = 16, columns = Math.min(3, Math.max(1, previews.length));
  const tiles = await Promise.all(previews.map(async item => {
    const bytes = readFileSync(item.preview);
    const meta = await sharp(bytes).metadata();
    const scale = Math.min(1, tileWidth / meta.width);
    const width = Math.max(1, Math.round(meta.width * scale));
    const height = Math.max(1, Math.round(meta.height * scale));
    const data = await sharp(bytes).resize({ width, height, fit: "inside", withoutEnlargement: true }).png().toBuffer();
    const scaled = await sharp(data).metadata();
    return { data, width: scaled.width, height: scaled.height, item };
  }));
  const rowHeight = Math.max(...tiles.map(t => t.height));
  const rows = Math.ceil(tiles.length / columns);
  const sheetWidth = columns * tileWidth + (columns + 1) * gap;
  const sheetHeight = rows * rowHeight + (rows + 1) * gap;
  const composites = tiles.map((tile, index) => ({
    input: tile.data,
    left: gap + (index % columns) * (tileWidth + gap) + Math.round((tileWidth - tile.width) / 2),
    top: gap + Math.floor(index / columns) * (rowHeight + gap),
  }));
  const data = await sharp({ create: { width: sheetWidth, height: sheetHeight, channels: 3, background: "#ffffff" } })
    .composite(composites).png().toBuffer();
  const sha = hash(data), dir = resolve(base, ".review-previews"); mkdirSync(dir, { recursive: true, mode: 0o700 });
  const target = resolve(dir, "contact-sheet-" + sha + ".png");
  try { writeFileSync(target, data, { flag: "wx", mode: 0o600 }); }
  catch (error) { if (error.code !== "EEXIST" || !lstatSync(target).isFile() || hash(readFileSync(target)) !== sha) throw error; }
  console.log(JSON.stringify({
    contact_sheet: target, contact_sheet_sha256: sha, width: sheetWidth, height: sheetHeight,
    tiles: tiles.map((tile, index) => ({ index, source: tile.item.source, source_sha256: tile.item.source_sha256, preview: tile.item.preview })),
    purpose: "L1 whole-set review: style, palette, composition coherence. Use per-image previews or --crop for error/text detail.",
    review: "Open the contact sheet to judge overall visual coherence; inspect individual previews or original crops for lettering/data detail. No semantic review performed."
  }));
}
async function preview(base,image,width,crop){
  const source=resolve(base,image);
  if(!inside(base,source)||!inside(base,realpathSync(source))||!lstatSync(source).isFile())throw Error("image must be a regular file inside the post");
  const bytes=readFileSync(source),sourceSha=hash(bytes);
  const pipeline=sharp(bytes,{limitInputPixels:80000000,failOn:"error"});
  const meta=await pipeline.metadata();
  if(!["jpeg","png","webp","gif"].includes(meta.format)||!meta.width||!meta.height||(meta.pages??1)>1)throw Error("unsupported raster or animated image; use native inspection");
  if(crop){
    if((meta.orientation??1)!==1)throw Error("crop requires unrotated source coordinates; inspect oriented image using native viewer");
    if(crop.left+crop.width>meta.width||crop.top+crop.height>meta.height)throw Error("crop exceeds original raster");
    pipeline.extract(crop);
  }else pipeline.rotate().resize({width,height:1200,fit:"inside",withoutEnlargement:true});
  const {data,info}=await pipeline.png().toBuffer({resolveWithObject:true});
  const previewSha=hash(data),dir=resolve(base,".review-previews");mkdirSync(dir,{recursive:true,mode:0o700});
  if(realpathSync(dir)!==dir||!lstatSync(dir).isDirectory())throw Error("unsafe preview directory");
  const target=resolve(dir,sourceSha+"-"+previewSha+".png");
  try{writeFileSync(target,data,{flag:"wx",mode:0o600});}
  catch(error){if(error.code!=="EEXIST"||!lstatSync(target).isFile()||hash(readFileSync(target))!==previewSha)throw error;}
  return {source:source,source_sha256:sourceSha,source_width:meta.width,source_height:meta.height,
    preview:target,preview_sha256:previewSha,width:info.width,height:info.height,crop,review:"Open preview; use original-size crop or native viewer if text/detail cannot be resolved. No review or publication receipt."};
}
if(import.meta.main)try{await main(process.argv.slice(2));}catch(error){process.stderr.write("review-image: "+error.message+"\n");process.exitCode=2;}
