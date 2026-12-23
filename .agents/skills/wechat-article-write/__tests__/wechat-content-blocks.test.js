#!/usr/bin/env bun

import { describe, expect, test } from "bun:test";
import { buildWechatContentBlocks } from "../scripts/wechat-content-blocks.mjs";
import { normalizeLinksForWechat } from "../scripts/wechat-link-normalizer.mjs";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";

const SOURCE = [
  "## 参考",
  "",
  "- [某篇文章标题](https://example.com/a?x=1&y=2)",
  "- 普通列表项",
  "",
  "正文里有 [链接](https://example.com/b) 和 `code`。",
  "",
  "```js",
  "const a = 1",
  "```",
  "",
  "| a | b |",
  "|---|---|",
  "| 1 | 2 |",
  "",
  "![img](imgs/x.png)",
  "",
].join("\n");

describe("P1-1 wechat content blocks", () => {
  test("standalone list link keeps title and visible URL in one list item with a hard break", () => {
    const normalized = normalizeLinksForWechat(SOURCE);
    const { blocks } = buildWechatContentBlocks(normalized);
    const list = blocks.find((block) => block.type === "list");
    expect(list.items[0].hard_breaks).toBe(true);
    expect(list.items[0].text).toContain("某篇文章标题");
    expect(list.items[0].text).toContain("https://example.com/a?x=1&y=2");
    // No literal backslash-newline text leaked into the block.
    expect(list.items[0].text).not.toContain("\\");
    // A hard break is a break node, not a literal `\` character.
    expect(list.hard_breaks).toBe(true);
  });

  test("blocks carry stable position, section, type, literal text, urls, code, image and lines", () => {
    const normalized = normalizeLinksForWechat(SOURCE);
    const { blocks } = buildWechatContentBlocks(normalized);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "list", "paragraph", "code", "table", "image"]);
    const strip = (s) => s.replace(/[（）()\s]/gu, "");
    expect(strip(blocks[2].text)).toContain("https://example.com/b");
    expect(blocks[2].urls).toContain("https://example.com/b");
    expect(blocks[3].code).toBe("const a = 1");
    expect(blocks[3].lang).toBe("js");
    expect(blocks[5].image).toEqual({ src: "imgs/x.png", alt: "img" });
    expect(blocks[5].urls).toContain("imgs/x.png");
    // Source lines point back to article-wechat-source.md.
    expect(blocks[3].lines[0]).toBeGreaterThan(0);
    expect(blocks[3].lines[1]).toBeGreaterThanOrEqual(blocks[3].lines[0]);
    // Heading carries its section and doesn't leak into other sections.
    expect(blocks[0].section).toBe("参考");
    expect(blocks[0].type).toBe("heading");
  });

  test("structural parity diagnostics include source line range and nearby actual text", () => {
    const source = "## 机制\n\n正文内容。\n";
    const html = "<section><h2>机制</h2><p>内容缺失。</p></section>";
    const result = validateWechatStructuralParity(source, html);
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/substantive block 1 \(lines \d+-\d+\) missing from HTML/);
    expect(result.errors.join(" ")).toContain("nearest:");
    expect(result.diagnostic.failure_class).toBe("structural-parity/missing");
  });
});
