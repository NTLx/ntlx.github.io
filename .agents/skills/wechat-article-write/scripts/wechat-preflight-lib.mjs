/** Strict lexical check of start-tag attributes, not a semantic HTML renderer.
 * Quoted attribute values may contain Chinese punctuation and '>' safely.
 * Keep the native validator and structural parity as independent Gates.
 */
import { assertCanonicalSignature, assertNoAuthorPlaceholders } from "./author-profile-lib.mjs";

export function assertPublishableHtml(html, authorProfile) {
  const errors = [...assertNoAuthorPlaceholders(html), ...assertCanonicalSignature(html,authorProfile)];
  if (errors.length) throw Error(errors.join("; "));
  const tags = /<!--[\s\S]*?-->|<([A-Za-z][\w:-]*)(?=\s|\/?>)((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gu;
  // Match attribute tokens contiguously so curly quotes cannot be mistaken for delimiters.
  const attr = /\s+([^\s"'=<>/“”‘’]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/gyu;
  for (const tag of html.matchAll(tags)) {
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
      if (m[4] && /[“”‘’]/u.test(m[4])) throw Error("HTML attributes require ASCII quote delimiters");
      if (attrs.has(name)) throw Error("duplicate HTML attribute: "+name);
      attrs.set(name,{value:m[2]??m[3]??m[4],quoted:m[2]!==undefined||m[3]!==undefined});
    }
    if (tag[1].toLowerCase()==="img") {
      const src=attrs.get("src");
      if (!src?.quoted || !src.value?.trim() || !/^[\x00-\x7F]+$/u.test(src.value)) throw Error("every <img> src must be a non-empty ASCII URL or path with ASCII quotes");
    }
  }
  // Reject any malformed img start tag that was not consumed by the lexical scanner.
  const withoutTags=html.replace(tags,"");
  if (/<img\b/iu.test(withoutTags)) throw Error("malformed <img> tag");
}
