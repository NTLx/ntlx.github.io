import { describe, expect, test, afterEach } from "bun:test";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const SCRIPT = resolve(import.meta.dir, "../scripts/pipeline.mjs");
const PROJECT_ROOT = resolve(import.meta.dir, "../../../..");

function makeFixture(lastCompleteStep, publish = { blog: "done", wechat: "pending" }, failedStep = null) {
  const root = join(tmpdir(), `pipeline-advisory-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const postsRoot = join(root, "posts");
  const slug = "2026-09-03-pipeline-advisory";
  const postDir = join(postsRoot, slug);
  mkdirSync(postDir, { recursive: true });
  writeFileSync(join(postDir, ".pipeline-state.json"), JSON.stringify({
    slug,
    last_complete_step: lastCompleteStep,
    publish,
    failed_step: failedStep,
  }, null, 2) + "\n");
  return { root, postsRoot, postDir, slug };
}

function run(fixture, ...args) {
  return spawnSync("bun", ["run", SCRIPT, fixture.slug, ...args], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, PIPELINE_POSTS_ROOT: fixture.postsRoot },
    encoding: "utf8",
  });
}

import { validateWorkflow, workflow, stageFor, requiredSkills } from "../scripts/workflow-lib.mjs";
describe("workflow control plane", () => {
  const cleanup=[];
  afterEach(()=>{while(cleanup.length) rmSync(cleanup.pop(),{recursive:true,force:true});});
  function route(step,publish={blog:"pending",wechat:"pending"},failure=null){
    const f=makeFixture(step,publish,failure);cleanup.push(f.root);
    const p=join(f.postDir,".pipeline-state.json"), before=readFileSync(p,"utf8");
    const r=run(f,"--json");
    expect(r.status,r.stderr||r.stdout).toBe(0);
    expect(readFileSync(p,"utf8")).toBe(before);
    return JSON.parse(r.stdout);
  }
  test("validates definition and covers state v2 checkpoints",()=>{
    expect(validateWorkflow()).toEqual([]);
    expect(stageFor(6.1).id).toBe("publish");
    expect(stageFor(6.2).id).toBe("publish");
    const duplicate=structuredClone(workflow);duplicate.stages[1].steps=[1];
    expect(validateWorkflow(duplicate).length).toBeGreaterThan(0);
    const unsafe=structuredClone(workflow);unsafe.stages[0].references=["../../secret.md"];
    expect(validateWorkflow(unsafe).length).toBeGreaterThan(0);
  });
  test("loads only current phase and its exact ordered actions",()=>{
    const names=["research","draft","humanization","visuals","build","publish"];
    for(let i=0;i<names.length;i++){const r=route(i);expect(r.stage).toBe(names[i]);expect(r.actions.length).toBeGreaterThan(0);}
    const research=route(0);expect(research.references).not.toContain("references/image-policy.md");
    const draft=route(1);expect(draft.actions.some(a=>a.skill)).toBe(false);
    const polish=route(2);expect(polish.actions.map(a=>a.command||a.skill).filter(Boolean)).toEqual(["humanizer-zh","validate-claims.mjs","step3-polish.mjs"]);
  });
  test("resumes failed understanding and humanization without replaying later stages",()=>{
    const failure=step=>({step,error:"test",at:new Date().toISOString()});
    expect(route(0,undefined,failure(1)).stage).toBe("research");
    const r=route(2,undefined,failure(3));expect(r.stage).toBe("humanization");
    expect(r.actions.some(a=>a.command==="step2-write.mjs")).toBe(false);
  });
  test("preserves native serial visual owners and conditional compression",()=>{
    const r=route(3);
    expect(r.actions.filter(a=>a.mode==="required").map(a=>a.skill)).toEqual(["baoyu-cover-image","baoyu-infographic","baoyu-article-illustrator"]);
    expect(requiredSkills(stageFor(4))).toContain("baoyu-image-gen");
    expect(requiredSkills(stageFor(4))).not.toContain("baoyu-compress-image");
  });
  test("hosting conditional, frozen-source adapter, prepare and finalize order",()=>{
    const r=route(4);expect(r.references).toContain("references/adapter-gzh-design.md");
    expect(r.actions.filter(a=>a.skill).map(a=>[a.skill,a.mode])).toEqual([["github-image-hosting","conditional"],["gzh-design","required"]]);
    expect(r.actions.filter(a=>a.command).map(a=>a.args[1])).toEqual(["--hosting-status","--prepare-only","--finalize-only"]);
  });
  test("publication reports independent status and complete capsule condition",()=>{
    const r=route(6,{blog:"done",wechat:"pending"});
    expect(r.publish).toEqual({blog:"done",wechat:"pending"});
    expect(r.actions.some(a=>a.command==="reconcile-blog-deploy.mjs")).toBe(true);
    expect(r.actions.find(a=>a.skill==="baoyu-post-to-wechat").task).toContain("entire frozen publishing capsule");
  });
  test("missing required dependency blocks but absent unused conditional dependency does not",()=>{
    const f=makeFixture(2,{blog:"pending",wechat:"pending"});cleanup.push(f.root);
    const env={...process.env,PIPELINE_POSTS_ROOT:f.postsRoot,PIPELINE_REPO_ROOT:f.root};
    const invoke=()=>spawnSync("bun",["run",SCRIPT,f.slug,"--json"],{cwd:PROJECT_ROOT,env,encoding:"utf8"});
    let r=invoke();expect(r.status).toBe(2);expect(JSON.parse(r.stdout).missing).toEqual(["humanizer-zh"]);
    const d=join(f.root,".agents/skills/humanizer-zh");mkdirSync(d,{recursive:true});writeFileSync(join(d,"SKILL.md"),"test");
    r=invoke();expect(r.status).toBe(0);
  });
  test("no auto orchestration and no state mutation on malformed input",()=>{
    const f=makeFixture(6);cleanup.push(f.root);expect(run(f,"--auto").status).toBe(1);
    expect(readFileSync(SCRIPT,"utf8")).not.toContain("spawnSync");
  });
});
