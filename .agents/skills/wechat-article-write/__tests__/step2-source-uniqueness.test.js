#!/usr/bin/env bun

import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";

const SCRIPT = resolve(import.meta.dir, "../scripts/step2-write.mjs");
const PROJECT_ROOT = resolve(import.meta.dir, "../../../..");

function makeFixture({
  memory = true,
  candidates = [],
  draftSources = ["https://example.com/source"],
  materialSources = ["https://example.com/source"],
  memorySources = materialSources,
  sameSourceMatches = [{
    source: "https://example.com/source", article_slug: "old", title: "旧文章", url: "https://ntlx.github.io/articles/old", provenance: "frontmatter",
  }],
} = {}) {
  const root = join(tmpdir(), `step2-source-uniqueness-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const slug = "2026-07-02-step2-source-uniqueness";
  const postDir = join(root, slug);
  mkdirSync(postDir, { recursive: true });
  const draft = [
    "---",
    "title: Source uniqueness test",
    "date: 2026-07-02",
    "summary: 用于测试来源校验。",
    "category: ai-agents",
    "blogSlug: source-uniqueness-test",
    "coverImage: cover.png",
    "sourceUrl: https://ntlx.github.io/articles/source-uniqueness-test",
    ...(draftSources === null ? [] : [`primarySourceUrls: ${JSON.stringify(draftSources)}`]),
    "---", "",
    "## 正文", "", "内容。你会怎么做？", "",
    "## 参考资料", "", "- https://example.com/source", "",
  ].join("\n");
  writeFileSync(join(postDir, "draft.md"), draft);
  if (materialSources !== null) {
    writeFileSync(join(postDir, "materials.md"), [
      "## 原始来源", "", ...materialSources.map((url) => `- url: ${url}`), "",
      "## 背景调研", "", "- https://example.com/context", "",
    ].join("\n"));
  }
  if (memory) writeFileSync(join(postDir, "blog-memory.json"), JSON.stringify({
    candidates,
    primary_source_urls: memorySources,
    same_source_matches: sameSourceMatches,
  }) + "\n");
  writeFileSync(join(postDir, ".pipeline-state.json"), JSON.stringify({slug,last_complete_step:1,strategy:"reader-response",publish:{blog:"pending",wechat:"pending"},failed_step:null}));
  return { root, postDir, slug };
}

function run(fixture, ...args) {
  return spawnSync("bun", ["run", SCRIPT, fixture.slug, ...args], {
    cwd: PROJECT_ROOT,
    env: { ...process.env, PIPELINE_POSTS_ROOT: fixture.root },
    encoding: "utf8",
  });
}

describe("step2 source uniqueness backstop", () => {
  const cleanup = [];

  afterEach(() => {
    while (cleanup.length > 0) rmSync(cleanup.pop(), { recursive: true, force: true });
  });

  test("Step 2 and Step 3 accept an ending without a question mark", () => {
    const fixture = makeFixture({ sameSourceMatches: [] });
    cleanup.push(fixture.root);
    const path = join(fixture.postDir, "draft.md");
    const content = readFileSync(path, "utf8").replace("你会怎么做？", "至此流程已验证。");
    writeFileSync(path, content);
    const step2 = run(fixture);
    expect(step2.status, step2.stderr).toBe(0);
    expect(step2.stderr).not.toContain("互动");
    writeFileSync(join(fixture.postDir,"understanding-brief.md"),"## 允许援引的事实\n无额外可证伪主张。\n");
    const step3 = spawnSync("bun", ["run", resolve(import.meta.dir, "../scripts/step3-polish.mjs"), fixture.slug], {
      cwd: PROJECT_ROOT, env: { ...process.env, PIPELINE_POSTS_ROOT: fixture.root }, encoding: "utf8",
    });
    expect(step3.status, step3.stderr).toBe(0);
    expect(readFileSync(path, "utf8")).toBe(content);
  });

  test("Step 3 atomically enforces claim coverage without a separate CLI invocation",()=>{
    const f=makeFixture({sameSourceMatches:[]});cleanup.push(f.root);
    const p=join(f.postDir,"draft.md");writeFileSync(p,readFileSync(p,"utf8").replace("内容。你会怎么做？","服务处理 95% 的请求。"));
    expect(run(f).status).toBe(0);
    const freeze=()=>spawnSync("bun",["run",resolve(import.meta.dir,"../scripts/step3-polish.mjs"),f.slug],{cwd:PROJECT_ROOT,env:{...process.env,PIPELINE_POSTS_ROOT:f.root},encoding:"utf8"});
    const state=()=>JSON.parse(readFileSync(join(f.postDir,".pipeline-state.json"),"utf8"));
    expect(freeze().status).not.toBe(0);expect(state().last_complete_step).toBe(2);
    writeFileSync(join(f.postDir,"understanding-brief.md"),"## 允许援引的事实\n- 无关事实 ← source\n");
    const r=freeze();expect(r.status).not.toBe(0);expect(JSON.parse(r.stdout).issues[0].text).toBe("95%");expect(state().step3_draft_sha256).toBeUndefined();
    writeFileSync(join(f.postDir,"understanding-brief.md"),"## 允许援引的事实\n- 服务处理 95% 的请求 ← source\n");
    expect(freeze().status).toBe(0);expect(state().last_complete_step).toBe(3);expect(state().step3_draft_sha256).toMatch(/^[0-9a-f]{64}$/);
  });
  test("Step 2 rejects real images but allows image syntax in code", () => {
    const fixture = makeFixture({ sameSourceMatches: [] });
    cleanup.push(fixture.root);
    const path = join(fixture.postDir, "draft.md");
    const content = readFileSync(path, "utf8");
    writeFileSync(path, content + "\n![source](imgs/source.png)\n");
    expect(run(fixture).stderr).toContain("must contain no Markdown images");
    writeFileSync(path, content + "\n~~~md\n![source](imgs/source.png)\n~~~\n");
    const result = run(fixture);
    expect(result.status, result.stderr).toBe(0);
  });

  test("fails on same_source_matches without an editorial bypass flag", () => {
    const fixture = makeFixture();
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("primary source already has published article");
  });

  test("fails closed when primary sources exist but blog memory is missing", () => {
    const fixture = makeFixture({ memory: false });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("source uniqueness");
  });

  test("warns instead of failing when a high-confidence related article is not used", () => {
    const fixture = makeFixture({
      sameSourceMatches: [],
      candidates: [{ title: "相关旧文", url: "https://ntlx.github.io/articles/related", score: 8, high_confidence: true }],
    });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("WARNING");
    expect(result.stderr).toContain("Understanding");
    const state = JSON.parse(readFileSync(join(fixture.postDir, ".pipeline-state.json"), "utf8"));
    expect(state.blog_memory_candidates).toBe(1);
    expect(state.blog_memory_used).toBe(false);
    expect(state.allow_no_related).toBeUndefined();
  });

  test("fails closed when blog memory lacks its checked primary source set", () => {
    const fixture = makeFixture({ sameSourceMatches: [] });
    const memory = JSON.parse(readFileSync(join(fixture.postDir, "blog-memory.json"), "utf8"));
    delete memory.primary_source_urls;
    writeFileSync(join(fixture.postDir, "blog-memory.json"), JSON.stringify(memory) + "\n");
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("source uniqueness");
    expect(result.stderr).toContain("primary_source_urls");
  });

  test("rejects draft provenance that differs from materials", () => {
    const fixture = makeFixture({ memory: false, draftSources: ["https://example.com/source", "https://example.com/extra"] });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("primarySourceUrls");
    expect(result.stderr).toContain("materials.md");
  });

  test("fails when blog memory was generated for a stale primary source", () => {
    const fixture = makeFixture({
      draftSources: ["https://example.com/B"],
      materialSources: ["https://example.com/B"],
      memorySources: ["https://example.com/A"],
      sameSourceMatches: [],
    });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("source uniqueness");
    expect(result.stderr).toContain("stale");
    expect(result.stderr).toContain("Step 1.5");
  });

  test("accepts memory and draft provenance when URL order differs", () => {
    const fixture = makeFixture({
      draftSources: ["https://example.com/B", "https://example.com/A"],
      materialSources: ["https://example.com/A", "https://example.com/B"],
      memorySources: ["https://example.com/B", "https://example.com/A"],
      sameSourceMatches: [],
    });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(0);
  });

  test("accepts tracking-only URL differences in memory provenance", () => {
    const fixture = makeFixture({
      draftSources: ["https://example.com/a"],
      materialSources: ["https://example.com/a?utm_source=x"],
      memorySources: ["https://example.com/a"],
      sameSourceMatches: [],
    });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(0);
  });

  test("fails on a substantive query difference in memory provenance", () => {
    const fixture = makeFixture({
      draftSources: ["https://example.com/a?id=1"],
      materialSources: ["https://example.com/a?id=1"],
      memorySources: ["https://example.com/a?id=2"],
      sameSourceMatches: [],
    });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("stale");
  });

  test("allows an article with no URL primary source and an empty memory set", () => {
    const fixture = makeFixture({
      memorySources: [],
      draftSources: null,
      materialSources: null,
      sameSourceMatches: [],
    });
    cleanup.push(fixture.root);
    const result = run(fixture);
    expect(result.status).toBe(0);
  });
});
