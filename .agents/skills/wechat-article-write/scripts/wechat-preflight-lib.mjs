/** Strict lexical check of start-tag attributes, not a semantic HTML renderer.
 * Quoted attribute values may contain Chinese punctuation and '>' safely.
 * Keep the native validator and structural parity as independent Gates.
 */
import { assertCanonicalSignature, assertNoAuthorPlaceholders } from "./author-profile-lib.mjs";

export function assertHtmlAttributeSyntax(html, {readback=false,alts}={}) {
  const images=[];
  const tags = /<!--[\s\S]*?-->|<([A-Za-z][\w:-]*)(?=\s|\/?>)((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gu;
  const attr = /\s+([^\s"'=<>/“”‘’]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gyu;
  for (const tag of String(html ?? "").matchAll(tags)) {
    if (!tag[1]) continue;
    const raw = tag[2];
    const attrs = new Map();
    let at = 0;
    while (at < raw.length) {
      if (/^\s*\/?\s*$/u.test(raw.slice(at))) break;
      attr.lastIndex = at;
      const m = attr.exec(raw);
      if (!m) throw Error("HTML attribute syntax invalid: " + tag[1]);
      at = attr.lastIndex;
      const name = m[1].toLowerCase();
      // Reject curly quotes as delimiters OR unquoted values containing curly quotes / trailing quote chars.
      const value = m[2] ?? m[3] ?? m[4];
      if (value !== undefined && /[“”‘’]/u.test(value) && m[4] !== undefined) throw Error("HTML attributes require ASCII quote delimiters");
      // For quoted values (m[2] or m[3]), curly quotes inside the value are legitimate text — EXCEPT
      // when they look like a mismatched delimiter (handled by m[4] above).
      if (m[4] && /[“”]/u.test(m[4])) throw Error("HTML attributes require ASCII quote delimiters");
      if (attrs.has(name)) throw Error("duplicate HTML attribute: " + name);
      attrs.set(name, { value, quoted: m[2] !== undefined || m[3] !== undefined });
    }
    if (tag[1].toLowerCase() === "img") {
      const src = (readback && attrs.get("data-src")) || attrs.get("src");
      images.push(readback ? src?.value : attrs.get("data-local-path")?.value || src?.value);
      alts?.push(attrs.get("alt")?.value?.trim() || "");
      if (!src?.quoted || !src.value?.trim() || !/^[\x00-\x7F]+$/u.test(src.value)) throw Error("every <img> src must be a non-empty ASCII URL or path with ASCII quotes");
    }
  }
  const withoutTags = String(html ?? "").replace(tags, "");
  if (/<img\b/iu.test(withoutTags)) throw Error("malformed <img> tag");
  return images;
}

/**
 * WeChat's rich-text editor rewrites native <ul>/<ol>/<li> markup: whitespace
 * between <li> tags becomes stray empty list items, and block children such as
 * <section> (or <p> in practice) split each item into extra lines. Render list
 * items as section/flex paragraph blocks with <p> content instead (the pattern
 * already verified across previously published articles).
 */
export function findWechatListIssues(html) {
  const source = String(html ?? "");
  if (/<(?:ul|ol|li)\b/iu.test(source)) {
    return ["wechat list compatibility: native <ul>/<ol>/<li> is rewritten by the WeChat editor (stray empty bullets/numbers and split lines); render list items as section/flex paragraph blocks with <p> content instead"];
  }
  return [];
}

export function assertPublishableHtml(html, authorProfile) {
  const errors = [...assertNoAuthorPlaceholders(html), ...assertCanonicalSignature(html, authorProfile), ...findWechatListIssues(html)];
  if (errors.length) throw Error(errors.join("; "));
  return assertHtmlAttributeSyntax(html);
}
