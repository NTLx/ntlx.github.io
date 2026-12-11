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
  const draftPath=join(postDir,"draft.md");
  if(lastCompleteStep>=3) writeFileSync(draftPath,"fixture-draft.md");
  writeFileSync(join(postDir, ".pipeline-state.json"), JSON.stringify({
    slug,
    strategy:"reader-response",
    ...(lastCompleteStep>=3?{step3_draft_sha256:sha256File(draftPath)}:{}),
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
import { sha256File, writePreparedArtifactManifest } from "../scripts/artifact-integrity-lib.mjs";
describe("workflow control plane", () => {
  const cleanup=[];
  afterEach(()=>{while(cleanup.length) rmSync(cleanup.pop(),{recursive:true,force:true});});
  function route(step,publish={blog:"pending",wechat:"pending"},failure=null){
    const f=makeFixture(step,publish,failure);cleanup.push(f.root);
    const p=join(f.postDir,".pipeline-state.json"), before=readFileSync(p,"utf8");
    const r=run(f,"--json","--channels","blog,wechat");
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
    const invalidCondition=structuredClone(workflow);invalidCondition.stages[4].actions[0].condition="invented";
    expect(validateWorkflow(invalidCondition)).toContain("unknown action condition: invented");
  });
  test("loads only current phase and its exact ordered actions",()=>{
    const names=["research","draft","humanization","visuals","build","publish"];
    for(let i=0;i<names.length;i++){const r=route(i);expect(r.stage).toBe(names[i]);expect(r.actions.length).toBeGreaterThan(0);}
    const research=route(0);expect(research.references).not.toContain("references/image-policy.md");
    const draft=route(1);expect(draft.actions.some(a=>a.skill)).toBe(false);
    const polish=route(2);expect(polish.actions.map(a=>a.command||a.skill).filter(Boolean)).toEqual(["humanizer-zh","validate-claims.mjs","step3-polish.mjs"]);
  });
  test("applies tutorial-specific gate args and blocks missing strategy",()=>{
    const f=makeFixture(1,{blog:"pending",wechat:"pending"});cleanup.push(f.root);
    const p=join(f.postDir,".pipeline-state.json"),state=JSON.parse(readFileSync(p,"utf8"));
    let r=JSON.parse(run(f,"--json").stdout);
    expect(r.actions.find(a=>a.command==="step2-write.mjs").args).toEqual([f.slug]);
    state.strategy="tutorial";writeFileSync(p,JSON.stringify(state));
    r=JSON.parse(run(f,"--json").stdout);
    expect(r.actions.find(a=>a.command==="step2-write.mjs").args).toEqual([f.slug,"--allow-no-references"]);
    expect(r.strategy_reference).toBe("references/strategy-tutorial.md");
    delete state.strategy;writeFileSync(p,JSON.stringify(state));
    const result=run(f,"--json");expect(result.status).toBe(2);expect(JSON.parse(result.stdout).actions).toEqual([]);
  });
  test("blocks stale frozen text before raster generation or hosting without mutating checkpoint",()=>{
    for(const step of [3,4]){
      const f=makeFixture(step,{blog:"pending",wechat:"pending"});cleanup.push(f.root);
      const p=join(f.postDir,".pipeline-state.json"),before=readFileSync(p,"utf8");
      writeFileSync(join(f.postDir,"draft.md"),"changed externally");
      let result=run(f,"--json");expect(result.status).toBe(2);
      let r=JSON.parse(result.stdout);expect(r.actions).toEqual([]);expect(r.blocked[0]).toContain("Step 3 checkpoint");
      expect(readFileSync(p,"utf8")).toBe(before);
      rmSync(join(f.postDir,"draft.md"));
      result=run(f,"--json");expect(result.status).toBe(2);
      r=JSON.parse(result.stdout);expect(r.blocked[0]).toContain("draft.md missing");
      expect(readFileSync(p,"utf8")).toBe(before);
    }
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
    expect(r.actions.filter(a=>a.command).map(a=>a.args[1])).toEqual(["--prepare-only","--finalize-only"]);
    const capsule=r.actions.find(a=>a.skill==="gzh-design").capsule;
    expect(capsule).toContain("Override native Chinese punctuation normalization and WARNING-zero requirements");
    expect(capsule).toContain("Complete the native validator and matching preview");
    expect(capsule).toContain("Read canonical author name and bio");
    expect(capsule).toContain("presentation metadata required by the selected gzh theme");
  });
  test("publication reports independent status and complete capsule condition",()=>{
    const f=makeFixture(6,{blog:"done",wechat:"pending"});cleanup.push(f.root);
    const p=join(f.postDir,".pipeline-state.json");const state=JSON.parse(readFileSync(p,"utf8"));
    state.publish_result={blog:{site_deployed:true,deployed_commit:"abc123",remote_pushed:true}};state.commit="abc123";writeFileSync(p,JSON.stringify(state));
    const r=JSON.parse(run(f,"--json","--channels","blog,wechat").stdout);
    expect(r.publish).toEqual({blog:"done",wechat:"pending"});
    expect(r.actions.some(a=>a.command==="reconcile-blog-deploy.mjs")).toBe(false);
    expect(r.actions.find(a=>a.skill==="baoyu-post-to-wechat").task).toContain("entire frozen publishing capsule");
  });
  test("frozen prepared layout skips hosting and prepare, but stale inputs block",()=>{
    const f=makeFixture(4,{blog:"pending",wechat:"pending"},{step:5,error:"layout parity"});cleanup.push(f.root);
    mkdirSync(join(f.postDir,"imgs"));
    for(const name of ["draft.md","visual-draft.md","article.md","article-wechat-source.md","image-map.json","cover.png"]) writeFileSync(join(f.postDir,name),"fixture-"+name);
    writePreparedArtifactManifest(f.postDir);
    const invoke=()=>run(f,"--json");
    let result=invoke();expect(result.status).toBe(0);
    let r=JSON.parse(result.stdout);expect(r.hosting).toBe("FROZEN");expect(r.prepare).toBe(false);
    expect(r.actions.map(a=>a.command||a.skill)).toEqual(["gzh-design","step5-build.mjs"]);
    const root=join(f.root,"only-gzh");const d=join(root,".agents/skills/gzh-design");mkdirSync(d,{recursive:true});writeFileSync(join(d,"SKILL.md"),"fixture");
    const isolated=spawnSync("bun",["run",SCRIPT,f.slug,"--json"],{cwd:PROJECT_ROOT,env:{...process.env,PIPELINE_POSTS_ROOT:f.postsRoot,PIPELINE_REPO_ROOT:root},encoding:"utf8"});
    expect(isolated.status).toBe(0);expect(JSON.parse(isolated.stdout).missing).toEqual([]);
    writeFileSync(join(f.postDir,"article-wechat-source.md"),"mutated");
    result=invoke();expect(result.status).toBe(2);r=JSON.parse(result.stdout);expect(r.actions).toEqual([]);expect(r.blocked[0]).toContain("Frozen artifacts");
  });
  test("publication authorization, pushed recovery, and local commit never trigger duplicate publication",()=>{
    const f=makeFixture(6,{blog:"pending",wechat:"pending"});cleanup.push(f.root);
    const p=join(f.postDir,".pipeline-state.json");const state=JSON.parse(readFileSync(p,"utf8"));
    state.commit="abc123";state.pushed=true;state.publish_result={blog:{remote_pushed:true,site_deployed:null}};writeFileSync(p,JSON.stringify(state));
    let result=run(f,"--json");expect(result.status).toBe(2);expect(JSON.parse(result.stdout).actions).toEqual([]);
    result=run(f,"--json","--channels","wechat");expect(result.status).toBe(2);expect(JSON.parse(result.stdout).actions).toEqual([]);
    result=run(f,"--json","--channels","blog");expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).actions.map(a=>a.command)).toEqual(["reconcile-blog-deploy.mjs"]);
    state.pushed=false;state.publish.blog="blocked";state.publish_result.blog.remote_pushed=false;writeFileSync(p,JSON.stringify(state));
    result=run(f,"--json","--channels","blog,wechat");expect(result.status).toBe(0);
    const actions=JSON.parse(result.stdout).actions;expect(actions[0].task).toContain("Existing local commit");
    expect(actions.some(a=>a.command==="publish-blog.mjs")).toBe(false);
    expect(actions.some(a=>a.skill==="baoyu-post-to-wechat")).toBe(true);
    state.publish.wechat="done";writeFileSync(p,JSON.stringify(state));
    result=run(f,"--json","--channels","wechat");expect(result.status).toBe(0);expect(JSON.parse(result.stdout).status).toBe("DONE");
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
