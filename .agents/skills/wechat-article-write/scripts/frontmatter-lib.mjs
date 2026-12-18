/**
 * 共享 frontmatter 解析
 *
 * 共享 step2/step3/发布脚本的 frontmatter 读取，
 * publish-blog（splitFm + parseFm 内联）、step5-build（readFmValue 内联）中的重复实现。
 *
 * 提供 parseFrontmatter（从文本解析）和 readFmValue（从文本提取单字段）两种接口。
 */

/** 从 Markdown 文本解析完整 frontmatter 对象 */
export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w[\w-]*):\s*(.+)/);
    if (!kv) continue;
    let v = kv[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    fm[kv[1]] = v;
  }
  return fm;
}

/** 从 Markdown 文本提取单个 frontmatter 值 */
export function readFmValue(text, key) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return "";
  const line = m[1].split(/\r?\n/).find(l => l.startsWith(`${key}:`));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

/** 从 Markdown 文文提取正文（frontmatter 之后的内容） */
export function extractBody(text) {
  const m = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  return m ? text.slice(m[0].length) : text;
}

/** Change only a single declared scalar asset field; never rewrite frozen source or body.
 * The caller applies this to a derived publication artifact. Reject ambiguous YAML.
 */
export function withActualCover(text, name) {
  if (!["cover.png", "cover.jpg"].includes(name)) throw Error("invalid root cover filename");
  const fm = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/u.exec(text);
  if (!fm) throw Error("frontmatter missing");
  const matches = [...fm[1].matchAll(/^coverImage:[ \t]*([^\r\n]*)$/gmu)];
  if (matches.length !== 1 || !/^(?:cover\.(?:png|jpg)|"cover\.(?:png|jpg)"|'cover\.(?:png|jpg)')$/u.test(matches[0][1].trim())) {
    throw Error("coverImage must be a single scalar cover.png or cover.jpg");
  }
  const start = fm.index + fm[0].indexOf(fm[1]) + matches[0].index;
  return text.slice(0,start) + "coverImage: " + name + text.slice(start+matches[0][0].length);
}

/** Split losslessly at the closing frontmatter delimiter; retain its newline in prefix. */
export function splitFrontmatterBytes(bytes) {
  if(!Buffer.isBuffer(bytes))throw Error("expected draft bytes");
  const text=bytes.toString("utf8");
  if(!Buffer.from(text,"utf8").equals(bytes))throw Error("invalid UTF-8 draft");
  const match=/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u.exec(text);
  if(!match)throw Error("frontmatter missing");
  const offset=Buffer.byteLength(match[0],"utf8");
  return {prefix:bytes.subarray(0,offset),body:bytes.subarray(offset)};
}
