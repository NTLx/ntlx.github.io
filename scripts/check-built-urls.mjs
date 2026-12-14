// Verify the rendered files, not just the source filenames.
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { listContentBackups } from './content-hygiene.mjs';
const root = resolve(import.meta.dirname, '..');
const backups=listContentBackups(root);
if(backups.length)throw Error('Private backups in public content tree; move to posts/.backups: '+backups.join(', '));
const baseline = JSON.parse(await readFile(resolve(root,'scripts/public-article-urls.json'),'utf8'));
const categories = new Set(['ai-coding','ai-agents','ai-industry','ai-models','security','engineering']);
const current = (await readdir(resolve(root,'src/content/docs/articles'),{withFileTypes:true}))
  .filter(e=>e.isFile() && /\.mdx?$/.test(e.name))
  .map(e=>e.name.replace(/\.mdx?$/,'')).filter(s=>!categories.has(s)).map(s=>'/articles/'+s+'/');
const reference = JSON.parse(await readFile(resolve(root,'scripts/public-reference-urls.json'),'utf8'));
const urls = [...new Set([...reference.urls,...baseline.urls,...current,...[...categories].map(c=>'/articles/'+c+'/'),'/','/archive/','/topics/','/notes/','/about/'])];
let failures = 0;
for (const url of urls) {
  try {
    const html = await readFile(resolve(root,'dist',url.slice(1),'index.html'),'utf8');
    if (!/<h1\b/.test(html)) throw new Error('missing h1');
    const canonical = [...html.matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]).find(t=>/\brel=["']canonical["']/.test(t));
    const href = canonical?.match(/\bhref=["']([^"']+)["']/)?.[1];
    if (!href || new URL(href).pathname !== url) throw new Error('canonical mismatch: '+href);
  } catch(e) { console.error(url, e.message); failures++; }
}
if(failures) process.exitCode=1;
else console.log('Rendered URL contract passed: '+urls.length+' pages');
