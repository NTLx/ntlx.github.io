/**
 * same-source-lib.mjs — shared same-source classification and update identity.
 *
 * One deterministic decision shared by research (select-related-articles), Step 2,
 * the understanding Gate and blog publication. A same-source hit is either the
 * explicitly authorized update target (revising that existing article in place) or
 * an unresolved conflict. No caller may silently clear `same_source_matches`.
 */

import { existsSync, readFileSync, readdirSync, lstatSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { normalizeSourceUrl, normalizeSourceUrlSet, parsePrimarySourceUrlsFrontmatter } from "./source-provenance-lib.mjs";

const ARTICLES_DIR = "src/content/docs/articles";

/** Read the repository article file for a blog slug; ambiguous (.md and .mdx) yields null. */
export function findArticleFileBySlug(root, blogSlug) {
  const dir = resolve(root, ARTICLES_DIR);
  if (!existsSync(dir)) return null;
  const hits = readdirSync(dir).filter((name) => name === `${blogSlug}.md` || name === `${blogSlug}.mdx`);
  if (hits.length !== 1) return null;
  const hit = hits[0];
  const full = resolve(dir, hit);
  if (!lstatSync(full).isFile()) return null;
  return { name: hit, path: full, rel: relative(root, full).split(sep).join("/") };
}

/** True when both `.md` and `.mdx` exist for the same slug (an ambiguous target). */
export function isAmbiguousArticleSlug(root, blogSlug) {
  const dir = resolve(root, ARTICLES_DIR);
  if (!existsSync(dir)) return false;
  return readdirSync(dir).filter((name) => name === `${blogSlug}.md` || name === `${blogSlug}.mdx`).length > 1;
}

function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/**
 * Resolve the update target identity from a blog slug. Only an existing, uniquely
 * addressed article whose frontmatter declares explicit primarySourceUrls can be an
 * update target; legacy inferred provenance must be verified and is rejected here.
 */
export function resolveUpdateTarget(root, blogSlug, frontmatter = {}) {
  if (isAmbiguousArticleSlug(root, blogSlug)) return { ok: false, code: "TARGET_AMBIGUOUS", error: `target slug ${blogSlug} has both .md and .mdx files; resolve the duplicate before revising` };
  const file = findArticleFileBySlug(root, blogSlug);
  if (!file) return { ok: false, code: "TARGET_NOT_FOUND", error: `target article not found: ${blogSlug}` };
  const has = Object.prototype.hasOwnProperty.call(frontmatter, "primarySourceUrls");
  if (!has) return { ok: false, code: "TARGET_INFERRED_PROVENANCE", error: `target article ${blogSlug} has no explicit primarySourceUrls; verify and declare the source before revising` };
  let raw = frontmatter.primarySourceUrls;
  if (typeof raw === "string") {
    try { raw = parsePrimarySourceUrlsFrontmatter(raw); }
    catch { return { ok: false, code: "TARGET_SOURCE_INVALID", error: `target article ${blogSlug} has invalid primarySourceUrls` }; }
  }
  return {
    ok: true,
    slug: blogSlug,
    path: file.rel,
    url: `https://ntlx.github.io/articles/${blogSlug}`,
    sha256: sha256File(file.path),
    primarySourceUrls: normalizeSourceUrlSet(
      (Array.isArray(raw) ? raw : []).map(normalizeSourceUrl).filter(Boolean),
    ),
  };
}

/**
 * Classify complete same-source matches against an authorized update identity.
 * Returns the original matches plus the authorized target (if any) and remaining
 * conflicts. The original matches are always preserved for audit.
 */
export function classifySourceMatches(matches, updateTarget = null) {
  const list = Array.isArray(matches) ? matches : [];
  if (!updateTarget) return { authorized_target: null, conflicts: list, original_matches: list };
  const targetSlug = updateTarget.target_blog_slug ?? updateTarget.slug ?? null;
  const authorized = targetSlug ? list.filter((item) => (item.article_slug ?? item.slug) === targetSlug) : [];
  const conflicts = targetSlug ? list.filter((item) => (item.article_slug ?? item.slug) !== targetSlug) : list;
  return {
    authorized_target: authorized.length ? updateTarget : null,
    conflicts,
    original_matches: list,
  };
}

/**
 * Compare the update target's recorded identity against the current filesystem and
 * the current primary source set. Returns blocking codes for drift, source mismatch,
 * or a second same-source article.
 */
export function verifyUpdateTarget(root, identity, currentSourceUrls, acceptedShas = []) {
  if (!identity || !identity.target_blog_slug) return { ok: false, code: "NO_UPDATE_IDENTITY", error: "no update identity recorded" };
  const file = findArticleFileBySlug(root, identity.target_blog_slug);
  if (!file) return { ok: false, code: "TARGET_NOT_FOUND", error: `authorized update target missing: ${identity.target_blog_slug}` };
  const rel = relative(root, file.path).split(sep).join("/");
  if (rel !== identity.target_path) return { ok: false, code: "TARGET_PATH_MOVED", error: `target path moved: expected ${identity.target_path}, found ${rel}` };
  const currentSha = sha256File(file.path);
  // Accepted bytes: the original authorized article, plus (when provided) our own staged
  // bytes (prepared / committed / pushed by a prior controller or publisher attempt). Any
  // other byte change is third-party drift and blocks.
  const accepted = new Set([identity.original_target_sha256, ...acceptedShas].filter(Boolean));
  if (accepted.size && !accepted.has(currentSha)) {
    return { ok: false, code: "TARGET_REMOTE_DRIFT", error: `target article ${identity.target_blog_slug} changed since authorization` };
  }
  const current = normalizeSourceUrlSet(currentSourceUrls ?? []);
  const authorized = normalizeSourceUrlSet(identity.primary_source_urls ?? []);
  if (currentSourceUrls !== null && currentSourceUrls !== undefined && JSON.stringify(current) !== JSON.stringify(authorized)) {
    return { ok: false, code: "TARGET_SOURCE_MISMATCH", error: "current primary source set does not match the authorized update target" };
  }
  return { ok: true, path: rel, sha256: currentSha };
}

/**
 * True when the update identity still matches the live article and the source set.
 * `acceptedShas` lets a resumed update accept its own prepared/committed bytes.
 */
export function updateIdentityProblem(root, identity, currentSourceUrls = null, acceptedShas = []) {
  if (!identity) return null;
  const check = verifyUpdateTarget(root, identity, currentSourceUrls ?? identity.primary_source_urls ?? [], acceptedShas);
  if (!check.ok) return check;
  return null;
}

/**
 * The single same-source Gate used by research/Step 2/understanding. Given the memory
 * (materials-derived source set + matches) and an optional update identity, fail when
 * any conflict remains. Legacy callers with no identity keep the original behavior.
 */
export function sameSourceGateProblem(memory, updateIdentity = null) {
  const matches = Array.isArray(memory?.same_source_matches) ? memory.same_source_matches : [];
  if (!updateIdentity) return matches.length ? { code: "SAME_SOURCE_CONFLICT", matches } : null;
  const classification = classifySourceMatches(matches, updateIdentity);
  if (classification.conflicts.length) {
    return { code: "SAME_SOURCE_CONFLICT", matches: classification.conflicts, authorized_target: classification.authorized_target, original_matches: classification.original_matches };
  }
  return null;
}

/** Build the persistent update identity from a `--update-existing` request. */
export function buildUpdateIdentity({ slug: blogSlug, manifest = {}, sha256, url, originalDate, revisedUpdated, sources, channels = [] }) {
  return {
    target_blog_slug: blogSlug,
    target_path: manifest.path,
    target_url: url,
    original_date: originalDate ?? null,
    primary_source_urls: normalizeSourceUrlSet(sources ?? []),
    original_target_sha256: sha256 ?? null,
    revised_updated: revisedUpdated ?? null,
    authorized_channels: [...new Set(channels)].sort(),
  };
}

/**
 * When a workspace already has prepared artifacts (draft.md / article.md) at the moment
 * `--update-existing` first authorizes the target, those artifacts must already match the
 * target identity: original date and the same primary source set. This prevents a post-hoc
 * authorization from shipping a wrong date or a replaced source.
 */
export function existingArtifactMismatch(postDir, identity, parseFrontmatter, parsePrimarySourceUrlsFrontmatter, normalizeSourceUrlSetFn) {
  if (!identity) return null;
  const authorized = normalizeSourceUrlSetFn(identity.primary_source_urls ?? []);
  for (const name of ["draft.md", "article.md"]) {
    const p = resolve(postDir, name);
    if (!existsSync(p)) continue;
    const fm = parseFrontmatter(readFileSync(p, "utf8"));
    if (!fm) continue;
    if (identity.original_date && fm.date !== identity.original_date) {
      return { code: "UPDATE_ARTIFACT_DATE_MISMATCH", error: `${name} date (${fm.date ?? "missing"}) differs from the authorized update target's original date (${identity.original_date}); fix the artifact before revising` };
    }
    // A frozen prepared artifact must declare a verifiable primary source; a missing field
    // would otherwise drop the target article's original source.
    if (!Object.prototype.hasOwnProperty.call(fm, "primarySourceUrls")) {
      return { code: "UPDATE_ARTIFACT_SOURCE_MISSING", error: `${name} has no primarySourceUrls; an authorized update requires the target's declared primary sources` };
    }
    let urls = [];
    try { urls = parsePrimarySourceUrlsFrontmatter(fm.primarySourceUrls); } catch { return { code: "UPDATE_ARTIFACT_SOURCE_INVALID", error: `${name} has invalid primarySourceUrls` }; }
    if (JSON.stringify(normalizeSourceUrlSetFn(urls)) !== JSON.stringify(authorized)) {
      return { code: "UPDATE_ARTIFACT_SOURCE_MISMATCH", error: `${name} primarySourceUrls differ from the authorized update target's primary sources` };
    }
    // Target identity: the artifact must address this exact authorized article (slug and
    // canonical URL); a custom targetPath cannot redirect the deployment URL elsewhere.
    if (identity.target_blog_slug && fm.blogSlug !== undefined && fm.blogSlug !== identity.target_blog_slug) {
      return { code: "UPDATE_ARTIFACT_SLUG_MISMATCH", error: `${name} blogSlug (${fm.blogSlug}) differs from the authorized update target slug (${identity.target_blog_slug})` };
    }
    if (identity.target_url && typeof fm.sourceUrl === "string" && fm.sourceUrl.replace(/\/+$/, "") !== identity.target_url.replace(/\/+$/, "")) {
      return { code: "UPDATE_ARTIFACT_URL_MISMATCH", error: `${name} sourceUrl (${fm.sourceUrl}) differs from the authorized update target URL (${identity.target_url})` };
    }
  }
  return null;
}
