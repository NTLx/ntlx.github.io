/** Single workflow definition; no agent runner, state writes, or external effects. */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { assertStep4Freshness, sha256File, hostingStatusFor, readArtifactManifest, publicationIdentityMatches, validatePreparedArtifactFreshness, assertMappedArtifactsUnchanged } from "./artifact-integrity-lib.mjs";
export const skillDir = resolve(import.meta.dir, "..");
export const workflow = JSON.parse(readFileSync(resolve(skillDir, "workflow.json"), "utf8"));
export const STRATEGIES = ["reader-response","tutorial","news-digest"];
export const stageFor = step => workflow.stages.find(stage => stage.steps.includes(step));
export const specialistActions = stages => stages.flatMap(stage => stage.actions.filter(action => action.skill));
export const requiredSkills = stage => specialistActions([stage]).filter(a => a.mode === "required" || a.mode === "backend").map(a => a.skill);
const CONDITIONS = new Set(["hosting-needed","prepare-needed","blog-publish","blog-local-commit","blog-reconcile","wechat-incomplete"]);
export const missingSkills = (root, names) => [...new Set(names)].filter(name => !existsSync(resolve(root, ".agents/skills", name, "SKILL.md")));
function readInvocationCapsule(base, rel) {
  const source = readFileSync(resolve(base, rel), "utf8").replace(/\r\n/g,"\n");
  const matches = [...source.matchAll(/\x60\x60\x60text\n(Mode:\n[\s\S]*?)\n\x60\x60\x60/gu)];
  if (matches.length !== 1) throw Error("expected one native invocation capsule: " + rel);
  return matches[0][1];
}
export function validateWorkflow(def = workflow, base = skillDir) {
  const errors = [];
  if (def?.schema_version !== 1 || !Array.isArray(def.stages) || !Array.isArray(def.optional_understanding)) return ["invalid workflow schema"];
  const ids = new Set(), steps = new Set(), owners = new Set(), actionIds = new Set();
  for (const stage of def.stages) {
    if (!stage || typeof stage.id !== "string" || ids.has(stage.id) || !Array.isArray(stage.steps) || !Array.isArray(stage.references) || !Array.isArray(stage.actions)) {
      errors.push("invalid or duplicate stage"); continue;
    }
    ids.add(stage.id);
    for (const step of stage.steps) { if (steps.has(step)) errors.push("duplicate step: " + step); steps.add(step); }
    for (const ref of stage.references) if (typeof ref !== "string" || !/^references\/[a-z-]+\.md$/u.test(ref) || !existsSync(resolve(base, ref))) errors.push("invalid reference: " + ref);
    for (const action of stage.actions) {
      if (!action || typeof action !== "object") { errors.push("invalid action"); continue; }
      if (typeof action.id !== "string" || !action.id.startsWith(stage.id+".") || !/^[a-z-]+\.[a-z-]+$/u.test(action.id) || actionIds.has(action.id)) errors.push("invalid or duplicate action id: " + action.id);
      actionIds.add(action.id);
      if (!action.command && action.mode !== "backend" && (!Array.isArray(action.inputs) || !Array.isArray(action.outputs))) errors.push("missing semantic artifact contract: "+action.id);
      if (!action.command && action.mode !== "backend" && (!Array.isArray(action.references) || action.references.length === 0)) errors.push("semantic action must declare action-scoped references: "+action.id);
      if (action.references!==undefined && (!Array.isArray(action.references)||action.references.some(ref=>typeof ref!=="string"||!/^references\/[a-z-]+\.md$/u.test(ref)||!existsSync(resolve(base,ref))))) errors.push("invalid action reference: "+action.id);
      if (action.strategy!==undefined && (typeof action.strategy!=="boolean"||action.strategy&&!stage.strategy)) errors.push("invalid action strategy: "+action.id);
      if (action.skippable && (action.mode !== "conditional" || !action.when || action.condition)) errors.push("invalid skippable action: "+action.id);
      const kinds = ["command", "skill"].filter(key => Object.hasOwn(action, key));
      if (!kinds.length && typeof action.task !== "string") errors.push("action missing task");
      if (kinds.length > 1) errors.push("action has multiple kinds");
      if (action.condition && !CONDITIONS.has(action.condition)) errors.push("unknown action condition: " + action.condition);
      if (action.capsule) {
        if (!action.skill || !stage.references.includes(action.capsule) || !/^references\/[a-z-]+\.md$/u.test(action.capsule)) errors.push("invalid capsule reference: " + action.capsule);
        else { try { readInvocationCapsule(base, action.capsule); } catch (error) { errors.push(error.message); } }
      }
      if (action.args_by_strategy && (!action.command || !stage.strategy || typeof action.args_by_strategy !== "object" || Array.isArray(action.args_by_strategy) || Object.entries(action.args_by_strategy).some(([name,args])=>!STRATEGIES.includes(name)||!Array.isArray(args)||args.some(arg=>typeof arg!=="string"||!/^--[a-z0-9-]+$/u.test(arg))))) errors.push("invalid strategy arguments: " + action.command);
      if (action.command && (!/^[a-z0-9-]+\.mjs$/u.test(action.command) || !existsSync(resolve(base, "scripts", action.command)) || !Array.isArray(action.args) || action.args.some(arg => typeof arg !== "string"))) errors.push("invalid command: " + action.command);
      if (action.skill) {
        if (!/^[a-z0-9-]+$/u.test(action.skill) || owners.has(action.skill) || !["required", "conditional", "backend"].includes(action.mode) || (action.mode === "conditional" && !action.when && !action.condition) || typeof action.task !== "string") errors.push("invalid specialist: " + action.skill);
        owners.add(action.skill);
      }
    }
  }
  if (JSON.stringify([...steps]) !== JSON.stringify([1,2,3,4,5,6,6.1,6.2])) errors.push("workflow must cover state v2 steps exactly in order");
  if (new Set(def.optional_understanding).size !== def.optional_understanding.length || def.optional_understanding.some(name => typeof name !== "string" || !/^[a-z0-9-]+$/u.test(name) || owners.has(name))) errors.push("invalid optional understanding list");
  return errors;
}

/** Derive route from existing business checkpoint and frozen artifact identity only.
 * No synthetic invocation evidence, no stage execution, and no new persisted state.
 */
export function buildRoute(postDir, state) {
  const hosting = hostingStatusFor(postDir);
  if (hosting === "NEEDED") return {hosting, prepare:true};
  const manifest = readArtifactManifest(postDir);
  try {
    if (publicationIdentityMatches(postDir, manifest)) {
      const errors = validatePreparedArtifactFreshness(postDir);
      if (errors.length) return {hosting, prepare:false, blocked:"Frozen artifacts are inconsistent; restore the recorded files before layout: " + errors.join("; ")};
      return {hosting, prepare:false};
    }
    if ((state?.last_complete_step ?? 0) < 4 || state?.failed_step) {
      return {hosting, prepare:false, blocked:"Publication inputs changed; review and complete Step 4 before prepare. Hosting stays frozen."};
    }
    assertMappedArtifactsUnchanged(postDir, manifest);
    return {hosting, prepare:true};
  } catch (error) { return {hosting, prepare:false, blocked:error.message}; }
}

export function publicationRoute(state, channels) {
  const publish = state?.publish ?? {blog:"pending",wechat:"pending"};
  const verified = publish.blog === "done" && state?.publish_result?.blog?.site_deployed === true;
  const pushed = state?.pushed === true || state?.publish_result?.blog?.remote_pushed === true;
  const commit = state?.commit || state?.publish_result?.blog?.commit;
  const blog = channels.includes("blog") && !verified;
  const wechat = channels.includes("wechat") && publish.wechat !== "done";
  const local = blog && !pushed && (Boolean(commit) || publish.blog === "blocked");
  const reconcile = blog && (pushed || (!local && ["pending","failed"].includes(publish.blog)));
  const start = blog && !local && !pushed && ["pending","failed"].includes(publish.blog);
  const errors = [];
  if (!channels.length) errors.push("Specify only user-authorized channels with --channels blog, wechat, or blog,wechat.");
  if (blog && pushed && !commit) errors.push("Push evidence exists but commit identity is missing; restore verified checkpoint before reconciliation.");
  if (blog && !verified && !start && !local && !reconcile) errors.push("Blog state lacks verified deployment or recoverable push evidence; inspect existing checkpoint, do not republish.");
  if (wechat && !blog && !verified && publish.blog !== "blocked") errors.push("WeChat requires blog verified done or explicitly blocked. Do not publish an unauthorized blog or fabricate blocked status.");
  return {publish, verified, start, local, reconcile, wechat, done:channels.length>0&&!blog&&!wechat, errors};
}

/** Reuse the existing Step 3 SHA contract before any downstream visual dispatch. */
export function frozenDraftProblem(postDir, state) {
  const draftPath = resolve(postDir,"draft.md");
  if (!existsSync(draftPath)) return "Frozen draft.md missing; restore it or return to the draft owner (Step 2).";
  if (!state?.step3_draft_sha256 || state.step3_draft_sha256 !== sha256File(draftPath)) {
    return "Frozen draft.md differs from Step 3 checkpoint; restore exact frozen draft or rerun humanizer-zh, validate-claims and Step 3 Gate before visual work.";
  }
  return null;
}

export function selectActions(stage, {slug, state, postDir, channels=[]}) {
  if (stage.strategy && !STRATEGIES.includes(state?.strategy)) return {actions:[],blocked:["Missing or invalid strategy; record reader-response, tutorial or news-digest with state.mjs init/strategy set before proceeding."]};
  if (["visuals","build"].includes(stage.id)) {
    const problem = frozenDraftProblem(postDir,state);
    if (problem) return {actions:[],blocked:[problem]};
  }
  if (stage.id === "build") {
    try { assertStep4Freshness(postDir, state); }
    catch (error) { return {actions:[],blocked:[error.message]}; }
  }
  const build = stage.id === "build" ? buildRoute(postDir, state) : null;
  const publication = stage.id === "publish" ? publicationRoute(state, channels) : null;
  const predicates = {
    "hosting-needed": build?.hosting === "NEEDED",
    "prepare-needed": build?.prepare === true,
    "blog-publish": publication?.start,
    "blog-local-commit": publication?.local,
    "blog-reconcile": publication?.reconcile,
    "wechat-incomplete": publication?.wechat,
  };
  const blocked = [build?.blocked, ...(publication?.errors ?? [])].filter(Boolean);
  const actions = blocked.length ? [] : stage.actions.filter(a => !a.condition || predicates[a.condition]).map(action => {
    const {condition, args_by_strategy, ...rest} = action;
    if (rest.command) rest.args = [...rest.args, ...(args_by_strategy?.[state?.strategy] ?? [])].map(arg => arg === "$slug" ? slug : arg);
    if (rest.capsule) rest.capsule = readInvocationCapsule(skillDir, rest.capsule);
    return rest;
  });
  return {actions, blocked, ...(build ? {hosting:build.hosting,prepare:build.prepare} : {}), ...(publication ? {publish:publication.publish,done:publication.done} : {})};
}
