#!/usr/bin/env bun

import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  buildUpdateIdentity,
  classifySourceMatches,
  resolveUpdateTarget,
  updateIdentityProblem,
  verifyUpdateTarget,
} from "../scripts/same-source-lib.mjs";

const PROJECT_ROOT = join(import.meta.dir, "../../../..");
const roots = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function makeArticleRepo({ slug = "existing-article", primarySourceUrls = ["https://example.com/source"], date = "2026-12-16", legacy = false } = {}) {
  const root = join(tmpdir(), `same-source-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  roots.push(root);
  const articlesDir = join(root, "src/content/docs/articles");
  mkdirSync(articlesDir, { recursive: true });
  const fm = [
    "---",
    `title: 旧文章`,
    `date: ${date}`,
    `category: ai-agents`,
    `primarySourceUrls: ${JSON.stringify(primarySourceUrls)}`,
    "---",
    "",
    "## 正文",
    "",
    "旧内容。",
  ].join("\n");
  const file = join(articlesDir, `${slug}.md`);
  writeFileSync(file, legacy ? "---\ntitle: 旧文章\ndate: " + date + "\n---\n\n## 参考资料\n\n- [src](" + primarySourceUrls[0] + ")" : fm);
  return { root, slug, file, primarySourceUrls };
}

describe("same-source update target resolution", () => {
  test("authorized target's own match is exempt, a second same-source article remains a conflict", () => {
    const matches = [
      { article_slug: "existing-article", source: "https://example.com/source" },
      { article_slug: "another-article", source: "https://example.com/source" },
    ];
    const identity = { target_blog_slug: "existing-article" };
    const classified = classifySourceMatches(matches, identity);
    expect(classified.authorized_target.target_blog_slug).toBe("existing-article");
    expect(classified.conflicts.map(m => m.article_slug)).toEqual(["another-article"]);
    expect(classified.original_matches).toHaveLength(2);
    // Without an identity every match stays a conflict (default create behavior).
    const plain = classifySourceMatches(matches, null);
    expect(plain.authorized_target).toBeNull();
    expect(plain.conflicts).toHaveLength(2);
  });

  test("target must exist and declare explicit primarySourceUrls (inferred provenance needs verification)", () => {
    const repo = makeArticleRepo();
    const missing = resolveUpdateTarget(repo.root, "nope", {});
    expect(missing.ok).toBe(false);
    expect(missing.code).toBe("TARGET_NOT_FOUND");
    const inferred = resolveUpdateTarget(repo.root, repo.slug, { title: "旧文章" });
    expect(inferred.ok).toBe(false);
    expect(inferred.code).toBe("TARGET_INFERRED_PROVENANCE");
    const ok = resolveUpdateTarget(repo.root, repo.slug, { primarySourceUrls: repo.primarySourceUrls });
    expect(ok.ok).toBe(true);
    expect(ok.sha256).toHaveLength(64);
    expect(ok.url).toBe(`https://ntlx.github.io/articles/${repo.slug}`);
  });

  test("remote drift, moved path and source mismatch block the update", () => {
    const repo = makeArticleRepo();
    const target = resolveUpdateTarget(repo.root, repo.slug, { primarySourceUrls: repo.primarySourceUrls });
    const identity = buildUpdateIdentity({ slug: target.slug, manifest: { path: target.path }, sha256: target.sha256, url: target.url, originalDate: "2026-12-16", revisedUpdated: "2026-12-23", sources: target.primarySourceUrls, channels: ["blog"] });
    expect(verifyUpdateTarget(repo.root, identity, repo.primarySourceUrls).ok).toBe(true);
    // Source set change blocks.
    expect(verifyUpdateTarget(repo.root, identity, ["https://example.com/other"]).code).toBe("TARGET_SOURCE_MISMATCH");
    // Target content drift blocks.
    writeFileSync(repo.file, readFileSync(repo.file, "utf8") + "\n改动");
    expect(verifyUpdateTarget(repo.root, identity, repo.primarySourceUrls).code).toBe("TARGET_REMOTE_DRIFT");
    // Missing target blocks.
    rmSync(repo.file);
    expect(verifyUpdateTarget(repo.root, identity, repo.primarySourceUrls).code).toBe("TARGET_NOT_FOUND");
  });

  test("update identity requires no drift when sources and target are intact", () => {
    const repo = makeArticleRepo();
    const target = resolveUpdateTarget(repo.root, repo.slug, { primarySourceUrls: repo.primarySourceUrls });
    const identity = buildUpdateIdentity({ slug: target.slug, manifest: { path: target.path }, sha256: target.sha256, url: target.url, sources: target.primarySourceUrls });
    expect(updateIdentityProblem(repo.root, identity)).toBeNull();
  });
});

describe("CLI: select-related-articles honors an authorized update target", () => {
  function scaffold(opts = {}) {
    const repo = makeArticleRepo(opts);
    const postsRoot = join(repo.root, "posts");
    const slug = "2026-12-23-update-existing";
    const postDir = join(postsRoot, slug);
    mkdirSync(postDir, { recursive: true });
    writeFileSync(join(postDir, "materials.md"), [
      "## 原始来源", "", ...repo.primarySourceUrls.map(u => `- url: ${u}`), "",
      "## 背景调研", "", "- https://example.com/supporting", "",
    ].join("\n"));
    const state = { slug, strategy: "reader-response", last_complete_step: 0, publish: { blog: "pending", wechat: "pending" }, failed_step: null };
    writeFileSync(join(postDir, ".pipeline-state.json"), JSON.stringify(state));
    return { ...repo, postsRoot, slug, postDir, state, articleSlug: repo.slug };
  }
  const run = (repo, ...args) => spawnSync("bun", ["run", join(PROJECT_ROOT, ".agents/skills/wechat-article-write/scripts/select-related-articles.mjs"), repo.slug, ...args], {
    cwd: PROJECT_ROOT, env: { ...process.env, PIPELINE_POSTS_ROOT: repo.postsRoot, PIPELINE_REPO_ROOT: repo.root }, encoding: "utf8",
  });

  test("without an update identity, a same-source match still blocks", () => {
    const repo = scaffold();
    const result = run(repo);
    expect(result.status).toBe(4);
    expect(result.stderr).toContain("BLOCKED");
  });

  test("with the authorized target identity, only the target match is excluded", () => {
    const repo = scaffold();
    const target = resolveUpdateTarget(repo.root, repo.articleSlug, { primarySourceUrls: repo.primarySourceUrls });
    const identity = buildUpdateIdentity({ slug: target.slug, manifest: { path: target.path }, sha256: target.sha256, url: target.url, sources: target.primarySourceUrls });
    writeFileSync(join(repo.postDir, ".pipeline-state.json"), JSON.stringify({ ...repo.state, update_existing: identity }));
    const result = run(repo);
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).authorized_target).toBe(repo.articleSlug);
    expect(JSON.parse(result.stdout).conflicts).toBe(0);
  });

  test("a second same-source article still blocks even with the authorized target", () => {
    const repo = scaffold();
    // Add a second article pointing at the same source.
    writeFileSync(join(repo.root, "src/content/docs/articles/second-article.md"), readFileSync(repo.file, "utf8"));
    const target = resolveUpdateTarget(repo.root, repo.articleSlug, { primarySourceUrls: repo.primarySourceUrls });
    const identity = buildUpdateIdentity({ slug: target.slug, manifest: { path: target.path }, sha256: target.sha256, url: target.url, sources: target.primarySourceUrls });
    writeFileSync(join(repo.postDir, ".pipeline-state.json"), JSON.stringify({ ...repo.state, update_existing: identity }));
    const result = run(repo);
    expect(result.status).toBe(4);
  });
});

describe("CLI: advance --update-existing records and verifies update identity", () => {
  function workspace() {
    const repo = makeArticleRepo();
    const postsRoot = join(repo.root, "posts");
    const slug = "2026-12-23-update-existing";
    return { ...repo, postsRoot, slug, articleSlug: repo.slug };
  }
  const runAdvance = (workspace, ...args) => spawnSync("bun", ["run", join(PROJECT_ROOT, ".agents/skills/wechat-article-write/scripts/advance.mjs"), workspace.slug, ...args], {
    cwd: workspace.root, env: { ...process.env, PIPELINE_POSTS_ROOT: workspace.postsRoot, PIPELINE_REPO_ROOT: workspace.root }, encoding: "utf8",
  });

  test("missing target is blocked before any research state is created", () => {
    const ws = workspace();
    const result = runAdvance(ws, "--strategy", "reader-response", "--update-existing", "nope");
    const payload = JSON.parse(result.stdout);
    expect(payload.status).toBe("BLOCKED");
    expect(payload.code).toBe("TARGET_NOT_FOUND");
  });

  test("records the target identity and rejects a silent target change", () => {
    const ws = workspace();
    const result = runAdvance(ws, "--strategy", "reader-response", "--update-existing", ws.articleSlug);
    expect(result.status, result.stdout + result.stderr).toBe(0);
    const payload = JSON.parse(result.stdout);
    expect(payload.action.id).toBe("research.collect");
    expect(payload.action.update_existing.target_blog_slug).toBe(ws.articleSlug);
    const state = JSON.parse(readFileSync(join(ws.postsRoot, ws.slug, ".pipeline-state.json"), "utf8"));
    expect(state.update_existing.target_path).toBe(`src/content/docs/articles/${ws.articleSlug}.md`);
    expect(state.update_existing.original_date).toBe("2026-12-16");
    expect(state.update_existing.original_target_sha256).toHaveLength(64);
    // A different target cannot be silently substituted.
    const changed = runAdvance(ws, "--update-existing", "other-article");
    expect(changed.status).not.toBe(0);
    expect(changed.stdout + changed.stderr).toContain("update target cannot be silently changed");
  });

  test("remote drift blocks resumption", () => {
    const ws = workspace();
    expect(runAdvance(ws, "--strategy", "reader-response", "--update-existing", ws.articleSlug).status).toBe(0);
    writeFileSync(ws.file, readFileSync(ws.file, "utf8") + "\n远端改动");
    const result = runAdvance(ws, "--update-existing", ws.articleSlug);
    const payload = JSON.parse(result.stdout);
    expect(payload.status).toBe("BLOCKED");
    expect(payload.code).toBe("TARGET_REMOTE_DRIFT");
  });
});

test("P0-2 channel scope is bound: requesting a wider channel set than authorized is denied", () => {
  const ws = (() => {
    const repo = makeArticleRepo();
    const postsRoot = join(repo.root, "posts");
    const slug = "2026-12-23-scope";
    return { ...repo, postsRoot, slug, articleSlug: repo.slug };
  })();
  const run = (...args) => spawnSync("bun", ["run", join(PROJECT_ROOT, ".agents/skills/wechat-article-write/scripts/advance.mjs"), ws.slug, ...args], {
    cwd: ws.root, env: { ...process.env, PIPELINE_POSTS_ROOT: ws.postsRoot, PIPELINE_REPO_ROOT: ws.root }, encoding: "utf8",
  });
  const first = run("--strategy", "reader-response", "--channels", "blog", "--update-existing", ws.articleSlug);
  expect(first.status, first.stdout + first.stderr).toBe(0);
  const state = JSON.parse(readFileSync(join(ws.postsRoot, ws.slug, ".pipeline-state.json"), "utf8"));
  expect(state.update_existing.authorized_channels).toEqual(["blog"]);
  const widened = run("--channels", "blog,wechat");
  const payload = JSON.parse(widened.stdout);
  expect(payload.status).toBe("BLOCKED");
  expect(payload.code).toBe("UPDATE_CHANNEL_SCOPE");
});

describe("R2/R3-B: post-hoc authorization and self-written resume", () => {
  function wsWithArtifacts({articleDate="2026-12-16", articleSources=["https://example.com/source"]}={}) {
    const repo = makeArticleRepo();
    const postsRoot = join(repo.root, "posts");
    const slug = "2026-12-23-update-existing";
    const postDir = join(postsRoot, slug);
    mkdirSync(postDir, { recursive: true });
    writeFileSync(join(postDir, "materials.md"), ["## 原始来源", "", "- url: https://example.com/source", "", "## 背景调研", "", "- https://example.com/x", ""].join("\n"));
    writeFileSync(join(postDir, ".pipeline-state.json"), JSON.stringify({ slug, strategy: "reader-response", last_complete_step: 5, publish: { blog: "pending", wechat: "pending" }, failed_step: null }));
    writeFileSync(join(postDir, "article.md"), `---\ntitle: 标题\ndate: ${articleDate}\nsummary: 摘要。\ncategory: ai-coding\nblogSlug: ${repo.slug}\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/${repo.slug}\nprimarySourceUrls: ${JSON.stringify(articleSources)}\n---\n\n## 正文\n\n内容。\n`);
    return { ...repo, postsRoot, slug, postDir, articleSlug: repo.slug };
  }
  const runAdvance = (ws, ...args) => spawnSync("bun", ["run", join(PROJECT_ROOT, ".agents/skills/wechat-article-write/scripts/advance.mjs"), ws.slug, ...args], {
    cwd: ws.root, env: { ...process.env, PIPELINE_POSTS_ROOT: ws.postsRoot, PIPELINE_REPO_ROOT: ws.root }, encoding: "utf8",
  });

  test("R2: post-hoc authorization rejects an existing article with a wrong date", () => {
    const ws = wsWithArtifacts({ articleDate: "2026-05-17" });
    const result = runAdvance(ws, "--strategy", "reader-response", "--channels", "blog", "--update-existing", ws.articleSlug);
    const payload = JSON.parse(result.stdout);
    expect(payload.status).toBe("BLOCKED");
    expect(payload.code).toBe("UPDATE_ARTIFACT_DATE_MISMATCH");
  });

  test("R2: post-hoc authorization rejects an existing article with a replaced source", () => {
    const ws = wsWithArtifacts({ articleSources: ["https://example.com/source2"] });
    const result = runAdvance(ws, "--strategy", "reader-response", "--channels", "blog", "--update-existing", ws.articleSlug);
    const payload = JSON.parse(result.stdout);
    expect(payload.status).toBe("BLOCKED");
    expect(payload.code).toBe("UPDATE_ARTIFACT_SOURCE_MISMATCH");
  });

  test("R3-B: a controller resume after its own prepared write does not report drift", () => {
    const ws = wsWithArtifacts();
    const first = runAdvance(ws, "--strategy", "reader-response", "--update-existing", ws.articleSlug);
    expect(JSON.parse(first.stdout).code).not.toBe("TARGET_REMOTE_DRIFT");
    // Simulate the controller's own prepared write (state records target + content hash).
    const statePath = join(ws.postDir, ".pipeline-state.json");
    const st = JSON.parse(readFileSync(statePath, "utf8"));
    const prepared = "---\ntitle: 标题\ndate: 2026-12-16\nsummary: 摘要。\ncategory: ai-coding\nblogSlug: " + ws.articleSlug + "\ncoverImage: cover.png\nsourceUrl: https://ntlx.github.io/articles/" + ws.articleSlug + "\nprimarySourceUrls: [\"https://example.com/source\"]\nupdated: 2026-12-23\n---\n\n## 正文\n\n内容2。\n";
    writeFileSync(ws.file, prepared);
    st.blog_target = `src/content/docs/articles/${ws.articleSlug}.md`;
    st.blog_content_sha256 = createHash("sha256").update(prepared).digest("hex");
    writeFileSync(statePath, JSON.stringify(st));
    const resumed = runAdvance(ws);
    const payload = JSON.parse(resumed.stdout);
    expect(payload.code).not.toBe("TARGET_REMOTE_DRIFT");
    // Third-party drift is still blocked: an unrelated change to the target file.
    writeFileSync(ws.file, prepared + "\n第三方改动");
    const drifted = runAdvance(ws);
    expect(JSON.parse(drifted.stdout).code).toBe("TARGET_REMOTE_DRIFT");
  });

  test("R2: empty materials primary-source section is blocked for an update", () => {
    const ws = wsWithArtifacts();
    writeFileSync(join(ws.postDir, "materials.md"), "## 原始来源\n\n## 背景调研\n\n- https://example.com/x\n");
    const result = runAdvance(ws, "--strategy", "reader-response", "--channels", "blog", "--update-existing", ws.articleSlug);
    const payload = JSON.parse(result.stdout);
    expect(payload.status).toBe("BLOCKED");
  });
});

test("R2 round-3: existingArtifactMismatch rejects missing source, wrong url/slug", async () => {
  const { existingArtifactMismatch } = await import("../scripts/same-source-lib.mjs");
  const { parseFrontmatter } = await import("../scripts/frontmatter-lib.mjs");
  const { parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSet } = await import("../scripts/source-provenance-lib.mjs");
  const dir = mkdtempSync(join(tmpdir(), "art-mismatch-"));
  try {
    const identity = { target_blog_slug: "existing", target_url: "https://ntlx.github.io/articles/existing", target_path: "src/content/docs/articles/existing.md", original_date: "2026-12-16", primary_source_urls: ["https://example.com/source"], revised_updated: "2026-12-24", authorized_channels: ["blog"] };
    const base = { title: "t", date: "2026-12-16", summary: "s", category: "ai-coding", blogSlug: "existing", coverImage: "cover.png", sourceUrl: "https://ntlx.github.io/articles/existing", primarySourceUrls: '["https://example.com/source"]' };
    const writeDraft = (fm) => writeFileSync(join(dir, "article.md"), "---\n" + Object.entries(fm).map(([k, v]) => k + ": " + v).join("\n") + "\n---\n\n正文\n");
    writeDraft(base);
    expect(existingArtifactMismatch(dir, identity, parseFrontmatter, parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSet)).toBeNull();
    const noSource = { ...base }; delete noSource.primarySourceUrls;
    writeDraft(noSource);
    expect(existingArtifactMismatch(dir, identity, parseFrontmatter, parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSet).code).toBe("UPDATE_ARTIFACT_SOURCE_MISSING");
    writeDraft({ ...base, blogSlug: "other" });
    expect(existingArtifactMismatch(dir, identity, parseFrontmatter, parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSet).code).toBe("UPDATE_ARTIFACT_SLUG_MISMATCH");
    writeDraft({ ...base, sourceUrl: "https://ntlx.github.io/articles/other" });
    expect(existingArtifactMismatch(dir, identity, parseFrontmatter, parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSet).code).toBe("UPDATE_ARTIFACT_URL_MISMATCH");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
