#!/usr/bin/env bun
/** Read-only stage router. Main executes the emitted actions natively. */
import { nextStep, getPublishState } from "./state-lib.mjs";
import { repoRoot } from "./path-resolver.mjs";
import { stageFor, requiredSkills, missingSkills } from "./workflow-lib.mjs";
const args = process.argv.slice(2);
const usage = "usage: pipeline.mjs <date-slug> [--json]";
if (args.length === 1 && args[0] === "--help") { console.log(usage); process.exit(0); }
const json = args[1] === "--json";
if ((args.length !== 1 && !(args.length === 2 && json)) || !/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(args[0] ?? "")) { console.error(usage); process.exit(1); }
const slug = args[0];
try {
  const step = nextStep(slug);
  if (step === "done") { console.log(json ? JSON.stringify({step, status:"DONE"}) : "DONE: both publication tracks confirmed"); process.exit(0); }
  const stage = stageFor(step);
  if (!stage) throw new Error("no stage for checkpoint " + step);
  const missing = missingSkills(repoRoot(), requiredSkills(stage));
  const actions = stage.actions.map(action => action.command ? {...action, args:action.args.map(arg => arg === "$slug" ? slug : arg)} : action);
  const result = {step, stage:stage.id, status:missing.length ? "BLOCKED" : "READY", references:stage.references, ...(stage.strategy ? {strategy_reference:"selected references/strategy-*.md"} : {}), missing, actions, ...(stage.id === "publish" ? {publish:getPublishState(slug)} : {})};
  if (json) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(`Step ${step} / ${stage.id}: ${result.status}`);
    if (missing.length) console.log("Missing required Skills: " + missing.join(", "));
    else {
      console.log("READ: " + stage.references.join(", ") + (stage.strategy ? ", selected strategy reference" : ""));
      if (result.publish) console.log("Publish states: " + JSON.stringify(result.publish));
      for (const [i, action] of actions.entries()) {
        const label = action.command ? "bun run .agents/skills/wechat-article-write/scripts/" + action.command + " " + action.args.join(" ") : action.skill ? `[${action.mode}] ${action.skill}: ${action.task}` : action.task;
        console.log(`${i+1}. ${action.when ? "IF " + action.when + " — " : ""}${label}`);
      }
    }
  }
  if (missing.length) process.exit(2);
} catch (error) { console.error("pipeline: " + error.message); process.exit(2); }
