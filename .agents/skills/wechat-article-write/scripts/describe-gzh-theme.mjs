#!/usr/bin/env bun
/** Read-only CLI: describeGzhThemeRequirements for a theme id and a Markdown source file.
 * Usage: bun run scripts/describe-gzh-theme.mjs <theme-id> <source.md>
 */
import { readFileSync } from "node:fs";
import { describeGzhThemeRequirements } from "./gzh-fidelity-lib.mjs";

const [themeId, sourceFile] = process.argv.slice(2);
if (!themeId || !sourceFile) {
  process.stderr.write("usage: describe-gzh-theme.mjs <theme-id> <source.md>\n");
  process.exit(1);
}
try {
  console.log(JSON.stringify(describeGzhThemeRequirements(themeId, readFileSync(sourceFile, "utf8")), null, 2));
} catch (error) {
  process.stderr.write(`describe-gzh-theme: ${error.message}\n`);
  process.exit(2);
}
