import {createHash} from "node:crypto";
import { existsSync,readFileSync,mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { observeGeneration } from "../scripts/visual-native.mjs";

// Synthetic native CLI result for controller tests. No model call or paid generation.
export function nativeFixture(base,owner,image) {
  const dir=join(base,owner);
  mkdirSync(join(dir,"prompts"),{recursive:true});
  mkdirSync(join(base,".native-logs"),{recursive:true});
  const prompt=owner==="infographic"?join(base,"draft.md"):join(dir,"prompts",owner+".md");
  if(!existsSync(prompt))writeFileSync(prompt,"fixture "+owner);
  if(owner==="infographic"&&!existsSync(join(base,".pipeline-state.json")))
    writeFileSync(join(base,".pipeline-state.json"),JSON.stringify({step3_draft_sha256:createHash("sha256").update(readFileSync(prompt)).digest("hex")}));
  const target=join(base,image);
  const log=join(base,".native-logs","fixture.stdout");
  const args=["run",resolve(import.meta.dir,"../../baoyu-image-gen/scripts/main.ts"),"--promptfiles",prompt,"--image",target,...(owner==="cover"?["--ar","2.35:1"]:[]),"--json"];
  const finish=observeGeneration(base,"bun",args);
  writeFileSync(log,JSON.stringify({savedImage:target,provider:"codex-cli",model:"fixture",prompt:readFileSync(args[3],"utf8").slice(0,200)}));
  finish(log);
  return prompt;
}
