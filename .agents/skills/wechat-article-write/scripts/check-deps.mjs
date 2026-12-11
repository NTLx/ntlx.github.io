#!/usr/bin/env bun
/** Maintenance and just-in-time dependency checks derived from workflow.json. */
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { repoRoot } from "./path-resolver.mjs";
import { workflow, specialistActions, requiredSkills, missingSkills } from "./workflow-lib.mjs";
const args = process.argv.slice(2);
const json = args.includes("--json");
const flags = args.filter(arg => arg !== "--json");
const mode = flags[0] ?? "--stage";
const value = flags[1] ?? "all";
const aliases = {writing:["draft","humanization"],images:["visuals"],understanding:["research"]};
const stages = workflow.stages.filter(s => (Object.hasOwn(aliases,value) ? aliases[value] : [value]).includes(s.id));
const all = specialistActions(workflow.stages).map(a => a.skill);
const errors = [], warnings = [], root = repoRoot();
if ((flags.length !== 0 && flags.length !== 2) || !["--stage","--skill"].includes(mode) || (mode === "--stage" && !stages.length && !["all","architecture"].includes(value)) || (mode === "--skill" && ![...all,...workflow.optional_understanding].includes(value))) {
  console.error("usage: check-deps.mjs [--stage <id|all|architecture|writing|images|understanding> | --skill <name>] [--json]"); process.exit(1);
}
if (mode === "--stage" && ["all","architecture"].includes(value)) {
  const result = spawnSync(process.execPath, [resolve(root, ".agents/skills/wechat-article-write/scripts/validate-architecture.mjs"),"--json"],{encoding:"utf8"});
  try { const data=JSON.parse(result.stdout); if (!Array.isArray(data.errors) || !Array.isArray(data.warnings)) throw Error("invalid"); errors.push(...data.errors); warnings.push(...data.warnings); if(result.status !== 0 && !data.errors.length) errors.push("architecture check failed"); } catch { errors.push("architecture validator failed or returned invalid JSON"); }
}
const required = mode === "--skill" ? [value] : value === "all" ? all : stages.flatMap(requiredSkills);
for(const name of missingSkills(root, required)) {
  if(workflow.optional_understanding.includes(name)) warnings.push("optional understanding candidate unavailable: " + name);
  else errors.push("missing: .agents/skills/" + name + "/SKILL.md");
}
if(mode === "--stage" && ["research","understanding","all"].includes(value)) for(const name of missingSkills(root,workflow.optional_understanding)) warnings.push("optional understanding candidate unavailable: " + name);
const result={ok:!errors.length,stage:value,errors:[...new Set(errors)],warnings:[...new Set(warnings)]};
if(json) console.log(JSON.stringify(result,null,2));
else {for(const warning of result.warnings) console.error("check-deps: WARN - "+warning);for(const error of result.errors) console.error("check-deps: FAIL - "+error);if(result.ok) console.log("check-deps: OK ("+value+")");}
process.exit(result.ok?0:2);
