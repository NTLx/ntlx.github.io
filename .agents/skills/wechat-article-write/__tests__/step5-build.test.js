import { describe, expect, test, afterEach } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { validatePreparedArtifactFreshness } from "../scripts/artifact-integrity-lib.mjs";
import { applyImageMapToMarkdown } from "../scripts/step5-lib.mjs";

const SCRIPT = resolve(import.meta.dir, "../scripts/step5-build.mjs");
const PROJECT_ROOT = resolve(import.meta.dir, "../../../..");
import sharp from "sharp";
const PNG = await sharp({ create: { width: 940, height: 400, channels: 3, background: "white" } }).png().toBuffer();

function makeFixture(map = undefined) {
  const root = join(tmpdir(), `step5-build-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const postsRoot = join(root, "posts");
  const repoRoot = join(root, "repo");
  const slug = "2026-09-03-step5-native";
  const postDir = join(postsRoot, slug);
  mkdirSync(join(postDir, "imgs"), { recursive: true });
  mkdirSync(join(repoRoot, ".agents/skills/wechat-article-write"), { recursive: true });
  mkdirSync(join(repoRoot, ".agents/skills/github-image-hosting/scripts"), { recursive: true });
  mkdirSync(join(repoRoot, ".agents/skills/gzh-design/references"), { recursive: true });
  writeFileSync(join(repoRoot, ".agents/skills/wechat-article-write/EXTEND.md"), [
    "default_author: NTLx",
    "default_author_bio: 热衷于分享 AI 观察与干货",
  ].join("\n") + "\n");
  writeFileSync(join(repoRoot, ".agents/skills/github-image-hosting/scripts/upload.ts"), [
    "process.stderr.write('uploader must not be invoked\\n');",
    "process.exit(99);",
  ].join("\n"));
  writeFileSync(join(repoRoot, ".agents/skills/gzh-design/references/theme-index.md"), [
    "| 主题 | 主色 | 适用场景 | 组件库文件 | 正文下划线 CSS |",
    "|---|---|---|---|---|",
    "| 石墨极简风 | gray | test | `references/theme-graphite-minimal.md` | - |",
  ].join("\n") + "\n");
  writeFileSync(join(repoRoot, ".agents/skills/gzh-design/references/theme-graphite-minimal.md"), [
    "# Test theme",
    "",
    "## 完整文章模板骨架",
    "",
    "```html",
    "<section>{{正文}}</section>",
    "```",
    "",
    "## Markdown → 组件映射规则",
    "",
    "| Markdown 元素 | 对应组件 | 说明 |",
    "|---|---|---|",
    "| `## 章节标题` | plain | test only |",
  ].join("\n") + "\n");
  writeFileSync(join(postDir, "cover.png"), PNG);
  writeFileSync(join(postDir, "imgs/00-infographic-core-summary.png"), PNG);

  const draft = `---
title: Step 5 测试
date: 2026-09-03
summary: 测试确定性构建。
category: AI
blogSlug: step5-native
coverImage: cover.png
sourceUrl: https://ntlx.github.io/articles/step5-native
---

<!-- KEEP_THIS_COMMENT -->
## 机制

正文内容。
`;
  writeFileSync(join(postDir, "draft.md"), draft);
  writeFileSync(join(postDir, "visual-draft.md"), draft.replace("## 机制", "![](imgs/00-infographic-core-summary.png)\n\n## 机制"));
  writeFileSync(join(postDir, ".pipeline-state.json"), JSON.stringify({
    slug,
    last_complete_step: 4,
    step3_draft_sha256: createHash("sha256").update(draft).digest("hex"),
    publish: { blog: "pending", wechat: "pending" },
    failed_step: null,
  }) + "\n");
  if (map !== undefined) {
    writeFileSync(join(postDir, "image-map.json"), JSON.stringify(map) + "\n");
  }
  return { root, postsRoot, repoRoot, postDir, slug };
}

function run(fixture, ...args) {
  return spawnSync("bun", ["run", SCRIPT, fixture.slug, ...args], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, PIPELINE_POSTS_ROOT: fixture.postsRoot, PIPELINE_REPO_ROOT: fixture.repoRoot },
    encoding: "utf8",
  });
}

function writeNativeGzh(fixture, html, { themeName = "石墨极简风", themeId = "graphite-minimal", preview = "<html>preview</html>\n" } = {}) {
  const cleanName = `article-wechat-source_排版_${themeName}(${themeId}).html`;
  const previewName = `article-wechat-source_排版_${themeName}(${themeId})_预览.html`;
  if(!html.includes("我是 NTLx，热衷于分享 AI 观察与干货。")) html=html+"<p>我是 NTLx，热衷于分享 AI 观察与干货。</p>";
  writeFileSync(join(fixture.postDir, cleanName), html);
  writeFileSync(join(fixture.postDir, previewName), preview);
  return { cleanName, previewName, cleanPath: join(fixture.postDir, cleanName), previewPath: join(fixture.postDir, previewName) };
}

describe("step5-build", () => {
  test("preflight reports missing source and signature together without consuming state",()=>{
    const f=makeFixture(); cleanup.push(f.root);
    const state=join(f.postDir,".pipeline-state.json");
    const before=readFileSync(state,"utf8");
    writeFileSync(join(f.postDir,"article-wechat-source.md"),"必须完整显示的内容。");
    const {cleanPath}=writeNativeGzh(f,"<p>其他</p>");
    writeFileSync(cleanPath,"<p>其他</p>");
    const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/preflight-layout.mjs"),f.slug],
      {cwd:f.repoRoot,env:{...process.env,PIPELINE_REPO_ROOT:f.repoRoot,PIPELINE_POSTS_ROOT:f.postsRoot},encoding:"utf8"});
    expect(r.status).toBe(2);
    const report=JSON.parse(r.stdout);
    expect(report.failures.map(x=>x.name)).toEqual(expect.arrayContaining(["publication","delivery"]));
    expect(readFileSync(state,"utf8")).toBe(before);
    expect(existsSync(join(f.postDir,"article-wechat.html"))).toBe(false);
  });
  const cleanup = [];

  afterEach(() => {
    while (cleanup.length > 0) rmSync(cleanup.pop(), { recursive: true, force: true });
  });

  test("controller persists parent parity recovery, reuses prepared inputs, and blocks recurrence", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    const prepared=run(fx,"--prepare-only");
    expect(prepared.status,prepared.stderr).toBe(0);
    const native=writeNativeGzh(fx,'<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>内容缺失。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const frozen=readFileSync(join(fx.postDir,"article-wechat-source.md"),"utf8");
    const first=ctrl("--through","build");
    expect(first.status,JSON.stringify(first)).toBe("ACTION_REQUIRED");
    expect(first.action.id).toBe("build.layout");
    const failure=ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    expect(failure.status,JSON.stringify(failure)).toBe("BLOCKED");
    expect(failure.failure_class).toBe("structural-parity/missing");
    expect(failure.repair_allowed).toBe(true);
    expect(ctrl("--through","build").repair_allowed).toBe(true);
    const repair=ctrl("--through","build","--repair","build.layout");
    expect(repair.status,JSON.stringify(repair)).toBe("ACTION_REQUIRED");
    expect(repair.action.id).toBe("build.layout");
    expect(repair.action.recovery.repair_attempts).toBe(1);
    const repeated=ctrl("--through","build","--complete",repair.action.token,"--validator-passed");
    expect(repeated.status).toBe("BLOCKED");
    expect(repeated.failure_class).toBe("structural-parity/missing");
    expect(repeated.repair_allowed).toBe(false);
    expect(ctrl("--through","build","--repair","build.layout").repair_allowed).toBe(false);
    expect(readFileSync(join(fx.postDir,"article-wechat-source.md"),"utf8")).toBe(frozen);
    expect(readFileSync(native.cleanPath,"utf8")).toContain("内容缺失。");
    expect(existsSync(join(fx.postDir,"article-wechat.html"))).toBe(false);
  },15000);
  test("progress-aware recovery allows a shrinking defect set and stops on a stalled or regressed one", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    const prepared=run(fx,"--prepare-only");
    expect(prepared.status,prepared.stderr).toBe(0);
    // First report: three defects (one missing block + two body-image defects).
    const native=writeNativeGzh(fx,'<section><h2>机制</h2><p>内容缺失。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const first=ctrl("--through","build");
    expect(first.action.id).toBe("build.layout");
    const fail1=ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    expect(fail1.status).toBe("BLOCKED");
    expect(fail1.repair_allowed).toBe(true);
    expect(fail1.failure_class).toBe("structural-parity/mixed");
    expect(fail1.diagnostic.issues.length).toBeGreaterThan(1);
    const repair=ctrl("--through","build","--repair","build.layout");
    expect(repair.action.recovery.repair_attempts).toBe(1);
    expect(repair.action.recovery.repair_allowed).toBe(false);
    expect(repair.action.recovery.total_repairs).toBe(1);

    // Second report: the image block is restored (2 of 3 defects resolved) but the
    // paragraph is still missing. A shrinking set is progress, so another repair is allowed
    // even though the same failure class recurs.
    writeNativeGzh(fx,'<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>内容缺失。</p></section>');
    const fail2=ctrl("--through","build","--complete",repair.action.token,"--validator-passed");
    expect(fail2.status).toBe("BLOCKED");
    expect(fail2.repair_allowed).toBe(true);
    expect(fail2.diagnostic.progress).toBe("improved");
    expect(fail2.diagnostic.issues.length).toBeLessThan(fail1.diagnostic.issues.length);

    // Third report with the exact same defect set: no progress, so the loop stops.
    const repair2=ctrl("--through","build","--repair","build.layout");
    expect(repair2.action.recovery.total_repairs).toBe(2);
    const fail3=ctrl("--through","build","--complete",repair2.action.token,"--validator-passed");
    expect(fail3.status).toBe("BLOCKED");
    expect(fail3.repair_allowed).toBe(false);
    expect(fail3.diagnostic.progress).toBe("none");
    expect(ctrl("--through","build","--repair","build.layout").repair_allowed).toBe(false);
  },30000);
  test("fails closed when native image hosting has not produced image-map.json", () => {
    const fixture = makeFixture();
    cleanup.push(fixture.root);
    const result = run(fixture, "--prepare-only");

    expect(result.status).toBe(3);
    expect(result.stderr).toContain("first complete native github-image-hosting delegation");
    expect(existsSync(join(fixture.postDir, "article.md"))).toBe(false);
  });

  test("consumes a complete image map without invoking an uploader", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/00-infographic-core-summary.png" });
    cleanup.push(fixture.root);
    const result = run(fixture, "--prepare-only");

    expect(result.status, result.stderr || result.stdout).toBe(0);
    expect(existsSync(join(fixture.postDir, "article.md"))).toBe(true);
    expect(existsSync(join(fixture.postDir, "article-wechat-source.md"))).toBe(true);
    const article = readFileSync(join(fixture.postDir, "article.md"), "utf8");
    const wechatSource = readFileSync(join(fixture.postDir, "article-wechat-source.md"), "utf8");
    expect(article).toContain("https://cdn.example.test/00-infographic-core-summary.png");
    expect(article).toContain("KEEP_THIS_COMMENT");
    expect(wechatSource).toContain("KEEP_THIS_COMMENT");
    expect(wechatSource).toContain("![](imgs/00-infographic-core-summary.png)");
  });

  test("fails closed when a local image has no CDN mapping", () => {
    const fixture = makeFixture({});
    cleanup.push(fixture.root);
    const result = run(fixture, "--prepare-only");

    expect(result.status).toBe(4);
    expect(result.stderr).toContain("missing valid CDN URL");
  });

  test("maps only the referenced infographic instead of a similarly named cover", () => {
    const fixture = makeFixture({
      "00-infographic-core-summary.png": "https://cdn.example.test/summary.png",
      "00-cover.png": "https://cdn.example.test/cover.png",
    });
    cleanup.push(fixture.root);
    writeFileSync(join(fixture.postDir, "imgs/00-cover.png"), PNG);
    const draft = readFileSync(join(fixture.postDir, "visual-draft.md"), "utf8");
    const output = applyImageMapToMarkdown(
      draft,
      join(fixture.postDir, "imgs"),
      JSON.parse(readFileSync(join(fixture.postDir, "image-map.json"), "utf8")),
    );

    expect(output).toContain("https://cdn.example.test/summary.png");
    expect(output).not.toContain("https://cdn.example.test/cover.png");
  });

  test("finalize validates the native gzh pair, then copies stable publish artifacts", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    const prepare = run(fixture, "--prepare-only");
    expect(prepare.status, prepare.stderr || prepare.stdout).toBe(0);
    const native = writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    const before = createHash("sha256").update(readFileSync(native.cleanPath)).digest("hex");

    const finalized = run(fixture, "--finalize-only");

    expect(finalized.status, finalized.stderr || finalized.stdout).toBe(0);
    expect(createHash("sha256").update(readFileSync(native.cleanPath)).digest("hex")).toBe(before);
    expect(readFileSync(join(fixture.postDir, "article-wechat.html"), "utf8")).toBe(readFileSync(native.cleanPath, "utf8"));
    expect(readFileSync(join(fixture.postDir, "article-wechat_预览.html"), "utf8")).toBe(readFileSync(native.previewPath, "utf8"));
    expect(JSON.parse(readFileSync(join(fixture.postDir, ".pipeline-state.json"), "utf8")).gzh_theme).toBe("graphite-minimal");
  });

  test("stable article-wechat.html cannot bypass the native gzh-design contract", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeFileSync(join(fixture.postDir, "article-wechat.html"), "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    const result = run(fixture, "--finalize-only");
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("native gzh-design clean HTML missing");
  });

  test("requires the matching native preview before stable normalization", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    const native = writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    rmSync(native.previewPath);
    const noPreview = run(fixture, "--finalize-only");
    expect(noPreview.status).toBe(4);
    expect(noPreview.stderr).toContain("native gzh-design preview missing");
    expect(existsSync(join(fixture.postDir, "article-wechat.html"))).toBe(false);
  });

  test("rejects ordinary anchors in the native gzh artifact without rewriting it", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    const native = writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><a href=\"https://example.com\"><h2>机制</h2></a><p>正文内容。</p></section>\n");
    const before = readFileSync(native.cleanPath, "utf8");
    const rejected = run(fixture, "--finalize-only");
    expect(rejected.status).toBe(4);
    expect(rejected.stderr).toContain("ordinary <a href>");
    expect(readFileSync(native.cleanPath, "utf8")).toBe(before);
  });

  test("allows an existing native gzh artifact to be repaired and finalized", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    const failedHtml = "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p></p></section>\n<p>我是 NTLx，热衷于分享 AI 观察与干货。</p>";
    const native = writeNativeGzh(fixture, failedHtml);

    const failed = run(fixture, "--finalize-only");
    expect(failed.status).toBe(4);
    expect(failed.stderr).toContain("substantive block");
    expect(failed.stderr).toContain("recovery_hint: owner-local-repair");
    expect(readFileSync(native.cleanPath, "utf8")).toBe(failedHtml);

    writeFileSync(native.cleanPath, failedHtml.replace("<p></p>", "<p>正文内容。</p>"));
    expect(run(fixture, "--finalize-only").status).toBe(0);
  });

  test("fails finalize when a local image changed after prepare", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeFileSync(join(fixture.postDir, "imgs/00-infographic-core-summary.png"), "changed");
    writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    const finalized = run(fixture, "--finalize-only");
    expect(finalized.status).toBe(4);
    expect(finalized.stderr).toContain("imgs/");
    expect(finalized.stderr).not.toContain("recovery_hint: owner-local-repair");
  });

  test("fails finalize when image-map.json changed after prepare", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeFileSync(
      join(fixture.postDir, "image-map.json"),
      JSON.stringify({ "00-infographic-core-summary.png": "https://cdn.example.test/other.png" }) + "\n",
    );
    writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    const finalized = run(fixture, "--finalize-only");
    expect(finalized.status).toBe(4);
    expect(finalized.stderr).toContain("image-map.json");
  });

  test("freezes hosting dispatch once upstream visuals are already mapped", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("NEEDED");

    expect(run(fixture, "--prepare-only").status).toBe(0);
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");

    writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    expect(run(fixture, "--finalize-only").status).toBe(0);
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");

    const draftPath = join(fixture.postDir, "draft.md");
    writeFileSync(draftPath, readFileSync(draftPath, "utf8").replace("正文内容。", "正文内容改了。"));
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
  });

  test("keeps prepare frozen even when only a downstream stable artifact changed", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    expect(run(fixture, "--finalize-only").status).toBe(0);

    const stablePath = join(fixture.postDir, "article-wechat.html");
    writeFileSync(stablePath, "<section>downstream change</section>\n");
    const rerun = run(fixture, "--prepare-only");
    expect(rerun.status).toBe(2);
    expect(rerun.stderr).toContain("frozen");
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
  });

  test("refuses to rebuild artifacts once Step 5 is finalized", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeNativeGzh(fixture, "<section><img src=\"imgs/00-infographic-core-summary.png\"><h2>机制</h2><p>正文内容。</p></section>\n");
    expect(run(fixture, "--finalize-only").status).toBe(0);

    const rerun = run(fixture, "--prepare-only");
    expect(rerun.status).toBe(2);
    expect(rerun.stderr).toContain("frozen");
  });

  test("rejects visual prose changes before preparing artifacts", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    const path = join(fixture.postDir, "visual-draft.md");
    writeFileSync(path, readFileSync(path, "utf8").replace("正文内容。", "偷偷修改正文。"));
    const result = run(fixture, "--prepare-only");
    expect(result.status).toBe(4);
    expect(existsSync(join(fixture.postDir, "article.md"))).toBe(false);
  });

  test("alt edits reuse hosting but invalidate prepared artifacts", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    const path = join(fixture.postDir, "visual-draft.md");
    writeFileSync(path, readFileSync(path, "utf8").replace("![]", "![新的说明]"));
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
    writeNativeGzh(fixture, "<section></section>");
    const result = run(fixture, "--finalize-only");
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("visual-draft.md SHA256");
  });

  test("legacy artifact manifests require rebuilding without changing state version", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    const path = join(fixture.postDir, ".step5-artifacts.json");
    const manifest = JSON.parse(readFileSync(path, "utf8"));
    expect(manifest.version).toBe(4);
    expect(manifest.visual_draft_sha256).toBeTruthy();
    manifest.version = 2;
    writeFileSync(path, JSON.stringify(manifest));
    writeNativeGzh(fixture, "<section></section>");
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("NEEDED");
    const result = run(fixture, "--finalize-only");
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("rerun Step 5 prepare");
  });

  test("maps Markdown image nodes while preserving code and ordinary shared references", () => {
    const markdown = [
      "![带标题](imgs/a.png \"图示\")",
      "![引用][shared]",
      "[普通链接][shared]",
      "[shared]: imgs/a.png",
      "`![示例](imgs/a.png)`",
      "```md",
      "![代码](imgs/a.png)",
      "```",
    ].join("\n\n");
    const output = applyImageMapToMarkdown(markdown, "/unused", { "a.png": "https://cdn.example.test/a.png" });
    expect(output).toContain('![带标题](https://cdn.example.test/a.png "图示")');
    expect(output).toContain("![引用](https://cdn.example.test/a.png)");
    expect(output).toContain("[普通链接][shared]");
    expect(output).toContain("[shared]: imgs/a.png");
    expect(output).toContain("`![示例](imgs/a.png)`");
    expect(output).toContain("![代码](imgs/a.png)");
  });


  test("WeChat-only finalize preserves an already published blog checkpoint", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeNativeGzh(fixture, '<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>正文内容。</p></section>');
    expect(run(fixture, "--finalize-only").status).toBe(0);
    const path = join(fixture.postDir, ".pipeline-state.json");
    const state = JSON.parse(readFileSync(path, "utf8"));
    writeFileSync(path, JSON.stringify({ ...state, last_complete_step: 6, publish: { blog: "done", wechat: "failed" }, failed_step: { step: 6.2, error: "delivery failed" } }));
    const blog = readFileSync(join(fixture.postDir, "article.md"), "utf8");
    expect(run(fixture, "--finalize-only").status).toBe(0);
    const recovered = JSON.parse(readFileSync(path, "utf8"));
    expect(recovered.last_complete_step).toBe(6);
    expect(recovered.publish).toEqual({ blog: "done", wechat: "failed" });
    expect(readFileSync(join(fixture.postDir, "article.md"), "utf8")).toBe(blog);
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
  });

  test("invalid checkpoints fail closed without mutation in every Step 5 mode", () => {
    for (const invalid of ["{broken", JSON.stringify({ last_complete_step: 2, publish: { blog: "done", wechat: "pending" } })]) {
      const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
      cleanup.push(fixture.root);
      const path = join(fixture.postDir, ".pipeline-state.json");
      writeFileSync(path, invalid);
      for (const mode of ["--hosting-status", "--prepare-only", "--finalize-only", "--dry-run"]) {
        const result = run(fixture, mode);
        expect(result.status).toBe(2);
        expect(result.stderr).toContain("STATE_INVALID");
        expect(readFileSync(path, "utf8")).toBe(invalid);
        expect(existsSync(join(fixture.postDir, "article.md"))).toBe(false);
      }
    }
  });

  test("cover extension is derived without reopening the frozen draft",async()=>{
    const fixture=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/summary.png"});cleanup.push(fixture.root);
    const before=readFileSync(join(fixture.postDir,"draft.md"),"utf8");
    rmSync(join(fixture.postDir,"cover.png"));await sharp({create:{width:235,height:100,channels:3,background:"white"}}).jpeg().toFile(join(fixture.postDir,"cover.jpg"));
    const result=run(fixture,"--prepare-only");expect(result.status,result.stderr).toBe(0);
    expect(readFileSync(join(fixture.postDir,"article.md"),"utf8")).toContain("coverImage: cover.jpg");
    expect(readFileSync(join(fixture.postDir,"draft.md"),"utf8")).toBe(before);
  });
  test("cover replacement invalidates publication but reuses frozen hosting after Step 4", async () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    writeNativeGzh(fixture, '<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>正文内容。</p></section>');
    expect(run(fixture, "--finalize-only").status).toBe(0);
    const originals = Object.fromEntries(["article.md", "article-wechat-source.md", "image-map.json"].map(name => [name, readFileSync(join(fixture.postDir, name), "utf8")]));
    writeFileSync(join(fixture.postDir, "cover.png"), await sharp({ create: { width: 940, height: 400, channels: 3, background: "blue" } }).png().toBuffer());
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
    const stale = run(fixture, "--finalize-only");
    expect(stale.status).toBe(4);
    expect(stale.stderr).toContain("cover SHA256/name");
    expect(run(fixture, "--prepare-only").stderr).toContain("complete Step 4");
    const statePath = join(fixture.postDir, ".pipeline-state.json");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    writeFileSync(statePath, JSON.stringify({ ...state, last_complete_step: 4, failed_step: null }));
    expect(run(fixture, "--prepare-only").status).toBe(0);
    for (const [name, value] of Object.entries(originals)) expect(readFileSync(join(fixture.postDir, name), "utf8")).toBe(value);
    expect(run(fixture, "--finalize-only").status).toBe(0);
  });

  test("cover recovery cannot replace the frozen map or blog output", () => {
    for (const name of ["image-map.json", "article.md", "article-wechat-source.md"]) {
      const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
      cleanup.push(fixture.root);
      expect(run(fixture, "--prepare-only").status).toBe(0);
      // A byte-level cover change is enough to invalidate its publication identity.
      writeFileSync(join(fixture.postDir, "cover.png"), Buffer.concat([PNG, Buffer.from("changed")]));
      const statePath = join(fixture.postDir, ".pipeline-state.json");
      const state = JSON.parse(readFileSync(statePath, "utf8"));
      writeFileSync(statePath, JSON.stringify({ ...state, last_complete_step: 4, failed_step: null }));
      writeFileSync(join(fixture.postDir, name), "changed");
      const result = run(fixture, "--prepare-only");
      expect(result.status).toBe(2);
      expect(result.stderr).toContain(name + " SHA256");
      expect(readFileSync(join(fixture.postDir, name), "utf8")).toBe("changed");
    }
  });

  test("cover deletion, duplication and missing or tampered identity fail closed", () => {
    for (const mutation of ["deleted", "duplicate", "missing-hash", "wrong-file"]) {
      const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
      cleanup.push(fixture.root);
      expect(run(fixture, "--prepare-only").status).toBe(0);
      const path = join(fixture.postDir, ".step5-artifacts.json");
      const manifest = JSON.parse(readFileSync(path, "utf8"));
      if (mutation === "deleted") rmSync(join(fixture.postDir, "cover.png"));
      else if (mutation === "duplicate") writeFileSync(join(fixture.postDir, "cover.jpg"), PNG);
      else {
        if (mutation === "missing-hash") delete manifest.cover_sha256;
        else manifest.cover_file = "cover.jpg";
        writeFileSync(path, JSON.stringify(manifest));
      }
      expect(validatePreparedArtifactFreshness(fixture.postDir).join(" ")).toContain("cover");
      expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
    }
  });

  test("v3 manifest retains hosting identity but requires publication preparation upgrade", () => {
    const fixture = makeFixture({ "00-infographic-core-summary.png": "https://cdn.example.test/summary.png" });
    cleanup.push(fixture.root);
    expect(run(fixture, "--prepare-only").status).toBe(0);
    const path = join(fixture.postDir, ".step5-artifacts.json");
    const manifest = JSON.parse(readFileSync(path, "utf8"));
    manifest.version = 3;
    delete manifest.cover_file;
    delete manifest.cover_sha256;
    writeFileSync(path, JSON.stringify(manifest));
    expect(run(fixture, "--hosting-status").stdout.trim()).toBe("FROZEN");
    const statePath = join(fixture.postDir, ".pipeline-state.json");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    writeFileSync(statePath, JSON.stringify({ ...state, last_complete_step: 4 }));
    expect(run(fixture, "--prepare-only").status).toBe(0);
    expect(JSON.parse(readFileSync(path, "utf8")).version).toBe(4);
  });

  test("P0-3 progress-based recovery reaches a clean pass after shrinking defects", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    const draft=readFileSync(join(fx.postDir,"draft.md"),"utf8").replace("正文内容。","正文内容一。\n\n正文内容二。\n\n正文内容三。");
    writeFileSync(join(fx.postDir,"draft.md"),draft);
    writeFileSync(join(fx.postDir,"visual-draft.md"),draft.replace("## 机制","![](imgs/00-infographic-core-summary.png)\n\n## 机制"));
    const st=JSON.parse(readFileSync(join(fx.postDir,".pipeline-state.json"),"utf8"));
    writeFileSync(join(fx.postDir,".pipeline-state.json"),JSON.stringify({...st,step3_draft_sha256:createHash("sha256").update(draft).digest("hex")}));
    expect(run(fx,"--prepare-only").status).toBe(0);
    writeNativeGzh(fx,'<section><h2>机制</h2><p>正文内容一。</p><p>我是 NTLx，热衷于分享 AI 观察与干货。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const first=ctrl("--through","build");
    const fail1=ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    expect(fail1.status).toBe("BLOCKED");
    expect(fail1.repair_allowed).toBe(true);
    const n1=fail1.diagnostic.issues.length;
    expect(n1).toBeGreaterThanOrEqual(4);
    const repair1=ctrl("--through","build","--repair","build.layout");
    expect(repair1.action.id).toBe("build.layout");
    writeNativeGzh(fx,'<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>正文内容一。</p><p>正文内容二。</p><p>我是 NTLx，热衷于分享 AI 观察与干货。</p></section>');
    const fail2=ctrl("--through","build","--complete",repair1.action.token,"--validator-passed");
    expect(fail2.status).toBe("BLOCKED");
    expect(fail2.repair_allowed).toBe(true);
    expect(fail2.diagnostic.progress).toBe("improved");
    expect(fail2.diagnostic.issues.length).toBeLessThan(n1);
    const repair2=ctrl("--through","build","--repair","build.layout");
    writeNativeGzh(fx,'<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>正文内容一。</p><p>正文内容二。</p><p>正文内容三。</p><p>我是 NTLx，热衷于分享 AI 观察与干货。</p></section>');
    const pass=ctrl("--through","build","--complete",repair2.action.token,"--validator-passed");
    expect(pass.status,JSON.stringify(pass)).toBe("STOPPED");
    expect(pass.last_complete_step).toBe(5);
  },30000);
  test("P0-3 recovery stops on a regressed defect set", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    const draft=readFileSync(join(fx.postDir,"draft.md"),"utf8").replace("正文内容。","正文内容一。\n\n正文内容二。\n\n正文内容三。");
    writeFileSync(join(fx.postDir,"draft.md"),draft);
    writeFileSync(join(fx.postDir,"visual-draft.md"),draft.replace("## 机制","![](imgs/00-infographic-core-summary.png)\n\n## 机制"));
    const st=JSON.parse(readFileSync(join(fx.postDir,".pipeline-state.json"),"utf8"));
    writeFileSync(join(fx.postDir,".pipeline-state.json"),JSON.stringify({...st,step3_draft_sha256:createHash("sha256").update(draft).digest("hex")}));
    expect(run(fx,"--prepare-only").status).toBe(0);
    // Initially: blocks 二 and 三 are missing; body image is also missing.
    writeNativeGzh(fx,'<section><h2>机制</h2><p>正文内容一。</p><p>我是 NTLx，热衷于分享 AI 观察与干货。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const first=ctrl("--through","build");
    const fail1=ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    expect(fail1.repair_allowed).toBe(true);
    const repair=ctrl("--through","build","--repair","build.layout");
    // Prior defects persist, and a new defect (block 一 missing) is introduced. No prior
    // defect is resolved -> regressed stops the loop immediately.
    writeNativeGzh(fx,'<section><h2>机制</h2><p>我是 NTLx，热衷于分享 AI 观察与干货。</p></section>');
    const fail2=ctrl("--through","build","--complete",repair.action.token,"--validator-passed");
    expect(fail2.status).toBe("BLOCKED");
    expect(fail2.diagnostic.progress).toBe("regressed");
    expect(fail2.repair_allowed).toBe(false);
    expect(ctrl("--through","build","--repair","build.layout").repair_allowed).toBe(false);
  },30000);
  test("P0-3 exhausted repair budget reports stop reason and refuses further repair", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    expect(run(fx,"--prepare-only").status).toBe(0);
    writeNativeGzh(fx,'<section><h2>机制</h2><p>内容缺失。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const first=ctrl("--through","build");
    ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    // Simulate budget exhausted after prior repairs.
    const sp=join(fx.postDir,".pipeline-state.json");
    const st=JSON.parse(readFileSync(sp,"utf8"));
    st.workflow_cursor.recovery.total_repairs=3;
    writeFileSync(sp,JSON.stringify(st));
    const blockedNow=ctrl("--through","build");
    expect(blockedNow.status).toBe("BLOCKED");
    expect(blockedNow.remaining_repairs).toBe(0);
    expect(blockedNow.stop_reason).toBe("repair budget exhausted");
    expect(blockedNow.repair_allowed).toBe(false);
    expect(ctrl("--through","build","--repair","build.layout").repair_allowed).toBe(false);
  },20000);
  test("P0-3 recovery reports file-changed freshness and never re-charges on repeated queries", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    expect(run(fx,"--prepare-only").status).toBe(0);
    const native=writeNativeGzh(fx,'<section><h2>机制</h2><p>内容缺失。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const first=ctrl("--through","build");
    expect(first.action.id).toBe("build.layout");
    const failure=ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    expect(failure.status).toBe("BLOCKED");
    expect(failure.repair_allowed).toBe(true);
    expect(failure.problem_code).toBe("GZH_LAYOUT_BLOCKED");
    expect(failure.responsible_action).toBe("build.layout");
    expect(failure.remaining_repairs).toBeGreaterThan(0);
    expect(failure.workdir).toBe(fx.repoRoot);
    // Identical state queried three times does not consume repair budget or change counts.
    const before = JSON.parse(readFileSync(join(fx.postDir,".pipeline-state.json"),"utf8")).workflow_cursor.recovery.total_repairs;
    for(let i=0;i<3;i++){const q=ctrl("--through","build");expect(q.status).toBe("BLOCKED");expect(q.total_repairs).toBe(before);}
    // Editing the clean HTML is detected: the last diagnosis is not re-validated.
    writeFileSync(native.cleanPath,'<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>内容缺失。</p></section>');
    const changed=ctrl("--through","build");
    expect(changed.status).toBe("BLOCKED");
    expect(changed.input_changed).toBe(true);
    expect(changed.freshness).toBe("FILE_CHANGED_NOT_REVALIDATED");
    expect(changed.message).toBe("文件已变，上次诊断尚未重验");
    expect(changed.retryable).toBe(true);
    expect(changed.retry_command).toContain("--repair build.layout");
    expect(changed.total_repairs).toBe(before);
  },20000);
  test("P0-3 frozen source change is handed back upstream and cannot be repaired locally", () => {
    const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
    cleanup.push(fx.root);
    writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
    expect(run(fx,"--prepare-only").status).toBe(0);
    writeNativeGzh(fx,'<section><h2>机制</h2><p>内容缺失。</p></section>');
    const ctrl=(...args)=>{
      const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
        cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
      });
      return JSON.parse(r.stdout);
    };
    const first=ctrl("--through","build");
    ctrl("--through","build","--complete",first.action.token,"--validator-passed");
    // Changing the frozen wechat source is an upstream change, not an owner-local repair.
    writeFileSync(join(fx.postDir,"article-wechat-source.md"),"篡改后的冻结来源\n");
    const q=ctrl("--through","build");
    expect(q.status).toBe("BLOCKED");
    expect(q.freshness).toBe("UPSTREAM_FROZEN_INPUT_CHANGED");
    expect(q.repair_allowed).toBe(false);
    const repair=ctrl("--through","build","--repair","build.layout");
    expect(repair.status).toBe("BLOCKED");
    expect(repair.repair_allowed).toBe(false);
  },20000);
  test("does not contain the removed uploader bridge", () => {
    const source = readFileSync(SCRIPT, "utf8");
    expect(source).not.toContain("spawnSync");
    expect(source).not.toContain("github-image-hosting/scripts/upload");
    expect(source).not.toContain("upload.ts");
    const step5Lib = readFileSync(resolve(import.meta.dir, "../scripts/step5-lib.mjs"), "utf8");
    expect(step5Lib).not.toContain("spawnSync");
    expect(step5Lib).not.toContain("validate_gzh_html");
    expect(step5Lib).not.toContain("wrap_preview");
  });
});

test("R5: layout recovery never offers a retry command when repair is not allowed", () => {
  const fx=makeFixture({"00-infographic-core-summary.png":"https://cdn.example.test/00-infographic-core-summary.png"});
  try {
  writeFileSync(join(fx.repoRoot,".agents/skills/gzh-design/SKILL.md"),"# Fixture Skill\n");
  expect(run(fx,"--prepare-only").status).toBe(0);
  const native=writeNativeGzh(fx,'<section><h2>机制</h2><p>内容缺失。</p></section>');
  const ctrl=(...args)=>{
    const r=spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/advance.mjs"),fx.slug,...args],{
      cwd:fx.repoRoot,env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"
    });
    return JSON.parse(r.stdout);
  };
  const first=ctrl("--through","build");
  // First failure allowing repair must carry a retry command.
  const failure=ctrl("--through","build","--complete",first.action.token,"--validator-passed");
  expect(failure.status).toBe("BLOCKED");
  expect(failure.repair_allowed).toBe(true);
  expect(failure.retryable).toBe(true);
  expect(failure.retry_command).toContain("--repair build.layout");
  // Exhaust the budget.
  const sp=join(fx.postDir,".pipeline-state.json");
  const st=JSON.parse(readFileSync(sp,"utf8"));
  st.workflow_cursor.recovery.total_repairs=3;
  writeFileSync(sp,JSON.stringify(st));
  writeFileSync(native.cleanPath,'<section><img src="imgs/00-infographic-core-summary.png"><h2>机制</h2><p>内容缺失。</p></section>');
  const exhausted=ctrl("--through","build");
  expect(exhausted.repair_allowed).toBe(false);
  expect(exhausted.retryable).toBe(false);
  expect(exhausted.retry_command).toBeUndefined();
  // Frozen source changed -> upstream freshness, retryable must be false, no retry_command.
  const st2=JSON.parse(readFileSync(sp,"utf8"));
  st2.workflow_cursor.recovery.total_repairs=1;
  writeFileSync(sp,JSON.stringify(st2));
  writeFileSync(join(fx.postDir,"article-wechat-source.md"),"篡改后的冻结来源\n");
  const upstream=ctrl("--through","build");
  expect(upstream.freshness).toBe("UPSTREAM_FROZEN_INPUT_CHANGED");
  expect(upstream.repair_allowed).toBe(false);
  expect(upstream.retryable).toBe(false);
  expect(upstream.retry_command).toBeUndefined();
  } finally { rmSync(fx.root,{recursive:true,force:true}); }
});
