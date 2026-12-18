import { describe, expect, test } from "bun:test";
import { validateWorkflow } from "../scripts/workflow-lib.mjs";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const skillDir = resolve(import.meta.dir, "..");
const skill = readFileSync(resolve(skillDir, "SKILL.md"), "utf8");
const research = readFileSync(resolve(skillDir, "references", "research-delegation.md"), "utf8");
const imagePolicy = readFileSync(resolve(skillDir, "references", "image-policy.md"), "utf8");
const gzhAdapter = readFileSync(resolve(skillDir, "references", "adapter-gzh-design.md"), "utf8");
const troubleshooting = readFileSync(resolve(skillDir, "references", "troubleshooting.md"), "utf8");
const parentExtend = readFileSync(resolve(skillDir, "EXTEND.md"), "utf8");
const checkDeps = readFileSync(resolve(skillDir, "scripts", "check-deps.mjs"), "utf8");
const architectureValidator = readFileSync(resolve(skillDir, "scripts", "validate-architecture.mjs"), "utf8");
const workflow = JSON.parse(readFileSync(resolve(skillDir, "workflow.json"), "utf8"));
const authoring = readFileSync(resolve(skillDir, "references/authoring.md"), "utf8");
const publishing = readFileSync(resolve(skillDir, "references/publishing.md"), "utf8");
const invariants = readFileSync(resolve(skillDir, "references/content-invariants.md"), "utf8");
const allActions = workflow.stages.flatMap(stage => stage.actions);
const stateLib = readFileSync(resolve(skillDir, "scripts", "state-lib.mjs"), "utf8");

describe("orchestration contract", () => {
  test("makes Main the default executor", () => {
    expect(skill).toMatch(/version: "\d+\.\d+\.\d+"/u);
    expect(skill).toContain("Main is the default executor");
    expect(skill).toContain("State remains v2");
    expect(stateLib).toContain("v2");
    expect(skill).not.toContain("Main MUST NOT directly execute actual work");
    expect(skill).not.toContain("planning-only");
  });

  test("delegates only context-heavy background research by default", () => {
    expect(skill).toContain("Background research may be delegated");
    expect(research).toContain("only normal Agent boundary");
    expect(research).toContain("不生成 draft");
    expect(research).not.toContain("生成整篇文章");
  });

  test("keeps primary-source understanding in Main", () => {
    expect(skill).toContain("Main reads and understands the primary source directly");
    expect(skill).toContain("must not replace Main's primary-source understanding");
    expect(research).toContain("Primary sources supplied by the user");
    expect(research).toContain("directly by Main");
  });

  test("does not equate Specialist Skills with Agent contexts", () => {
    expect(skill).toContain("Skill invocation does not imply an Agent context");
    expect(skill).toContain("native Skills");
    expect(gzhAdapter).toContain("不创建新的 Agent context");
  });

  test("controller owns deterministic Gates and scripts", () => {
    expect(skill).toContain("advance.mjs <date-slug>");
    for (const script of ["step1-collect.mjs","select-related-articles.mjs","validate-understanding.mjs","step2-write.mjs","step3-polish.mjs","step4-images.mjs","step5-build.mjs","publish-blog.mjs","reconcile-blog-deploy.mjs","publish-wechat.mjs"]) expect(allActions.some(a => a.command === script)).toBe(true);
    expect(architectureValidator).toContain("production controller must execute only registered commands without a shell");
    expect(readFileSync(resolve(skillDir,"scripts","step3-polish.mjs"),"utf8")).toContain("checkClaimCoverage");
  });

  test("requires action-scoped references and explicit conflict arbitration", () => {
    const invalid=structuredClone(workflow);
    delete invalid.stages[0].actions[0].references;
    expect(validateWorkflow(invalid)).toContain("semantic action must declare action-scoped references: research.collect");
    expect(skill).toContain("same-priority rules conflict");
    expect(skill).toContain("stop the affected action");
    expect(gzhAdapter).toContain("--validator-passed");
    expect(gzhAdapter).toContain("--fail <token>");
  });
  test("keeps mandatory Specialist workflows without requiring isolated Executors", () => {
    const routes = allActions.filter(a => a.skill).map(a => [a.skill,a.mode]);
    expect(routes).toEqual([["humanizer-zh","required"],["baoyu-cover-image","required"],["baoyu-infographic","required"],["baoyu-article-illustrator","required"],["baoyu-image-gen","backend"],["baoyu-compress-image","conditional"],["github-image-hosting","conditional"],["gzh-design","required"],["baoyu-post-to-wechat","conditional"]]);
    expect(checkDeps).toContain("workflow-lib.mjs");
  });

  test("pins raster-producing Specialists to the shared backend", () => {
    for (const specialist of ["baoyu-cover-image", "baoyu-infographic", "baoyu-article-illustrator"]) {
      const config = readFileSync(resolve(skillDir, "../../..", ".baoyu-skills", specialist, "EXTEND.md"), "utf8");
      expect(config).toMatch(/^preferred_image_backend: baoyu-image-gen$/mu);
      expect(allActions.some(a => a.skill === specialist)).toBe(true);
    }
    expect(allActions.some(a => a.skill === "baoyu-image-gen" && a.mode === "backend")).toBe(true);
    expect(allActions.some(a => a.skill === "baoyu-compress-image" && a.mode === "conditional")).toBe(true);
    expect(imagePolicy).toMatch(/conditional|when needed|需要压缩/u);
  });

  test("removes the Parent visual planner and retired visual capabilities", () => {
    for (const retired of ["SLOT_IMG", "SLOT00", "image-plan", "baoyu-diagram", "baoyu-xhs-images", "baoyu-markdown-to-html"]) {
      expect(skill).not.toContain(retired);
      expect(imagePolicy).not.toContain(retired);
    }
    for (const rel of ["scripts/image-plan-lib.mjs", "__tests__/image-plan.test.js"]) {
      expect(existsSync(resolve(skillDir, rel))).toBe(false);
    }
    expect(skill).not.toMatch(/generated body visual[^\n]*baoyu-infographic/u);
  });

  test("repairs Step 5 locally before any frozen-source rebuild", () => {
    const localRepair = gzhAdapter.indexOf("## Owner-local repair");
    // Recovery is progress-aware: a shrinking defect set earns the next local repair, while
    // an unchanged or regressed defect set stops immediately. The stop rule must appear
    // after the owner-local repair section so local repair precedes any rebuild.
    const rebuild = gzhAdapter.indexOf("progress: none", localRepair);
    expect(localRepair).toBeGreaterThanOrEqual(0);
    expect(rebuild).toBeGreaterThan(localRepair);
    expect(gzhAdapter).toContain("progress: improved");
    expect(gzhAdapter).toContain("current `article-wechat-source_排版_<主题中文名>(<theme-id>).html`");
    expect(gzhAdapter).toContain("frozen `article-wechat-source.md`");
    expect(gzhAdapter).toContain("不创建新的 Agent context");
    expect(troubleshooting).toContain("Retry locally before changing context");
  });

  test("keeps Specialist-owned visual and gzh-design contracts authoritative", () => {
    expect(imagePolicy).toContain("execute its current `SKILL.md`");
    expect(imagePolicy).toContain("workflow as the authority for body illustration analysis");
    expect(imagePolicy).toContain("Do not restate or replace its density/image-count semantics");
    expect(gzhAdapter).toContain("当前安装的 `gzh-design` Skill 为权威");
    expect(publishing).toContain("原生 clean HTML 和 matching preview");
    expect(gzhAdapter).toContain("完整执行当前 gzh-design/SKILL.md");
    expect(gzhAdapter).toContain("presentation metadata required by the selected gzh theme is allowed and expected");
  });

  test("keeps native validator errors blocking and warnings advisory", () => {
    expect(gzhAdapter).toContain("Native gzh-design ERROR count must be 0");
    expect(gzhAdapter).toContain("Native WARNING is advisory");
    expect(gzhAdapter).toContain("Do not mutate source-visible article text solely to eliminate a WARNING");
    expect(gzhAdapter).toContain("Content preservation takes precedence over cosmetic warning cleanup");
    expect(gzhAdapter).toContain("Override native Chinese punctuation normalization and WARNING-zero requirements");
    expect(gzhAdapter).toContain("Do not convert straight quotes to curly quotes");
  });

  test("removes phase Executor and model-context budgeting contracts", () => {
    for (const obsolete of [
      "Model Context Budget", "5–7", "5-7 contexts", "Subthread Admission", "phase Executor",
      "Writing phase", "Visual phase", "Build phase", "Publish phase", "RETRY_REQUIRED",
      "fresh Build", "bounded handoff", "Main MUST NOT fallback to direct execution",
    ]) {
      expect(skill).not.toContain(obsolete);
      expect(research).not.toContain(obsolete);
      expect(gzhAdapter).not.toContain(obsolete);
      expect(troubleshooting).not.toContain(obsolete);
    }
    expect(skill).not.toContain("context count");
    expect(existsSync(resolve(skillDir, "references", "delegated-execution.md"))).toBe(false);
  });

  test("binds blog completion to deployment evidence and freezes WeChat publishing metadata", () => {
    expect(publishing).toContain("`npm run verify`");
    expect(publishing).toContain("不代表 GitHub Pages 已 deploy");
    expect(allActions.some(a => a.command === "reconcile-blog-deploy.mjs")).toBe(true);
    for (const field of ["input","title","summary","author","cover","source_url"]) expect(publishing).toContain("`"+field+"`");
    expect(publishing).toContain("不能只传 HTML 路径");
  });

  test("preserves text, publishing, and recovery Gates with visual-draft integration", () => {
    for (const contract of ["last_complete_step","publish.blog","publish.wechat"]) expect(skill).toContain(contract);
    expect(invariants).toContain("primarySourceUrls");
    expect(authoring).toContain("understanding-brief.md");
    expect(invariants).toContain("visual-draft.md");
    expect(publishing).toContain("publish");
    expect(stateLib).toContain("last_complete_step");
    expect(readFileSync(resolve(skillDir, "scripts", "wechat-structure-lib.mjs"), "utf8"))
      .toContain("structural-parity/mixed");
  });

  test("keeps visual policy and Parent configuration boundaries", () => {
    expect(imagePolicy).toContain("baoyu-article-illustrator");
    expect(imagePolicy).toContain("baoyu-image-gen");
    expect(imagePolicy).toContain("baoyu-compress-image");
    expect(imagePolicy).not.toContain("custom_styles:");
    const keys = [...parentExtend.matchAll(/^([\w-]+):/gmu)].map((match) => match[1]);
    expect(keys).toEqual(["default_author", "default_author_bio"]);
    expect(architectureValidator).not.toContain("readProjectExtend");
  });
});

describe("governance compatibility adapters", () => {
  test("keeps canonical governance in AGENTS.md", () => {
    expect(readFileSync(resolve(skillDir, "../../..", "AGENTS.md"), "utf8"))
      .toContain("唯一共享权威源");
    expect(readFileSync(resolve(skillDir, "../../..", "CLAUDE.md"), "utf8").trim()).toBe("@AGENTS.md");
    expect(readFileSync(resolve(skillDir, "../../..", "src/content/CLAUDE.md"), "utf8").trim()).toBe("@AGENTS.md");
    expect(existsSync(resolve(skillDir, "../../..", ".agents", "AGENTS.md"))).toBe(false);
  });
});

test("bounded raster inspection is discoverable during research and final visual review",()=>{
  expect(readFileSync(resolve(skillDir,"references/research.md"),"utf8")).toContain("scripts/review-image.mjs");
  expect(readFileSync(resolve(skillDir,"references/material-understanding.md"),"utf8")).toContain("review-image.mjs");
  expect(imagePolicy).toContain("scripts/review-image.mjs");
});
