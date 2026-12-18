/** Private, token-scoped editing projection. No invocation evidence or new business state. */
import { lstatSync, readFileSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { splitFrontmatterBytes } from "./frontmatter-lib.mjs";

function tokenPath(base,token,suffix){
  if(!/^[0-9a-f-]{36}$/iu.test(token))throw Error("invalid humanizer task token");
  return resolve(base,".humanizer-"+token+suffix);
}
export const humanizerBodyPath=(base,token)=>tokenPath(base,token,".md");
const snapshotPath=(base,token)=>tokenPath(base,token,".original");
function readRegular(path){
  if(!lstatSync(path).isFile())throw Error("humanizer input must be a regular file: "+path);
  return readFileSync(path);
}
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
export function prepareHumanizerBody(base,token){
  const source=readRegular(resolve(base,"draft.md"));
  const {body}=splitFrontmatterBytes(source);
  writeFileSync(snapshotPath(base,token),source,{flag:"wx",mode:0o600});
  writeFileSync(humanizerBodyPath(base,token),body,{flag:"wx",mode:0o600});
  return digest(source);
}
export function completeHumanizerBody(base,token,expectedSha){
  const draft=resolve(base,"draft.md");
  const original=readRegular(snapshotPath(base,token));
  if(digest(original)!==expectedSha)throw Error("humanizer baseline changed; restore original snapshot");
  const {prefix}=splitFrontmatterBytes(original);
  const body=readRegular(humanizerBodyPath(base,token));
  const bodyText=body.toString("utf8");
  if(!Buffer.from(bodyText,"utf8").equals(body))throw Error("invalid UTF-8 humanizer body");
  if(!bodyText.trim())throw Error("humanizer body is empty; restore the editable body");
  if(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u.test(bodyText.trimStart()))throw Error("humanizer body contains frontmatter; edit prose only");
  const result=Buffer.concat([prefix,body]);
  const current=readRegular(draft);
  if(current.equals(result))return; // zero edits or interrupted after atomic replacement
  if(!current.equals(original))throw Error("draft.md changed outside humanizer body; restore exact original before completion");
  const temporary=resolve(base,".humanizer-"+randomUUID()+".tmp");
  try{writeFileSync(temporary,result,{flag:"wx",mode:0o600});renameSync(temporary,draft);}
  finally{try{unlinkSync(temporary);}catch(error){if(error.code!=="ENOENT")throw error;}}
}
