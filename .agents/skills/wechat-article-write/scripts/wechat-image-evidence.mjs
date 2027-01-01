import {readFileSync,realpathSync} from "node:fs";
import {resolve} from "node:path";

import {assertHtmlAttributeSyntax} from "./wechat-preflight-lib.mjs";

// Read only the existing draft. Never put credentials, response bodies or request URLs in diagnostics.
export async function verifyDraft(html,mediaId,title){
  const token=process.env.WECHAT_ACCESS_TOKEN;
  if(!mediaId||!token)throw Error("draft-get requires --media-id and WECHAT_ACCESS_TOKEN");
  let draft;
  try{
    const response=await fetch("https://api.weixin.qq.com/cgi-bin/draft/get?access_token="+encodeURIComponent(token),{
      method:"POST", redirect:"error", signal:AbortSignal.timeout(15000),
      headers:{"Content-Type":"application/json"}, body:JSON.stringify({media_id:mediaId})
    });
    if(!response.ok)throw Error();
    draft=await response.json();
  }catch{throw Error("Draft readback unavailable. Check API access and retry the same draft.");}
  return checkDraftImages(html,title,draft);
}

export function checkDraftImages(html,title,draft){
  const article=draft?.news_item?.[0];
  if(draft?.errcode||draft?.news_item?.length!==1||article?.title!==title||typeof article?.content!=="string")
    throw Error("Expected a single matching draft article. Check title and API access.");
  const local=[],remote=[];
  assertHtmlAttributeSyntax(html,{alts:local});
  const images=assertHtmlAttributeSyntax(article.content,{readback:true,alts:remote});
  if(images.length!==local.length)throw Error("Draft body images: "+images.length+"/"+local.length);
  for(const [i,url] of images.entries()){
    if(!/^https?:\/\/mmbiz\.qpic\.cn\/[^\s]+$/iu.test(url))throw Error("Unexpected draft image host at "+(i+1));
    if(local[i]&&remote[i]&&local[i]!==remote[i])throw Error("Draft image alt mismatch at "+(i+1));
  }
  return {source:"draft-get",count:images.length,server_verified:true,matched_alts:local.filter((a,i)=>a&&remote[i]).length};
}

// Evidence of the native upload process is distinct from a readback of the existing draft.
export function checkImageEvidence(base,images,mediaId,evidence,title){
  if(!images.length)return null;
  const expected=images.length;
  if(evidence==="readback-"+expected)return {source:"reported-draft-readback",count:expected};
  if(!mediaId||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/iu.test(evidence??""))
    throw Error("Need native --image-evidence LOG_ID or actual existing draft readback ("+expected+" body images). Do not resend.");
  const read=ext=>{
    const file=resolve(realpathSync(base),".native-logs",evidence+"."+ext);
    if(realpathSync(file)!==file)throw Error("Unsafe native log path");
    return readFileSync(file,"utf8");
  };
  const result=JSON.parse(read("stdout"));
  if(result.success!==true||result.media_id!==mediaId||result.title!==title)
    throw Error("Native receipt does not match the reported draft");
  const log=read("stderr");
  if(/\[wechat-api\] Failed to upload|image upload process timeout/iu.test(log))
    throw Error("Native image upload failed despite draft creation. Reconcile the existing draft. Do not resend.");
  const uploads=images.filter(src=>!/^https:\/\/mmbiz\.qpic\.cn\//iu.test(src));
  const attempted=[...log.matchAll(/^\[wechat-api\] Uploading body image: (.+)$/gmu)];
  if(attempted.length!==uploads.length||!log.includes("Published successfully! media_id: "+mediaId))
    throw Error("Incomplete native image log: "+attempted.length+"/"+uploads.length+" upload attempts. Inspect the existing draft.");
  if(attempted.some((m,i)=>m[1]!==uploads[i]))
    throw Error("Native image sources differ from the frozen HTML. Verify order in the existing draft.");
  return {source:"native-upload-log",count:expected,upload_attempts:attempted.length,server_verified:false};
}
