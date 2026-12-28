import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { observeGeneration } from "../scripts/visual-native.mjs";

// Synthetic native CLI result for controller tests. No model call or paid generation.
export function nativeFixture(base,owner,image) {
  const dir=join(base,owner);
  mkdirSync(join(dir,"prompts"),{recursive:true});
  mkdirSync(join(base,".native-logs"),{recursive:true});
  const prompt=join(dir,"prompts",owner+".md");
  writeFileSync(prompt,"fixture "+owner);
  if(owner==="infographic")for(const f of ["analysis.md","structured-content.md"])writeFileSync(join(dir,f),"fixture");
  const target=join(base,image);
  const log=join(base,".native-logs","fixture.stdout");
  writeFileSync(log,JSON.stringify({savedImage:target,provider:"codex-cli",model:"fixture",prompt:"fixture "+owner}));
  observeGeneration(base,"bun",["run",resolve(import.meta.dir,"../../baoyu-image-gen/scripts/main.ts"),"--promptfiles",prompt,"--image",target,...(owner==="cover"?["--ar","2.35:1"]:[]),"--json"])(log);
  return prompt;
}
