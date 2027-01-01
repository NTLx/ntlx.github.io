#!/usr/bin/env bun
/** Article-specific controller. Execute registered deterministic commands, yield one semantic task.
 * The cursor is resumable control state, NOT a Skill invocation receipt or an authorization token.
 */
import { existsSync, mkdirSync, writeFileSync, appendFileSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, basename, sep } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { initState, readState, saveState, nextStep } from "./state-lib.mjs";
import { postDir, repoRoot, assertProjectCwd } from "./path-resolver.mjs";
import { workflow, validateWorkflow, stageFor, selectActions, missingSkills, STRATEGIES, skillDir, frozenDraftProblem } from "./workflow-lib.mjs";
import { assertFinalizedArtifactFreshness, assertStep4Freshness, sha256File } from "./artifact-integrity-lib.mjs";
import { prepareHumanizerBody, humanizerBodyPath, completeHumanizerBody } from "./humanizer-body-lib.mjs";
import { validateLedgerStructure } from "./ledger-structure.mjs";
import { nativeVisual, verifyGeneration } from "./visual-native.mjs";
import { getWechatAuthorProfile } from "./config-lib.mjs";
import { checkImageEvidence, verifyDraft } from "./wechat-image-evidence.mjs";
import { assertHtmlAttributeSyntax } from "./wechat-preflight-lib.mjs";
import { blogPreflight } from "./blog-git-lib.mjs";
import { reviewTask } from "./agent-review.mjs";
import { resolveUpdateTarget, buildUpdateIdentity, updateIdentityProblem, existingArtifactMismatch } from "./same-source-lib.mjs";
import { extractPrimarySourceUrlsFromMaterials, parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSet } from "./source-provenance-lib.mjs";
import { initializeVisualDraft, validateLeadPlacement, validateIllustratorCompletion, collectVisualImages, assertUsableRaster } from "./visual-draft-lib.mjs";
import { extractBody, parseFrontmatter } from "./frontmatter-lib.mjs";
import { registeredGzhThemes, describeGzhThemeRequirements, buildDeriveInvocation } from "./gzh-fidelity-lib.mjs";
import { assertCoverPixelAspect } from "./image-asset-lib.mjs";
import { syncCompressionResults, assessCompressionCandidates } from "./visual-asset-sync.mjs";
import { acquireProcessLock,lockedSpawnSync as spawnSync } from "./process-lock-lib.mjs";

const commands = new Set(["step1-collect.mjs","select-related-articles.mjs","validate-understanding.mjs","step2-write.mjs","step3-polish.mjs","step4-images.mjs","step5-build.mjs","publish-blog.mjs","reconcile-blog-deploy.mjs","publish-wechat.mjs"]);
const FAILURE_CLASSES = new Set(["native-validator/content","native-validator/structure","native-validator/format","native-validator/platform","native-validator/other","structural-parity/missing","structural-parity/moved","structural-parity/heading","structural-parity/image","structural-parity/mixed","structural-parity/other","gzh-design/fidelity","gzh-design/html","gzh-design/other"]);
const NATIVE_FAILURE_CLASSES = new Set([...FAILURE_CLASSES].filter(value => value.startsWith("native-validator/")));
const revision = createHash("sha256").update(JSON.stringify(workflow)).digest("hex");
const manifestName = ".step5-artifacts.json";
const handoffLogName = ".handoff-events.jsonl";
const usage = "advance.mjs <date-slug> [--brief] [--strategy <name>] [--review-compression] [--channels blog|wechat|blog,wechat] [--update-existing <blog-slug>] [--reuse-source-images | --no-reuse-source-images] [--through research|draft|humanization|visuals|build | --handoff-after-freeze | --handoff-after-visuals] [--complete <token> [--reviewed <digest>] [--validator-passed] [--image-evidence LOG_ID|draft-get|readback-N] [--media-id <id> | --confirmed-draft --native-mode browser] | --fail <token> --failure-class <class> [--diagnostic <text>] | --skip <token> | --repair <action-id> | --retry <token>]";
function parse(argv) {
  const [slug,...rest] = argv;
  if (!/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug ?? "")) throw Error(usage);
  const o={slug,channels:[],through:null,validatorPassed:false};
  const seen=new Set();
  while(rest.length){
    const k=rest.shift();
    if(seen.has(k)) throw Error("duplicate option: "+k);
    seen.add(k);
    if(k==="--brief"){o.brief=true;continue;}
    if(k==="--confirmed-draft"){o.confirmed=true;continue;}
    if(k==="--review-compression"){o.reviewCompression=true;continue;}
    if(k==="--reuse-source-images"){o.reuseSourceImages=true;continue;}
    if(k==="--no-reuse-source-images"){o.reuseSourceImages=false;continue;}
    if(k==="--handoff-after-freeze"){o.handoff=true;continue;}
    if(k==="--handoff-after-visuals"){o.handoffVisuals=true;continue;}
    if(k==="--validator-passed"){o.validatorPassed=true;continue;}
    if(!["--reviewed","--strategy","--channels","--through","--complete","--fail","--failure-class","--diagnostic","--skip","--repair","--retry","--media-id","--image-evidence","--native-mode","--update-existing"].includes(k)) throw Error("unknown option: "+k);
    const v=rest.shift();if(!v||v.startsWith("--"))throw Error("missing value for "+k);
    if(k==="--channels")o.channels=v.split(",").sort();
    else if(k==="--image-evidence")o.evidence=v;
    else if(k==="--media-id")o.mediaId=v;
    else if(k==="--native-mode")o.nativeMode=v;
    else if(k==="--failure-class")o.failureClass=v;
    else if(k==="--update-existing")o.updateExisting=v;
    else if(k==="--diagnostic")o.diagnostic=v.replace(/\s+/gu," ").trim().slice(0,1000);
    else o[k.slice(2)]=v;
  }
  if(o.brief&&[...seen].some(k=>!["--brief","--channels","--strategy","--through"].includes(k)))throw Error("--brief is read-only; use it separately");
  if(o.reviewed!==undefined&&(!o.complete||!/^[a-f0-9]{64}$/u.test(o.reviewed)))throw Error("--reviewed requires completion and a review digest");
  if(o.updateExisting&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(o.updateExisting))throw Error("invalid --update-existing blog slug (ASCII kebab-case required)");
  if(o.channels.some(c=>!["blog","wechat"].includes(c))||new Set(o.channels).size!==o.channels.length)throw Error("invalid channels");
  if(o.strategy&&!STRATEGIES.includes(o.strategy))throw Error("invalid strategy");
  if(o.through&&!workflow.stages.some(s=>s.id===o.through&&s.id!=="publish"))throw Error("invalid through stage");
  if(o.through&&o.channels.length)throw Error("--through and --channels are mutually exclusive");
  if(o.through&&(o.handoff||o.handoffVisuals))throw Error("--through and handoff flags are mutually exclusive");
  if(o.handoff&&o.handoffVisuals)throw Error("choose one handoff boundary per call");
  if([o.complete,o.fail,o.skip,o.repair,o.retry].filter(Boolean).length>1)throw Error("choose exactly one acknowledgement, failure report or repair");
  if(o.nativeMode&&!["api","remote-api","browser"].includes(o.nativeMode))throw Error("invalid native publication mode");
  if((o.evidence||o.mediaId||o.confirmed||o.validatorPassed||o.nativeMode)&&!o.complete)throw Error("completion confirmation requires --complete");
  if(o.mediaId&&(!/^[A-Za-z0-9_-]{1,256}$/u.test(o.mediaId)))throw Error("invalid media id");
  if(o.failureClass&&!o.fail)throw Error("--failure-class requires --fail");
  if(o.diagnostic&&!o.fail)throw Error("--diagnostic requires --fail");
  if(o.fail&&o.failureClass!=="native-prerequisite"&&!NATIVE_FAILURE_CLASSES.has(o.failureClass))throw Error("--fail requires native-prerequisite or a canonical native-validator failure class");
  return o;
}
const emit = (result, code=0) => {console.log(JSON.stringify(result,null,2));process.exitCode=code;return result;};
const blocked = (stage, error, extra={}) => emit({status:"BLOCKED",stage,error,...extra},2);
function outputExists(base, spec) {
  return spec.split("|").some(pattern=>{
    const p=resolve(base,pattern);
    if(!pattern.includes("*"))return existsSync(p)&&statSync(p).isFile()&&statSync(p).size>0;
    const dir=dirname(p);if(!existsSync(dir))return false;
    const [prefix,suffix]=basename(pattern).split("*");
    return readdirSync(dir).some(name=>name.startsWith(prefix)&&name.endsWith(suffix)&&statSync(resolve(dir,name)).isFile()&&statSync(resolve(dir,name)).size>0);
  });
}
function runCommand(action,args=action.args) {
  if(!commands.has(action.command))throw Error("unregistered command: "+action.command);
  const r=spawnSync(process.execPath,["run",resolve(skillDir,"scripts",action.command),...args],{cwd:repoRoot(),encoding:"utf8",shell:false,maxBuffer:8*1024*1024});
  return {ok:r.status===0,stdout:r.stdout??"",stderr:r.stderr??"",error:r.error?.message??null,code:r.status};
}
function diagnostic(r){return [r.error,r.stderr,r.stdout].filter(Boolean).join("\n").trim().slice(-2400)||"command failed: "+r.code;}

// Small errors are complete; large ones are preserved locally, with a bounded first page.
// Progress-aware recovery. The constraint is a bounded total repair budget (not one
// attempt per failure class): a repair that strictly shrinks the defect set earns the
// next attempt, while an unchanged or regressed defect set stops the loop. A failure
// without a defect list (e.g. a native validator report) falls back to the classic
// one-attempt-per-class rule.
const MAX_LAYOUT_REPAIRS = 3;
const MAX_LAYOUT_FAILURES = 12;
function issueIdsOf(issues) {
  return Array.isArray(issues) ? issues.map(issue => String(issue).trim()).filter(Boolean) : [];
}
function issueSignature(ids) {
  return [...new Set(ids)].sort().join("\u0001").slice(0, 1200);
}
// Identify the inputs a layout diagnosis was produced against so a later query can tell
// whether the file Main edited is the file that was diagnosed. Only hashes are stored.
function layoutInputDigest(base) {
  const cleanPattern = /^article-wechat-source_排版_(.+)\(([^()]+)\)\.html$/u;
  const cleanNames = existsSync(base) ? readdirSync(base).filter(name => cleanPattern.test(name) && !name.endsWith("_预览.html")).sort() : [];
  const previewNames = existsSync(base) ? readdirSync(base).filter(name => /^article-wechat-source_排版_.+_预览\.html$/u.test(name)).sort() : [];
  const hash = rel => existsSync(resolve(base, rel)) ? sha256File(resolve(base, rel)) : null;
  return {
    clean_html: cleanNames.length === 1 ? cleanNames[0] : cleanNames.length > 1 ? cleanNames.join("|") : null,
    preview_html: previewNames.length === 1 ? previewNames[0] : previewNames.length > 1 ? previewNames.join("|") : null,
    clean_sha256: cleanNames.length === 1 ? hash(cleanNames[0]) : null,
    preview_sha256: previewNames.length === 1 ? hash(previewNames[0]) : null,
    frozen_source_sha256: hash("article-wechat-source.md"),
    final_html_sha256: hash("article-wechat.html"),
  };
}
function layoutInputsChanged(previous, current) {
  if (!previous) return false;
  return ["clean_sha256", "preview_sha256", "frozen_source_sha256", "final_html_sha256"]
    .some(key => (previous[key] ?? null) !== (current[key] ?? null));
}
function recordLayoutFailure(cursor, failureClass, diagnostic = "", issues = [], inputs = null) {
  if (!FAILURE_CLASSES.has(failureClass)) throw Error("unknown layout failure class: " + failureClass);
  const ids = issueIdsOf(issues);
  const signature = ids.length ? issueSignature(ids) : "";
  const history = (cursor.recovery?.history ?? []).map(item => ({ ...item }));
  const previous = cursor.recovery?.active ?? null;
  // Progress is judged by defect-set movement, not by class name. With at least one
// resolved defect the set is making progress: the repair either removed a defect
// outright or uncovered the next one (masked defects), and the bounded total budget
// keeps that from turning into an endless loop. A repair that resolves nothing and
// introduces a new defect is a regression and stops immediately. Without ids the
// class itself is the only available identity.
  let progress = "unknown";
  if (previous) {
    const prior = new Set(previous.issues ?? []);
    const current = new Set(ids.length ? ids : [failureClass]);
    const resolved = [...prior].filter(id => !current.has(id)).length;
    const introduced = [...current].filter(id => !prior.has(id)).length;
    if (resolved === 0 && introduced === 0) progress = "none";
    else if (resolved > 0) progress = "improved";
    else progress = "regressed";
  }
  let record = history.find(item => item.failure_class === failureClass);
  if (!record) {
    record = { failure_class: failureClass, attempts: 0, diagnostic: "" };
    history.push(record);
  }
  record.diagnostic = String(diagnostic ?? "").trim().slice(0, 1400);
  const totalRepairs = (cursor.recovery?.total_repairs ?? 0);
  const budgetExhausted = totalRepairs >= MAX_LAYOUT_REPAIRS;
  const stalled = progress === "none";
  const regressed = progress === "regressed";
  const repairAllowed = !budgetExhausted && !stalled && !regressed
    && (ids.length ? progress !== "none" : record.attempts === 0);
  const active = {
    issues: ids,
    signature,
    failure_class: failureClass,
    diagnostic: record.diagnostic,
    ...(inputs ? { inputs } : {}),
  };
  cursor.recovery = {
    owner: "build.layout",
    failure_class: failureClass,
    attempts: record.attempts,
    total_repairs: totalRepairs,
    progress,
    repair_allowed: repairAllowed,
    active,
    history: history.slice(-MAX_LAYOUT_FAILURES),
  };
  return {
    attempts: record.attempts, diagnostic: record.diagnostic, repairAllowed,
    progress, issueIds: ids, totalRepairs, budgetExhausted, stalled, regressed,
  };
}
function consumeLayoutRepair(cursor) {
  const recovery = cursor.recovery;
  if (!recovery || !recovery.repair_allowed) return false;
  if (recovery.total_repairs >= MAX_LAYOUT_REPAIRS) return false;
  const record = recovery.history?.find(item => item.failure_class === recovery.failure_class);
  if (record) record.attempts += 1;
  recovery.attempts = record?.attempts ?? recovery.attempts;
  recovery.total_repairs += 1;
  // A repair is being dispatched: the next failure will be compared against this set.
  recovery.repair_allowed = false;
  return true;
}
function layoutFailureFromCommand(result) {
  const output = [result.error, result.stderr, result.stdout].filter(Boolean).join("\n");
  if (!/recovery_hint:\s*owner-local-repair|WeChat structural parity validator failed|gzh-design fidelity Gate failed/iu.test(output)) return null;
  const declared = /failure_class:\s*([a-z0-9/-]+)/iu.exec(output)?.[1];
  const failureClass = FAILURE_CLASSES.has(declared) ? declared
    : /gzh-design fidelity Gate failed/iu.test(output) ? "gzh-design/fidelity"
    : /WeChat structural parity validator failed/iu.test(output) ? "structural-parity/other"
    : "gzh-design/html";
  let issues = [];
  const issuesLine = /failure_issues:\s*(\[[^\n]*\])/u.exec(output)?.[1];
  if (issuesLine) {
    try { issues = JSON.parse(issuesLine); } catch { issues = []; }
  }
  return { failureClass, diagnostic: output.slice(-1800).trim().slice(-1400), issues };
}
function recoveryBlockedMessage(recovery) {
  if (!recovery) return "layout failed; stop and report BLOCKED.";
  if (recovery.total_repairs >= MAX_LAYOUT_REPAIRS) {
    return "the bounded repair budget (" + MAX_LAYOUT_REPAIRS + " owner-local repairs) is exhausted; stop and report BLOCKED with the remaining defect list.";
  }
  if (recovery.progress === "regressed") {
    return "the last repair introduced new defects without resolving the earlier ones; stop and report BLOCKED instead of repeating the same repair.";
  }
  if (recovery.progress === "none") {
    return "the defect set did not change after the last repair; stop and report BLOCKED.";
  }
  if (recovery.attempts > 0 && !recovery.repair_allowed) {
    return "this failure class has already used its owner-local repair; stop and report BLOCKED.";
  }
  return "the layout Gate rejected the output and no owner-local repair is allowed; stop and report BLOCKED.";
}
// Unified status for a failed layout Gate: whether the current files still match the
// inputs the last diagnosis was computed against, how many attempts remain, and the exact
// next command in the project root. Read-only: no cursor or state is modified.
function layoutRecoveryStatus(base, cursor, slug, channels) {
  const r = cursor.recovery;
  const current = layoutInputDigest(base);
  const previous = r.active?.inputs ?? null;
  const changed = layoutInputsChanged(previous, current);
  const remaining = Math.max(0, MAX_LAYOUT_REPAIRS - r.total_repairs);
  const allowed = r.repair_allowed === true && remaining > 0;
  const frozenChanged = Boolean(previous) && (previous.frozen_source_sha256 ?? null) !== current.frozen_source_sha256;
  const nextStep = slug
    ? ["bun", "run", resolve(skillDir, "scripts", "advance.mjs"), slug, ...(channels.length ? ["--channels", channels.join(",")] : [])]
    : null;
  const repairArgs = nextStep ? ["bun", "run", resolve(skillDir, "scripts", "advance.mjs"), slug, "--repair", "build.layout", ...(channels.length ? ["--channels", channels.join(",")] : [])] : null;
  const canRepair = allowed && !frozenChanged;
  const budgetExhausted = remaining <= 0;
  const responsible = frozenChanged ? "upstream" : "build.layout";
  return {
    problem_code: "GZH_LAYOUT_BLOCKED",
    responsible_action: responsible,
    failed_action: cursor.failed,
    failure_class: r.failure_class,
    progress: r.progress,
    repair_allowed: canRepair,
    repair_attempts: r.attempts,
    total_repairs: r.total_repairs,
    remaining_repairs: remaining,
    input_changed: changed,
    input_summary: { current, diagnosed: previous },
    ...(changed && !frozenChanged ? { freshness: "FILE_CHANGED_NOT_REVALIDATED", message: "文件已变，上次诊断尚未重验" } : {}),
    ...(frozenChanged ? { freshness: "UPSTREAM_FROZEN_INPUT_CHANGED", message: "冻结转写输入已变化，交还上游 owner，不在此处局部修复", next_step: ["bun","run",resolve(skillDir,"scripts","advance.mjs"),slug].filter(Boolean).join(" ") } : {}),
    retryable: canRepair,
    ...(canRepair ? { retry_args: repairArgs, retry_command: repairArgs?.join(" ") } : {}),
    workdir: repoRoot(),
    issues: r.active?.issues ?? [],
    diagnostic: { owner: "build.layout", progress: r.progress, failure_class: r.failure_class, issues: r.active?.issues ?? [], summary: r.history.find(x => x.failure_class === r.failure_class)?.diagnostic },
    ...(budgetExhausted ? { stop_reason: "repair budget exhausted" } : {}),
    ...(nextStep && !frozenChanged ? { next_step: nextStep.join(" ") } : {}),
  };
}
function validateCursor(c,stage) {
  if(!c||c.stage!==stage.id||c.revision!==revision||!Number.isInteger(c.index)||c.index<0||c.index>stage.actions.length)throw Error("invalid or outdated workflow cursor; preserve state and resolve the recorded task before migration");
  if(c.pending&&(!stage.actions[c.index]||stage.actions[c.index].id!==c.pending.id||typeof c.pending.token!=="string"||!["semantic","external-command"].includes(c.pending.kind)))throw Error("invalid pending task; preserve state");
  if(c.returnTo!==undefined&&(!Number.isInteger(c.returnTo)||c.returnTo<=c.index||c.returnTo>=stage.actions.length))throw Error("invalid repair cursor");
  if(c.recovery!==undefined){
    const r=c.recovery;
    if(!r||r.owner!=="build.layout"||!FAILURE_CLASSES.has(r.failure_class)||!Number.isInteger(r.attempts)||r.attempts<0||!Array.isArray(r.history)||r.history.length>MAX_LAYOUT_FAILURES||r.history.some(item=>!item||!FAILURE_CLASSES.has(item.failure_class)||!Number.isInteger(item.attempts)||item.attempts<0||typeof item.diagnostic!=="string"||item.diagnostic.length>1400))throw Error("invalid layout recovery checkpoint; preserve state");
    if(!Number.isInteger(r.total_repairs)||r.total_repairs<0||r.total_repairs>MAX_LAYOUT_REPAIRS)throw Error("invalid layout recovery checkpoint; preserve state");
    if(!["unknown","none","improved","regressed"].includes(r.progress))throw Error("invalid layout recovery checkpoint; preserve state");
    if(r.active!==undefined){
      const a=r.active;
      if(!a||!Array.isArray(a.issues)||a.issues.length>32||a.issues.some(id=>typeof id!=="string"||id.length>200)||typeof a.signature!=="string"||a.signature.length>1200||typeof a.failure_class!=="string")throw Error("invalid layout recovery checkpoint; preserve state");
      if(a.inputs!==undefined){
        const i=a.inputs;
        if(!i||typeof i!=="object"||Array.isArray(i)||Object.entries(i).some(([k,v])=>typeof k!=="string"||(v!==null&&typeof v!=="string")))throw Error("invalid layout recovery checkpoint; preserve state");
      }
    }
    const current=r.history.find(item=>item.failure_class===r.failure_class);
    if(!current||current.attempts!==r.attempts)throw Error("inconsistent layout recovery checkpoint; preserve state");
  }
  if(stage.id==="publish"&&(!Array.isArray(c.channels)||c.channels.some(v=>!["blog","wechat"].includes(v))))throw Error("invalid publication scope");
}
function freshCursor(stage,channels){return {revision,stage:stage.id,index:0,...(stage.id==="publish"?{channels}:{} )};}
function saveCursor(slug,cursor){const s=readState(slug);if(!s)throw Error("state missing");if(cursor)s.workflow_cursor=cursor;else delete s.workflow_cursor;saveState(slug,s);}
function absoluteWechatCapsule(base,raw){
  const c=JSON.parse(raw.trim().split("\n").at(-1));
  return {...c,input:resolve(base,"article-wechat.html"),cover:resolve(base,basename(c.cover))};
}
function recordHandoffCapsule(base, payload) {
  try {
    const line = JSON.stringify({ ts: new Date().toISOString(), event: "capsule-issued", workflow_revision: revision, ...payload }) + "\n";
    appendFileSync(resolve(base, handoffLogName), line, { mode: 0o600 });
  } catch {}
}
function handoffBoundary(stage, state) {
  // Advertise the opt-in boundary flag on the first semantic task of the stage that
  // begins after a verified checkpoint; never switch context automatically. Pure read
  // of state — no business state is written.
  if (state?.failed_step) return null;
  if (stage.id === "visuals" && state?.last_complete_step === 3) {
    return {
      flag: "--handoff-after-freeze",
      when: "before Step 4",
      note: "Operator choice: continue here, compact, or use this flag for a fresh context and resume with the capsule argv. No automatic switch.",
    };
  }
  if (stage.id === "build" && state?.last_complete_step === 4) {
    return {
      flag: "--handoff-after-visuals",
      when: "before Step 5",
      note: "Operator choice: continue here, compact, or use this flag for a fresh context and resume with the capsule argv. No automatic switch.",
    };
  }
  return null;
}
// The first semantic task of a stage is whichever eligible non-command action comes first.
// Hosting is conditional (build.host), so this must be derived, not hard-coded.
function firstSemanticAction(route) {
  return route.actions.find(a => !a.command && a.mode !== "backend")?.id ?? null;
}
// A boundary cursor is the freshly dispatched first semantic task of the stage that follows
// a verified checkpoint: nothing has been executed yet, so discarding it and letting the
// receiving context re-dispatch the same task loses no work or token. An executed, failed,
// repairing or re-routed cursor is never a boundary cursor.
function isBoundaryCursor(cursor, stage, firstAction) {
  if (!cursor || cursor.stage !== stage.id) return false;
  if (cursor.failed || cursor.returnTo !== undefined || cursor.recovery !== undefined) return false;
  return cursor.pending?.kind === "semantic" && cursor.pending.id === firstAction
    && stage.actions[cursor.index]?.id === firstAction;
}
// True when a handoff flag can produce HANDOFF_READY now: either the boundary cursor is empty,
// or it holds only the not-yet-executed first semantic task of that boundary.
function handoffReadyCursor(state, stage, firstAction) {
  if (!state) return false;
  if (!state.workflow_cursor) return true;
  return isBoundaryCursor(state.workflow_cursor, stage, firstAction);
}
function collectOriginalSourceAssets(base){
  const materialDir=resolve(base,"material");
  if(!existsSync(materialDir))return [];
  const found=[];
  const walk=(dir,depth)=>{
    if(depth>3)return;
    for(const entry of readdirSync(dir,{withFileTypes:true})){
      if(entry.name.startsWith("."))continue;
      const full=resolve(dir,entry.name);
      if(entry.isDirectory()){if(entry.name!=="candidates")walk(full,depth+1);}
      else if(/\.(?:png|jpe?g|webp|gif)$/iu.test(entry.name)){
        const postRel="material/"+full.slice(materialDir.length+1).split(sep).join("/");
        found.push({post_relative_path:postRel,absolute_path:full,size_bytes:statSync(full).size});
      }
    }
  };
  try{walk(materialDir,0);}catch{}
  return found;
}
function buildLayoutConstraints(base,cursor){
  const themes=registeredGzhThemes();
  const sourceFile=resolve(base,"article-wechat-source.md");
  const sourceText=existsSync(sourceFile)?readFileSync(sourceFile,"utf8"):"";
  let themeId=cursor?.recovery?.diagnostic?.match(/\(([a-z0-9-]+)\)\.html/u)?.[1]??null;
  if(!themeId&&existsSync(base)){
    const clean=readdirSync(base).filter(n=>/^article-wechat-source_排版_.+\([a-z0-9-]+\)\.html$/u.test(n)&&!n.endsWith("_预览.html"));
    if(clean.length===1)themeId=clean[0].match(/\(([a-z0-9-]+)\)\.html$/u)?.[1]??null;
  }
  let derived=null;
  if(themeId){
    try{derived=describeGzhThemeRequirements(themeId,sourceText);}catch{}
  }
  return {
    registered_themes:themes.map(({id,name})=>({id,name})),
    theme_filenames:"article-wechat-source_排版_<name>(<id>).html and matching _预览.html",
    native_paragraphs_argv:["bun","run",resolve(skillDir,"scripts/wechat-content-blocks.mjs"),sourceFile,"--theme","<theme-id>","--json"],
    layout_guidance:"Save blocks JSON to a file and inspect only needed blocks. Use native_html where available. Apply native emphasis by block meaning, never via global phrase replacement. Minimum marks only detect gross regression. Left-align long URLs and references, allow inline code wrapping. Check the 375px overview and zoom only where needed.",
    parent_theme_requirements:{
      note:"Derived from the same rules the parent finalize Gate checks (read-only, theme-scoped; does not replace native gzh-design recipe or native validator). Never mutate frozen source to silence WARNINGs.",
      ...(derived?{selected_theme:derived}:{}),
      derive_script:resolve(skillDir,"scripts/describe-gzh-theme.mjs"),
      ...buildDeriveInvocation("<theme-id>", sourceFile, resolve(skillDir,"scripts/describe-gzh-theme.mjs")),
    },
    canonical_signature:getWechatAuthorProfile().signature,
    read_only_checks:{
      preflight_argv:["bun","run",resolve(skillDir,"scripts/preflight-layout.mjs"),basename(base)],
      mobile_preview:`bun run ${resolve(skillDir,"scripts/wechat-mobile-preview.mjs")} <preview-html> --out ${resolve(base,".review-previews")}`,
      attribute_preflight_note:"HTML start-tag attributes require ASCII quote delimiters (' or \"); Chinese punctuation and real quotes inside text are fine. Inline literal '>' in prose is fine.",
    },
    completion:"Run the native gzh-design validator and matching preview. Complete only with --validator-passed when native ERROR count is zero; report a failure with --fail TOKEN --failure-class native-validator/<content|structure|format|platform|other> --diagnostic <bounded-summary>.",
  };
}
async function taskPayload(stage,action,base,cursor,resumed,state,firstAction,channels){
  if(action.id==="visuals.infographic" || action.id==="visuals.illustrate"){
    const problem=frozenDraftProblem(base,state);
    if(problem)return {status:"BLOCKED",stage:stage.id,error:problem};
    if(action.id==="visuals.illustrate" && !existsSync(resolve(base,"visual-draft.md")))return {status:"BLOCKED",stage:stage.id,error:"Restore visual-draft.md with the accepted lead."};
    mkdirSync(resolve(base,"imgs"),{recursive:true});
    try {initializeVisualDraft(base,{refreshText:action.id==="visuals.infographic" && state.last_complete_step===3});}
    catch(error){return {status:"BLOCKED",stage:stage.id,error:error.message,action:action.id};}
  }
  const missing=missingSkills(repoRoot(),[
    ...(action.skill?[action.skill]:[]),
    ...(["visuals.cover","visuals.infographic","visuals.illustrate"].includes(action.id)?["baoyu-image-gen"]:[])
  ]);
  if(missing.length&&!action.skippable)return {status:"BLOCKED",stage:stage.id,error:"missing required Skill: "+missing.join(", ")};
  const absent=(action.inputs??[]).filter(p=>!existsSync(resolve(base,p)));
  if(absent.length)return {status:"BLOCKED",stage:stage.id,error:"missing task input: "+absent.join(", ")+"; restore the owning artifact before proceeding"};
  // Handoff affordance: at the two verified boundaries, advertise the opt-in flag rather
  // than switching context automatically. A handoff result alone does not clear model
  // history; the receiving context re-runs the same controller. Payload is advisory and
  // never alters business state.
  // Advertise the flag only on the fresh dispatch of the boundary's first task and only when
  // the handoff branch can actually produce HANDOFF_READY for that cursor: the boundary
  // cursor is empty or holds just the freshly dispatched, not-yet-executed first task.
  // A later re-query of an already dispatched task, or a cursor past its boundary, must not
  // point the caller at a flag that would be ignored.
  // F1: never enter draft writing with a structurally invalid ledger — report root cause once.
  if(action.id==="draft.write"){
    const briefFile=resolve(base,"understanding-brief.md");
    const briefText=existsSync(briefFile)?readFileSync(briefFile,"utf8"):"";
    const structure=validateLedgerStructure(briefText);
    if(!structure.ok)return {status:"BLOCKED",stage:stage.id,error:structure.message,code:structure.code,owner:"research.understand",line:structure.line??null,ledger_errors:structure.ledger_errors??[]};
  }
  const boundary=!resumed&&!state?.failed_step?handoffBoundary(stage,state):null;
  const handoff=boundary&&action.id===firstAction&&handoffReadyCursor(state,stage,firstAction)?boundary:null;
  return {status:"ACTION_REQUIRED",stage:stage.id,action:{
    id:action.id,token:cursor.pending.token,post_dir:base,project_root:repoRoot(),workdir:repoRoot(),controller:resolve(skillDir,"scripts","advance.mjs"),skill_dir:skillDir,kind:action.skill?"skill":"task",...(action.skill?{skill:action.skill,skill_file:resolve(repoRoot(),".agents/skills",action.skill,"SKILL.md")}:{ }),
    task:action.task,
    ...(action.id==="build.layout"?{
      layout_scope:"Use frozen content blocks and native paragraphs by section. Preserve exact spans. Return failing block locations and differences only, then rerun full validation.",
      completion_wait:"Allow several minutes for completion (verification, push and deployment). If backgrounded, use the original job notification or status, never a blocking artifact wait or duplicate controller. The WeChat capsule is in controller state, not a standalone file.",
      ...(channels?.includes("wechat")?{
        wechat_body_review:"Before approval, run wechat_body_preview_argv and open processed previews, especially the lead at full size. Check dates against frozen text, phone readability and thin strokes. For animated originals verify the static fallback still conveys the claim. If unavailable, report local conversion as unverified. Never infer server pixels from upload success.",
        wechat_body_preview_argv:["bun","run",resolve(skillDir,"scripts/review-image.mjs"),basename(base),"--wechat-body"]}:{})
    }:{}),
    ...nativeVisual(base,action.skill),
    ...(action.id==="visuals.cover"?{save_to:"Write exactly one root cover at post_dir/cover.png or post_dir/cover.jpg. cover/ is a work directory."}:{}),
    ...(action.id==="visuals.infographic"?{placement:"Save imgs/00-infographic-core-summary.* and link it once in visual-draft.md as the first body image before the first substantive H2. Preserve draft.md."}:{}),
    ...(["draft.write","humanization.humanize","build.layout"].includes(action.id)?{
      review:"Main verifies semantic fidelity before --complete. REVIEW_REQUIRED retains this token. Check differences against evidence; --reviewed is only for verified outputs.",
    }:{}),
    inputs:(action.inputs??[]).map(p=>resolve(base,p)),outputs:action.outputs??[],
    ...(action.id==="humanization.humanize"?{editable_body:humanizerBodyPath(base,cursor.pending.token),inputs:[humanizerBodyPath(base,cursor.pending.token),resolve(base,"understanding-brief.md")],outputs:[basename(humanizerBodyPath(base,cursor.pending.token))]}:{}),
    references:[...(action.references??[]),...((action.strategy??stage.strategy)?["references/strategy-"+state.strategy+".md"]:[])].map(p=>resolve(skillDir,p)),
    ...(action.id==="visuals.illustrate"&&existsSync(resolve(base,"visual-draft.md"))?{existing_visuals:collectVisualImages(extractBody(readFileSync(resolve(base,"visual-draft.md"),"utf8"))).map(image=>({src:image.src,role:/^imgs\/00-infographic-core-summary\./iu.test(image.src)?"lead-excluded-from-illustrator":"body"}))}:{}),
    ...(action.capsule?{capsule:action.capsule}:{}),...(action.when?{when:action.when}:{}),
    ...(handoff?{handoff}:{}),
    ...(state?.update_existing?{update_existing:state.update_existing}:{}),
    ...(state?.image_preferences?{explicit_user_preferences:{reuse_source_images:state.image_preferences.reuse_source_images}}:{}),
    ...(action.id==="build.layout"?buildLayoutConstraints(base,cursor):{}),
    ...(action.id==="build.layout"&&cursor.recovery?.owner==="build.layout"?{recovery:{failure_class:cursor.recovery.failure_class,repair_attempts:cursor.recovery.attempts,total_repairs:cursor.recovery.total_repairs,progress:cursor.recovery.progress,repair_allowed:cursor.recovery.repair_allowed,issues:cursor.recovery.active?.issues??[],diagnostic:cursor.recovery.history.find(x=>x.failure_class===cursor.recovery.failure_class)?.diagnostic}}:{}),
    ...(action.skippable?{skippable:true,available:missing.length===0}:{}),
    ...(action.id==="draft.write"||action.id==="humanization.editorial-review"?{
      evidence_review:"Keep a single writer per draft. Preserve subjects, qualifiers and scope. Register quantitative claims, dates and comparisons with evidence before use. Verify the comparison set for superlatives. Omit incidental metrics. Verify direction of change, subject, timing, qualifiers and units against cited evidence. Resolve REVIEW_REQUIRED by judgement. Do not routinely run the offline claim matcher or generate aliases.",
    }:{}),
    ...(action.id==="publish.wechat"?{capsule:cursor.wechatCapsule,external_effect:true,confirmation:"For illustrated drafts pass --image-evidence LOG_ID from native-command.mjs (API), draft-get for optional API readback with WECHAT_ACCESS_TOKEN, or readback-N only after checking N body images in the actual existing draft. Never infer N from local HTML. Report actual native draft success via --complete TOKEN --media-id ID, or --confirmed-draft --native-mode browser only for browser mode without an ID. If a prerequisite prevents any draft creation attempt, report --fail TOKEN --failure-class native-prerequisite --diagnostic EVIDENCE. Never use this for an uncertain write."}:{}),
    ...(resumed?{resume:"Existing task was already dispatched. Inspect existing output; reuse it if valid. Do not repeat an uncertain external effect. For WeChat, reconcile the existing draft before acknowledgement; if creation cannot be ruled out, stop."}:{}),
    ...(action.id==="visuals.compress"?{compression_assessment:await assessCompressionCandidates(base,channels?.length?channels:undefined)}:{}),
    ...(action.id==="visuals.illustrate"?{
      original_source_assets:collectOriginalSourceAssets(base).map(({post_relative_path,size_bytes})=>({post_relative_path,size_bytes})),
      source_review_argv:["bun","run",resolve(skillDir,"scripts/review-image.mjs"),basename(base),"<post_relative_path>"],
      reuse_guidance:"Insert figures only between complete paragraphs. Project default is to prefer readable original evidence figures when they explain the claim (pass their paths and what each explains to native baoyu-article-illustrator). When action.explicit_user_preferences.reuse_source_images is present, that explicit user choice overrides the project default (e.g. false = do not force source-image reuse). Never select density yourself or override image_count. Generate new body images only for explanation gaps.",
    }:{}),
    ...(action.id==="research.understand"?{
      ...(cursor.materialsRefreshed?{refresh:"Materials changed. Index rebuilt. Recheck affected claims, source identity and related citations against blog-memory.md before completing."}:{}),
      ledger_hint:"Use unique uppercase IDs like [F31] (digits only after F). Keep unused research in materials. Preserve attribution, units, dates and qualifiers.",
    }:{}),
    ...(action.id==="research.collect"?{
      ...blogPreflight(repoRoot(),channels),
      research_scope:"Read the primary source directly. Choose scope for this article. Stop duplicate retrieval once the authorized source is complete. Consider what evidence might change the interpretation. Locate figures via text and captions before rendering selected originals. Return file paths, precise locators and gaps, not document dumps.",
      material_paths:{
        repo_root:repoRoot(), post_dir:base, material_dir:resolve(base,"material"),
        path_conventions:{
          "source-cache.mjs":"paths relative to material/",
          "review-image.mjs":"paths relative to post_dir (e.g. material/fig1.png)",
          "cross-tool / subprocess calls":"always pass absolute paths",
        },
        batch_download_rule:"Bounded concurrency, explicit timeouts, validate non-empty files. Record succeeded/failed/missing separately; retry ONLY failed items, and switch route after repeated 403/timeouts.",
      },
    }:{}),
    context_economy:"For same-session continuation: read only action-scoped references and targeted spans of large transcripts/logs (grep by phrase/timestamp, never re-read unchanged files). Do not re-read gzh theme libraries or candidate image galleries when only one HTML block or final raster needs inspection.",
    evidence:"Task acknowledgement records control progress only; it does not prove native invocation or semantic quality."
  }};
}
async function main(o){
  assertProjectCwd();
  if(o.brief){
    const state=readState(o.slug), c=state?.workflow_cursor;
    if(c?.channels && o.channels.length && JSON.stringify(c.channels)!==JSON.stringify(o.channels))throw Error("pending publication scope changed");
    if(!c?.pending)return emit({status:"SNAPSHOT",last_complete_step:state?.last_complete_step??null,stage:c?.stage??null,publish:state?.publish});
    const {id,token}=c.pending;
    const result={status:"PENDING",stage:c.stage,action:{id,token}};
    if(c.stage==="publish")Object.assign(result,{channels:c.channels,instruction:"Reconcile the existing operation first. Do not resend. Repeat the authorized --channels on completion."});
    if(id==="build.layout"){
      const base=postDir(o.slug);
      const {read_only_checks,native_paragraphs_argv}=buildLayoutConstraints(base,c);
      Object.assign(result,{post_dir:base,clean_html:layoutInputDigest(base).clean_html,read_only_checks,native_paragraphs_argv});
    }
    return emit(result);
  }
  const errors=validateWorkflow();if(errors.length)throw Error(errors.join("; "));
  const base=postDir(o.slug);mkdirSync(base,{recursive:true});
  // Serialize controller calls for one post; no lock is held across semantic work.
  const lock=acquireProcessLock(resolve(base,".workflow.lock"));
  try{
    let state=readState(o.slug);
    if(!state&&!o.strategy)throw Error("initialize with --strategy reader-response|tutorial|news-digest");
    if(o.strategy&&state?.strategy&&state.strategy!==o.strategy)throw Error("existing strategy cannot be silently changed");
    state=initState(o.slug,o.strategy);
    // Explicit user visual preference (distinct from project default). Once set, cannot be silently flipped
    // in the same workspace without explicit user re-authorization.
    if(o.reviewCompression && !state.review_compression){
      state.review_compression=true;
      saveState(o.slug,state);
    }
    if(o.reuseSourceImages!==undefined){
      const prevPref=state.image_preferences;
      if(prevPref&&prevPref.source==="explicit-user"&&prevPref.reuse_source_images!==o.reuseSourceImages)throw Error("explicit source-image preference already recorded; cannot be silently changed without explicit user re-authorization");
      if(!prevPref||prevPref.source!=="explicit-user"){state.image_preferences={reuse_source_images:o.reuseSourceImages,source:"explicit-user"};saveState(o.slug,state);state=readState(o.slug);}
    }
    // Authorized in-place update of an existing article. The identity is recorded once
    // and bound to the target path, original date, primary sources, original file digest
    // and authorized channels; changing the target later requires re-verification.
    if(o.updateExisting){
      const existing=state.update_existing;
      if(existing&&existing.target_blog_slug!==o.updateExisting)throw Error("update target cannot be silently changed; re-authorize the new target in a fresh workspace");
      if(!existing){
        const targetArticlePath=resolve(repoRoot(),"src/content/docs/articles",o.updateExisting+".md");
        if(!existsSync(targetArticlePath))return blocked("research","target article not found: "+o.updateExisting,{code:"TARGET_NOT_FOUND",target:o.updateExisting});
        const raw=readFileSync(targetArticlePath,"utf8");
        const fmm=parseFrontmatter(raw);
        const target=resolveUpdateTarget(repoRoot(),o.updateExisting,fmm);
        if(!target.ok)return blocked("research",target.error,{code:target.code,target:o.updateExisting});
        const identity=buildUpdateIdentity({slug:target.slug,manifest:{path:target.path},sha256:target.sha256,url:target.url,originalDate:fmm?.date??null,revisedUpdated:new Date().toISOString().slice(0,10),sources:target.primarySourceUrls,channels:o.channels});
        // If the workspace already contains prepared artifacts, they must already match the
        // target identity (original date and same primary source set); a post-hoc
        // authorization must not ship a wrong date or a replaced source.
        const mismatch=existingArtifactMismatch(base,identity,parseFrontmatter,parsePrimarySourceUrlsFrontmatter,normalizeSourceUrlSet);
        if(mismatch)return blocked("research",mismatch.error,{code:mismatch.code,target:target.slug});
        state.update_existing=identity;saveState(o.slug,state);
        state=readState(o.slug);
      }
    }
    // Every resumption of an authorized update re-verifies target existence, path, original
    // digest and the real materials.md primary source set — whether or not --update-existing
    // is repeated on this call. A replaced main source is blocked, not self-compared.
    if(state.update_existing){
      const materialsPath=resolve(base,"materials.md");
      const materialsSources=existsSync(materialsPath)?extractPrimarySourceUrlsFromMaterials(readFileSync(materialsPath,"utf8")):null;
      // Accepted bytes for a resumed update: our own prepared content hash, and the blob
      // digest of our own commit (if any). Third-party changes remain drift.
      const acceptedShas=[];
      if(state.blog_content_sha256)acceptedShas.push(state.blog_content_sha256);
      if(state.commit&&state.blog_target){
        const r=spawnSync("git",["-C",repoRoot(),"show",state.commit+":"+state.blog_target],{encoding:"utf8",shell:false});
        if(r.status===0&&typeof r.stdout==="string")acceptedShas.push(createHash("sha256").update(r.stdout).digest("hex"));
      }
      if(state.publish_result?.blog?.commit_created===false&&state.update_existing&&state.commit){
        // unchanged branch: commit is the pre-existing commit whose blob equals the target.
        const r=spawnSync("git",["-C",repoRoot(),"show",state.commit+":"+state.update_existing.target_path],{encoding:"utf8",shell:false});
        if(r.status===0&&typeof r.stdout==="string")acceptedShas.push(createHash("sha256").update(r.stdout).digest("hex"));
      }
      const problem=updateIdentityProblem(repoRoot(),state.update_existing,materialsSources??state.update_existing.primary_source_urls,acceptedShas);
      if(problem)return blocked("research",problem.error,{code:problem.code,target:state.update_existing.target_blog_slug});
    }
    // Update channel scope is bound to its authorization: a later call may not expand it
    // (e.g. authorizing blog-only then requesting blog,wechat). Deny on mismatch even
    // when --update-existing is not repeated on this call, and treat an empty authorized
    // scope as denying every channel.
    if(o.channels.length&&state.update_existing){
      // A missing or malformed authorized_channels field on an update identity is an
      // incomplete authorization: deny every channel rather than treating it as open.
      if(!Array.isArray(state.update_existing.authorized_channels)){
        return blocked("research","update identity has no valid authorized_channels; stop and re-authorize in a fresh workspace",{code:"UPDATE_CHANNEL_SCOPE",target:state.update_existing.target_blog_slug});
      }
      const requested=[...new Set(o.channels)].sort();
      const authorized=state.update_existing.authorized_channels;
      if(requested.some(ch=>!authorized.includes(ch))){
        return blocked("research","requested channels exceed the authorized update scope ("+(authorized.join(",")||"none")+"); re-authorize in a fresh workspace",{code:"UPDATE_CHANNEL_SCOPE",target:state.update_existing.target_blog_slug});
      }
    }
    let request=o.complete?"complete":o.fail?"fail":o.skip?"skip":o.repair?"repair":o.retry?"retry":null;
    for(let loop=0;loop<80;loop++){
      state=readState(o.slug);
      // v6.1 changes task prose only. Preserve tokens, authorization and unresolved writes.
      if(revision==="97e457606d0c870535175d02c23f056a54fecc8049c82bb7b92c4203647ecf5e" &&
         state.workflow_cursor?.revision==="2ce07ead7531f4c536adb042a6f40ed8fbebe51b81de827a5eec3102735e420b")
      {
        const cursor=state.workflow_cursor;
        cursor.revision=revision;
        if(cursor.stage==="visuals" && stageFor(4).actions[cursor.index]?.id==="visuals.illustrate"){
          // v6.0 accepted this lead before dispatching the body illustrator.
          const [lead]=validateLeadPlacement(readFileSync(resolve(base,"draft.md"),"utf8"),readFileSync(resolve(base,"visual-draft.md"),"utf8"));
          cursor.legacyLeadSha=sha256File(resolve(base,lead.src));
          saveCursor(o.slug,cursor);
        }
      }
      let step=nextStep(o.slug);
      if(o.handoff&&step===4&&state.last_complete_step===3&&!state.failed_step){
        if(state.workflow_cursor?.pending&&state.workflow_cursor.revision!==revision)throw Error("unfinished task was issued by another workflow revision; finish or explicitly reconcile it before handoff");
        const vStage=stageFor(4),vRoute=selectActions(vStage,{slug:o.slug,state,postDir:base,channels:o.channels});
        if(handoffReadyCursor(state,vStage,firstSemanticAction(vRoute))){
          if(request)throw Error("no pending task at the freeze boundary");
          const problem=frozenDraftProblem(base,state);if(problem)return blocked("visuals",problem);
          if(state.workflow_cursor)saveCursor(o.slug,null);
          const resumeArgv=["bun","run",resolve(skillDir,"scripts/advance.mjs"),o.slug,...(o.channels.length?["--channels",o.channels.join(",")]:[])];
          const capsule = {status:"HANDOFF_READY",stage:"visuals",boundary:"after-freeze",slug:o.slug,project_root:repoRoot(),workdir:repoRoot(),post_dir:base,workflow_revision:revision,
            frozen_draft:resolve(base,"draft.md"),draft_sha256:state.step3_draft_sha256,artifact_identity_verified:true,
            ...(state.update_existing?{update_existing:state.update_existing}:{}),
            explicit_user_preferences:{reuse_source_images:state.image_preferences?.source==="explicit-user"?state.image_preferences.reuse_source_images:null},
            visual_preference_policy:{project_default:"prefer readable original source figures when they explain the claim",note:"Project default applies only when explicit_user_preferences.reuse_source_images is null; when true/false is present it is the user's explicit instruction and must override the project default."},
            channels:o.channels,resume_argv:resumeArgv,
            observability:{event_recorded:"capsule-issued (not proof that context history was cleared)",handoff_log:resolve(base,handoffLogName),host_context_recycled:"observable only by the receiving Harness (measure first post-resume input tokens)"},
            task_cleanup:"Before handing off, cancel obsolete background tasks owned by this run via their native task handles; never cancel tasks with external writes or unknown outcomes, and never kill by process name.",
            instruction:"Optional native fresh-context handoff after freeze. Start a genuinely fresh context and give it ONLY this capsule (paths + hashes + resume_argv), actual user authorization, revision identity and outstanding visual/platform requirements — never the full prior history. The receiving context verifies workflow_revision and draft_sha256 match, then runs resume_argv (which intentionally omits the handoff flag). If the Harness only supports native history compaction rather than a new context, compact at this verified boundary using controller state + hashes and report compaction separately from a fresh session. If only same-session continuation is possible, continue without this flag and do not claim context was recycled. This return alone does not clear model history."};
          recordHandoffCapsule(base, { boundary: capsule.boundary, stage: "visuals", draft_sha256: capsule.draft_sha256 });
          return emit(capsule);
        }
      }
      if(o.handoffVisuals&&step===5&&state.last_complete_step===4&&!state.failed_step){
        if(state.workflow_cursor?.pending&&state.workflow_cursor.revision!==revision)throw Error("unfinished task was issued by another workflow revision; finish or explicitly reconcile it before handoff");
        const bStage=stageFor(5),bRoute=selectActions(bStage,{slug:o.slug,state,postDir:base,channels:o.channels});
        if(handoffReadyCursor(state,bStage,firstSemanticAction(bRoute))){
          if(request)throw Error("no pending task at the visual boundary");
          const problem=frozenDraftProblem(base,state);if(problem)return blocked("build",problem);
          if(!state.step4_visual_identity)return blocked("build","Step 4 identity missing; validate visuals before requesting a fresh-context handoff.");
          assertStep4Freshness(base,state);
          if(state.workflow_cursor)saveCursor(o.slug,null);
          const resumeArgv=["bun","run",resolve(skillDir,"scripts/advance.mjs"),o.slug,...(o.channels.length?["--channels",o.channels.join(",")]:[])];
          const capsule = {status:"HANDOFF_READY",stage:"build",boundary:"after-visuals",slug:o.slug,project_root:repoRoot(),workdir:repoRoot(),post_dir:base,workflow_revision:revision,
            visual_draft:resolve(base,"visual-draft.md"),visual_identity:state.step4_visual_identity,artifact_identity_verified:true,
            ...(state.update_existing?{update_existing:state.update_existing}:{}),
            explicit_user_preferences:{reuse_source_images:state.image_preferences?.source==="explicit-user"?state.image_preferences.reuse_source_images:null},
            visual_preference_policy:{project_default:"prefer readable original source figures when they explain the claim",note:"Project default applies only when explicit_user_preferences.reuse_source_images is null; when true/false is present it is the user's explicit instruction and must override the project default."},
            channels:o.channels,resume_argv:resumeArgv,
            observability:{event_recorded:"capsule-issued (not proof that context history was cleared)",handoff_log:resolve(base,handoffLogName),host_context_recycled:"observable only by the receiving Harness (measure first post-resume input tokens)"},
            task_cleanup:"Before handing off, cancel obsolete background tasks owned by this run via their native task handles; never cancel tasks with external writes or unknown outcomes, and never kill by process name.",
            instruction:"Optional native fresh-context handoff after verified visuals. Start a fresh context with ONLY this capsule, actual user authorization, revision identity and outstanding requirements; receiving context verifies workflow_revision and visual_identity, then runs resume_argv (no handoff flag). Never regenerate verified visuals or replay hosting/Step 5 prepare once their manifest is still fresh. Prefer native compaction or same-session continuation when a fresh context is unsupported, and never claim recycling without host evidence. This return alone does not clear model history."};
          recordHandoffCapsule(base, { boundary: capsule.boundary, stage: "build", visual_identity_sha256: createHash("sha256").update(JSON.stringify(state.step4_visual_identity)).digest("hex") });
          return emit(capsule);
        }
      }
      if(step==="done"){if(request)throw Error("no pending action");if(state.workflow_cursor)saveCursor(o.slug,null);return emit({status:"DONE",publish:state.publish});}
      const stage=stageFor(step);if(!stage)throw Error("no stage for "+step);
      if(o.through&&workflow.stages.indexOf(stage)>workflow.stages.findIndex(s=>s.id===o.through)){
        if(request)throw Error("acknowledgement does not belong to current stage");
        return emit({status:"STOPPED",through:o.through,last_complete_step:state.last_complete_step});
      }
      if(stage.id==="publish"&&!o.channels.length){
        if(request||state.workflow_cursor?.stage==="publish"&&(state.workflow_cursor.pending||state.workflow_cursor.wechatConfirmation))throw Error("unresolved publication task requires explicit originally authorized channels");
        return emit({status:"READY_FOR_PUBLICATION",publish:state.publish});
      }
      let c=state.workflow_cursor;
      if(c&&c.revision!==revision&&(c.pending||c.wechatConfirmation))throw Error("unfinished task was issued by another workflow revision; finish or explicitly reconcile it before upgrading");
      if(c?.stage!==stage.id){
        if(c?.pending&&c.stage==="publish")throw Error("unresolved publication task; reconcile before changing stage");
        if(request)throw Error("no pending task in current stage");
        c=freshCursor(stage,o.channels);
      }
      validateCursor(c,stage);
      if(stage.id==="publish"&&JSON.stringify(c.channels)!==JSON.stringify(o.channels)){
        if(c.pending||c.wechatConfirmation||request)throw Error("pending publication scope changed; use the originally authorized channels or stop");
        c=freshCursor(stage,o.channels);
      }
      const route=selectActions(stage,{slug:o.slug,state,postDir:base,channels:o.channels});
      if(route.done){if(request)throw Error("no pending action");saveCursor(o.slug,null);return emit({status:"DONE",publish:route.publish});}
      if(route.blocked.length){
        // If a layout recovery checkpoint exists, surface the same structured status
        // (freshness of frozen/layout inputs, remaining repairs) instead of a bare message.
        if(c.recovery&&stage.id==="build"){
          const status=layoutRecoveryStatus(base,c,o.slug,o.channels);
          const {retry_args,retry_command,...rest}=status;
          return blocked(stage.id,route.blocked.join("; "),{...rest,repair_allowed:false,retryable:false});
        }
        return blocked(stage.id,route.blocked.join("; "));
      }
      const eligible=new Map(route.actions.map(a=>[a.id,a]));
      if(request==="repair"){
        if(!c.failed||c.pending)throw Error("repair requires a failed Gate or reported Specialist failure and no pending task");
        const index=stage.actions.findIndex(a=>a.id===o.repair),target=eligible.get(o.repair);
        const sameActionRetry=stage.id==="build"&&target?.id==="build.layout"&&c.failed==="build.layout";
        if(index<0||(!sameActionRetry&&index>=c.index)||!target||target.command||target.mode==="backend"||stage.id==="publish")throw Error("repair must name an earlier semantic owner, or the currently failed build.layout owner");
        let recovery;
        if(stage.id==="build"&&target.id==="build.layout"){
          if(c.recovery?.owner!=="build.layout")return blocked(stage.id,"build.layout repair is allowed only after a classified gzh-design failure report or owner-local Gate diagnostic.",{failed_action:c.failed,repair_allowed:false});
          const status=layoutRecoveryStatus(base,c,o.slug,o.channels);
          if(status.freshness==="UPSTREAM_FROZEN_INPUT_CHANGED")return blocked(stage.id,status.message,{...status,repair_allowed:false});
          if(!consumeLayoutRepair(c))return blocked(stage.id,recoveryBlockedMessage(c.recovery),{...status,failed_action:c.failed,failure_class:c.recovery.failure_class,repair_attempts:c.recovery.attempts,total_repairs:c.recovery.total_repairs,progress:c.recovery.progress,repair_allowed:false,issues:c.recovery.active?.issues??[]});
          recovery=JSON.parse(JSON.stringify(c.recovery));
        }
        const returnTo=!sameActionRetry&&(stage.id==="visuals"||stage.id==="build"&&target.id==="build.layout")?c.index:undefined;
        // Recheck the material contract and rebuild derived memory before reissuing
        // understanding. Never replay a semantic acknowledgement or external write.
        const restart=target.id==="research.understand"
          ?stage.actions.findIndex(a=>a.id==="research.validate-materials"):index;
        if(restart<0)throw Error("missing material validation action");
        c={...freshCursor(stage,o.channels),index:restart,...(returnTo!==undefined?{returnTo}:{}),...(recovery?{recovery}:{})};
        saveCursor(o.slug,c);request=null;continue;
      }
      if(!c.pending&&["build.layout","build.finalize"].includes(c.failed)&&c.recovery){
        const status=layoutRecoveryStatus(base,c,o.slug,o.channels);
        const message=status.input_changed?(status.message??"layout failed; file changed since diagnosis; re-validate before repair."):(status.repair_allowed?"layout failed; use --repair build.layout (repair_allowed).":recoveryBlockedMessage(c.recovery));
        return blocked(stage.id,message,status);
      }
      if(c.pending?.kind==="external-command"){
        // A durable push/block checkpoint proves that the existing operation reached its business boundary.
        // Otherwise its outcome is ambiguous: never retry commit/push automatically.
        if(state.last_complete_step>=6&&(state.commit||state.publish.blog==="blocked")){
          if(request&&request!=="retry")throw Error("blog operation already has durable evidence; resume without acknowledgement");
          if(request==="retry"&&o.retry!==c.pending.token)throw Error("stale retry token");
          delete c.pending;c.index++;saveCursor(o.slug,c);request=null;continue;
        }
        if(request==="retry"&&o.retry===c.pending.token){delete c.pending;delete c.failed;saveCursor(o.slug,c);request=null;continue;}
        if(request)throw Error("pending blog operation requires verified recovery or its matching retry token");
        return blocked(stage.id,"blog command may have produced an external side effect; inspect Git target, commit and remote before retry. If and only if no commit/push or conflicting file exists, --retry TOKEN permits a new attempt; otherwise recover the existing commit.",{action:c.pending.id,token:c.pending.token});
      }
      if(c.pending){
        const a=eligible.get(c.pending.id);
        if(!a){
          // Manual recovery can make the previous local-commit task objectively obsolete.
          if(c.pending.id==="publish.recover-blog"&&state.publish.blog==="done"&&state.publish_result?.blog?.site_deployed===true){
            if(request&&!(request==="complete"&&o.complete===c.pending.token))throw Error("stale task token");
            delete c.pending;c.index++;saveCursor(o.slug,c);request=null;continue;
          }
          return blocked(stage.id,"pending task no longer matches current artifact or publication conditions; reconcile its existing output before resuming");
        }
        if(a.id==="publish.wechat"&&c.pending.createdDraft && request!=="complete")
          return blocked(stage.id,"Existing draft reported. Reconcile images with the same token. Never resend or delete.",{token:c.pending.token,action:a.id});
        if(request==="fail"){
          if(a.id==="publish.wechat"&&o.failureClass==="native-prerequisite"){
            if(o.fail!==c.pending.token)throw Error("stale failure-report token");
            if(!o.diagnostic)throw Error("native prerequisite failure requires evidence that no draft creation was attempted");
            c.pending.notAttempted=true;saveCursor(o.slug,c);
            return blocked(stage.id,"Native prerequisite failed before draft creation; resolve it and retry the same task.",{action:a.id,token:c.pending.token,external_effect:"not_attempted",retryable:true,retry_args:["--retry",c.pending.token]});
          }
          if(!NATIVE_FAILURE_CLASSES.has(o.failureClass))throw Error("unsupported failure class for this action");
          if(c.pending.kind!=="semantic"||a?.id!=="build.layout")throw Error("--fail is supported only for a pending build.layout Specialist action");
          if(o.fail!==c.pending.token)throw Error("stale or mismatched failure-report token");
          const recovery=recordLayoutFailure(c,o.failureClass,o.diagnostic??"",[],layoutInputDigest(base));
          delete c.pending;delete c.returnTo;c.failed=a.id;saveCursor(o.slug,c);
          const status=layoutRecoveryStatus(base,c,o.slug,o.channels);
          return blocked(stage.id,recovery.repairAllowed
            ?"native gzh-design validator failed; an owner-local repair is available."
            :recoveryBlockedMessage(c.recovery),
            {...status,failed_action:a.id,failure_class:o.failureClass,repair_attempts:recovery.attempts,total_repairs:recovery.totalRepairs,progress:recovery.progress,repair_allowed:recovery.repairAllowed,
              diagnostic:{code:"NATIVE_VALIDATOR_FAILED",owner:"build.layout",failure_class:o.failureClass,summary:recovery.diagnostic}});
        }
        if(a.id==="publish.wechat"&&request==="retry"){
          if(o.retry!==c.pending.token)throw Error("stale retry token");
          assertFinalizedArtifactFreshness(base);
          if(c.wechatManifest!==sha256File(resolve(base,manifestName)))throw Error("publication manifest changed; reconcile existing draft before any retry");
          delete c.pending;saveCursor(o.slug,c);request=null;continue;
        }
        if(a.id==="publish.wechat"&&!request&&c.pending.notAttempted===true)return blocked(stage.id,"Native prerequisite failed before draft creation; resolve it before retry.",{action:a.id,token:c.pending.token,external_effect:"not_attempted",retryable:true,retry_args:["--retry",c.pending.token]});
        if(a.id==="publish.wechat"&&!request)return blocked(stage.id,"WeChat draft creation outcome is unknown. Inspect existing native receipts first; acknowledge actual existing success with --complete TOKEN and media id/confirmed draft, or --retry TOKEN only after independently establishing no draft was created.",{action:a.id,token:c.pending.token});
        if(!request){const result=await taskPayload(stage,a,base,c,true,state,firstSemanticAction(route),o.channels);return emit(result,result.status==="BLOCKED"?2:0);}
        if(request!=="complete"&&request!=="skip")throw Error("pending task requires completion, permitted skip, or a supported failure report");
        if((o.complete??o.skip)!==c.pending.token)throw Error("stale or mismatched task token");
        if(request==="skip"&&!a.skippable)throw Error("mandatory task cannot be skipped");
        if((o.evidence||o.mediaId||o.confirmed||o.nativeMode)&&a.id!=="publish.wechat")throw Error("draft confirmation is only valid for WeChat");
        if(o.validatorPassed&&a.id!=="build.layout")throw Error("--validator-passed is only valid when completing build.layout");
        if(request==="complete"&&a.id==="build.layout"&&!o.validatorPassed)throw Error("native gzh-design validator success must be explicitly reported with --validator-passed before completing build.layout");
        if(request==="complete"){
          const absent=(a.inputs??[]).filter(p=>!existsSync(resolve(base,p)));
          if(absent.length)return blocked(stage.id,"missing task input: "+absent.join(", "),{action:a.id});
          if(a.skill&&missingSkills(repoRoot(),[a.skill]).length)throw Error("required native Skill unavailable: "+a.skill);
          const missing=(a.outputs??[]).filter(p=>!outputExists(base,p));
          if(missing.length)return blocked(stage.id,"missing expected output: "+missing.join(", "),{action:a.id});
          if(a.id==="research.understand"){
            const memory=JSON.parse(readFileSync(resolve(base,"blog-memory.json"),"utf8"));
            if(memory.materials_sha256!==sha256File(resolve(base,"materials.md"))){
              // Reuse the ordinary validation and selection route, including duplicate-source checks.
              const restart=stage.actions.findIndex(x=>x.id==="research.validate-materials");
              if(restart<0)throw Error("missing material validation action");
              saveCursor(o.slug,{...freshCursor(stage,o.channels),index:restart,materialsRefreshed:true});
              request=null;
              continue;
            }
          }
          const review=reviewTask(base,a.id,c.pending.token,o.reviewed);
          if(review?.code==="AGENT_REVIEW")return emit({status:"REVIEW_REQUIRED",stage:stage.id,token:c.pending.token,diagnostic:review});
          if(review)return blocked(stage.id,review.message,{diagnostic:review});
          if(a.id==="build.layout")c.layoutReview={token:c.pending.token,digest:o.reviewed};
          if(a.id==="humanization.humanize") completeHumanizerBody(base,c.pending.token,c.pending.original_sha256);
          if(["visuals.cover","visuals.infographic","visuals.illustrate"].includes(a.id)){
            try{
              if(a.id==="visuals.cover"){
                const covers=["cover.png","cover.jpg"].filter(name=>existsSync(resolve(base,name)));
                if(covers.length!==1)throw Error("expected exactly one root cover");
                await assertUsableRaster(resolve(base,covers[0]));
                assertCoverPixelAspect(resolve(base,covers[0]));
                verifyGeneration(base,a.skill,covers[0]);
              }else{
                const visual=readFileSync(resolve(base,"visual-draft.md"),"utf8");
                const [lead,...body]=validateLeadPlacement(readFileSync(resolve(base,"draft.md"),"utf8"),visual);
                if(a.id!=="visuals.illustrate" || c.legacyLeadSha!==sha256File(resolve(base,lead.src)))
                  verifyGeneration(base,"baoyu-infographic",lead.src,[],a.id==="visuals.illustrate");
                if(a.id==="visuals.illustrate"){
                  validateIllustratorCompletion(visual,base);
                  const sources=state.image_preferences?.reuse_source_images===false?[]:collectOriginalSourceAssets(base);
                  for(const image of body)verifyGeneration(base,a.skill,image.src,sources);
                }
              }
            }catch(error){
              return blocked(stage.id,error.message,{action:a.id,token:c.pending.token,diagnostic:{owner:a.id,code:"VISUAL_COMPLETION_INVALID"},repair_allowed:true,completion_args:["--complete",c.pending.token]});
            }
          }
          if(a.id==="visuals.compress") syncCompressionResults(base);
          if(a.id==="publish.wechat"){
            if(o.mediaId&&o.confirmed)throw Error("choose exactly one native draft confirmation");
            if(o.confirmed&&o.nativeMode!=="browser")throw Error("ID-less confirmation requires --native-mode browser");
            if(c.pending.notAttempted)throw Error("pre-write failure was reported; retry before reporting success");
            if(!o.mediaId&&!o.confirmed)throw Error("actual native draft success must be confirmed; do not infer it from HTML");
            assertFinalizedArtifactFreshness(base);
            if(c.wechatManifest!==sha256File(resolve(base,manifestName)))throw Error("publication manifest changed after dispatch; reconcile existing draft");
            const created=o.mediaId??true;
            if(c.pending.createdDraft && c.pending.createdDraft!==created)throw Error("Existing draft identity changed. Reconcile before completion.");
            c.pending.createdDraft=created;
            saveCursor(o.slug,c);
            let readback;
            try{
              const html=readFileSync(resolve(base,"article-wechat.html"),"utf8");
              if(o.evidence==="draft-get")readback=await verifyDraft(html,o.mediaId,c.wechatCapsule.title);
              else checkImageEvidence(base,assertHtmlAttributeSyntax(html),o.mediaId,o.evidence,c.wechatCapsule.title);
            }catch(error){
              return blocked(stage.id,"Draft creation reported, image integrity unresolved. "+error.message,{token:c.pending.token,action:a.id,retryable:false});
            }
            c.wechatConfirmation={...(readback?{readback}:{}),...(o.evidence?{evidence:o.evidence}:{}),...(o.mediaId?{mediaId:o.mediaId}:{}),reported:true};
          }
        }
        delete c.pending;delete c.failed;
        c.index=c.returnTo??c.index+1;delete c.returnTo;
        saveCursor(o.slug,c);request=null;continue;
      }
      if(request)throw Error("no pending task to acknowledge");
      const a=stage.actions.slice(c.index).find(a=>eligible.has(a.id)&&a.mode!=="backend");
      if(!a){
        if(stage.id==="publish"){
          const current=readState(o.slug),next=selectActions(stage,{slug:o.slug,state:current,postDir:base,channels:o.channels});
          if(next.done){saveCursor(o.slug,null);return emit({status:"DONE",publish:current.publish});}
          saveCursor(o.slug,null);return blocked(stage.id,"authorized publication remains incomplete; inspect existing state and resume, do not recreate a draft",{publish:current.publish});
        }
        return blocked(stage.id,"stage exhausted without its validated checkpoint; inspect the owning Gate");
      }
      c.index=stage.actions.findIndex(x=>x.id===a.id);const action=eligible.get(a.id);
      if(!action.command){
        if(action.id==="publish.wechat"){
          assertFinalizedArtifactFreshness(base);
          if(!c.wechatCapsule||!c.wechatManifest||c.wechatManifest!==sha256File(resolve(base,manifestName)))throw Error("fresh WeChat preparation required before dispatch");
        }
        c.pending={id:action.id,token:randomUUID(),kind:"semantic"};
        const result=await taskPayload(stage,action,base,c,false,state,firstSemanticAction(route),o.channels);
        if(result.status==="BLOCKED")return emit(result,2);
        if(action.id==="visuals.compress" && action.skippable && !state.review_compression &&
           !c.failed && c.returnTo===undefined && result.action.compression_assessment.auto_skip){
          delete c.pending;
          c.index++;
          saveCursor(o.slug,c);
          process.stderr.write("visuals.compress skipped: complete compact single-frame PNG/JPEG set, no requested review or pending compression results.\n");
          continue;
        }
        if(action.id==="humanization.humanize")c.pending.original_sha256=prepareHumanizerBody(base,c.pending.token);
        saveCursor(o.slug,c);return emit(result);
      }
      // Checkpoint the cursor before commands. Only commit/push has an ambiguous non-idempotent effect.
      if(action.id==="publish.blog")c.pending={id:action.id,token:randomUUID(),kind:"external-command"};
      saveCursor(o.slug,c);
      let args=action.args;
      if(action.id==="publish.finalize-wechat"){
        if(!c.wechatConfirmation?.reported)throw Error("missing native draft confirmation; no finalization");
        assertFinalizedArtifactFreshness(base);
        if(c.wechatManifest!==sha256File(resolve(base,manifestName)))throw Error("publication manifest changed after draft creation; reconcile instead of resending");
        args=[...args,"--confirmed-draft",...(c.wechatConfirmation.evidence?["--image-evidence",c.wechatConfirmation.evidence]:[]),...(c.wechatConfirmation.mediaId?["--media-id",c.wechatConfirmation.mediaId]:[])];
      }
      if(action.id==="publish.prepare-wechat"&&!["done","blocked"].includes(state.publish.blog))throw Error("blog is neither verified nor explicitly blocked");
      const cmdArgs=action.id==="research.validate-understanding"?[...args,"--json"]:args;
      if(action.id==="publish.blog"||action.id==="publish.reconcile")console.error(action.id+": verification or deployment can take several minutes. Wait for this call before resuming.");
      const result=runCommand(action,cmdArgs);
      const after=readState(o.slug);
      if(!result.ok){
        // Only known pre-write failures can be retried without an ambiguous external-write acknowledgement.
        if(action.id==="publish.blog"&&[1,2,3,6,7].includes(result.code))delete c.pending;
        // A failed blog publication may have written a durable block; otherwise remain ambiguous.
        if(action.id!=="publish.blog"||after.last_complete_step>=6&&(after.commit||after.publish.blog==="blocked"))delete c.pending;
        c.failed=action.id;
        if(action.id==="publish.reconcile"&&after.publish.blog==="blocked"&&o.channels.includes("wechat"))c.index++;
        saveCursor(o.slug,c);
        let detail;
        if(action.id==="humanization.freeze"){
          if(!detail){
            const ledgerIssue=/understanding-brief\.md line (\d+) \[([A-Z_]+)\]: ([^\n]+)/u.exec(result.stderr);
            if(ledgerIssue)detail={code:"LEDGER_STRUCTURE_INVALID",owner:"research.understand",line:Number(ledgerIssue[1]),ledger_code:ledgerIssue[2],error:ledgerIssue[3],next_step:`修复 understanding-brief.md 第 ${ledgerIssue[1]} 行后重跑 advance.mjs（不重跑会回写 Step 1 进度的命令）；若已改账本行，请先在账本补齐来源，再继续冻结。`};
          }
        }
        if(action.id==="research.validate-understanding"){
          try{
            const data=JSON.parse(result.stdout.trim().split("\n").at(-1));
            if(data.errors?.[0]?.startsWith("blog memory stale"))
              detail={code:"STALE_BLOG_MEMORY",owner:"research.understand",error:"Materials changed. Run --repair research.understand to revalidate materials and rebuild blog memory. Review the new selection before acknowledging."};
            else if(Array.isArray(data.ledger_errors)&&data.ledger_errors.length||data.diagnostic_code){
              detail={code:"LEDGER_STRUCTURE_INVALID",owner:data.diagnostic_code?data.diagnostic_code.includes("MISSING")?"research.understand":"research.understand":"research.understand",error:data.errors?.[0]??diagnostic(result),...(data.ledger_errors?{ledger_errors:data.ledger_errors}:{}),...(data.line?{line:data.line}:{})};
            }
          }catch{}
        }
        if(action.id==="publish.blog"&&result.code===3){
          try{const line=result.stderr.split("\n").find(l=>l.startsWith("publish-blog: VERIFY_FAILED "));const data=JSON.parse(line.slice("publish-blog: VERIFY_FAILED ".length));detail={code:"BLOG_VERIFY_FAILED",error:"Repository verification failed before commit; repair the reported check and resume.",log:data.log,summary:data.summary};}catch{}
        }
        if(action.id==="build.finalize"){
          const layoutFailure=layoutFailureFromCommand(result);
          if(layoutFailure){
            const recovery=recordLayoutFailure(c,layoutFailure.failureClass,layoutFailure.diagnostic,layoutFailure.issues,layoutInputDigest(base));
            saveCursor(o.slug,c);
            detail={code:"GZH_LAYOUT_FAILURE",owner:"build.layout",failure_class:layoutFailure.failureClass,repair_attempts:recovery.attempts,total_repairs:recovery.totalRepairs,progress:recovery.progress,repair_allowed:recovery.repairAllowed,issues:recovery.issueIds,
              error:recovery.repairAllowed?"gzh-design output failed a parent Gate; an owner-local repair is available.":recoveryBlockedMessage(c.recovery),summary:recovery.diagnostic};
            const status=layoutRecoveryStatus(base,c,o.slug,o.channels);
            return blocked(stage.id,detail.error,{failed_action:action.id,diagnostic:detail,...status});
          }
        }
        return blocked(stage.id,detail?.error??diagnostic(result),{failed_action:action.id,...(detail?{diagnostic:detail}:{}),...(detail?.owner?{failure_class:detail.failure_class,repair_attempts:detail.repair_attempts,total_repairs:detail.total_repairs,progress:detail.progress,repair_allowed:detail.repair_allowed,issues:detail.issues}:{}),...(c.pending?{token:c.pending.token,external_effect_uncertain:true}:{})});
      }
      delete c.pending;delete c.failed;
      if(action.id==="publish.prepare-wechat"){
        c.wechatCapsule=absoluteWechatCapsule(base,result.stdout);
        c.wechatManifest=sha256File(resolve(base,manifestName));
      }
      if(action.id==="publish.finalize-wechat"){delete c.wechatCapsule;delete c.wechatManifest;delete c.wechatConfirmation;}
      // Recompute publication route from actual state after each operation; no stale command list.
      const next=nextStep(o.slug);
      if(next==="done"||stageFor(next)?.id!==stage.id){saveCursor(o.slug,null);continue;}
      c.index++;saveCursor(o.slug,c);
    }
    throw Error("controller progress bound exceeded");
  }finally{lock.release();}
}
try{if(process.argv[2]==="--help")console.log(usage);else await main(parse(process.argv.slice(2)));}
catch(error){blocked(null,error.message);}
