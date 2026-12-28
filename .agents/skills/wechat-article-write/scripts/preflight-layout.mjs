#!/usr/bin/env bun
/** Read-only parent layout checks. Never consume a repair or run native rendering. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { postDir, assertProjectCwd } from "./path-resolver.mjs";
import { validateGzhDesignFidelity } from "./gzh-fidelity-lib.mjs";
import { getWechatAuthorProfile } from "./config-lib.mjs";
import { assertPublishableHtml, assertHtmlAttributeSyntax } from "./wechat-preflight-lib.mjs";
import { finalizeStep5Artifacts } from "./step5-lib.mjs";
import { validateDeliveryStructure } from "./delivery-structure.mjs";

export function preflight(base) {
  const failures=[];
  function check(name,fn) {
    try { fn(); } catch(e) { failures.push({name,error:e.message.slice(0,1200)}); }
  }
  const source=resolve(base,"article-wechat-source.md");
  const pattern=/^article-wechat-source_排版_(.+)\(([^()]+)\)\.html$/u;
  const names=readdirSync(base).filter(n=>pattern.test(n));
  if(names.length!==1)throw Error("Expected exactly one native clean HTML, found "+names.length);
  const target=resolve(base,names[0]);
  const html=readFileSync(target,"utf8");
  const sourceMarkdown=readFileSync(source,"utf8");
  const themeId=pattern.exec(names[0])[2];
  const author=getWechatAuthorProfile();
  check("preview",()=>{if(!existsSync(target.replace(/\.html$/u,"_预览.html")))throw Error("Missing matching preview");});
  check("theme",()=>validateGzhDesignFidelity({sourceMarkdown,html,themeId}));
  check("publication",()=>assertPublishableHtml(html,author));
  check("attributes",()=>assertHtmlAttributeSyntax(html));
  check("delivery",()=>finalizeStep5Artifacts({wechatSourcePath:source,wechatHtmlPath:target,markDone:()=>{}}));
  // An invalid link/placeholder can short-circuit the delivery check before coverage.
  if(failures.some(f=>f.name==="delivery"&&!f.error.startsWith("WeChat structural parity"))) {
    const result=validateDeliveryStructure(sourceMarkdown,html);
    if(!result.ok)failures.push({name:"structure",error:result.errors.join("; ").slice(0,1200)});
  }
  return {ok:!failures.length,themeId,signature:author.signature,failures};
}
if(import.meta.main){
  try {
    assertProjectCwd();
    const slug=process.argv[2];
    if(!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug??""))throw Error("usage: preflight-layout.mjs <date-slug>");
    const result=preflight(postDir(slug));
    console.log(JSON.stringify(result));
    if(!result.ok)process.exitCode=2;
  } catch(error){console.log(JSON.stringify({ok:false,error:error.message}));process.exitCode=2;}
}
