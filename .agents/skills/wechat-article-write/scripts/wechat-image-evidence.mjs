import {readFileSync,realpathSync} from "node:fs";
import {resolve} from "node:path";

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
