#!/usr/bin/env bun
/**
 * validate-claims.mjs — draft 可证伪 claim 与 brief 事实账本的只读覆盖诊断
 *
 * 本 Gate 证明**覆盖**，不证明**真假**。始终只读：不写任何文件，不改 .pipeline-state.json。
 * 支持默认读取 draft.md，或用 `--draft <path>` 指向未落盘的草稿草稿文件；
 * `--suggest` 输出有界首屏分组诊断（行:列、最小完整正文短语、候选事实与冲突原因）。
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
let draftArg = null;
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--draft") draftArg = args[++i] ?? null;
}
const knownFlags = new Set(["--json", "--all", "--suggest"]);
const unknownFlags = args.filter((arg, i) => arg.startsWith("--") && !knownFlags.has(arg) && arg !== "--draft");
if (unknownFlags.length || (args.includes("--draft") && !draftArg)) {
  process.stderr.write(`validate-claims: unknown or incomplete flag ${unknownFlags[0] ?? "--draft"}\n`);
  process.exit(1);
}

if (!slug) {
  process.stderr.write("usage: validate-claims.mjs <date-slug> [--json] [--all] [--suggest] [--draft <path>]\n");
  process.exit(1);
}

const dir = postDir(slug);
const draftPath = draftArg ? resolve(draftArg) : resolve(dir, "draft.md");
const briefPath = resolve(dir, "understanding-brief.md");

function fail(message, extra = {}) {
  if (json) process.stdout.write(JSON.stringify({ slug, ok: false, errors: [message], ...extra }) + "\n");
  else {
    process.stderr.write(`validate-claims: FAIL - ${message}\n`);
    if (extra.ledger_errors?.length) {
      for (const err of extra.ledger_errors.slice(0, 10)) {
        process.stderr.write(`  ledger line ${err.line} [${err.code}] ${err.raw}\n    fix: ${err.fix}\n`);
      }
    }
    const groups = extra.groups ?? [];
    const byReason = groups.reduce((acc, g) => { acc[g.reason_code ?? "other"] = (acc[g.reason_code ?? "other"] ?? 0) + (g.issues?.length ?? 0); return acc; }, {});
    if (Object.keys(byReason).length) process.stderr.write(`  分类计数: ${JSON.stringify(byReason)}；完整分组数: ${extra.group_count ?? groups.length}\n`);
    for (const group of groups.slice(0, 12)) {
      process.stderr.write(`  [${group.value}] (${group.cls}${group.reason_code ? ", " + group.reason_code : ""})\n`);
      for (const issue of group.issues ?? []) {
        process.stderr.write(`    line ${issue.line}:${issue.column} "${issue.sentence}"${issue.phrase ? ` | 局部短语: ${issue.phrase}` : ""}\n`);
      }
      for (const cand of group.candidates ?? []) {
        process.stderr.write(`    candidate${cand.id ? " [" + cand.id + "]" : ""}${cand.line ? " (账本第 " + cand.line + " 行)" : ""}: ${cand.claim} — ${cand.reason}\n`);
      }
      if (!(group.candidates ?? []).length) process.stderr.write("    无匹配候选：请回查一手来源原文；不要编造来源，也不要把缺证据事实标成 rhetoric。\n");
    }
    if (extra.details_file) process.stderr.write(`  完整详情文件: ${extra.details_file}\n`);
  }
  process.exit(2);
}

if (!existsSync(draftPath)) fail(`draft.md missing: ${draftPath}`);
if (!existsSync(briefPath)) fail(`understanding-brief.md missing: ${briefPath}`);

const result = {slug,...checkClaimCoverage(readFileSync(draftPath,"utf8"),readFileSync(briefPath,"utf8"),{all,suggest:true})};
if (!result.ok) {
  const {slug:_,ok,errors,...extra}=result;
  // Keep full positions in a private diagnostic file when large; never truncate away locations silently.
  let detailsFile;
  if (JSON.stringify(extra).length > 12000) {
    detailsFile = resolve(dir, ".claim-diagnostic.json");
    const fs = await import("node:fs");
    fs.writeFileSync(detailsFile, JSON.stringify({ slug, ok: false, errors: [errors[0]], ...extra }, null, 2) + "\n", { mode: 0o600 });
    if (!json) {
      extra.groups = (extra.groups ?? []).slice(0, 12).map(g => ({ ...g, issues: (g.issues ?? []).slice(0, 5) }));
      extra.issues = (extra.issues ?? []).slice(0, 20);
    }
    extra.details_file = detailsFile;
  }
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
