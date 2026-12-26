#!/usr/bin/env bun
/** Structural parity tests for the gzh-design adapter boundary. */

import { describe, expect, test } from "bun:test";
import { summarizeStructuralErrors, validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";

const source = `---
title: 结构测试
---

![](imgs/00-infographic-core-summary.png)

## A

![](imgs/01-a.png)

## B

![](imgs/02-b.png)
`;

function html(images, headings = ["A", "B"]) {
  const parts = ['<section style="max-width:720px;">'];
  if (images[0]) parts.push(`<p><img src="${images[0]}"></p>`);
  for (const [index, heading] of headings.entries()) {
    parts.push(`<p><span leaf="">${heading}</span></p>`);
    if (images[index + 1]) parts.push(`<p><img src="${images[index + 1]}"></p>`);
  }
  parts.push("</section>");
  return parts.join("\n");
}

describe("validateWechatStructuralParity", () => {
  test("bounds large structural diagnostics without weakening parity", () => {
    const manyMissing = Array.from({ length: 29 }, (_, index) => `substantive block ${index + 1} missing from HTML`);
    const diagnostic = summarizeStructuralErrors(manyMissing);
    expect(diagnostic.counts.missing_blocks).toBe(29);
    expect(diagnostic.samples.length).toBeLessThanOrEqual(3);
    expect(diagnostic.samples.every(sample => sample.length <= 160)).toBe(true);
    expect(diagnostic.message).toContain("missing_blocks: 29");

    const result = validateWechatStructuralParity(
      `---\ntitle: 多块\n---\n\n## A\n\n${Array.from({ length: 29 }, (_, index) => `第${index + 1}段内容。`).join("\n\n")}`,
      "<section><p><span>A</span></p></section>",
    );
    expect(result.ok).toBe(false);
    expect(result.diagnostic.counts.missing_blocks).toBe(29);
    expect(result.diagnostic.samples.length).toBeLessThanOrEqual(3);
    expect(result.errors.length).toBeLessThanOrEqual(8);
  });

  test("accepts equivalent topology with arbitrary presentation wrappers", () => {
    const result = validateWechatStructuralParity(
      source,
      html([
        "imgs/00-infographic-core-summary.png",
        "imgs/01-a.png",
        "imgs/02-b.png",
      ]),
    );
    expect(result.ok).toBe(true);
  });

  test("checks visible Markdown table cells against rendered HTML tables", () => {
    const tableSource = `---
title: 表格测试
---

## A

| 指标 | Luna | Astra |
| --- | ---: | ---: |
| 已验证 bug | 69 个 | 92 个 |
`;
    const tableHtml = '<section><h2>A</h2><table><thead><tr><th>指标</th><th>Luna</th><th>Astra</th></tr></thead>'
      + '<tbody><tr><td>已验证 bug</td><td>69 个</td><td>92 个</td></tr></tbody></table></section>';
    expect(validateWechatStructuralParity(tableSource, tableHtml).ok).toBe(true);

    const missingCell = tableHtml.replace("92 个", "91 个");
    expect(validateWechatStructuralParity(tableSource, missingCell).ok).toBe(false);
  });

  test("ignores multiline HTML metadata comments while preserving fenced code", () => {
    const sourceMarkdown = `---\ntitle: 注释测试\n---\n\n## A\n\n正文内容。\n\n<!-- ORIGINALITY_CHECK\n- 内部判断，不是正文。\n- 另一条内部判断。\n-->\n\n\`\`\`text\n<!-- 代码中的字面注释必须保留 -->\n\`\`\`\n`;
    const rendered = '<section><h2>A</h2><p>正文内容。</p><pre><code>&lt;!-- 代码中的字面注释必须保留 --&gt;</code></pre></section>';
    expect(validateWechatStructuralParity(sourceMarkdown, rendered).ok).toBe(true);
  });

  test("rejects theme placeholder text replacing source-visible content", () => {
    const sourceMarkdown = `---\ntitle: 正文保护\n---\n\n## A\n\n真实正文必须保留。`;
    const themedHtml = '<section><p><span leaf="">A</span></p><p>关键词占位符</p></section>';
    const result = validateWechatStructuralParity(sourceMarkdown, themedHtml);
    expect(result.ok).toBe(false);
    expect(result.diagnostic.failure_class).toBe("structural-parity/missing");
    expect(result.diagnostic.samples.join("\n")).toContain("substantive block");
  });

  test("includes a bounded fragment in missing-block diagnostics", () => {
    const sourceMarkdown = `---\ntitle: 缺失片段\n---\n
## A\n\n只有 validation 分数不低于当前缓存分数，候选图才会 commit。\n`;
    const result = validateWechatStructuralParity(
      sourceMarkdown,
      '<section><p><span leaf="">A</span></p></section>',
    );
    expect(result.ok).toBe(false);
    expect(result.diagnostic.failure_class).toBe("structural-parity/missing");
    expect(result.diagnostic.samples.join("\n")).toContain("候选图才会 commit");
    expect(result.diagnostic.samples.every((sample) => sample.length <= 160)).toBe(true);
  });

  test("reports a Unicode code-point mismatch without weakening parity", () => {
    const original = "前置 emoji 😀，字段 A：必须保留。";
    const mutated = "前置 emoji 😀，字段 A】必须保留。";
    const sourceMarkdown = "---\ntitle: Unicode 差异\n---\n\n## A\n\n" + original + "\n";
    const html = "<section><h2>A</h2><p>" + mutated + "</p></section>";
    const result = validateWechatStructuralParity(sourceMarkdown, html);
    expect(result.ok).toBe(false);
    const mismatch=result.diagnostic.unicode_mismatch;
    expect(mismatch).toMatchObject({section:"section 1",block:1,operation:"replace",expected:'"：" U+FF1A',actual:'"】" U+3011'});
    expect(mismatch.source_offset).toBe(Array.from(original.replace(/\s+/gu,"")).indexOf("："));
    expect(Array.from(mismatch.source_context).length).toBeLessThanOrEqual(27);
    expect(Array.from(mismatch.html_context).length).toBeLessThanOrEqual(27);
    expect(result.diagnostic.message).toContain("first_unicode_mismatch:");
    expect(validateWechatStructuralParity(sourceMarkdown, html.replace("】","：")).ok).toBe(true);
  });
  test("preserves source-visible apostrophes exactly", () => {
    const sourceMarkdown = `---\ntitle: 撇号\n---\n\n## A\n\nLenny's newsletter\n`;
    const preserved = '<section><p><span leaf="">A</span></p><p>Lenny\'s newsletter</p></section>';
    expect(validateWechatStructuralParity(sourceMarkdown, preserved).ok).toBe(true);

    const mutated = preserved.replace("Lenny's", "Lenny’s");
    const result = validateWechatStructuralParity(sourceMarkdown, mutated);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("substantive block");
  });

  test("preserves mixed punctuation and straight double quotes in source-visible prose", () => {
    const cases = [
      ['他说 "Agent", 然后退出。', '他说 “Agent”, 然后退出。'],
      ['调用 A,B 是有效形式。', '调用 A，B 是有效形式。'],
      ['注意：这个字段是 optional!', '注意：这个字段是 optional！'],
      ['字段 A: 字段 B。', '字段 A：字段 B。'],
      ['可选：是。否！', '可选：是。'],
      ['这是原始句子？！', '这是原始句子？'],
    ];
    for (const [original, mutated] of cases) {
      const sourceMarkdown = "---\ntitle: mixed punctuation\n---\n\n## A\n\n" + original + "\n";
      const render = text => '<section><h2>A</h2><p><span leaf="">' + text.replaceAll('"', '&quot;') + '</span></p></section>';
      expect(validateWechatStructuralParity(sourceMarkdown, render(original)).ok).toBe(true);
      expect(validateWechatStructuralParity(sourceMarkdown, render(mutated)).ok, original + " → " + mutated).toBe(false);
    }
  });

  test("classifies structural parity failures by their dominant count", () => {
    expect(summarizeStructuralErrors(["substantive block 1 missing from HTML"]).failure_class)
      .toBe("structural-parity/missing");
    expect(summarizeStructuralErrors(["body image count mismatch"]).failure_class)
      .toBe("structural-parity/image");
    expect(summarizeStructuralErrors(["substantive heading sequence mismatch"]).failure_class)
      .toBe("structural-parity/heading");
    expect(summarizeStructuralErrors([
      "substantive block 1 missing from HTML",
      "body image count mismatch",
    ]).failure_class).toBe("structural-parity/mixed");
  });

  test("does not report misleading text replacement metrics", () => {
    const diagnostic = summarizeStructuralErrors(["substantive block 1 missing from HTML"]);
    expect(diagnostic.counts).not.toHaveProperty("unexpected_text_replacement");
    expect(diagnostic.message).toContain("failure_class: structural-parity/missing");
    expect(diagnostic.message).not.toContain("unexpected_text_replacement");
  });

  test("rejects missing, duplicate, and reordered images", () => {
    const cases = [
      ["missing", ["imgs/00-infographic-core-summary.png", "imgs/01-a.png"]],
      ["duplicate", ["imgs/00-infographic-core-summary.png", "imgs/01-a.png", "imgs/01-a.png"]],
      ["reordered", ["imgs/00-infographic-core-summary.png", "imgs/02-b.png", "imgs/01-a.png"]],
    ];
    for (const [label, images] of cases) {
      const result = validateWechatStructuralParity(source, html(images));
      expect(result.ok, label).toBe(false);
      expect(result.errors.join("\n"), label).toMatch(/image|图片/u);
    }
  });

  test("rejects an image moved across sections", () => {
    const result = validateWechatStructuralParity(
      source,
      '<section><p><img src="imgs/00-infographic-core-summary.png"></p><p><span leaf="">A</span></p><p><span leaf="">B</span></p><p><img src="imgs/01-a.png"></p><p><img src="imgs/02-b.png"></p></section>',
    );
    expect(result.ok).toBe(false);
  });

  test("rejects the single lead infographic moved after the final section", () => {
    const singleImageSource = `---\ntitle: 单图\n---\n\n![](imgs/00-infographic-core-summary.png)\n\n## A\n\n正文\n\n## B\n\n正文\n\n## C\n\n正文\n`;
    const movedHtml = '<section><p><span leaf="">A</span></p><p><span leaf="">B</span></p><p><span leaf="">C</span></p><p><img src="imgs/00-infographic-core-summary.png"></p></section>';
    const result = validateWechatStructuralParity(singleImageSource, movedHtml);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("00-infographic-core-summary expected in lead section but found after section 3");
  });

  test("rejects substantive heading reordering", () => {
    const result = validateWechatStructuralParity(
      source,
      html([
        "imgs/00-infographic-core-summary.png",
        "imgs/01-a.png",
        "imgs/02-b.png",
      ], ["B", "A"]),
    );
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/heading|structural position/u);
  });

  test("supports heading text rendered as p/span instead of h2", () => {
    const result = validateWechatStructuralParity(
      source,
      html([
        "imgs/00-infographic-core-summary.png",
        "imgs/01-a.png",
        "imgs/02-b.png",
      ]),
    );
    expect(result.ok).toBe(true);
    expect(result.html.headings).toEqual(["A", "B"]);
  });

  test("protects fenced code content that the HTML track drops", () => {
    const codeSource = `---
title: 代码测试
---

## A

安装依赖：

\`\`\`bash
npm install demo
node build.mjs
\`\`\`

## B

收尾说明。
    `;
    const rendered = '<section><p><span leaf="">A</span></p><p>安装依赖：</p>'
      + "<pre><code>npm install demo\nnode build.mjs</code></pre>"
      + '<p><span leaf="">B</span></p><p>收尾说明。</p></section>';
    expect(validateWechatStructuralParity(codeSource, rendered).ok).toBe(true);

    const droppedLine = rendered.replace("node build.mjs", "");
    const result = validateWechatStructuralParity(codeSource, droppedLine);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("substantive block");
  });

  test("rejects semantic loss inside generic code", () => {
    const codeSource = `---
title: 泛型代码测试
---

## A

\`\`\`cpp
std::vector<int> values;
\`\`\`
`;
    const rendered = '<section><p><span leaf="">A</span></p><pre><code>std::vector values;</code></pre></section>';
    const result = validateWechatStructuralParity(codeSource, rendered);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("substantive block");

    const preserved = rendered.replace("std::vector values;", "std::vector&lt;int&gt; values;");
    expect(validateWechatStructuralParity(codeSource, preserved).ok).toBe(true);
  });

  test("rejects reordered lines inside one code fence", () => {
    const codeSource = `---
title: 代码顺序测试
---

## A

\`\`\`javascript
stepA();
stepB();
\`\`\`
`;
    const reordered = '<section><p><span leaf="">A</span></p><p>stepB();</p><p>stepA();</p></section>';
    const result = validateWechatStructuralParity(codeSource, reordered);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("missing or reordered");
  });

  test("rejects whitespace loss inside code strings", () => {
    const codeSource = `---
title: 代码空格测试
---

## A

\`\`\`javascript
const x = "a b";
\`\`\`
`;
    const rendered = '<section><p><span leaf="">A</span></p><pre><code>const x = "ab";</code></pre></section>';
    const result = validateWechatStructuralParity(codeSource, rendered);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("missing or reordered");
  });

  test("rejects indentation loss in Python code", () => {
    const codeSource = `---
title: Python 缩进测试
---

## A

\`\`\`python
if ready:
    run()
\`\`\`
`;
    const rendered = '<section><p><span leaf="">A</span></p><pre><code>if ready:\nrun()</code></pre></section>';
    const result = validateWechatStructuralParity(codeSource, rendered);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("missing or reordered");
  });

  test("rejects code line-boundary loss", () => {
    const codeSource = `---
title: 代码行边界测试
---

## A

\`\`\`text
ab
c
\`\`\`
`;
    const rendered = '<section><p><span leaf="">A</span></p><pre><code>abc</code></pre></section>';
    const result = validateWechatStructuralParity(codeSource, rendered);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("missing or reordered");
  });

  test("skips fences that downstream renderers turn into images", () => {
    const diagram = (lang) => `---
title: 图测试
---

## A

\`\`\`${lang}
graph TD; Alpha-->Beta;
\`\`\`
`;
    const rendered = '<section><p><span leaf="">A</span></p></section>';
    // mermaid/plantuml have no text counterpart in HTML, so they must not be required.
    expect(validateWechatStructuralParity(diagram("mermaid"), rendered).ok).toBe(true);
    // The same body under a text-bearing fence is still protected.
    expect(validateWechatStructuralParity(diagram("text"), rendered).ok).toBe(false);
  });

  test("tolerates a clause the theme hoists into a callout inside the same section", () => {
    const calloutSource = `---
title: 卡片测试
---

## A

这当然不是评估。它只是说明了一件事：检查系统也要有失败测试。对 scorer 来说是一枚锚。
`;
    // gzh-design lifts one clause into a preceding callout card and keeps the rest
    // of the paragraph, so the block is split and re-ordered within section A.
    const rendered = '<section><p><span leaf="">A</span></p>'
      + '<section style="border-left:4px solid #DC2626;"><p>检查系统也要有失败测试。</p></section>'
      + "<p>这当然不是评估。它只是说明了一件事：对 scorer 来说是一枚锚。</p></section>";
    expect(validateWechatStructuralParity(calloutSource, rendered).ok).toBe(true);

    // Moving an intact clause is allowed, mutating its punctuation is not.
    expect(validateWechatStructuralParity(calloutSource, rendered.replace("检查系统也要有失败测试。", "检查系统也要有失败测试!")).ok).toBe(false);

    // Dropping the hoisted clause entirely is still content loss.
    const lost = rendered.replace("<section style=\"border-left:4px solid #DC2626;\"><p>检查系统也要有失败测试。</p></section>", "");
    expect(validateWechatStructuralParity(calloutSource, lost).errors.join("\n")).toContain("substantive block");
  });

  test("rejects body text relocated into another section", () => {
    const movedSource = `---
title: 搬移测试
---

## A

第一段属于 A 章节。

## B

第二段属于 B 章节。
`;
    const swapped = '<section><p><span leaf="">A</span></p><p>第二段属于 B 章节。</p>'
      + '<p><span leaf="">B</span></p><p>第一段属于 A 章节。</p></section>';
    const result = validateWechatStructuralParity(movedSource, swapped);
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toContain("moved outside");

    const inPlace = '<section><p><span leaf="">A</span></p><p>第一段属于 A 章节。</p>'
      + '<p><span leaf="">B</span></p><p>第二段属于 B 章节。</p></section>';
    expect(validateWechatStructuralParity(movedSource, inPlace).ok).toBe(true);
  });

  test("treats a URL relocated to bottom citations as document-scoped", () => {
    const linkSource = `---
title: 引用测试
---

## A

我读完指南（链接：https://example.com/guide）后记住了第一条。
`;
    // The WeChat track may move the URL out of the paragraph into a tail reference list.
    const cited = '<section><p><span leaf="">A</span></p><p>我读完指南后记住了第一条。</p>'
      + "<p>参考链接</p><p>https://example.com/guide</p></section>";
    expect(validateWechatStructuralParity(linkSource, cited).ok).toBe(true);

    // Losing the URL altogether is still a failure.
    const lost = cited.replace("<p>https://example.com/guide</p>", "");
    expect(validateWechatStructuralParity(linkSource, lost).errors.join("\n")).toContain("substantive block");
  });

  test("matches an underlined URL wrapped in nested parentheses", () => {
    const underscoreSource = `---
title: 下划线链接测试
---

## A

这个项目已经 90% there（原帖（链接：https://x.com/romanugarte_/status/2087344044435505175））。
`;
    // The HTML track keeps the same paragraph verbatim, so the underscore in the
    // URL must not survive normalization on only one side.
    const rendered = '<section><p><span leaf="">A</span></p>'
      + "<p>这个项目已经 90% there（原帖（链接：https://x.com/romanugarte_/status/2087344044435505175））。</p></section>";
    const result = validateWechatStructuralParity(underscoreSource, rendered);
    expect(result.errors.join("\n")).toBe("");
    expect(result.ok).toBe(true);
  });

  test("fails when the HTML track loses an underscore inside a URL", () => {
    const underscoreSource = `---
title: 下划线丢失测试
---

## A

这个项目已经 90% there（原帖（链接：https://x.com/romanugarte_/status/2087344044435505175））。
`;
    const rendered = '<section><p><span leaf="">A</span></p>'
      + "<p>这个项目已经 90% there（原帖（链接：https://x.com/romanugarte/status/2087344044435505175））。</p></section>";
    expect(validateWechatStructuralParity(underscoreSource, rendered).ok).toBe(false);
  });

  test("keeps literal underscores in identifiers and prose", () => {
    const literalSource = `---
title: 字面下划线测试
---

## A

环境变量 OPENAI_API_KEY 需要保留，代码里叫 foo_bar。
`;
    const rendered = '<section><p><span leaf="">A</span></p>'
      + "<p>环境变量 OPENAI_API_KEY 需要保留，代码里叫 foo_bar。</p></section>";
    expect(validateWechatStructuralParity(literalSource, rendered).ok).toBe(true);

    // Losing the underscore in the HTML track is content loss, not normalization.
    const dropped = rendered.replace("OPENAI_API_KEY", "OPENAIAPIKEY").replace("foo_bar", "foobar");
    expect(validateWechatStructuralParity(literalSource, dropped).ok).toBe(false);
  });

  test("keeps literal angle-bracket inline code spans in prose parity", () => {
    // Regression: the needle used to be re-normalized after extraction, which ran the
    // prose HTML-tag cleanup a second time and erased `<lov-write>` from the needle
    // even though the HTML track faithfully preserved it. Any article with an inline
    // code span containing angle brackets failed structural parity.
    const codeSpanSource = `---
title: 行内代码尖括号测试
---

## A

他们只能让模型用 \`<lov-write>\` 这样的 XML 标签包住代码。
`;
    const preserved = '<section><p><span leaf="">A</span></p>'
      + '<p><span leaf="">他们只能让模型用 &lt;lov-write&gt; 这样的 XML 标签包住代码。</span></p></section>';
    expect(validateWechatStructuralParity(codeSpanSource, preserved).ok).toBe(true);

    // Dropping the literal code span from the HTML track is still content loss.
    const dropped = preserved.replace("&lt;lov-write&gt; ", "");
    expect(validateWechatStructuralParity(codeSpanSource, dropped).ok).toBe(false);
  });

  test("treats the blockquote marker as syntax and the quote text as protected content", () => {
    // A normal <blockquote> must pass on the first render (v5.8.0 wrongly demanded literal '>').
    // Keeping a literal '&gt;' decoration is also fine (extra decoration never hides loss).
    const quoteSource = `---
title: 引用标记测试
---

## A

> Give 100 coding agents the same problem and you can throw out every answer.
`;
    const natural = '<section><p><span leaf="">A</span></p>'
      + '<blockquote>Give 100 coding agents the same problem and you can throw out every answer.</blockquote></section>';
    expect(validateWechatStructuralParity(quoteSource, natural).ok).toBe(true);
    const withMarker = natural.replace("<blockquote>", "<blockquote>&gt; ");
    expect(validateWechatStructuralParity(quoteSource, withMarker).ok).toBe(true);
    // Losing part of the quote text still fails.
    const lost = natural.replace("every answer", "everyone");
    expect(validateWechatStructuralParity(quoteSource, lost).ok).toBe(false);
  });

  test("still treats real Markdown emphasis as presentation", () => {
    const emphasisSource = `---
title: 强调测试
---

## A

这一段有 *斜体* 和 **粗体** 和 _下划线斜体_。
`;
    const rendered = '<section><p><span leaf="">A</span></p>'
      + "<p>这一段有 斜体 和 粗体 和 下划线斜体。</p></section>";
    expect(validateWechatStructuralParity(emphasisSource, rendered).ok).toBe(true);

    // GFM strikethrough uses `~~`; a single `~` is a visible literal character.
    const strikeSource = `---
title: 波浪号测试
---

## A

大约 ~300 人，这一段有 ~~删除线~~ 文字。
`;
    const strikeRendered = '<section><p><span leaf="">A</span></p>'
      + "<p>大约 ~300 人，这一段有 删除线 文字。</p></section>";
    expect(validateWechatStructuralParity(strikeSource, strikeRendered).ok).toBe(true);
    expect(validateWechatStructuralParity(strikeSource, strikeRendered.replace("~300", "300")).ok).toBe(false);
  });

  test("accepts paired emphasis left as literal markers while still rejecting dropped text", () => {
    const emphasisSource = `---
title: 强调标记归一
---

## A

这是**可移植性**和**灵活性**的取舍。
`;
    // A layout that keeps the paired `**` literally carries the same content as one
    // that renders <strong>; both must pass parity.
    const literal = '<section><p><span leaf="">A</span></p>'
      + "<p>这是**可移植性**和**灵活性**的取舍。</p></section>";
    expect(validateWechatStructuralParity(emphasisSource, literal).ok).toBe(true);
    const strong = literal.replace("**可移植性**", "<strong>可移植性</strong>");
    expect(validateWechatStructuralParity(emphasisSource, strong).ok).toBe(true);
    // Dropping a word is still a content loss, not an emphasis-style difference.
    const dropped = literal.replace("和**灵活性**", "");
    expect(validateWechatStructuralParity(emphasisSource, dropped).ok).toBe(false);
  });
});

test('chapter positions ignore repeated heading text in a table of contents', () => {
  const source = '## First\n\nFirst body.\n\n![figure](imgs/figure.png)\n\n## Second\n\nSecond body.';
  const html = '<p>First Second</p><h3>First</h3><p>First body.</p><img src="imgs/figure.png"><h3>Second</h3><p>Second body.</p>';
  expect(validateWechatStructuralParity(source, html).ok).toBe(true);
  expect(validateWechatStructuralParity(source, html.replace('<p>First body.</p>', '').replace('<p>Second body.</p>', '<p>Second body.</p><p>First body.</p>')).ok).toBe(false);
});

test("an exact presentation pull quote does not replace the source conclusion",()=>{
 const source="前言。\n\n## 结论\n\n信任是最贵的一层。\n";
 const html="<section><p>信任是最贵的一层。</p><p>前言。</p><h2>结论</h2><p>信任是最贵的一层。</p></section>";
 expect(validateWechatStructuralParity(source,html).ok).toBe(true);
 expect(validateWechatStructuralParity(source,html.replace("<h2>结论</h2><p>信任是最贵的一层。</p>","<h2>结论</h2>")).ok).toBe(false);
 expect(validateWechatStructuralParity(source,"<section><p>前言。</p><h2>结论</h2><p>信任是最贵的一层。</p></section>").ok).toBe(true);
});
