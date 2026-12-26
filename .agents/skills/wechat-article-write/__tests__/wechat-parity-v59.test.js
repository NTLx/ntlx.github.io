#!/usr/bin/env bun
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";
import { validateMarkdownParity, extractSubstantiveMarkdownBlockEntries } from "../scripts/content-parity-lib.mjs";
import { normalizeLinksForWechat } from "../scripts/wechat-link-normalizer.mjs";
import { buildWechatContentBlocks } from "../scripts/wechat-content-blocks.mjs";
import { describeGzhThemeRequirements, checkHtmlAttributePreflight } from "../scripts/gzh-fidelity-lib.mjs";
import { checkMobilePreview } from "../scripts/wechat-mobile-preview.mjs";

describe("W1 quote and table parity semantics", () => {
  test("single-line, multiline, nested, list-inside-quote and hard-break quotes round-trip via blocks and HTML", () => {
    const sources = [
      "> 保留这句原话。",
      "> 第一行内容\n> 第二行内容",
      "> 外层引用\n> > 内层引用",
      "> 引用里的列表：\n> - 第一项内容\n> - 第二项内容",
      "代码里保留字面 `>` 符号，正文也有 a > b。",
    ];
    for (const q of sources) {
      const md = `---\ntitle: 引用往返\n---\n\n## 章节\n\n${q}\n`;
      const norm = normalizeLinksForWechat(md);
      const { blocks } = buildWechatContentBlocks(norm);
      const entries = extractSubstantiveMarkdownBlockEntries(md);
      // No entry.text starts with a syntax-only '>'.
      for (const e of entries) expect(e.text.startsWith(">")).toBe(false);
      // Markdown parity between article.md and normalized wechat-source still holds.
      expect(validateMarkdownParity(md, norm).ok, q).toBe(true);
      // Legal HTML rendering every visible entry passes.
      const htmlParts = ["<section>", "<h2>章节</h2>"];
      for (const e of entries) htmlParts.push(`<p>${e.display_text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</p>`);
      htmlParts.push("</section>");
      const result = validateWechatStructuralParity(md, htmlParts.join("\n"));
      expect(result.ok, q + " -> " + result.errors.join("; ")).toBe(true);
      expect(blocks.length).toBeGreaterThan(0);
    }
    // Natural blockquote containing inline code with '>' preserves the literal code symbol.
    expect(validateWechatStructuralParity("> 返回 a > b 的判断。", "<blockquote>返回 a &gt; b 的判断。</blockquote>").ok).toBe(true);
  });

  test("table row/column correspondence is verified; swapped values across rows fail in both table and card layouts", () => {
    const md = "| 产品 | 增长率 |\n|---|---|\n| 甲 | 29% |\n| 乙 | 15% |";
    const goodTable = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>29%</td></tr><tr><td>乙</td><td>15%</td></tr></table>";
    const swapped = "<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>15%</td></tr><tr><td>乙</td><td>29%</td></tr></table>";
    expect(validateWechatStructuralParity(md, goodTable).ok).toBe(true);
    expect(validateWechatStructuralParity(md, swapped).ok).toBe(false);

    // Card layout with row-local correspondence passes.
    const cards = "<section><div>甲 增长率 29%</div><div>乙 增长率 15%</div></section>";
    expect(validateWechatStructuralParity(md, cards).ok).toBe(true);
    const mixedCards = "<section><div>甲 增长率 15% 乙 29%</div><div>乙 增长率 29%</div></section>";
    expect(validateWechatStructuralParity(md, mixedCards).ok).toBe(false);

    // Inline code in cells is preserved verbatim.
    const codeTableMd = "| 参数 | 值 |\n|---|---|\n| `--limit` | `<max>` |";
    const codeTableHtml = "<table><tr><th>参数</th><th>值</th></tr><tr><td>--limit</td><td>&lt;max&gt;</td></tr></table>";
    expect(validateWechatStructuralParity(codeTableMd, codeTableHtml).ok).toBe(true);
  });

  test("content blocks expose shared substantive_section_index aligned with parity", () => {
    const md = "导语。\n\n## 一\n\n正文一。\n\n### 子节\n\n子节正文。\n\n## 二\n\n正文二。\n\n## 参考资料\n\n- 来源 https://a.com\n";
    const { blocks } = buildWechatContentBlocks(md);
    const pLead = blocks.find(b => b.type === "paragraph" && b.text.includes("导语")) ;
    const p1 = blocks.find(b => b.text.includes("正文一"));
    const pSub = blocks.find(b => b.text.includes("子节正文"));
    const p2 = blocks.find(b => b.text.includes("正文二"));
    expect(pLead.substantive_section_index).toBe(0);
    expect(p1.substantive_section_index).toBe(1);
    expect(pSub.substantive_section_index).toBe(1);
    expect(p2.substantive_section_index).toBe(2);
  });
});

describe("W2 up-front theme requirements, preflight and mobile preview", () => {
  const source = `---
title: 主题前置测试
---

开头段落足够长用来测试下划线最小标记要求。

## 第一章

第一章正文内容足够长，用于检查下划线与编号约束。

## 第二章

第二章正文内容足够长，用于检查尾部签名和 CTA 约束。

## 第三章

第三章正文内容足够长，用于触发导读区规则。
`;

  test("red-white vs graphite-minimal derive different theme-specific requirements", () => {
    const red = describeGzhThemeRequirements("red-white", source);
    const graphite = describeGzhThemeRequirements("graphite-minimal", source);
    expect(red.theme_name).not.toBe(graphite.theme_name);
    expect(red.end_marker_required).toBe(true);
    expect(red.guide_toc_required).toBe(true);
    expect(red.signature_required).toContain("我是 ");
    expect(red.min_underline_marks).toBeGreaterThanOrEqual(1);
    // Red-white underline tokens must NOT be applied to graphite (different hex).
    expect(red.underline_css_tokens).not.toBe(graphite.underline_css_tokens);
    expect(red.underline_css_tokens.toLowerCase()).toContain("#fecaca");
    expect(graphite.underline_css_tokens.toLowerCase()).toContain("#52525b");
  });

  test("attribute preflight distinguishes ASCII attribute quotes from curly quotes in body text", () => {
    expect(checkHtmlAttributePreflight('<p style="color:red">他说 “你好”，这不是属性。</p>').ok).toBe(true);
    expect(checkHtmlAttributePreflight('<p style=“color:red”>坏属性</p>').ok).toBe(false);
  });

  test("mobile preview measures real 375/390 CSS px viewport and catches oversize images, not outer window width", async () => {
    const dir = mkdtempSync(join(tmpdir(), "w2-mobile-"));
    try {
      const good = join(dir, "good.html");
      writeFileSync(good, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}img{max-width:100%;height:auto;display:block}</style><div id="js_content" style="padding:16px;box-sizing:border-box"><p>正文内容</p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" width="320"></div>`);
      const rGood = await checkMobilePreview(good, { outDir: join(dir, "shots") });
      if (rGood.mode !== "structural-only") {
        expect(rGood.mode).toBe("browser-emulated");
        expect(rGood.ok).toBe(true);
        for (const m of rGood.measurements) {
          expect([375, 390]).toContain(m.viewport_css_px);
          expect(m.content_root_width_css_px).toBeLessThanOrEqual(m.viewport_css_px);
          expect(m.page_horizontal_overflow).toBe(false);
          expect(existsSync(m.screenshot)).toBe(true);
        }

        const wide = join(dir, "wide.html");
        writeFileSync(wide, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="js_content"><p>正文</p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=" style="width:900px;height:200px;max-width:none"></div>`);
        const rWide = await checkMobilePreview(wide);
        expect(rWide.ok).toBe(false);
        expect(rWide.issues.some(i => i.includes("overflow"))).toBe(true);
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 30000);
});

test("mobile preview uses pipe CDP, strips scripts, and serves from isolated temp dir (no private post access)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "w2-sec-"));
  try {
    writeFileSync(join(dir, ".pipeline-state.json"), '{"secret":true}');
    writeFileSync(join(dir, "article-wechat-source.md"), "PRIVATE_SOURCE_TEXT");
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><p id="p">排版正文</p><script>document.getElementById('p').textContent='SCRIPT_EXECUTED';fetch('/.pipeline-state.json').then(r=>r.text()).then(t=>{document.title=t});</script></body></html>`;
    const f = join(dir, "preview.html");
    writeFileSync(f, html);
    const r = await checkMobilePreview(f, { widths: [390] });
    if (r.mode !== "structural-only") {
      expect(r.error ?? "ok").toBe("ok"); expect(r.mode).toBe("browser-emulated");
      // Original file must remain byte-identical (script still in source, only temp copy was sanitized).
      expect(readFileSync(f, "utf8")).toContain("<script>");
      expect(r.note).toContain("--remote-debugging-pipe");
      // Page text stayed unmodified, proving script execution was disabled and private file never fetched.
      expect(r.measurements[0].viewport_css_px).toBe(390);
      expect(r.measurements[0].sample_text).toBe("排版正文");
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}, 30000);

test("mobile preview blocks meta-refresh navigation and non-local subresource requests", async () => {
  const dir = mkdtempSync(join(tmpdir(), "w2-meta-"));
  try {
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=http://169.254.169.254/latest/meta-data/"></head><body><p id="p">本地排版正文保留</p><img src="http://169.254.169.254/probe.png" width="50" height="50"></body></html>`;
    const f = join(dir, "preview.html");
    writeFileSync(f, html);
    const r = await checkMobilePreview(f, { widths: [390] });
    if (r.mode !== "structural-only") {
      expect(r.error ?? "ok").toBe("ok");
      expect(r.mode).toBe("browser-emulated");
      // Page was NOT navigated away by meta refresh, and off-origin image request was blocked.
      expect(r.measurements[0].sample_text).toBe("本地排版正文保留");
      expect(r.measurements[0].unloaded_images.length).toBe(1);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}, 30000);
