#!/usr/bin/env bun
/**
 * validate-understanding.mjs — understanding-brief.md 的确定性 Gate
 *
 * 检查 brief 的结构完整性与统一账本结构，不判断 Agent 采用了哪一个 Skill。
 * 普通模式（默认）由 controller 在 research.validate-understanding 调用，会回写 Step 1 进度；
 * `--check-only` 为纯只读检查（供写作/冻结阶段共享诊断，绝不改变 last_complete_step）。
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadState, markStepDone, markStepFailed } from "./state-lib.mjs";
import { postDir } from "./path-resolver.mjs";
import { contentSections, checkSpeakerContract, extractLedgerRows, multiSpeakerSourceTypes, validateLedgerStructure } from "./claim-ledger-lib.mjs";
import { spawnSync } from "node:child_process";
import { sha256File } from "./artifact-integrity-lib.mjs";
import { extractPrimarySourceUrlsFromMaterials, sameNormalizedSourceSet } from "./source-provenance-lib.mjs";
import { classifySourceMatches } from "./same-source-lib.mjs";

const args = process.argv.slice(2);
const slug = args.find((arg) => !arg.startsWith("--"));
const json = args.includes("--json");
const checkOnly = args.includes("--check-only");

if (!slug) {
  process.stderr.write("usage: validate-understanding.mjs <date-slug> [--json] [--check-only]\n");
  process.exit(1);
}

const briefPath = resolve(postDir(slug), "understanding-brief.md");
const strategy = loadState(slug)?.strategy;
const areas = [
  { name: "证据", headings: /原始材料|证据|材料来源|sources|evidence/i },
  { name: "中心判断", headings: /中心|核心判断|central|thesis/i },
  { name: "边界", headings: /边界|适用范围|局限|boundar|limitation|scope/i },
  { name: "写作应用", headings: /可写成正文|写作契约|写作应用|writing|application/i },
];
if (strategy === "tutorial") {
  areas[1].headings = /中心|核心判断|工程目标|教程目标|目标与预期|central|thesis|objective/i;
  areas[3].headings = /可写成正文|写作契约|写作应用|工程步骤|操作步骤|验证流程|writing|application|procedure/i;
}

function fail(message, extra = {}) {
  if (!checkOnly) markStepFailed(slug, 1, message);
  if (json) process.stdout.write(JSON.stringify({ slug, ok: false, errors: [message], ...extra }) + "\n");
  else {
    process.stderr.write(`validate-understanding: FAIL - ${message}\n`);
    for (const err of extra.ledger_errors ?? []) {
      process.stderr.write(`  line ${err.line} [${err.code}] ${err.raw}\n    fix: ${err.fix}\n`);
    }
  }
  process.exit(2);
}

if (!existsSync(briefPath)) fail(`understanding-brief.md missing: ${briefPath}`);
const text = readFileSync(briefPath, "utf8");
if (!text.trim()) fail("understanding-brief.md is empty");
const sections = contentSections(text);
const missing = areas.filter(({ headings }) => !sections.some(
  (section) => headings.test(section.heading) && section.body.trim(),
));

// Unified ledger structure check: same parser used by draft confirmation and atomic freeze.
const ledgerStructure = validateLedgerStructure(text);
const ledgerCheck = extractLedgerRows(text);
if (!ledgerCheck.found && !ledgerStructure.ok) {
  // Keep the canonical ledger-domain hint in missing areas for backwards compatibility.
}
if (missing.length > 0) {
  const list = [...missing.map(({ name }) => name), ...(ledgerStructure.code === "LEDGER_MISSING" ? ["允许援引的事实"] : [])];
  fail(`missing or empty content areas: ${list.join(", ")}`, { ledger_errors: ledgerStructure.ledger_errors });
}
if (!ledgerStructure.ok) {
  fail(ledgerStructure.message, { diagnostic_code: ledgerStructure.code, ledger_errors: ledgerStructure.ledger_errors, line: ledgerStructure.line, owner: "research.understand" });
}
if (ledgerCheck.found && !ledgerCheck.errors.length && ledgerCheck.rows.length === 0 && !ledgerCheck.no_assertion) {
  fail("允许援引的事实 ledger has no valid rows or explicit no-assertion rationale", { diagnostic_code: "LEDGER_NO_ROWS" });
}

if (checkOnly) {
  const speakerCheck = checkSpeakerContract(ledgerCheck.rows, existsSync(resolve(postDir(slug), "materials.md")) ? multiSpeakerSourceTypes(readFileSync(resolve(postDir(slug), "materials.md"), "utf8")) : []);
  const warnings = speakerCheck.missing.length
    ? [`speaker attribution: ${speakerCheck.missing.length} multi-source quote row(s) name a speaker without speaker: field`]
    : [];
  const result = { slug, ok: true, read_only: true, ledger_rows: ledgerStructure.ledger_rows, no_assertion: ledgerStructure.no_assertion, warnings };
  process.stdout.write(JSON.stringify(result) + "\n");
  process.exit(0);
}

const base=postDir(slug), materialsPath=resolve(base,"materials.md"), memoryPath=resolve(base,"blog-memory.json");
const materialsCheck=spawnSync(process.execPath,["run",resolve(import.meta.dir,"step1-collect.mjs"),slug],{encoding:"utf8",shell:false});
if(materialsCheck.status!==0)fail("materials validation failed: "+(materialsCheck.stderr||materialsCheck.stdout||materialsCheck.error?.message||"unknown").trim().slice(-900));
if(!existsSync(memoryPath)||!existsSync(resolve(base,"blog-memory.md")))fail("blog memory missing; rerun select-related-articles");
let memory;
try {memory=JSON.parse(readFileSync(memoryPath,"utf8"));} catch(error){fail("invalid blog-memory.json: "+error.message);}
if(memory.materials_sha256!==sha256File(materialsPath)||!Array.isArray(memory.primary_source_urls)||!sameNormalizedSourceSet(memory.primary_source_urls,extractPrimarySourceUrlsFromMaterials(readFileSync(materialsPath,"utf8"))))fail("blog memory stale; rerun select-related-articles for current materials");
if(!Array.isArray(memory.same_source_matches))fail("source uniqueness unresolved; review blog-memory.md");
const updateIdentity=loadState(slug)?.update_existing??null;
const conflicts=updateIdentity?classifySourceMatches(memory.same_source_matches,updateIdentity).conflicts:memory.same_source_matches;
if(conflicts.length)fail("source uniqueness unresolved; review blog-memory.md");

const speakerCheck = checkSpeakerContract(
  ledgerCheck.rows,
  multiSpeakerSourceTypes(readFileSync(materialsPath, "utf8")),
);
const warnings = speakerCheck.missing.length
  ? [`speaker attribution: ${speakerCheck.missing.length} multi-source quote row(s) name a speaker without speaker: field — re-verify against the primary source; rows: ${speakerCheck.missing.slice(0, 3).map(item => `"${item.claim.slice(0, 40)}"`).join(", ")}`]
  : [];

const result = { slug, ok: true, brief: briefPath, sections: sections.length, ledger_rows: ledgerStructure.ledger_rows, warnings };
markStepDone(slug, 1, {
  understanding_brief: briefPath,
  understanding_sections: sections.length,
});
if (json) process.stdout.write(JSON.stringify(result) + "\n");
else {
  for (const warning of warnings) process.stderr.write(`validate-understanding: WARNING - ${warning}\n`);
  process.stdout.write(`validate-understanding: OK (${briefPath})\n`);
}
