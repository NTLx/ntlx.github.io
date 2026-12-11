/** Single workflow definition; no agent runner, state writes, or external effects. */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
export const skillDir = resolve(import.meta.dir, "..");
export const workflow = JSON.parse(readFileSync(resolve(skillDir, "workflow.json"), "utf8"));
export const stageFor = step => workflow.stages.find(stage => stage.steps.includes(step));
export const specialistActions = stages => stages.flatMap(stage => stage.actions.filter(action => action.skill));
export const requiredSkills = stage => specialistActions([stage]).filter(a => a.mode === "required" || a.mode === "backend").map(a => a.skill);
export const missingSkills = (root, names) => [...new Set(names)].filter(name => !existsSync(resolve(root, ".agents/skills", name, "SKILL.md")));
export function validateWorkflow(def = workflow, base = skillDir) {
  const errors = [];
  if (def?.schema_version !== 1 || !Array.isArray(def.stages) || !Array.isArray(def.optional_understanding)) return ["invalid workflow schema"];
  const ids = new Set(), steps = new Set(), owners = new Set();
  for (const stage of def.stages) {
    if (!stage || typeof stage.id !== "string" || ids.has(stage.id) || !Array.isArray(stage.steps) || !Array.isArray(stage.references) || !Array.isArray(stage.actions)) {
      errors.push("invalid or duplicate stage"); continue;
    }
    ids.add(stage.id);
    for (const step of stage.steps) { if (steps.has(step)) errors.push("duplicate step: " + step); steps.add(step); }
    for (const ref of stage.references) if (typeof ref !== "string" || !/^references\/[a-z-]+\.md$/u.test(ref) || !existsSync(resolve(base, ref))) errors.push("invalid reference: " + ref);
    for (const action of stage.actions) {
      if (!action || typeof action !== "object") { errors.push("invalid action"); continue; }
      const kinds = ["command", "skill"].filter(key => Object.hasOwn(action, key));
      if (!kinds.length && typeof action.task !== "string") errors.push("action missing task");
      if (kinds.length > 1) errors.push("action has multiple kinds");
      if (action.command && (!/^[a-z0-9-]+\.mjs$/u.test(action.command) || !existsSync(resolve(base, "scripts", action.command)) || !Array.isArray(action.args) || action.args.some(arg => typeof arg !== "string"))) errors.push("invalid command: " + action.command);
      if (action.skill) {
        if (!/^[a-z0-9-]+$/u.test(action.skill) || owners.has(action.skill) || !["required", "conditional", "backend"].includes(action.mode) || (action.mode === "conditional" && !action.when) || typeof action.task !== "string") errors.push("invalid specialist: " + action.skill);
        owners.add(action.skill);
      }
    }
  }
  if (JSON.stringify([...steps]) !== JSON.stringify([1,2,3,4,5,6,6.1,6.2])) errors.push("workflow must cover state v2 steps exactly in order");
  if (new Set(def.optional_understanding).size !== def.optional_understanding.length || def.optional_understanding.some(name => typeof name !== "string" || !/^[a-z0-9-]+$/u.test(name) || owners.has(name))) errors.push("invalid optional understanding list");
  return errors;
}
