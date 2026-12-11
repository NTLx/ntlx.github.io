#!/usr/bin/env bun
/** Read-only stage router. Main executes the emitted actions natively. */
import { nextStep, readState } from "./state-lib.mjs";
import { repoRoot, postDir } from "./path-resolver.mjs";
import { stageFor, requiredSkills, missingSkills, selectActions } from "./workflow-lib.mjs";
const args = process.argv.slice(2);
const usage = "usage: pipeline.mjs <date-slug> [--json] [--channels blog|wechat|blog,wechat]";
if (args.length === 1 && args[0] === "--help") { console.log(usage); process.exit(0); }
const slug = args.shift();
let json = false, channels = [];
while(args.length) {
  const flag = args.shift();
  if(flag === "--json" && !json) json = true;
  else if(flag === "--channels" && !channels.length) {
    channels = (args.shift() ?? "").split(",");
    if(channels.some(c => !["blog","wechat"].includes(c)) || new Set(channels).size !== channels.length) { console.error(usage); process.exit(1); }
  } else { console.error(usage); process.exit(1); }
}
if (!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug ?? "")) { console.error(usage); process.exit(1); }
try {
  const state = readState(slug), step = nextStep(slug);
  if (step === "done") { console.log(json ? JSON.stringify({step,status:"DONE"}) : "DONE: both publication tracks confirmed"); process.exit(0); }
  const stage = stageFor(step);
  if (!stage) throw new Error("no stage for checkpoint " + step);
  const route = selectActions(stage,{slug,state,postDir:postDir(slug),channels});
  const missing = route.blocked.length || route.done ? [] : missingSkills(repoRoot(), [
    ...requiredSkills(stage),
    ...route.actions.filter(a => a.skill && !a.when && a.mode === "conditional").map(a=>a.skill),
    ...route.actions.filter(a => a.skill === "baoyu-post-to-wechat").map(a=>a.skill),
  ]);
  const status = route.done ? "DONE" : route.blocked.length || missing.length ? "BLOCKED" : "READY";
  const strategy = state?.strategy;
  const result = {step,stage:stage.id,status,references:stage.references,...(stage.strategy ? {strategy_reference:["reader-response","tutorial","news-digest"].includes(strategy) ? "references/strategy-"+strategy+".md" : "Select and record strategy before proceeding"} : {}),missing,...route,actions:status==="READY"?route.actions:[]};
  if(json) console.log(JSON.stringify(result,null,2));
  else {
    console.log(`Step ${step} / ${stage.id}: ${status}`);
    if (route.hosting) console.log("Hosting: " + route.hosting + "; prepare: " + (route.prepare ? "NEEDED" : "SKIP"));
    if (route.publish) console.log("Publish states: " + JSON.stringify(route.publish));
    if (route.blocked.length) console.log(route.blocked.join("\n"));
    if (missing.length) console.log("Missing required Skills: " + missing.join(", "));
    if(status==="READY") {
      console.log("READ: " + stage.references.join(", ") + (result.strategy_reference ? ", "+result.strategy_reference : ""));
      for (const [i, action] of result.actions.entries()) {
        const label = action.command ? "bun run .agents/skills/wechat-article-write/scripts/" + action.command + " " + action.args.join(" ") : action.skill ? `[${action.mode}] ${action.skill}: ${action.task}` : action.task;
        console.log(`${i+1}. ${action.when ? "IF " + action.when + " — " : ""}${label}`);
        if (action.capsule) console.log("Pass this capsule verbatim:\n" + action.capsule);
      }
    }
  }
  if(status==="BLOCKED") process.exit(2);
} catch (error) { console.error("pipeline: " + error.message); process.exit(2); }
