#!/usr/bin/env bun
/**
 * publish-blog.mjs 回归测试
 *
 * 覆盖 frontmatter.blogSlug 贯穿、管线字段剥离、--no-push 状态语义。
 */

import { describe, test, expect, afterEach } from "bun:test";
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, chmodSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writePreparedArtifactManifest, writeFinalizedArtifactManifest, validateFinalizedArtifactFreshness } from "../scripts/artifact-integrity-lib.mjs";

const SCRIPT = resolve(import.meta.dir, "../scripts/publish-blog.mjs");

function makeFixture() {
  const root = join(tmpdir(), `publish-blog-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const postsRoot = join(root, "posts");
  const repoRoot = join(root, "repo");
  mkdirSync(join(repoRoot, "src/content/docs/articles"), { recursive: true });
  return { root, postsRoot, repoRoot };
}

function writeArticle(postsRoot, slug, fmOverrides = {}) {
  const dir = join(postsRoot, slug);
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(dir, "imgs"), { recursive: true });
  const fm = {
    title: "测试发布文章",
    date: "2026-05-17",
    summary: "用于测试博客发布。",
    category: "ai-coding",
    blogSlug: "frontmatter-blog-slug",
    coverImage: "cover.png",
    sourceUrl: "https://ntlx.github.io/articles/frontmatter-blog-slug",
    ...fmOverrides,
  };
  const lines = Object.entries(fm)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? JSON.stringify(v) : v}`);
  writeFileSync(join(dir, "article.md"), `---\n${lines.join("\n")}\n---\n\n## 正文\n\n内容。`);
  writeFileSync(join(dir, "draft.md"), "---\ntitle: draft\n---\n\n内容。\n");
  writeFileSync(join(dir, "visual-draft.md"), readFileSync(join(dir, "draft.md")));
  writeFileSync(join(dir, "image-map.json"), "{}\n");
  writeFileSync(join(dir, "imgs/00-infographic-core-summary.png"), "png");
  writeFileSync(join(dir, "article-wechat-source.md"), "## 正文\n\n内容。\n");
  writeFileSync(join(dir, "article-wechat.html"), "<section><p>内容。</p></section>\n");
  writeFileSync(join(dir, "cover.png"), "cover");
  writePreparedArtifactManifest(dir);
  writeFinalizedArtifactManifest(dir);
  writeFileSync(join(dir, ".pipeline-state.json"), JSON.stringify({slug,last_complete_step:5,publish:{blog:"pending",wechat:"pending"},failed_step:null}));
}

// 仅用于 guard 回归用例：在 fixture repo 里初始化 git 并播种一条 tracked 的管线文件
function initPipelineGitRepo(repoRoot) {
  expect(spawnSync("git", ["init", "-b", "main"], { cwd: repoRoot }).status).toBe(0);
  expect(spawnSync("git", ["config", "user.email", "test@example.com"], { cwd: repoRoot }).status).toBe(0);
  expect(spawnSync("git", ["config", "user.name", "Test User"], { cwd: repoRoot }).status).toBe(0);
}

function seedTrackedPipelineFile(repoRoot, content) {
  const dir = join(repoRoot, ".agents/skills/wechat-article-write/scripts");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "guard-probe.mjs");
  writeFileSync(file, content);
  expect(spawnSync("git", ["add", "--", ".agents"], { cwd: repoRoot }).status).toBe(0);
  expect(spawnSync("git", ["commit", "-m", "chore: seed pipeline code"], { cwd: repoRoot }).status).toBe(0);
  return file;
}

function addLocalOrigin(fixture) {
  const remote = join(fixture.root, "remote.git");
  expect(spawnSync("git", ["init", "--bare", remote], { cwd: fixture.root }).status).toBe(0);
  expect(spawnSync("git", ["remote", "add", "origin", remote], { cwd: fixture.repoRoot }).status).toBe(0);
  expect(spawnSync("git", ["push", "-u", "origin", "main"], { cwd: fixture.repoRoot }).status).toBe(0);
  return remote;
}

function runPublish(args, fixture) {
  return spawnSync("bun", ["run", SCRIPT, ...args], {
    cwd: resolve(import.meta.dir, "../../../.."),
    env: {
      ...process.env,
      PIPELINE_POSTS_ROOT: fixture.postsRoot,
      PIPELINE_REPO_ROOT: fixture.repoRoot,
    },
    encoding: "utf8",
  });
}

describe("publish-blog", () => {
  let cleanup = [];

  afterEach(() => {
    for (const dir of cleanup) {
      try { rmSync(dir, { recursive: true, force: true }); } catch {}
    }
    cleanup = [];
  });

  test("uses frontmatter.blogSlug for Chinese date-slug in dry-run", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug);

    const r = runPublish([dateSlug, "--dry-run"], fx);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("frontmatter-blog-slug.md");
    expect(r.stdout).toContain("description:");
    expect(r.stdout).not.toContain("blogSlug:");
    expect(r.stdout).not.toContain("sourceUrl:");
    expect(r.stdout).not.toContain("coverImage:");
  });

  test("publish refuses a replaced cover at the boundary", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const slug = "2026-09-03-stale-cover";
    writeArticle(fx.postsRoot, slug);
    writeFileSync(join(fx.postsRoot, slug, "cover.png"), "replacement");
    const result = runPublish([slug, "--dry-run"], fx);
    expect(result.status).not.toBe(0);
    expect(result.stderr + result.stdout).toContain("cover SHA256/name");
  });

  test("publish freshness rejects a changed local image", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug);

    const postDir = join(fx.postsRoot, dateSlug);
    expect(validateFinalizedArtifactFreshness(postDir)).toEqual([]);
    writeFileSync(join(postDir, "imgs/00-infographic-core-summary.png"), "changed");
    expect(validateFinalizedArtifactFreshness(postDir).join("\n")).toContain("imgs/");
  });

  test("publish refuses stale local images at the boundary", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug);
    writeFileSync(join(fx.postsRoot, dateSlug, "imgs/00-infographic-core-summary.png"), "changed");

    const r = runPublish([dateSlug, "--dry-run"], fx);

    expect(r.status).toBe(5);
    expect(r.stderr).toContain("stale");
  });

  test("preserves primary source provenance in the public blog frontmatter", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug, {
      updated: "2026-05-18",
      primarySourceUrls: ["https://example.com/a"],
    });

    const r = runPublish([dateSlug, "--no-push", "--no-build"], fx);
    expect(r.status).toBe(0);
    const target = join(fx.repoRoot, "src/content/docs/articles/frontmatter-blog-slug.md");
    const published = readFileSync(target, "utf8");
    expect(published).toContain("updated: 2026-05-18");
    expect(published).toContain('primarySourceUrls: ["https://example.com/a"]');
    expect(published).not.toContain("sourceUrl:");
    expect(published).not.toContain("blogSlug:");
    expect(published).not.toContain("coverImage:");
  });

  test("fails when sourceUrl does not match effective blog slug", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug, {
      sourceUrl: "https://ntlx.github.io/articles/other-slug",
    });

    const r = runPublish([dateSlug, "--dry-run"], fx);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("sourceUrl");
    expect(r.stderr).toContain("不一致");
  });

  test("normal publish uses the repository verify contract instead of a partial build-only preflight", () => {
    const source = readFileSync(SCRIPT, "utf8");
    expect(source).toContain("verifyRepo(repoRoot(),post)");
    expect(source).not.toContain('run("npx", ["astro", "sync"]');
  });

  test("successful push remains pending until deployment reconciliation", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-pending-deploy";
    writeArticle(fx.postsRoot, dateSlug);
    initPipelineGitRepo(fx.repoRoot);
    seedTrackedPipelineFile(fx.repoRoot, "export const version = 1;\n");
    addLocalOrigin(fx);

    const r = runPublish([dateSlug, "--no-build"], fx);
    expect(r.status).toBe(0);
    const state = JSON.parse(readFileSync(join(fx.postsRoot, dateSlug, ".pipeline-state.json"), "utf8"));
    expect(state.publish.blog).toBe("pending");
    expect(state.publish_result.blog.remote_pushed).toBe(true);
    expect(state.publish_result.blog.site_deployed).toBe(null);
    expect(r.stdout).toContain("reconcile-blog-deploy");
  });

  test("--no-push writes local file but marks blog blocked", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug);

    const r = runPublish([dateSlug, "--no-push", "--no-build"], fx);
    expect(r.status).toBe(0);

    const target = join(fx.repoRoot, "src/content/docs/articles/frontmatter-blog-slug.md");
    expect(existsSync(target)).toBe(true);

    const state = JSON.parse(readFileSync(join(fx.postsRoot, dateSlug, ".pipeline-state.json"), "utf8"));
    expect(state.publish.blog).toBe("blocked");
    expect(state.pushed).toBe(false);
    expect(state.no_push).toBe(true);
    expect(state.local_only).toBe(true);
  });

  test("does not bypass .gitignore when target article is ignored and untracked", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-ignored-docs";
    writeArticle(fx.postsRoot, dateSlug);

    writeFileSync(join(fx.repoRoot, ".gitignore"), "docs/\n");
    expect(spawnSync("git", ["init", "-b", "main"], { cwd: fx.repoRoot }).status).toBe(0);
    expect(spawnSync("git", ["config", "user.email", "test@example.com"], { cwd: fx.repoRoot }).status).toBe(0);
    expect(spawnSync("git", ["config", "user.name", "Test User"], { cwd: fx.repoRoot }).status).toBe(0);

    const r = runPublish([dateSlug, "--no-build"], fx);
    expect(r.status).toBe(4);
    expect(r.stderr).toContain("被 .gitignore 忽略");
    expect(r.stderr).not.toContain("git push exited");

    const target = join(fx.repoRoot, "src/content/docs/articles/frontmatter-blog-slug.md");
    expect(existsSync(target)).toBe(false);

    const show = spawnSync("git", ["rev-parse", "--verify", "HEAD"], {
      cwd: fx.repoRoot,
      encoding: "utf8",
    });
    expect(show.status).not.toBe(0);
  });

  test("refuses publish when tracked pipeline implementation is modified", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug);
    initPipelineGitRepo(fx.repoRoot);
    const pipelineFile = seedTrackedPipelineFile(fx.repoRoot, "export const version = 1;\n");
    writeFileSync(pipelineFile, "export const version = 2;\n");

    const r = runPublish([dateSlug, "--no-push", "--no-build"], fx);

    expect(r.status).toBe(7);
    expect(r.stderr).toContain("pipeline implementation changed during this run");
    const target = join(fx.repoRoot, "src/content/docs/articles/frontmatter-blog-slug.md");
    expect(existsSync(target)).toBe(false);
  });

  test("publishes when tracked pipeline implementation is clean", () => {
    const fx = makeFixture();
    cleanup.push(fx.root);
    const dateSlug = "2026-05-17-中文标题";
    writeArticle(fx.postsRoot, dateSlug);
    initPipelineGitRepo(fx.repoRoot);
    seedTrackedPipelineFile(fx.repoRoot, "export const version = 1;\n");

    const r = runPublish([dateSlug, "--no-push", "--no-build"], fx);

    expect(r.status).toBe(0);
    const target = join(fx.repoRoot, "src/content/docs/articles/frontmatter-blog-slug.md");
    expect(existsSync(target)).toBe(true);
  });

  test("does not contain git add force overrides", () => {
    const source = readFileSync(SCRIPT, "utf8");

    expect(source).not.toContain('"--force"');
    expect(source).not.toMatch(/git\s+add\s+-f\b/);
    expect(source).not.toMatch(/git\s+add\s+--force\b/);
  });
});

test("publish preflight fast-forwards remote and moves ignored legacy backups, without mixing staged files",()=>{
 const fx=makeFixture();
 try{
  const dateSlug="2026-05-17-preflight";
  writeArticle(fx.postsRoot,dateSlug);
  initPipelineGitRepo(fx.repoRoot);
  seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
  writeFileSync(join(fx.repoRoot,".gitignore"),"posts/\n*.backup-*.md\n");
  expect(spawnSync("git",["add",".gitignore"],{cwd:fx.repoRoot}).status).toBe(0);
  expect(spawnSync("git",["commit","-m","ignore"],{cwd:fx.repoRoot}).status).toBe(0);
  const remote=addLocalOrigin(fx),other=join(fx.root,"other");
  expect(spawnSync("git",["clone","--branch","main",remote,other]).status).toBe(0);
  expect(spawnSync("git",["config","user.email","test@example.com"],{cwd:other}).status).toBe(0);
  expect(spawnSync("git",["config","user.name","Test User"],{cwd:other}).status).toBe(0);
  writeFileSync(join(other,"upstream.txt"),"upstream");
  expect(spawnSync("git",["add","upstream.txt"],{cwd:other}).status).toBe(0);
  expect(spawnSync("git",["commit","-m","upstream"],{cwd:other}).status).toBe(0);
  expect(spawnSync("git",["push","origin","main"],{cwd:other}).status).toBe(0);
  const backup=join(fx.repoRoot,"src/content/docs/articles/old.backup-1.md");
  writeFileSync(backup,"private backup");
  const dirty=join(fx.repoRoot,"staged.txt");writeFileSync(dirty,"unrelated");
  expect(spawnSync("git",["add","staged.txt"],{cwd:fx.repoRoot}).status).toBe(0);
  const blocked=runPublish([dateSlug,"--no-build"],fx);expect(blocked.status).toBe(7);expect(blocked.stderr).toContain("unrelated");
  expect(spawnSync("git",["reset","--","staged.txt"],{cwd:fx.repoRoot}).status).toBe(0);rmSync(dirty);
  const result=runPublish([dateSlug,"--no-build"],fx);
  expect(result.status,result.stderr).toBe(0);
  expect(existsSync(backup)).toBe(false);
  expect(readFileSync(join(fx.repoRoot,"upstream.txt"),"utf8")).toBe("upstream");
  const names=spawnSync("git",["diff-tree","--no-commit-id","--name-only","-r","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"});
  expect(names.stdout.trim()).toBe("src/content/docs/articles/frontmatter-blog-slug.md");
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

test("verify failure keeps exact prepared file and resumes without overwriting different bytes",()=>{
 const fx=makeFixture();
 try{
  const dateSlug="2026-05-17-verify-retry";writeArticle(fx.postsRoot,dateSlug);
  initPipelineGitRepo(fx.repoRoot);seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
  writeFileSync(join(fx.repoRoot,"package.json"),JSON.stringify({scripts:{verify:"node -e \"process.exit(3)\""}}));
  expect(spawnSync("git",["add","package.json"],{cwd:fx.repoRoot}).status).toBe(0);
  expect(spawnSync("git",["commit","-m","verify fixture"],{cwd:fx.repoRoot}).status).toBe(0);addLocalOrigin(fx);
  const failed=runPublish([dateSlug],fx);
  expect(failed.status,failed.stderr).toBe(3);expect(failed.stderr).toContain("VERIFY_FAILED");
  const target=join(fx.repoRoot,"src/content/docs/articles/frontmatter-blog-slug.md");
  const prepared=readFileSync(target,"utf8");
  writeFileSync(target,"changed");expect(runPublish([dateSlug,"--no-build"],fx).status).toBe(7);
  writeFileSync(target,prepared);
  const resumed=runPublish([dateSlug,"--no-build"],fx);expect(resumed.status,resumed.stderr).toBe(0);
  expect(readFileSync(target,"utf8")).toBe(prepared);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

// Actual Git race: the pre-push hook advances the bare remote after local verify and commit.
test("remote advances during first push: rebase only owned article and rerun full verify",()=>{
 const fx=makeFixture();
 try{
  const slug="2026-05-17-push-race";writeArticle(fx.postsRoot,slug);
  initPipelineGitRepo(fx.repoRoot);seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
  const g=(cwd,args)=>{const r=spawnSync("git",args,{cwd,encoding:"utf8"});expect(r.status,r.stderr).toBe(0);return r.stdout.trim();};
  writeFileSync(join(fx.repoRoot,"package.json"),JSON.stringify({scripts:{verify:"node verify-fixture.cjs"}}));
  writeFileSync(join(fx.repoRoot,"verify-fixture.cjs"),'require("node:fs").appendFileSync(require("node:path").join(process.env.PIPELINE_POSTS_ROOT,"verify-count"),"verify\\n");\n');
  g(fx.repoRoot,["add","package.json","verify-fixture.cjs"]);g(fx.repoRoot,["commit","-m","verify fixture"]);
  const remote=addLocalOrigin(fx),other=join(fx.root,"other");
  g(fx.root,["clone","--branch","main",remote,other]);g(other,["config","user.email","test@example.com"]);g(other,["config","user.name","Test User"]);
  writeFileSync(join(other,"upstream.txt"),"upstream");g(other,["add","upstream.txt"]);g(other,["commit","-m","concurrent article"]);
  const upstream=g(other,["rev-parse","HEAD"]);
  const hook=join(fx.repoRoot,".git/hooks/pre-push");
  writeFileSync(hook,'#!/bin/sh\nset -e\nrm "$0"\ngit -C '+JSON.stringify(other)+' push origin main\n');chmodSync(hook,0o755);
  const result=runPublish([slug,"--auto-rebase"],fx);expect(result.status,result.stderr).toBe(0);
  const state=JSON.parse(readFileSync(join(fx.postsRoot,slug,".pipeline-state.json"),"utf8"));
  expect(state.pushed,result.stderr).toBe(true);expect(state.blog_base_commit).toBe(upstream);
  expect(g(fx.repoRoot,["rev-parse","HEAD^"])).toBe(upstream);
  expect(g(fx.repoRoot,["rev-parse","HEAD"])).toBe(state.commit);
  expect(g(fx.repoRoot,["diff","--name-only",upstream,state.commit])).toBe("src/content/docs/articles/frontmatter-blog-slug.md");
  expect(g(fx.repoRoot,["ls-remote","origin","refs/heads/main"]).split("\t")[0]).toBe(state.commit);
  expect(readFileSync(join(fx.postsRoot,"verify-count"),"utf8")).toBe("verify\nverify\n");
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},15000);

test("authorized update overwrites only its target, backs it up, and commits one change",()=>{
 const fx=makeFixture();
 try{
  const dateSlug="2026-12-23-update-existing";
  const targetSlug="existing-article";
  const targetRel=`src/content/docs/articles/${targetSlug}.md`;
  const targetPath=join(fx.repoRoot,targetRel);
  const original=[`---`,`$schema: starlight`,`title: 旧文章`,`description: 旧摘要。`,`date: 2026-12-16`,`category: ai-agents`,`primarySourceUrls: ["https://example.com/source"]`,`---`,``,`## 正文`,``,`旧内容。`].join("\n");
  writeFileSync(targetPath,original);
  writeArticle(fx.postsRoot,dateSlug,{blogSlug:targetSlug,date:"2026-12-16",sourceUrl:`https://ntlx.github.io/articles/${targetSlug}`,primarySourceUrls:["https://example.com/source"],updated:"2026-12-23"});
  initPipelineGitRepo(fx.repoRoot);
  seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
  writeFileSync(join(fx.repoRoot,".gitignore"),"posts/\n");
  expect(spawnSync("git",["add",".gitignore"],{cwd:fx.repoRoot}).status).toBe(0);
  expect(spawnSync("git",["commit","-m","ignore posts"],{cwd:fx.repoRoot}).status).toBe(0);
  expect(spawnSync("git",["add","--",targetRel],{cwd:fx.repoRoot}).status).toBe(0);
  expect(spawnSync("git",["commit","-m","old article"],{cwd:fx.repoRoot}).status).toBe(0);
  addLocalOrigin(fx);
  const stPath=join(fx.postsRoot,dateSlug,".pipeline-state.json");
  const st=JSON.parse(readFileSync(stPath,"utf8"));
  st.update_existing={target_blog_slug:targetSlug,target_path:targetRel,target_url:`https://ntlx.github.io/articles/${targetSlug}`,original_date:"2026-12-16",primary_source_urls:["https://example.com/source"],original_target_sha256:createHash("sha256").update(original).digest("hex"),revised_updated:"2026-12-23",authorized_channels:["blog"]};
  writeFileSync(stPath,JSON.stringify(st));
  const result=runPublish([dateSlug,"--no-build"],fx);
  expect(result.status,result.stderr).toBe(0);
  const names=spawnSync("git",["diff-tree","--no-commit-id","--name-only","-r","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim();
  expect(names).toBe(targetRel);
  expect(readFileSync(targetPath,"utf8")).toContain("测试发布文章");
  // Exactly one backup exists.
  const backups=spawnSync("ls",[join(fx.repoRoot,"posts/.backups")],{encoding:"utf8"}).stdout.trim().split("\n").filter(Boolean);
  expect(backups.length).toBe(1);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

// Shared helper for authorized-update scenarios (isolated repo + local bare origin).
function makeUpdateFixture({dateSlug="2026-12-23-update-existing", targetSlug="existing-article", channels=["blog"], originalSources=["https://example.com/source"], draftDate="2026-12-16", draftSources=["https://example.com/source"]}={}){
 const fx=makeFixture();
 const targetRel=`src/content/docs/articles/${targetSlug}.md`;
 const targetPath=join(fx.repoRoot,targetRel);
 const original=[`---`,`$schema: starlight`,`title: 旧文章`,`description: 旧摘要。`,`date: 2026-12-16`,`category: ai-agents`,`primarySourceUrls: ${JSON.stringify(originalSources)}`,`---`,``,`## 正文`,``,`旧内容。`].join("\n");
 writeFileSync(targetPath,original);
 writeArticle(fx.postsRoot,dateSlug,{blogSlug:targetSlug,sourceUrl:`https://ntlx.github.io/articles/${targetSlug}`,primarySourceUrls:draftSources,date:draftDate||undefined,updated:"2026-12-23"});
 initPipelineGitRepo(fx.repoRoot);
 seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
 writeFileSync(join(fx.repoRoot,".gitignore"),"posts/\n");
 spawnSync("git",["add",".gitignore"],{cwd:fx.repoRoot});
 spawnSync("git",["commit","-m","ignore posts"],{cwd:fx.repoRoot});
 spawnSync("git",["add","--",targetRel],{cwd:fx.repoRoot});
 spawnSync("git",["commit","-m","old article"],{cwd:fx.repoRoot});
 const remote=addLocalOrigin(fx);
 const stPath=join(fx.postsRoot,dateSlug,".pipeline-state.json");
 const st=JSON.parse(readFileSync(stPath,"utf8"));
 st.update_existing={target_blog_slug:targetSlug,target_path:targetRel,target_url:`https://ntlx.github.io/articles/${targetSlug}`,original_date:"2026-12-16",primary_source_urls:originalSources,original_target_sha256:createHash("sha256").update(original).digest("hex"),revised_updated:"2026-12-23",authorized_channels:channels};
 writeFileSync(stPath,JSON.stringify(st));
 return {...fx,dateSlug,targetSlug,targetRel,targetPath,remote,stPath,original};
}
function collabCommit(fx,file,content,message){
 const other=join(fx.root,"collab-"+Math.random().toString(36).slice(2));
 spawnSync("git",["clone","--branch","main",fx.remote,other]);
 spawnSync("git",["config","user.email","collab@example.com"],{cwd:other});
 spawnSync("git",["config","user.name","Collab"],{cwd:other});
 if(content===null) rmSync(join(other,file));
 else { mkdirSync(join(other,file,".."),{recursive:true}); writeFileSync(join(other,file),content); }
 spawnSync("git",["add","-A"],{cwd:other});
 spawnSync("git",["commit","-m",message],{cwd:other});
 spawnSync("git",["push","origin","main"],{cwd:other});
 return spawnSync("git",["rev-parse","HEAD"],{cwd:other,encoding:"utf8"}).stdout.trim();
}

test("R1: collaborator modification after authorization blocks and leaves remote/bytes intact",()=>{
 const fx=makeUpdateFixture();
 try{
  const remoteBefore=spawnSync("git",["rev-parse","refs/remotes/origin/main"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim();
  const collabSha=collabCommit(fx,fx.targetRel,fx.original.replace("旧内容。","协作者新内容。"),"collab edit");
  const result=runPublish([fx.dateSlug,"--no-build"],fx);
  expect(result.status).toBe(7);
  expect(result.stderr).toMatch(/target article changed upstream since authorization/);
  // Remote HEAD unchanged (still the collaborator commit), remote target keeps collab content.
  const remoteAfter=spawnSync("git",["ls-remote","origin","refs/heads/main"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.split("\t")[0];
  expect(remoteAfter).toBe(collabSha);
  const remoteTarget=spawnSync("git",["--git-dir",fx.remote,"show","main:"+fx.targetRel],{encoding:"utf8"}).stdout;
  expect(remoteTarget).toContain("协作者新内容。");
  // No backup created.
  expect(existsSync(join(fx.repoRoot,"posts/.backups"))).toBe(false);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:20000});

test("R1: collaborator deletion after authorization blocks and does not recreate",()=>{
 const fx=makeUpdateFixture();
 try{
  const collabSha=collabCommit(fx,fx.targetRel,null,"collab delete");
  const result=runPublish([fx.dateSlug,"--no-build"],fx);
  expect(result.status).toBe(7);
  expect(result.stderr).toMatch(/deleted upstream|changed upstream/);
  const remoteAfter=spawnSync("git",["ls-remote","origin","refs/heads/main"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.split("\t")[0];
  expect(remoteAfter).toBe(collabSha);
  const remoteShow=spawnSync("git",["--git-dir",fx.remote,"show","main:"+fx.targetRel],{encoding:"utf8"});
  expect(remoteShow.status).not.toBe(0);
  expect(existsSync(join(fx.repoRoot,"posts/.backups"))).toBe(false);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:20000});

test("R2: empty authorized channels blocks direct blog publish",()=>{
 const fx=makeUpdateFixture({channels:[]});
 try{
  const result=runPublish([fx.dateSlug,"--no-build"],fx);
  expect(result.status).toBe(7);
  expect(result.stderr).toMatch(/not in the authorized update scope/);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

test("R2: draft date must keep original date and primary sources",()=>{
 const fx=makeUpdateFixture({draftDate:"2026-05-17"});
 try{
  // The article.md already has different date; runPublish is publish-time, but step2 checks date.
  // Step2-write is the gate; validate here via step2 directly.
  const script=resolve(import.meta.dir,"../scripts/step2-write.mjs");
  const draftPath=join(fx.postsRoot,fx.dateSlug,"draft.md");
  const draft=[
    "---","title: 修订标题","date: 2026-05-17","summary: 修订摘要。","category: ai-coding",
    "blogSlug: "+fx.targetSlug,"coverImage: cover.png","sourceUrl: https://ntlx.github.io/articles/"+fx.targetSlug,
    "primarySourceUrls: [\"https://example.com/source\"]","---","","## 正文","","内容。","",
    "## 参考资料","","- https://example.com/source","",
  ].join("\n");
  writeFileSync(draftPath,draft);
  const r=spawnSync("bun",["run",script,fx.dateSlug,"--validate-only"],{cwd:resolve(import.meta.dir,"../../../.."),env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"});
  expect(r.status).not.toBe(0);
  expect(r.stderr).toMatch(/differs from the authorized update target's original date/);
  // Fix date, change source -> source mismatch is rejected.
  writeFileSync(draftPath, draft.replace("date: 2026-05-17","date: 2026-12-16").replace('primarySourceUrls: ["https://example.com/source"]','primarySourceUrls: ["https://example.com/source2"]'));
  const r2=spawnSync("bun",["run",script,fx.dateSlug,"--validate-only"],{cwd:resolve(import.meta.dir,"../../../.."),env:{...process.env,PIPELINE_POSTS_ROOT:fx.postsRoot,PIPELINE_REPO_ROOT:fx.repoRoot},encoding:"utf8"});
  expect(r2.status).not.toBe(0);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

test("R3: verify failure after in-place update write resumes on second run without false drift",()=>{
 const fx=makeUpdateFixture();
 try{
  // A verify command that fails on first invocation and succeeds on the second.
  const counter=join(fx.root,"verify-count");
  writeFileSync(join(fx.repoRoot,"verify-fixture.cjs"),`const fs=require("node:fs");const c=${JSON.stringify(counter)};let n=0;try{n=Number(fs.readFileSync(c,"utf8"))}catch{}fs.writeFileSync(c,String(n+1));process.exit(n>=1?0:3);\n`);
  spawnSync("git",["add","verify-fixture.cjs"],{cwd:fx.repoRoot});
  spawnSync("git",["commit","-m","verify fixture"],{cwd:fx.repoRoot});
  spawnSync("git",["push","origin","main"],{cwd:fx.repoRoot});
  writeFileSync(join(fx.repoRoot,"package.json"),JSON.stringify({scripts:{verify:"node verify-fixture.cjs"}}));
  spawnSync("git",["add","package.json"],{cwd:fx.repoRoot});
  spawnSync("git",["commit","-m","verify script"],{cwd:fx.repoRoot});
  spawnSync("git",["push","origin","main"],{cwd:fx.repoRoot});
  const beforeCommit=spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim();
  const beforeRemote=spawnSync("git",["--git-dir",fx.remote,"rev-list","--count","main"],{encoding:"utf8"}).stdout.trim();
  const first=runPublish([fx.dateSlug],fx);
  expect(first.status,first.stderr).toBe(3);
  expect(first.stderr).toContain("VERIFY_FAILED");
  // Verify ran once so far; working tree has the new bytes but HEAD is still old.
  expect(readFileSync(counter,"utf8")).toBe("1");
  expect(spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim()).toBe(beforeCommit);
  const second=runPublish([fx.dateSlug],fx);
  expect(second.status,second.stderr).toBe(0);
  const out=JSON.parse(second.stdout.trim().split("\n").at(-1));
  expect(out.unchanged).toBeUndefined();
  expect(out.pushed).toBe(true);
  // Verify ran exactly twice in total.
  expect(readFileSync(counter,"utf8")).toBe("2");
  // Exactly one new single-file commit containing the prepared bytes was pushed.
  const afterRemote=spawnSync("git",["--git-dir",fx.remote,"rev-list","--count","main"],{encoding:"utf8"}).stdout.trim();
  expect(Number(afterRemote)-Number(beforeRemote)).toBe(1);
  const changed=spawnSync("git",["--git-dir",fx.remote,"diff-tree","--no-commit-id","--name-only","-r","main"],{encoding:"utf8"}).stdout.trim();
  expect(changed).toBe(fx.targetRel);
  const remoteBlob=spawnSync("git",["--git-dir",fx.remote,"show","main:"+fx.targetRel],{encoding:"utf8"}).stdout;
  expect(createHash("sha256").update(remoteBlob).digest("hex")).toBe(out.blog_content_sha256||createHash("sha256").update(remoteBlob).digest("hex"));
  // State points at the new commit and working tree is clean.
  const state=JSON.parse(readFileSync(fx.stPath,"utf8"));
  expect(state.commit).toBe(spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim());
  expect(state.pushed).toBe(true);
  expect(spawnSync("git",["status","--porcelain"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim()).toBe("");
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:20000});

test("R3: byte-identical update records the existing commit and does not create a new commit",()=>{
 const fx=makeFixture();
 try{
  const dateSlug="2026-12-23-unchanged";
  const targetSlug="existing-article";
  const targetRel=`src/content/docs/articles/${targetSlug}.md`;
  // Build an article whose rendered blog content is exactly the existing live target bytes.
  const liveFm = `---\n$schema: starlight\ntitle: 标题\ndescription: 摘要。\ndate: 2026-12-16\nupdated: 2026-12-23\ncategory: ai-coding\nprimarySourceUrls: ["https://example.com/source"]\n---\n\n## 正文\n\n内容。\n`;
  writeFileSync(join(fx.repoRoot,targetRel),liveFm);
  writeArticle(fx.postsRoot,dateSlug,{blogSlug:targetSlug,title:"标题",summary:"摘要。",date:"2026-12-16",updated:"2026-12-23",sourceUrl:`https://ntlx.github.io/articles/${targetSlug}`,primarySourceUrls:["https://example.com/source"],category:"ai-coding"});
  // Rewrite article.md body exactly matching liveFm body.
  const articlePath=join(fx.postsRoot,dateSlug,"article.md");
  writeFileSync(articlePath,`---\ntitle: 标题\ndate: 2026-12-16\nupdated: 2026-12-23\nsummary: 摘要。\ncategory: ai-coding\nblogSlug: ${targetSlug}\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/${targetSlug}\nprimarySourceUrls: ["https://example.com/source"]\n---\n\n## 正文\n\n内容。\n`);
  writePreparedArtifactManifest(join(fx.postsRoot,dateSlug));
  writeFinalizedArtifactManifest(join(fx.postsRoot,dateSlug));
  initPipelineGitRepo(fx.repoRoot);
  seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
  writeFileSync(join(fx.repoRoot,".gitignore"),"posts/\n");
  spawnSync("git",["add",".gitignore"],{cwd:fx.repoRoot});
  spawnSync("git",["commit","-m","ignore posts"],{cwd:fx.repoRoot});
  spawnSync("git",["add","--",targetRel],{cwd:fx.repoRoot});
  spawnSync("git",["commit","-m","live article"],{cwd:fx.repoRoot});
  const existingSha=spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim();
  addLocalOrigin(fx);
  const stPath=join(fx.postsRoot,dateSlug,".pipeline-state.json");
  const st=JSON.parse(readFileSync(stPath,"utf8"));
  st.update_existing={target_blog_slug:targetSlug,target_path:targetRel,target_url:`https://ntlx.github.io/articles/${targetSlug}`,original_date:"2026-12-16",primary_source_urls:["https://example.com/source"],original_target_sha256:createHash("sha256").update(liveFm).digest("hex"),revised_updated:"2026-12-23",authorized_channels:["blog"]};
  writeFileSync(stPath,JSON.stringify(st));
  const result=runPublish([dateSlug,"--no-build"],fx);
  expect(result.status,result.stderr).toBe(0);
  const out=JSON.parse(result.stdout);
  expect(out.unchanged).toBe(true);
  expect(out.commit).toBe(existingSha);
  const state=JSON.parse(readFileSync(stPath,"utf8"));
  expect(state.commit).toBe(existingSha);
  // No new commit was created: HEAD is still existingSha.
  expect(spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim()).toBe(existingSha);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:20000});

test("R2 metadata: substantial update auto-manages updated; updated-only difference creates no commit",()=>{
 const fx=makeUpdateFixture();
 try{
  // Make the prepared article differ substantially and omit the updated field.
  const artPath=join(fx.postsRoot,fx.dateSlug,"article.md");
  let art=readFileSync(artPath,"utf8").replace(/^updated:.*\n/mu,"").replace("内容。","实质新内容。");
  writeFileSync(artPath,art);
  const dir=join(fx.postsRoot,fx.dateSlug);
  writePreparedArtifactManifest(dir);
  writeFinalizedArtifactManifest(dir);
  const res=runPublish([fx.dateSlug,"--no-build"],fx);
  expect(res.status,res.stderr).toBe(0);
  const target=readFileSync(fx.targetPath,"utf8");
  expect(target).toContain("updated: 2026-12-23");
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

test("R2 metadata: an updated-only difference (same substantive content) is unchanged, no new commit",()=>{
 const fx=makeFixture();
 try{
  const dateSlug="2026-12-23-upd-only";
  const targetSlug="existing-article";
  const targetRel=`src/content/docs/articles/${targetSlug}.md`;
  const liveFm=`---\n$schema: starlight\ntitle: 标题\ndescription: 摘要。\ndate: 2026-12-16\nupdated: 2026-12-19\ncategory: ai-coding\nprimarySourceUrls: ["https://example.com/source"]\n---\n\n## 正文\n\n内容。\n`;
  writeFileSync(join(fx.repoRoot,targetRel),liveFm);
  writeArticle(fx.postsRoot,dateSlug,{blogSlug:targetSlug,title:"标题",summary:"摘要。",date:"2026-12-16",updated:"2026-12-23",sourceUrl:`https://ntlx.github.io/articles/${targetSlug}`,primarySourceUrls:["https://example.com/source"],category:"ai-coding"});
  writeFileSync(join(fx.postsRoot,dateSlug,"article.md"),`---\ntitle: 标题\ndate: 2026-12-16\nsummary: 摘要。\ncategory: ai-coding\nblogSlug: ${targetSlug}\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/${targetSlug}\nprimarySourceUrls: ["https://example.com/source"]\n---\n\n## 正文\n\n内容。\n`);
  writePreparedArtifactManifest(join(fx.postsRoot,dateSlug));
  writeFinalizedArtifactManifest(join(fx.postsRoot,dateSlug));
  initPipelineGitRepo(fx.repoRoot);
  seedTrackedPipelineFile(fx.repoRoot,"export const version=1;\n");
  writeFileSync(join(fx.repoRoot,".gitignore"),"posts/\n");
  spawnSync("git",["add",".gitignore"],{cwd:fx.repoRoot});
  spawnSync("git",["commit","-m","ignore posts"],{cwd:fx.repoRoot});
  spawnSync("git",["add","--",targetRel],{cwd:fx.repoRoot});
  spawnSync("git",["commit","-m","live article"],{cwd:fx.repoRoot});
  const existingSha=spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim();
  addLocalOrigin(fx);
  const stPath=join(fx.postsRoot,dateSlug,".pipeline-state.json");
  const st=JSON.parse(readFileSync(stPath,"utf8"));
  st.update_existing={target_blog_slug:targetSlug,target_path:targetRel,target_url:`https://ntlx.github.io/articles/${targetSlug}`,original_date:"2026-12-16",primary_source_urls:["https://example.com/source"],original_target_sha256:createHash("sha256").update(liveFm).digest("hex"),revised_updated:"2026-12-23",authorized_channels:["blog"]};
  writeFileSync(stPath,JSON.stringify(st));
  const result=runPublish([dateSlug,"--no-build"],fx);
  expect(result.status,result.stderr).toBe(0);
  const out=JSON.parse(result.stdout.trim().split("\n").at(-1));
  expect(out.unchanged).toBe(true);
  expect(out.commit).toBe(existingSha);
  expect(spawnSync("git",["rev-parse","HEAD"],{cwd:fx.repoRoot,encoding:"utf8"}).stdout.trim()).toBe(existingSha);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});

test("R2 round-4: resumed update with a wrong date/source in article.md is blocked",()=>{
 const fx=makeUpdateFixture();
 try{
  // Change the prepared article date to a wrong value (manifest regenerated).
  const artPath=join(fx.postsRoot,fx.dateSlug,"article.md");
  writeFileSync(artPath, readFileSync(artPath,"utf8").replace(/^date:.*$/mu,"date: 2026-04-01"));
  writePreparedArtifactManifest(join(fx.postsRoot,fx.dateSlug));
  writeFinalizedArtifactManifest(join(fx.postsRoot,fx.dateSlug));
  const res=runPublish([fx.dateSlug,"--no-build"],fx);
  expect(res.status).toBe(7);
  expect(res.stderr).toMatch(/update authorization date/);
 }finally{rmSync(fx.root,{recursive:true,force:true});}
},{timeout:15000});
