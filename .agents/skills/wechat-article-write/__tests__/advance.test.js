import {afterEach,describe,expect,test} from "bun:test";
import {mkdtempSync,mkdirSync,existsSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {nativeFixture} from "./visual-native-fixture.mjs";
import sharp from "sharp";
import {step4Identity,writePreparedArtifactManifest,writeFinalizedArtifactManifest} from "../scripts/artifact-integrity-lib.mjs";

const PROJECT=resolve(import.meta.dir,"../../../..");
const SCRIPT=resolve(import.meta.dir,"../scripts/advance.mjs");
const SLUG="2026-12-11-kernel-conformance-fixture";
const roots=[];
const draft="---\ntitle: 控制器测试\ndate: 2026-12-11\nsummary: 可恢复的文章工作流。\ncategory: ai-agents\nblogSlug: kernel-conformance-fixture\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/kernel-conformance-fixture\n---\n\n开头。\n\n## 机制\n\n服务处理 95% 的请求。\n";
const materials="## 原始来源\n- pasted: 本地测试材料\n\n## 背景调研\n本地证据。\n";
const brief="## 证据\n本地测试。\n## 工程目标\n验证控制器。\n## 边界\n测试材料。\n## 工程步骤\n先测试再验收。\n## 允许援引的事实\n- 服务处理 95% 的请求 ← 本地测试\n";
const hash=s=>createHash("sha256").update(s).digest("hex");
function fixture(step=0,publish={blog:"pending",wechat:"pending"}){
  const root=mkdtempSync(join(tmpdir(),"article-v5-"));roots.push(root);
  const dir=join(root,SLUG);mkdirSync(dir,{recursive:true});
  const statePath=join(dir,".pipeline-state.json");
  const write=(name,data)=>writeFileSync(join(dir,name),data);
  const readState=()=>JSON.parse(readFileSync(statePath,"utf8"));
  const state={slug:SLUG,strategy:"tutorial",last_complete_step:step,publish,failed_step:null,...(step>=2?{allow_no_references:true}:{}),...(step>=3?{step3_draft_sha256:hash(draft)}:{})};
  if(step>0){
    write(".pipeline-state.json",JSON.stringify(state));write("draft.md",draft);write("materials.md",materials);write("understanding-brief.md",brief);
    write("blog-memory.md","测试站内记忆。");write("blog-memory.json",JSON.stringify({materials_sha256:hash(materials),primary_source_urls:[],same_source_matches:[],candidates:[]}));
  }
  const run=(...args)=>{
    const result=spawnSync("bun",["run",SCRIPT,SLUG,...args],{cwd:PROJECT,env:{...process.env,PIPELINE_POSTS_ROOT:root},encoding:"utf8"});
    let data;try{data=JSON.parse(result.stdout);}catch{throw Error("controller did not emit JSON: "+result.stdout+" "+result.stderr);}
    return {...data,exit:result.status};
  };
  const ack=(r,...args)=>run("--complete",r.action.token,...args);
  return {root,dir,statePath,write,readState,run,ack};
}
afterEach(()=>{for(const root of roots.splice(0))rmSync(root,{recursive:true,force:true});});
function action(r,id){expect(r.status,JSON.stringify(r)).toBe("ACTION_REQUIRED");expect(r.action.id).toBe(id);return r;}
function blocked(r){expect(r.status,JSON.stringify(r)).toBe("BLOCKED");expect(r.exit).not.toBe(0);return r;}
async function raster(dir,name){await sharp({create:{width:235,height:100,channels:3,background:"white"}}).png().toFile(join(dir,name));}
describe("v5 controller conformance (isolated, no live external writes)",()=>{
  test("empty workspace: one task at a time, actual research commands and freeze; stale token and mandatory skip rejected",()=>{
    const f=fixture();
    const first=action(f.run("--strategy","tutorial"),"research.collect");
    const resumed=action(f.run(),"research.collect");
    expect(resumed.action.token).toBe(first.action.token);
    blocked(f.run("--skip",first.action.token));blocked(f.run("--complete","stale"));
    blocked(f.ack(first));expect(f.readState().last_complete_step).toBe(0);
    f.write("materials.md",materials);
    const understand=action(f.ack(first),"research.understand");
    expect(existsSync(join(f.dir,"blog-memory.json"))).toBe(true);
    expect(JSON.parse(readFileSync(join(f.dir,"blog-memory.json"),"utf8")).materials_sha256).toBe(hash(materials));
    f.write("understanding-brief.md",brief);
    const write=action(f.ack(understand),"draft.write");
    expect(f.readState().last_complete_step).toBe(1);
    f.write("draft.md",draft.replace("95%","96%"));
    const missing=f.ack(write);expect(missing.status).toBe("REVIEW_REQUIRED");expect(missing.diagnostic.issues[0].text).toBe("96%");
    f.write("draft.md",draft);
    expect(f.ack(write,"--reviewed",missing.diagnostic.review_digest).status).toBe("REVIEW_REQUIRED");
    const editor=action(f.ack(write),"humanization.editorial-review");
    expect(f.readState().last_complete_step).toBe(2);
    expect(f.readState().allow_no_references).toBe(true);
    const finalDraft=draft.replace("title: 控制器测试","title: 定稿标题");
    f.write("draft.md",finalDraft);
    const humanizer=action(f.ack(editor),"humanization.humanize");
    expect(humanizer.action.skill).toBe("humanizer-zh");
    expect(humanizer.action.references).toHaveLength(1);
    expect(humanizer.action.editable_body).toBeTruthy();
    expect(readFileSync(humanizer.action.editable_body,"utf8")).not.toContain("title:");
    expect(action(f.run(),"humanization.humanize").action.editable_body).toBe(humanizer.action.editable_body);
    // Zero changes are allowed. Malformed ledger still blocks.
    f.write("understanding-brief.md",brief.replace(" ← 本地测试",""));
    const fail=blocked(f.ack(humanizer,"--through","humanization"));
    expect(fail.diagnostic.ok).toBe(false);expect(f.readState().last_complete_step).toBe(2);
    f.write("understanding-brief.md",brief);
    const stopped=f.ack(humanizer,"--handoff-after-freeze");
    expect(stopped.status,JSON.stringify(stopped)).toBe("HANDOFF_READY");
    expect(stopped.channels).toEqual([]);
    expect(f.readState().last_complete_step).toBe(3);
    expect(f.readState().title).toBe("定稿标题");
    expect(f.readState().step3_draft_sha256).toBe(hash(finalDraft));
    expect(f.readState().workflow_cursor).toBeUndefined();
  },15000);
  test("humanizer completion applies actual body edits while preserving original metadata",()=>{
    const f=fixture(2);
    const editor=action(f.run(),"humanization.editorial-review");const h=action(f.ack(editor),"humanization.humanize");
    const original=readFileSync(join(f.dir,"draft.md"),"utf8");
    const edited=readFileSync(h.action.editable_body,"utf8").replace("开头。","新开头。");writeFileSync(h.action.editable_body,edited);
    expect(readFileSync(join(f.dir,"draft.md"),"utf8")).toBe(original);
    f.write("draft.md",original.replace("title: 控制器测试","title: 不应变更"));blocked(f.ack(h,"--handoff-after-freeze"));expect(f.readState().last_complete_step).toBe(2);
    f.write("draft.md",original);const freeze=f.ack(h,"--handoff-after-freeze");expect(freeze.status,JSON.stringify(freeze)).toBe("HANDOFF_READY");
    expect(readFileSync(join(f.dir,"draft.md"),"utf8")).toBe(original.replace("开头。","新开头。"));expect(freeze.draft_sha256).toBe(hash(original.replace("开头。","新开头。")));
  },15000);
  test("frozen handoff is bounded, preserves authorized scope, and resumes without restarting text",()=>{
    const f=fixture(3);
    const h=f.run("--handoff-after-freeze","--channels","blog,wechat");
    expect(h.status,JSON.stringify(h)).toBe("HANDOFF_READY");expect(h.channels).toEqual(["blog","wechat"]);
    expect(h.draft_sha256).toBe(hash(draft));expect(h.resume_argv.slice(-2)).toEqual(["--channels","blog,wechat"]);
    expect(JSON.stringify(h)).not.toContain("服务处理 95%");expect(JSON.stringify(h)).not.toContain("--handoff-after-freeze");
    expect(f.readState().last_complete_step).toBe(3);expect(f.readState().workflow_cursor).toBeUndefined();
    expect(existsSync(join(f.dir,"visual-draft.md"))).toBe(false);
    const cover=action(f.run("--channels","blog,wechat"),"visuals.cover");expect(cover.action.token).toBeTruthy();
    // The freshly dispatched boundary task advertises the flag; acting on it yields the
    // capsule (the v5.5 affordance), and the receiving context re-dispatches the same task.
    expect(cover.action.handoff?.flag).toBe("--handoff-after-freeze");
    const h2=f.run("--handoff-after-freeze","--channels","blog,wechat");
    expect(h2.status,JSON.stringify(h2)).toBe("HANDOFF_READY");
    expect(f.readState().workflow_cursor).toBeUndefined();
    const resumed=action(f.run("--channels","blog,wechat"),"visuals.cover");expect(resumed.action.id).toBe("visuals.cover");
  },15000);
  test("boundary handoff works when a task was already dispatched, and never drops an executed task",()=>{
    const f=fixture(3);
    // First plain call dispatches visuals.cover and advertises the handoff flag.
    const dispatched=action(f.run(),"visuals.cover");
    expect(dispatched.action.handoff?.flag).toBe("--handoff-after-freeze");
    expect(f.readState().workflow_cursor.pending.id).toBe("visuals.cover");
    // A repeat query of the already-dispatched task must not re-advertise the flag.
    const again=action(f.run(),"visuals.cover");
    expect(again.action.handoff).toBeUndefined();
    expect(again.action.token).toBe(dispatched.action.token);
    // Following the prompt must produce HANDOFF_READY, not silently re-return the task.
    const h=f.run("--handoff-after-freeze");
    expect(h.status,JSON.stringify(h)).toBe("HANDOFF_READY");expect(h.stage).toBe("visuals");
    expect(f.readState().workflow_cursor).toBeUndefined();
    // Resume re-dispatches the same task in a fresh context.
    expect(action(f.run(),"visuals.cover").action.id).toBe("visuals.cover");
    // Past the boundary, the flag is not treated as a handoff.
    const state=f.readState();
    f.write(".pipeline-state.json",JSON.stringify({...state,workflow_cursor:{revision:"stale",stage:"visuals",index:2,pending:{id:"visuals.infographic",token:dispatched.action.token,kind:"semantic"}}}));
    blocked(f.run("--handoff-after-freeze"));
  },15000);
  test("handoff refuses changed frozen text and incompatible scope",()=>{
    const f=fixture(3);f.write("draft.md",draft+"changed");blocked(f.run("--handoff-after-freeze"));
    blocked(f.run("--handoff-after-freeze","--through","build"));
    expect(existsSync(join(f.dir,"visual-draft.md"))).toBe(false);
  });
  test("verified visual handoff keeps scope and rejects changed bytes",async()=>{
    const f=fixture(4);mkdirSync(join(f.dir,"imgs"));await raster(f.dir,"cover.png");await raster(f.dir,"imgs/lead.png");
    f.write("visual-draft.md",draft);f.write("imgs/outline.md","outline");
    const state=f.readState();state.step4_visual_identity=step4Identity(f.dir);f.write(".pipeline-state.json",JSON.stringify(state));
    const h=f.run("--handoff-after-visuals","--channels","blog,wechat");expect(h.status,JSON.stringify(h)).toBe("HANDOFF_READY");expect(h.stage).toBe("build");expect(h.visual_identity).toEqual(state.step4_visual_identity);expect(h.resume_argv.slice(-2)).toEqual(["--channels","blog,wechat"]);expect(f.readState()).toEqual(state);
    f.write("imgs/outline.md","changed");blocked(f.run("--handoff-after-visuals"));f.write("imgs/outline.md","outline");
    expect(action(f.run(),"build.host").action.id).toBe("build.host");
  },15000);
  test("understanding automatically refreshes material validation and blog memory before a new acknowledgement",()=>{
    const f=fixture();
    const collect=action(f.run("--strategy","tutorial"),"research.collect");
    f.write("materials.md",materials);
    const understand=action(f.ack(collect),"research.understand");
    f.write("understanding-brief.md",brief);
    const changed=materials+"补充来源。\n";
    f.write("materials.md",changed);
    const retry=action(f.ack(understand),"research.understand");
    expect(retry.action.refresh).toContain("Index rebuilt");
    blocked(f.ack(understand));
    expect(retry.action.token).not.toBe(understand.action.token);
    expect(JSON.parse(readFileSync(join(f.dir,"blog-memory.json"),"utf8")).materials_sha256).toBe(hash(changed));
    action(f.ack(retry),"draft.write");
  },15000);
  test("research drift fails closed and returns to earlier owner on explicit repair",()=>{
    const f=fixture();const first=action(f.run("--strategy","tutorial"),"research.collect");
    f.write("materials.md",materials);const understand=action(f.ack(first),"research.understand");
    f.write("understanding-brief.md",brief);f.write("materials.md",materials+"补充证据。\n");
    // A mismatched source set despite a matching digest still requires explicit repair.
    const memory=JSON.parse(readFileSync(join(f.dir,"blog-memory.json"),"utf8"));
    f.write("blog-memory.json",JSON.stringify({...memory,materials_sha256:hash(materials+"补充证据。\n"),primary_source_urls:["https://example.org/change"]}));
    expect(blocked(f.ack(understand)).failed_action).toBe("research.validate-understanding");
    const repaired=action(f.run("--repair","research.collect"),"research.collect");
    expect(repaired.action.token).not.toBe(first.action.token);
    const next=action(f.ack(repaired),"research.understand");
    expect(next.action.id).toBe("research.understand");
    expect(JSON.parse(readFileSync(join(f.dir,"blog-memory.json"),"utf8")).materials_sha256).toBe(hash(materials+"补充证据。\n"));
  },15000);
  for(const manual of [false,true])test("visual owners validate outline and honor compression review="+manual,async()=>{
    const f=fixture(3);
    const cover=action(f.run("--through","visuals",...(manual?["--review-compression"]:[])),"visuals.cover");
    expect(readFileSync(join(f.dir,"visual-draft.md"),"utf8")).toBe(draft);
    blocked(f.run("--skip",cover.action.token));blocked(f.ack(cover));
    await raster(f.dir,"cover.png");
    expect(cover.action.native_visual.read_first.at(-1).replaceAll("\\","/")).toEndWith("/hand-drawn-edu.md");
    expect(blocked(f.ack(cover)).error).toContain("Missing native generation");
    nativeFixture(f.dir,"cover","cover.png");
    const lead=action(f.ack(cover),"visuals.infographic");
    expect(existsSync(join(f.dir,"imgs"))).toBe(true);await raster(f.dir,"imgs/00-infographic-core-summary.png");
    f.write("visual-draft.md",draft.replace("## 机制","![导读](imgs/00-infographic-core-summary.png)\n\n## 机制"));
    nativeFixture(f.dir,"infographic","imgs/00-infographic-core-summary.png");
    const illustrate=action(f.ack(lead),"visuals.illustrate");
    expect(f.run("--brief")).toEqual({exit:0,status:"PENDING",stage:"visuals",action:{id:"visuals.illustrate",token:illustrate.action.token}});
    const legacy=f.readState();
    legacy.workflow_cursor.revision="2ce07ead7531f4c536adb042a6f40ed8fbebe51b81de827a5eec3102735e420b";
    f.write(".pipeline-state.json",JSON.stringify(legacy));
    rmSync(join(f.dir,".native-logs"),{recursive:true,force:true});
    expect(action(f.run(),"visuals.illustrate").action.token).toBe(illustrate.action.token);
    expect(f.readState().workflow_cursor.legacyLeadSha).toHaveLength(64);
    f.write("imgs/outline.md","bad outline");
    const failure=blocked(f.ack(illustrate));
    expect(failure.diagnostic.owner).toBe("visuals.illustrate");
    expect(failure.token).toBe(illustrate.action.token);
    blocked(f.run("--repair","visuals.illustrate"));
    const repair=illustrate;
    await raster(f.dir,"imgs/mechanism.png");
    f.write("visual-draft.md",readFileSync(join(f.dir,"visual-draft.md"),"utf8")+"\n![机制](imgs/mechanism.png)\n");
    f.write("imgs/outline.md","---\ntype: flowchart\ndensity: minimal\nstyle: notion\npalette: macaron\nimage_count: 1\n---\n\n## Illustration 1\n**Position**: 机制\n**Purpose**: explain\n**Visual Content**: mechanism\n**Filename**: mechanism.png\n");
    nativeFixture(f.dir,"imgs","imgs/mechanism.png");
    let stop=f.ack(repair,"--through","visuals");
    if(manual){
      const compress=action(stop,"visuals.compress");
      expect(compress.action.skippable).toBe(true);
      stop=f.run("--skip",compress.action.token,"--through","visuals");
    }
    expect(stop.status,JSON.stringify(stop)).toBe("STOPPED");
    expect(f.readState().last_complete_step).toBe(4);
    expect(f.readState().step4_visual_identity.outline_sha256).toHaveLength(64);
    const original=readFileSync(join(f.dir,"imgs/outline.md"),"utf8");
    f.write("imgs/outline.md",original+"\nchanged");
    expect(blocked(f.run("--through","build")).error).toContain("Step 4 visual checkpoint changed");
    f.write("imgs/outline.md",original);
  },15000);
  test("direct deterministic commands cannot skip completed predecessors",()=>{
    const f=fixture(1);
    const before=readFileSync(f.statePath,"utf8");
    for(const [file,args,reason] of [["step5-build.mjs",["--prepare-only"],"completed Step 4"],["publish-blog.mjs",["--dry-run"],"completed Step 5"]]){
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts",file),SLUG,...args],{cwd:PROJECT,env:{...process.env,PIPELINE_POSTS_ROOT:f.root},encoding:"utf8"});
      expect(r.status).not.toBe(0);expect(r.stderr).toContain(reason);
      expect(readFileSync(f.statePath,"utf8")).toBe(before);
    }
    const fresh=fixture();fresh.write("draft.md",draft);
    const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/step2-write.mjs"),SLUG],{cwd:PROJECT,env:{...process.env,PIPELINE_POSTS_ROOT:fresh.root},encoding:"utf8"});
    expect(r.status).not.toBe(0);expect(r.stderr).toContain("completed Step 1");
    expect(existsSync(fresh.statePath)).toBe(false);
  });
  test("native validator failure without issue detail permits one repair per class, then stops",()=>{
    const f=fixture(4);
    mkdirSync(join(f.dir,"imgs"),{recursive:true});
    f.write("cover.png","synthetic cover");
    f.write("visual-draft.md",draft);
    f.write("article.md",draft);
    f.write("article-wechat-source.md",draft);
    f.write("image-map.json","{}");
    writePreparedArtifactManifest(f.dir);
    const first=action(f.run(),"build.layout");
    expect(first.action.references).toHaveLength(1);
    blocked(f.ack(first));
    const before=readFileSync(f.statePath,"utf8");
    blocked(f.run("--fail","wrong","--failure-class","native-validator/format"));
    expect(readFileSync(f.statePath,"utf8")).toBe(before);
    const failure=blocked(f.run("--fail",first.action.token,"--failure-class","native-validator/format","--diagnostic","quote delimiter"));
    expect(failure.repair_allowed).toBe(true);
    expect(blocked(f.run()).repair_allowed).toBe(true);
    const repair=action(f.run("--repair","build.layout"),"build.layout");
    expect(repair.action.recovery.repair_attempts).toBe(1);
    expect(repair.action.recovery.diagnostic).toBe("quote delimiter");
    expect(action(f.run(),"build.layout").action.token).toBe(repair.action.token);
    const repeated=blocked(f.run("--fail",repair.action.token,"--failure-class","native-validator/format","--diagnostic","same defect"));
    expect(repeated.repair_allowed).toBe(false);
    expect(blocked(f.run()).repair_allowed).toBe(false);
    expect(blocked(f.run("--repair","build.layout")).repair_allowed).toBe(false);
    expect(f.readState().last_complete_step).toBe(4);
  },15000);
  test("frozen text drift prevents dispatch before raster generation",()=>{
    const f=fixture(3);f.write("draft.md",draft+"changed");
    expect(blocked(f.run()).error).toContain("Step 3 checkpoint");
    expect(existsSync(join(f.dir,"visual-draft.md"))).toBe(false);
    expect(f.readState().last_complete_step).toBe(3);
  });
  for(const illustrated of [false,true,"api"])test("pending draft cannot be replayed or finalized without evidence, images="+illustrated,()=>{
    const f=fixture(6,{blog:"done",wechat:"pending"});
    const state=f.readState();state.publish_result={blog:{site_deployed:true,deployed_commit:"abc123",remote_pushed:true}};state.commit="abc123";state.pushed=true;f.write(".pipeline-state.json",JSON.stringify(state));
    mkdirSync(join(f.dir,"imgs"));f.write("cover.png","synthetic cover");
    f.write("visual-draft.md",draft);f.write("article.md",draft);f.write("article-wechat-source.md","测试。");f.write("image-map.json","{}");
    // This is a fixture of a previously finalized artifact, not an assertion of successful real layout.
    f.write("article-wechat.html",'<section><p>测试。</p>'+(illustrated?'<img src="imgs/test.png">':'')+'<p>我是 NTLx，热衷于分享 AI 观察与干货。</p></section>');
    writePreparedArtifactManifest(f.dir);writeFinalizedArtifactManifest(f.dir);
    expect(f.run().status).toBe("READY_FOR_PUBLICATION");
    expect(f.run("--channels","blog").status).toBe("DONE");
    const dispatch=action(f.run("--channels","wechat"),"publish.wechat");
    expect(dispatch.action.capsule.input).toBe(join(f.dir,"article-wechat.html"));
    expect(dispatch.action.capsule.cover).toBe(join(f.dir,"cover.png"));
    expect(dispatch.action.capsule.title).toBe("控制器测试");
    const token=dispatch.action.token;
    const uncertain=blocked(f.run("--channels","wechat"));expect(uncertain.token).toBe(token);
    blocked(f.run("--channels","blog,wechat"));blocked(f.run("--complete",token,"--channels","wechat"));
    expect(f.readState().publish.wechat).toBe("pending");
    blocked(f.run("--retry","wrong","--channels","wechat"));
    const next=action(f.run("--retry",token,"--channels","wechat"),"publish.wechat");
    expect(next.action.token).not.toBe(token);
    blocked(f.run("--complete",token,"--media-id","synthetic-media","--channels","wechat"));
    const receipt=["--media-id","synthetic-media","--channels","wechat"];
    if(illustrated){
      blocked(f.ack(next,...receipt));
      blocked(f.run("--retry",next.action.token,"--channels","wechat"));
      blocked(f.ack(next,...receipt,"--image-evidence","readback-0"));
      expect(f.readState().publish.wechat).toBe("pending");
      receipt.push("--image-evidence","readback-1");
    }
    if(illustrated==="api"){
      f.write("mock.mjs",`globalThis.fetch=async(url,opts)=>{
        if(!url.startsWith("https://api.weixin.qq.com/cgi-bin/draft/get?")||JSON.parse(opts.body).media_id!=="synthetic-media")throw Error();
        return Response.json({news_item:[{title:"控制器测试",content:'<img data-src="https://mmbiz.qpic.cn/a">'}]});
      };`);
      const r=spawnSync(process.execPath,["--preload",join(f.dir,"mock.mjs"),SCRIPT,SLUG,"--complete",next.action.token,...receipt.slice(0,4),"--image-evidence","draft-get"],
        {cwd:PROJECT,env:{...process.env,PIPELINE_POSTS_ROOT:f.root,WECHAT_ACCESS_TOKEN:"fixture-secret"},encoding:"utf8"});
      expect(JSON.parse(r.stdout).status,r.stdout).toBe("DONE");
      expect(f.readState().publish_result.wechat.image_evidence).toMatchObject({source:"draft-get",count:1,server_verified:true});
      expect(r.stdout+r.stderr+JSON.stringify(f.readState())).not.toContain("fixture-secret");
      return;
    }
    const done=f.ack(next,...receipt);
    expect(done.status,JSON.stringify(done)).toBe("DONE");
    expect(f.readState().publish_result.wechat).toEqual({draft_created:true,confirmation_source:"native-result-reported",media_id:"synthetic-media",...(illustrated?{image_evidence:{source:"reported-draft-readback",count:1}}:{})});
  },15000);
  test("no authorized WeChat operation while blog is pending; corrupted state is not replaced",()=>{
    const f=fixture(5);
    expect(f.run().status).toBe("READY_FOR_PUBLICATION");
    blocked(f.run("--channels","wechat"));expect(f.readState().last_complete_step).toBe(5);
    f.write(".pipeline-state.json","{broken");blocked(f.run("--channels","blog"));
    expect(readFileSync(f.statePath,"utf8")).toBe("{broken");
  });
});
