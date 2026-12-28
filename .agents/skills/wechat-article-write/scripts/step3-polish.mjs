#!/usr/bin/env bun
/** Step 3 Gate: validate the humanized draft and record its freshness hash. */

import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { markStepDone, markStepFailed, loadState } from "./state-lib.mjs";
import { postsRoot } from "./path-resolver.mjs";
import { ASCII_SLUG_RE, VALID_CATEGORIES, countWords } from "./validation-lib.mjs";
import { parseFrontmatter, extractBody, withActualCover } from "./frontmatter-lib.mjs";
import { sha256File } from "./artifact-integrity-lib.mjs";

import { assertTextOnlyDraft } from "./visual-draft-lib.mjs";
import { validateLedgerStructure } from "./ledger-structure.mjs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const slug = process.argv[2];
if (!slug) { process.stderr.write("usage: step3-polish.mjs <date-slug>\n"); process.exit(1); }

function fail(code, message) {
  process.stderr.write(`step3: FAIL - ${message}\n`);
  markStepFailed(slug, 3, message);
  process.exit(code);
}

const draftPath = resolve(postsRoot(), slug, "draft.md");
if (!existsSync(draftPath)) fail(2, `draft.md missing: ${draftPath}`);
if (statSync(draftPath).size === 0) fail(2, "draft.md is empty");

const draftBytes = readFileSync(draftPath);
const content = draftBytes.toString("utf8");
const fm = parseFrontmatter(content);
const body = extractBody(content);
const state = loadState(slug);
if ((state?.last_complete_step ?? 0) < 2) fail(2, "Step 2 must pass before Step 3");

if (!fm) fail(2, "frontmatter 缺失或格式损坏");
if (!fm.title) fail(2, "frontmatter.title 缺失");
if (!/^\d{4}-\d{2}-\d{2}$/.test(fm.date ?? "")) fail(2, `frontmatter.date 不合法: ${fm.date ?? ""}`);
if (!fm.summary) fail(2, "frontmatter.summary 缺失");
if (!fm.coverImage) fail(2, "frontmatter.coverImage 缺失");
try { withActualCover(content,"cover.png"); } catch(error) { fail(2,error.message); }
if (!VALID_CATEGORIES.includes(fm.category)) fail(2, `frontmatter.category 不合法: ${fm.category ?? ""}`);
if (!ASCII_SLUG_RE.test(fm.blogSlug ?? "")) fail(2, `frontmatter.blogSlug 不符合 ASCII kebab-case: ${fm.blogSlug ?? ""}`);
if (!fm.sourceUrl) fail(2, "frontmatter.sourceUrl 缺失");
if (!fm.targetPath) {
  if (!/^https:\/\/ntlx\.github\.io\/articles\/.+/.test(fm.sourceUrl)) fail(2, `frontmatter.sourceUrl 不合法: ${fm.sourceUrl}`);
  const expected = `https://ntlx.github.io/articles/${fm.blogSlug}`;
  if (fm.sourceUrl.replace(/\/+$/, "") !== expected) fail(2, "sourceUrl 与 blogSlug 不一致");
}
if (/^# /m.test(body)) fail(2, "正文不能包含 H1");

try { assertTextOnlyDraft(content); } catch (error) { fail(2, error.message); }
if (state?.allow_no_references !== true && !/^## 参考资料/m.test(body)) {
  fail(2, "缺少 ## 参考资料 区块；若确无参考资料，复用 Step 2 的 allow_no_references 状态");
}

// Recheck Step 2 invariants on the post-Humanizer bytes without regressing state.
const draftCheck=spawnSync(process.execPath,["run",resolve(import.meta.dir,"step2-write.mjs"),slug,"--validate-only",...(state.allow_no_references===true?["--allow-no-references"]:[])],{encoding:"utf8",shell:false});
if(draftCheck.status!==0) fail(4,"final draft violates Step 2 invariant: "+(draftCheck.stderr||draftCheck.stdout||draftCheck.error?.message||"unknown validation failure").trim().slice(-1200));
// Freeze only the exact bytes after Agent review and structural checks.
const briefPath = resolve(postsRoot(), slug, "understanding-brief.md");
if (!existsSync(briefPath)) fail(2, "understanding-brief.md missing; cannot freeze draft");
const ledger = validateLedgerStructure(readFileSync(briefPath,"utf8"));
if (!ledger.ok) fail(4,ledger.message);
const hash = createHash("sha256").update(draftBytes).digest("hex");
if (hash !== sha256File(draftPath)) fail(4, "draft.md changed during validation; retry Step 3");
const validated = JSON.parse(draftCheck.stdout.trim().split("\n").at(-1));
const wordCount = countWords(body);
markStepDone(slug, 3, {
  draft_path: draftPath,
  size_bytes: statSync(draftPath).size,
  word_count: wordCount,
  title: validated.title,
  category: validated.category,
  date: validated.date,
  primary_source_urls: validated.primarySourceUrls,
  blog_slug: fm.blogSlug,
  source_url: fm.sourceUrl,
  step3_draft_sha256: hash,
});
process.stdout.write(JSON.stringify({ slug, step: 3, draft_sha256: hash, word_count: wordCount }) + "\n");
