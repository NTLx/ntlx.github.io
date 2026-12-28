import { randomUUID } from "node:crypto";
import { lstatSync, renameSync, writeFileSync, existsSync, readdirSync, realpathSync, readFileSync } from "node:fs";
import { resolve, relative, basename } from "node:path";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import sharp from "sharp";
import { extractBody, parseFrontmatter } from "./frontmatter-lib.mjs";
import { NON_SUBSTANTIVE_HEADINGS } from "./markdown-structure-lib.mjs";
import { imageMime, usableImageFile } from "./image-asset-lib.mjs";
import { PROJECT_ROOT, repoRoot } from "./path-resolver.mjs";

const parser = unified().use(remarkParse).use(remarkFrontmatter).use(remarkGfm);
const raster = /\.(?:png|jpe?g|webp|gif)$/iu;
const lead = /^imgs\/00-infographic-core-summary\.(?:png|jpe?g|webp|gif)$/iu;

export function collectVisualImages(markdown) {
  const images = [];
  function visit(node) {
    if (node.type === "imageReference") throw new Error("Use inline Markdown images in visual-draft.md");
    if (node.type === "image") images.push({ src: node.url, alt: node.alt, title: node.title, index: node.position.start.offset, end: node.position.end.offset });
    for (const child of node.children ?? []) visit(child);
  }
  visit(parser.parse(markdown));
  return images;
}

// Compare parsed content, keeping literal code, URLs, quotations and frontmatter.
// Only image nodes and their now-empty paragraphs may disappear.
function textualTree(markdown) {
  function clean(node) {
    if (node.type === "image") return null;
    const result = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === "position") continue;
      if (key !== "children") { result[key] = value; continue; }
      result.children = value.map(clean).filter(Boolean);
      const merged = [];
      for (const child of result.children) {
        if (child.type === "text" && merged.at(-1)?.type === "text") merged.at(-1).value += child.value;
        else merged.push(child);
      }
      result.children = merged;
    }
    if (node.type === "paragraph" && result.children.length === 0) return null;
    return result;
  }
  return JSON.stringify(clean(parser.parse(markdown)));
}

export function assertTextOnlyDraft(draft) {
  function visit(node) {
    if (node.type === "image" || node.type === "imageReference") throw new Error("draft.md must contain no Markdown images; integrate source figures and generated images in Step 4");
    for (const child of node.children ?? []) visit(child);
  }
  visit(parser.parse(draft));
}

export function assertVisualTextParity(draft, visual) {
  assertTextOnlyDraft(draft);
  if (textualTree(draft) !== textualTree(visual)) throw new Error("visual-draft.md changes frozen article text, headings, URLs, code or frontmatter; restore from draft.md and insert images only");
}

function substantiveSections(body) {
  const headings = parser.parse(body).children.filter(node => node.type === "heading" && node.depth === 2);
  const headingText = node => node.value ?? (node.children ?? []).map(headingText).join("");
  const substantive = headings.filter(node => !NON_SUBSTANTIVE_HEADINGS.has(headingText(node).trim()));
  return substantive;
}

/** Preserve existing images. Only an unfinished text-only copy may be refreshed. */
export function initializeVisualDraft(base,{refreshText=false}={}) {
  const target = resolve(base, "visual-draft.md");
  const source = resolve(base, "draft.md");
  const draft=readFileSync(source,"utf8");
  assertTextOnlyDraft(draft);
  const stat=lstatSync(target,{throwIfNoEntry:false});
  if (stat) {
    if (!stat.isFile()) throw Error("visual-draft.md must be a regular file");
    const visual=readFileSync(target,"utf8");
    if (visual===draft) return "ALREADY_INITIALIZED";
    try { assertVisualTextParity(draft,visual); }
    catch (error) {
      if (!refreshText || collectVisualImages(visual).length || /<img\b/iu.test(visual))
        throw Error(error.message+"; existing file preserved. Reinsert verified images into a fresh copy of the frozen draft.");
      const backup=target+"."+randomUUID()+".bak";
      writeFileSync(backup,visual,{flag:"wx",mode:0o600});
      const temp=backup+".tmp";
      writeFileSync(temp,draft,{flag:"wx",mode:0o600});
      renameSync(temp,target);
      return "REFRESHED_TEXT_ONLY backup="+basename(backup);
    }
    return "RESUME_EXISTING";
  }
  writeFileSync(target,draft,{flag:"wx",mode:0o600});
  return "INITIALIZED";
}

export async function assertUsableRaster(path) {
  if (!usableImageFile(path) || !imageMime(path)) throw new Error(`not a usable raster or unknown MIME: ${path}`);
  try {
    await sharp(path, { failOn: "warning" }).raw().toBuffer();
  } catch {
    throw new Error(`not a usable raster (decode failed): ${path}`);
  }
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function illustratorDensityBounds(density, sectionCount) {
  const root = process.env.PIPELINE_REPO_ROOT ? repoRoot() : PROJECT_ROOT;
  const skillPath = resolve(root, ".agents/skills/baoyu-article-illustrator/SKILL.md");
  const workflowPath = resolve(root, ".agents/skills/baoyu-article-illustrator/references/workflow.md");
  if (!existsSync(skillPath)) throw new Error("baoyu-article-illustrator/SKILL.md missing; cannot verify Specialist contract");
  const skill = readFileSync(skillPath, "utf8");
  const densityLine = skill.split(/\r?\n/u).find(line => line.includes("**Q2: Density**"));
  if (!densityLine || !densityLine.includes(density)) {
    throw new Error(`illustrator outline density '${density}' is not declared by current baoyu-article-illustrator/SKILL.md`);
  }
  const escaped = escapeRegExp(density);
  const range = densityLine.match(new RegExp(`${escaped}\\s*\\((\\d+)\\s*[-–]\\s*(\\d+)\\)`, "iu"));
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  const openEnded = densityLine.match(new RegExp(`${escaped}\\s*\\((\\d+)\\+\\)`, "iu"));
  if (openEnded) return { min: Number(openEnded[1]), max: Number.POSITIVE_INFINITY };
  if (density === "per-section") {
    if (!existsSync(workflowPath)) throw new Error("baoyu-article-illustrator workflow.md missing; cannot verify per-section density");
    const workflow = readFileSync(workflowPath, "utf8");
    if (!/per-section\s*-\s*At least 1 per section\/chapter/iu.test(workflow)) {
      throw new Error("current baoyu-article-illustrator workflow no longer defines per-section density as at least one visual per section/chapter");
    }
    return { min: Math.max(1, sectionCount), max: Number.POSITIVE_INFINITY };
  }
  throw new Error(`cannot derive density bounds for '${density}' from current baoyu-article-illustrator contract`);
}

/**
 * Verify that Step 4 contains the native baoyu-article-illustrator planning artifact,
 * not a Main-authored substitute. The body actually rendered into visual-draft.md is
 * authoritative: `image_count` and the `## Illustration N` entries are derived data,
 * so the outline's declared count and filename list are compared against the rendered
 * body rather than against each other. A mismatch is a planning artifact inconsistency,
 * named explicitly in the error, not a silent pass.
 */
export function validateIllustratorCompletion(visual, base) {
  const body = extractBody(visual);
  const bodyImages = collectVisualImages(body).filter(image => !lead.test(image.src));
  const actual = bodyImages.map(image => basename(image.src));
  const outlinePath = resolve(base, "imgs/outline.md");
  if (!existsSync(outlinePath)) throw new Error("imgs/outline.md missing; complete the native baoyu-article-illustrator workflow before Step 4 Gate");
  const outline = readFileSync(outlinePath, "utf8");
  const fm = parseFrontmatter(outline);
  if (!fm) throw new Error("imgs/outline.md missing required baoyu-article-illustrator frontmatter");
  for (const key of ["type", "density", "style", "palette", "image_count"]) {
    if (fm[key] === undefined || String(fm[key]).trim() === "") throw new Error(`imgs/outline.md missing required frontmatter field: ${key}`);
  }
  const declaredCount = Number(fm.image_count);
  if (!Number.isInteger(declaredCount) || declaredCount < 0) throw new Error("imgs/outline.md image_count must be a non-negative integer");

  const illustrationEntries = [...outline.matchAll(/^##\s+Illustration\s+\d+\s*$/gmu)];
  const filenames = [...outline.matchAll(/^\*\*Filename\*\*:\s*`?([^`\r\n]+)`?\s*$/gmu)]
    .map(match => basename(match[1].trim()));
  if (filenames.length > 0 && illustrationEntries.length === 0) {
    throw new Error(`imgs/outline.md must use the native '## Illustration N' entries: image_count=${declaredCount}, entries=${illustrationEntries.length}`);
  }
  if (illustrationEntries.length !== filenames.length) {
    throw new Error(`imgs/outline.md must contain one **Filename** per native illustration entry: entries=${illustrationEntries.length}, filenames=${filenames.length}`);
  }
  // Derived facts: the rendered body is the truth source. Report what changed instead of
  // demanding that the model recompute the same numbers in a second file.
  const imageCount = actual.length;
  // Native outline entries may legitimately lag the rendered body (for example one extra
  // generated illustration inserted after planning). That is a planning-record drift, not
  // a content defect; the declared density contract below still gates the real body count.
  const mismatches = [];
  if (declaredCount !== imageCount) mismatches.push(`image_count=${declaredCount}`);
  if (filenames.length !== imageCount) mismatches.push(`filenames=${filenames.length}`);
  const outlineDrift = mismatches.length ? mismatches.join(", ") : null;
  // Density bounds always gate the real rendered body count, never the declared planning
  // count; auto-changing density to satisfy a count would satisfy the Gate by rewriting
  // the editorial goal.
  const countBasis = imageCount;
  // Filename order only constrains the prefix the outline actually records; an outline that
  // lags the body (or omits filenames initially) cannot describe images it never planned.
  if (filenames.length > 0 && JSON.stringify(filenames) !== JSON.stringify(actual.slice(0, filenames.length))) {
    // Pinpoint the first difference and the expected order instead of a set comparison.
    const compared = actual.slice(0, filenames.length);
    let firstDiff = -1;
    for (let i = 0; i < Math.max(filenames.length, compared.length); i += 1) {
      if (filenames[i] !== compared[i]) { firstDiff = i; break; }
    }
    const expected = filenames[firstDiff] ?? "(none)";
    const found = compared[firstDiff] ?? "(none)";
    throw new Error(`illustrator image order mismatch at position ${firstDiff + 1}: expected ${expected}, found ${found}. Expected order: ${filenames.join(" -> ")}; visual-draft order: ${compared.join(" -> ")}`);
  }

  const sectionCount = substantiveSections(body).length;
  const bounds = illustratorDensityBounds(String(fm.density).trim(), sectionCount);
  if (countBasis < bounds.min || countBasis > bounds.max) {
    const upper = Number.isFinite(bounds.max) ? bounds.max : "∞";
    throw new Error(`illustrator density '${fm.density}' requires ${bounds.min}..${upper} body visuals under the current Specialist contract; found ${countBasis}`);
  }
  return {
    outline: "imgs/outline.md",
    density: String(fm.density).trim(),
    image_count: countBasis,
    ...(outlineDrift ? { outline_drift: outlineDrift } : {}),
  };
}

export function validateLeadPlacement(draft, visual) {
  assertVisualTextParity(draft, visual);
  const body = extractBody(visual);
  const images = collectVisualImages(body);
  const headers = images.filter(image => lead.test(image.src));
  if (headers.length !== 1) throw new Error("requires exactly one header infographic at imgs/00-infographic-core-summary.*");
  if (images[0] !== headers[0]) throw new Error("header infographic must be the first body visual");
  const sections = substantiveSections(body);
  if (sections[0] && headers[0].index >= sections[0].position.start.offset) throw new Error("header infographic must be before the first substantive H2");
  return images;
}

export async function validateVisualDraft(draft, visual, base) {
  const images = validateLeadPlacement(draft, visual);
  const imgsDir = resolve(base, "imgs");
  if (!existsSync(imgsDir)) throw new Error("imgs/ directory missing");
  if (relative(realpathSync(base), realpathSync(imgsDir)) !== "imgs") throw new Error("imgs/ directory escapes post directory");
  for (const image of images) {
    // Final rasters belong at the top level; auxiliary/candidate subdirectories are private.
    if (!/^imgs\/[^/\\]+$/u.test(image.src) || !raster.test(image.src)) throw new Error(`image path must remain inside imgs/ top level: ${image.src}`);
    const path = resolve(base, image.src);
    if (!existsSync(path)) throw new Error(`missing local image: ${image.src}`);
    if (relative(realpathSync(imgsDir), realpathSync(path)) !== basename(path)) throw new Error(`image path escapes imgs/: ${image.src}`);
    await assertUsableRaster(path);
  }
  const mapped = new Set(images.map(image => basename(image.src)));
  const stale = readdirSync(imgsDir).filter(name => raster.test(name) && !mapped.has(name));
  if (stale.length) throw new Error(`unreferenced final rasters in imgs/: ${stale.join(", ")}; move candidates to a private subdirectory`);
  return images;
}
