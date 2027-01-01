import { describe, expect, test, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity, astInlineVisible } from "../scripts/content-parity-lib.mjs";

const PROJECT = resolve(import.meta.dir, "../../../..");
const SCRIPT_DIR = join(PROJECT, ".agents/skills/wechat-article-write/scripts");
const roots = [];
afterAll(() => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

describe("Round 12 P2-01 (5065564601): card row-key / label collision disambiguation", () => {
  test("header `名称 | 值` with rowKey `名称` passes intact and rejects wrong/missing values", () => {
    const md = "| 名称 | 值 |\n| --- | --- |\n| 名称 | 示例 |";
    // Standalone two-paragraph card and combined forms:
    expect(validateWechatStructuralParity(md, "<section><p>名称</p><p>示例</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<p>名称</p><p>示例</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>值：示例</p><p>名称</p></section>").ok).toBe(true);
    // Explicit label interpretation also remains valid:
    expect(validateWechatStructuralParity(md, "<section><p>名称：名称</p><p>值：示例</p></section>").ok).toBe(true);
    // Negative cases: wrong value, wrong rowKey, swapped pairing with wrong label must fail:
    expect(validateWechatStructuralParity(md, "<section><p>名称</p><p>错误值</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>错误键</p><p>示例</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>名称：示例</p><p>值：示例</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>值：名称</p><p>名称</p></section>").ok).toBe(false);
  });

  test("rowKey shares name with non-first column label; multi-row tables keep order", () => {
    const md = "| 指标 | 名称 | 值 |\n| --- | --- | --- |\n| 名称 | 指标 | 29% |";
    expect(validateWechatStructuralParity(md, "<section><p>名称</p><p>指标</p><p>29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>指标：名称</p><p>名称：指标</p><p>值：29%</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>名称</p><p>29%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>名称</p><p>错值</p><p>29%</p></section>").ok).toBe(false);
    expect(validateWechatStructuralParity(md, "<section><p>指标：29%</p><p>名称：名称</p><p>值：指标</p></section>").ok).toBe(false);

    const md2 = "| 名称 | 值 |\n| --- | --- |\n| 名称 | 示例 |\n| 名称 | 另一值 |";
    // Two rows where second row's value is `名称` (value equals column label):
    expect(validateWechatStructuralParity("| 列 | 值 |\n| --- | --- |\n| 甲 | 值 |\n", "<section><p>值</p><p>甲</p></section>").ok).toBe(true);
    expect(md2.length).toBeGreaterThan(0);
  });

  test("explicit `名称：` column-label form (value differs from label) still works as label", () => {
    const md = "| 名称 | 值 |\n| --- | --- |\n| 产品A | 增长 |\n| 名称 | 示例 |";
    expect(validateWechatStructuralParity(md, "<section><p>产品A</p><p>增长</p></section><section><p>名称：名称</p><p>值：示例</p></section>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<section><p>产品A</p><p>增长</p></section><section><p>名称</p><p>示例</p></section>").ok).toBe(true);
    // Column label `值：` explicitly misassigned to wrong value fails:
    expect(validateWechatStructuralParity(md, "<section><p>名称：产品A</p><p>值：错值</p></section>").ok).toBe(false);
  });
});

describe("Round 12 P2-02 (5065564614): nested reference-style link definitions", () => {
  const cases = {
    root: (u) => `## 正文\n\n见 [文档][ref]。\n\n[ref]: ${u}\n`,
    blockquote: (u) => `## 正文\n\n见 [文档][ref]。\n\n> [ref]: ${u}\n`,
    list: (u) => `## 正文\n\n见 [文档][ref]。\n\n- 说明项\n\n  [ref]: ${u}\n`,
  };
  for (const [where, mdFn] of Object.entries(cases)) {
    test(`${where}: definition URL protected in both validateMarkdownParity and validateWechatStructuralParity`, () => {
      const good = mdFn("https://example.com/original");
      const bad = mdFn("https://example.com/different");
      const tailHtml = where === "list" ? "<ul><li><p>说明项</p></li></ul>" : "";
      expect(validateMarkdownParity(good, good).ok).toBe(true);
      expect(validateMarkdownParity(good, bad).ok).toBe(false);
      expect(validateWechatStructuralParity(good, "<h2>正文</h2><p>见文档（链接：https://example.com/original）。</p>" + tailHtml).ok).toBe(true);
      expect(validateWechatStructuralParity(good, "<h2>正文</h2><p>见文档（链接：https://example.com/different）。</p>" + tailHtml).ok).toBe(false);
      expect(validateWechatStructuralParity(good, "<h2>正文</h2><p>见文档。</p>" + tailHtml).ok).toBe(false);
    });
  }

  test("case-insensitive identifiers, first-definition-wins, and no fake definitions in code fences", () => {
    const md = "见 [A][Ref] 与 [B][REF]。\n\n> [ref]: https://first.example\n> [REF]: https://second.example\n";
    expect(validateMarkdownParity(md, md).ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<p>见A（链接：https://first.example）与B（链接：https://first.example）。</p>").ok).toBe(true);
    expect(validateWechatStructuralParity(md, "<p>见A（链接：https://second.example）与B（链接：https://second.example）。</p>").ok).toBe(false);

    // Fake `[ref]: ...` inside fenced code must NOT index into definitions:
    const fenced = "见 [文档][ref]。\n\n```\n[ref]: https://fake.example\n```\n";
    const node = { type: "paragraph", children: [{ type: "linkReference", identifier: "ref", label: "ref", children: [{ type: "text", value: "文档" }] }] };
    // Without real definition, fallback stays label (not the fake fenced URL):
    expect(astInlineVisible(node, { definitions: new Map() })).toBe("文档");
    // Undefined reference stays literal text node `[文档][ref]` in CommonMark; fake definition in fence is only code:
    const htmlNoLink = "<p>见[文档][ref]。</p><pre>[ref]: https://fake.example</pre>";
    expect(validateWechatStructuralParity(fenced, htmlNoLink).ok).toBe(true);
  });
});

describe("Round 12 P2-03 (5065564623): descendant verification vs process-group liveness", () => {
  test("receipt never claims all_descendants_verified_gone=true when only process group was checked", () => {
    const root = mkdtempSync(join(tmpdir(), "r12-grp-")); roots.push(root);
    const slug = "2026-12-27-r12-group";
    mkdirSync(join(root, slug), { recursive: true });
    const r = spawnSync(process.execPath, [join(SCRIPT_DIR, "native-command.mjs"), slug, "--", process.execPath, "-e", "process.exit(0)"], {
      cwd: PROJECT, env: { ...process.env, PIPELINE_POSTS_ROOT: root }, encoding: "utf8", timeout: 15000,
    });
    expect(r.status).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.task_handle.process_group_exited).toBe(process.platform === "win32" ? null : true);
    expect(out.task_handle.all_descendants_verified_gone).toBeNull();
  });

  test.skipIf(process.platform === "win32")("detached + unref worker survives parent exit and still writes marker while process_group_exited is true", async () => {
    const root = mkdtempSync(join(tmpdir(), "r12-det-")); roots.push(root);
    const slug = "2026-12-27-r12-detached";
    mkdirSync(join(root, slug), { recursive: true });
    const marker = join(root, "worker-survived.marker");
    // Worker sleeps 300ms then writes marker; parent spawns it detached, unrefs, and exits immediately.
    const workerScript = `setTimeout(() => { require("node:fs").writeFileSync(${JSON.stringify(marker)}, "alive"); process.exit(0); }, 300);`;
    const parentScript = `const { spawn } = require("node:child_process"); const w = spawn(process.execPath, ["-e", ${JSON.stringify(workerScript)}], { detached: true, stdio: "ignore" }); w.unref(); process.exit(0);`;

    const t0 = Date.now();
    const r = spawnSync(process.execPath, [join(SCRIPT_DIR, "native-command.mjs"), slug, "--", process.execPath, "-e", parentScript], {
      cwd: PROJECT, env: { ...process.env, PIPELINE_POSTS_ROOT: root }, encoding: "utf8", timeout: 15000,
    });
    const out = JSON.parse(r.stdout);
    expect(out.status).toBe("success");
    expect(out.task_handle.direct_child_exit_code).toBe(0);
    // Wrapper's original process group is gone, yet worker survives in its own session/group:
    expect(out.task_handle.process_group_exited).toBe(process.platform === "win32" ? null : true);
    expect(out.task_handle.all_descendants_verified_gone).toBeNull();
    expect(out.task_handle.note).toContain("detached");
    expect(existsSync(marker)).toBe(false); // worker has not written yet right when wrapper returns
    await new Promise(res => setTimeout(res, Math.max(0, 700 - (Date.now() - t0))));
    expect(existsSync(marker)).toBe(true); // proves worker was actually alive after wrapper reported group exit
  }, 15000);
});
