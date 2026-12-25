#!/usr/bin/env bun
/**
 * validate-claims.mjs — draft.md 可证伪 claim 与 brief 事实账本的覆盖 Gate
 *
 * 本 Gate 证明**覆盖**，不证明**真假**：账本里伪造的来源片段同样会通过，
 * claim 与一手来源的对账始终是 Main 的责任。这里只保证一件事——draft 里每个
 * 可证伪主张在账本里都有对应行，于是「没有来源」会表现为**可见的缺席**，
 * 而不是一句读起来很顺的陈述。
 *
 * 只读：不写任何文件，不改 .pipeline-state.json。因此它可以在 Step 3 反复重跑，
 * 不会把 last_complete_step 推回去。
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { postDir } from "./path-resolver.mjs";
import { checkClaimCoverage, checkSpeakerContract, extractLedgerRows, multiSpeakerSourceTypes } from "./claim-ledger-lib.mjs";

const args = process.argv.slice(2);
const slug = args.find((arg) => !arg.startsWith("--"));
const json = args.includes("--json");
const all = args.includes("--all");
const suggest = args.includes("--suggest");
const unknownFlags = args.filter((arg) => arg.startsWith("--") && !["--json", "--all", "--suggest"].includes(arg));
if (unknownFlags.length) {
  process.stderr.write(`validate-claims: unknown flag ${unknownFlags[0]}\n`);
  process.exit(1);
}

if (!slug) {
  process.stderr.write("usage: validate-claims.mjs <date-slug> [--json] [--all] [--suggest]\n");
  process.exit(1);
}

const dir = postDir(slug);
const draftPath = resolve(dir, "draft.md");
const briefPath = resolve(dir, "understanding-brief.md");

function fail(message, extra = {}) {
  if (json) process.stdout.write(JSON.stringify({ slug, ok: false, errors: [message], ...extra }) + "\n");
  else {
    process.stderr.write(`validate-claims: FAIL - ${message}\n`);
    // Human-readable grouped diagnostics so --suggest is useful without --json.
    for (const group of extra.groups ?? []) {
      process.stderr.write(`  [${group.value}] (${group.cls})\n`);
      for (const issue of group.issues ?? []) {
        process.stderr.write(`    line ${issue.line}:${issue.column} "${issue.sentence}"\n`);
      }
      for (const cand of group.candidates ?? []) {
        process.stderr.write(`    candidate${cand.id ? " [" + cand.id + "]" : ""}: ${cand.claim} — ${cand.reason}${cand.ambiguous ? " (ambiguous: re-check)" : ""}\n`);
      }
      if (!(group.candidates ?? []).length) process.stderr.write("    no candidate: re-check the primary source\n");
    }
  }
  process.exit(2);
}

if (!existsSync(draftPath)) fail(`draft.md missing: ${draftPath}`);
if (!existsSync(briefPath)) fail(`understanding-brief.md missing: ${briefPath}`);

const result = {slug,...checkClaimCoverage(readFileSync(draftPath,"utf8"),readFileSync(briefPath,"utf8"),{all,suggest})};
if (!result.ok) {
  const {slug:_,ok,errors,...extra}=result;
  fail(errors[0],extra);
}
const materialsPath = resolve(dir, "materials.md");
const warnings = [];
if (existsSync(materialsPath)) {
  const speakerCheck = checkSpeakerContract(
    extractLedgerRows(readFileSync(briefPath, "utf8")).rows,
    multiSpeakerSourceTypes(readFileSync(materialsPath, "utf8")),
  );
  if (speakerCheck.missing.length) {
    warnings.push(`speaker attribution: ${speakerCheck.missing.length} multi-source quote row(s) name a speaker without speaker: field — re-verify against the primary source`);
  }
}
if (warnings.length) result.warnings = warnings;
if (json) process.stdout.write(JSON.stringify(result) + "\n");
else {
  for (const warning of warnings) process.stderr.write(`validate-claims: WARNING - ${warning}\n`);
  process.stdout.write(`validate-claims: OK (${result.ledger_rows} ledger rows)\n`);
}
