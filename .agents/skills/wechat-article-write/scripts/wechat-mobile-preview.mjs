#!/usr/bin/env bun
/**
 * wechat-mobile-preview.mjs — read-only mobile viewport check for an existing WeChat HTML/preview.
 *
 * Simulates a real 375 / 390 CSS px viewport via Chrome DevTools Protocol
 * `Emulation.setDeviceMetricsOverride` (never relies on outer window size, which Chrome clamps to
 * >=500px). Measures actual content width, horizontal overflow (distinguishing local scrollable
 * code blocks from whole-page overflow), image loading and captures a screenshot.
 *
 * Read-only: never modifies source HTML (renders a sanitized temp copy with scripts/event handlers stripped
 * and CSP script-src 'none'), never renders a theme itself, never uploads anything.
 * When Chrome/Chromium is unavailable, reports `mode: "structural-only"` and states plainly that
 * visual/mobile review was NOT performed.
 *
 * Usage:
 *   bun run scripts/wechat-mobile-preview.mjs <preview.html> [--widths 375,390] [--out <dir>]
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync, rmSync, cpSync } from "node:fs";
import { resolve, dirname, basename, extname, relative, isAbsolute, sep } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";

function findChrome() {
  if (process.env.CHROME_BIN && existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const candidates = [
    ...["ProgramFiles","ProgramFiles(x86)","LOCALAPPDATA"].filter(k=>process.platform==="win32" && process.env[k])
      .flatMap(k=>["Microsoft/Edge/Application/msedge.exe","Google/Chrome/Application/chrome.exe"].map(p=>resolve(process.env[k],p))),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  for (const name of ["google-chrome", "chromium", "chromium-browser"]) {
    const r = spawnSync("which", [name], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

function structuralOnly(file, reasons) {
  return { mode: "structural-only", file, visual_review_performed: false, reasons,
    note: "Only structural file existence/type checks were performed; mobile visual review was NOT performed." };
}

const MIME = { ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".css": "text/css", ".js": "application/javascript", ".svg": "image/svg+xml" };

function sanitizeHtmlForPreview(html) {
  return String(html ?? "")
    .replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/giu, "")
    .replace(/<script\b[^>]*\/?>/giu, "")
    .replace(/<(iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/giu, "")
    .replace(/<(iframe|object|embed)\b[^>]*\/?>/giu, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/giu, "")
    .replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/giu, "")
    .replace(/<meta\b[^>]*http-equiv\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*>/giu, "")
    .replace(/<base\b[^>]*>/giu, "");
}

function buildPreviewTempDir(absHtml) {
  const tempRoot = resolve(tmpdir(), `wechat-mobile-view-${process.pid}-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
  mkdirSync(tempRoot, { recursive: true, mode: 0o700 });
  const rawHtml = readFileSync(absHtml, "utf8");
  const cleanBody = sanitizeHtmlForPreview(rawHtml);
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline'; font-src 'self' data:; script-src 'none'; object-src 'none'; base-uri 'none'">`;
  const injected = /<head\b[^>]*>/iu.test(cleanBody)
    ? cleanBody.replace(/<head\b[^>]*>/iu, (m) => m + csp)
    : /<meta\s+charset[^>]*>/iu.test(cleanBody)
      ? cleanBody.replace(/<meta\s+charset[^>]*>/iu, (m) => m + csp)
      : csp + cleanBody;
  const htmlFileName = "preview.html";
  writeFileSync(resolve(tempRoot, htmlFileName), injected + '<meta name="ntlx-preview-loaded" content="1">', { mode: 0o600 });
  // Copy referenced sibling/imgs directories into the isolated temp root so images load without
  // giving the page or HTTP server access to post-dir private files (.pipeline-state.json, logs).
  const srcDir = dirname(absHtml);
  const imgsDir = resolve(srcDir, "imgs");
  if (existsSync(imgsDir)) {
    cpSync(imgsDir, resolve(tempRoot, "imgs"), { recursive: true, filter: (src) => {
      // Directories (stat via extension-less check) and raster files only; skip html/svg/script files.
      if (/\.(?:html?|svg|xml|js|mjs|json)$/iu.test(src)) return false;
      return true;
    } });
  }
  return { tempRoot, htmlPath: resolve(tempRoot, htmlFileName) };
}

const CSP_HEADER = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; font-src 'self' data:; script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'";

/** Read-only loopback server bound to 127.0.0.1 ephemeral port; strict allowlist + CSP header on every response. */
function startScopedServer(htmlDir, htmlFileName) {
  const realRoot = realpathSync(htmlDir);
  return new Promise((resolvePromise) => {
    const server = createServer((req, res) => {
      const headers = (extra) => ({
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        "content-security-policy": CSP_HEADER,
        ...extra,
      });
      try {
        if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, headers()).end(); return; }
        const rawPath = decodeURIComponent((req.url ?? "/").split("?")[0].split("#")[0]);
        const rel = rawPath.replace(/^\/+/u, "");
        const isTopHtml = rel === htmlFileName || rel === "";
        const isSafeAsset = /^imgs\/[A-Za-z0-9._-]+\.(?:png|jpe?g|webp|gif|woff2?|css)$/iu.test(rel);
        if (!isTopHtml && !isSafeAsset) { res.writeHead(403, headers()).end(); return; }
        if (/\./u.test(rel) && /(^|\/)\./u.test(rel)) { res.writeHead(403, headers()).end(); return; }
        const target = resolve(realRoot, isTopHtml ? htmlFileName : rel);
        if (!existsSync(target)) { res.writeHead(404, headers()).end(); return; }
        const realTarget = realpathSync(target);
        const local = relative(realRoot,realTarget);
        if (isAbsolute(local) || local===".." || local.startsWith(".."+sep)) { res.writeHead(403, headers()).end(); return; }
        const ext = extname(target).toLowerCase();
        const body = readFileSync(realTarget);
        res.writeHead(200, headers({ "content-type": MIME[ext] ?? "application/octet-stream", "content-length": body.length }));
        res.end(req.method === "HEAD" ? undefined : body);
      } catch { res.writeHead(400, headers()).end(); }
    });
    server.listen(0, "127.0.0.1", () => resolvePromise({ server, port: server.address().port }));
  });
}

/**
 * Pipe-based CDP client over fd 3 (write) and fd 4 (read) of a Chrome launched with
 * `--remote-debugging-pipe`. Messages are NUL-delimited JSON. No network debugging port exists.
 */
function createPipeCdp(proc, allowedOrigin) {
  const writer = proc.stdio[3];
  const reader = proc.stdio[4];
  let nextId = 1;
  let buffer = "";
  const pending = new Map();
  let disconnected;
  function disconnect(error){
    disconnected ??= new Error("Browser pipe closed: "+(error?.message??"check CHROME_BIN"));
    for(const {reject,timer} of pending.values()){clearTimeout(timer);reject(disconnected);}
    pending.clear();
  }
  proc.on("error",disconnect);
  reader.on("error",disconnect);
  writer.on("error",disconnect);
  reader.on("end",()=>disconnect());
  reader.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    let idx;
    while ((idx = buffer.indexOf("\0")) >= 0) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      let msg;
      try { msg = JSON.parse(raw); } catch { continue; }
      if (!msg.id && msg.method === "Fetch.requestPaused" && msg.sessionId) {
        const reqUrl = String(msg.params?.request?.url ?? "");
        const ok = reqUrl.startsWith(allowedOrigin + "/") || reqUrl.startsWith("data:");
        if (ok) {
          writer.write(JSON.stringify({ id: nextId++, method: "Fetch.continueRequest", params: { requestId: msg.params.requestId }, sessionId: msg.sessionId }) + "\0");
        } else {
          writer.write(JSON.stringify({ id: nextId++, method: "Fetch.failRequest", params: { requestId: msg.params.requestId, errorReason: "BlockedByClient" }, sessionId: msg.sessionId }) + "\0");
        }
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve: res, reject: rej, timer } = pending.get(msg.id);
        clearTimeout(timer);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message ?? "CDP error"));
        else res(msg.result);
      }
    }
  });
  function send(method, params = {}, sessionId = undefined) {
    if(disconnected)return Promise.reject(disconnected);
    const id = nextId++;
    return new Promise((resolveP, rejectP) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        rejectP(new Error("CDP timeout: " + method));
      }, 15000);
      pending.set(id, { resolve: resolveP, reject: rejectP, timer });
      writer.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + "\0");
    });
  }
  return {
    send,
    close() {
      for (const { timer } of pending.values()) clearTimeout(timer);
      pending.clear();
      try { writer.end(); } catch {}
      try { reader.destroy(); } catch {}
    },
  };
}

async function inspectWidthInNewTarget(cdp, cssWidth, pageUrl, outDir) {
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  try {
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const sessionCall = (method, params = {}) => cdp.send(method, params, sessionId);
    await sessionCall("Page.enable");
    await sessionCall("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
    await sessionCall("Emulation.setDeviceMetricsOverride", { width: cssWidth, height: 812, deviceScaleFactor: 2, mobile: true });
    const nav=await sessionCall("Page.navigate", { url: pageUrl });
    if(nav.errorText)throw Error("Preview navigation failed: "+nav.errorText);
    // Wait for document.readyState === complete (bounded).
    for (let i = 0; i < 20; i++) {
      const ready = await sessionCall("Runtime.evaluate", { returnByValue: true, expression: "location.href === "+JSON.stringify(pageUrl)+" && document.readyState" }).catch(() => null);
      if (ready?.result?.value === "complete") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    await new Promise((r) => setTimeout(r, 250));
    const evalRes = await sessionCall("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
const classifyInnerClippedItem = ${classifyInnerClippedItem.toString()};
const collectOverflowCandidatesInPage = ${collectOverflowCandidatesInPage.toString()};
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const docScrollWidth = document.documentElement.scrollWidth;
      const root = document.querySelector('#js_content') || document.querySelector('#content') || document.querySelector('article') || document.querySelector('section') || document.body;
      const rootRect = root.getBoundingClientRect();
      const overflowing = [];
      const clipped = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const cs = getComputedStyle(el);
        if (cs.position === 'fixed') continue;
        if (r.right > vw + 1) {
          let p = el.parentElement, inLocalScroll = false, clippedByContainer = false;
          while (p && p !== document.body) {
            const pcs = getComputedStyle(p);
            if ((pcs.overflowX === 'auto' || pcs.overflowX === 'scroll') && p.getBoundingClientRect().right <= vw + 1) { inLocalScroll = true; break; }
            if ((pcs.overflowX === 'hidden' || pcs.overflowX === 'clip') && p.getBoundingClientRect().right <= vw + 1) clippedByContainer = true;
            p = p.parentElement;
          }
          if (inLocalScroll) continue;
          if (clippedByContainer) { if (clipped.length < 12) clipped.push({ tag: el.tagName.toLowerCase(), width: Math.round(r.width), text: (el.textContent || '').trim().slice(0, 50) }); continue; }
          if (overflowing.length < 12) {
            overflowing.push({ tag: el.tagName.toLowerCase(), className: String(el.className || '').slice(0, 60), right: Math.round(r.right), width: Math.round(r.width), text: (el.textContent || '').trim().slice(0, 50) });
          }
        }
      }
      for (const item of collectOverflowCandidatesInPage(document)) {
        const c = classifyInnerClippedItem(item);
        if (c && !clipped.some(x => x.tag === c.tag && x.text === c.text)) {
          if (clipped.length < 12) clipped.push(c);
        }
      }
      const imgs = [...document.images].map(img => ({ src: (img.getAttribute('src') || '').slice(0, 120), complete: img.complete, naturalWidth: img.naturalWidth, renderedWidth: Math.round(img.getBoundingClientRect().width) }));
      const unloaded = imgs.filter(i => !i.complete || i.naturalWidth === 0);
      const pText = document.getElementById('p') ? document.getElementById('p').textContent : null;
      return {
        status: performance.getEntriesByType("navigation")[0]?.responseStatus,
        loaded: !!document.querySelector('meta[name="ntlx-preview-loaded"]'),
        page_url: location.href,
        page_height: document.documentElement.scrollHeight,
        has_content: !!document.body?.querySelector("section,article,p,h1,h2,h3,img,#js_content,#content") || !!document.body?.textContent.trim(),
        viewport_css_px: vw,
        document_scroll_width: docScrollWidth,
        page_horizontal_overflow: docScrollWidth > vw + 1,
        content_root_tag: root.tagName.toLowerCase(),
        content_root_width_css_px: Math.round(rootRect.width * 10) / 10,
        content_root_left_css_px: Math.round(rootRect.left * 10) / 10,
        sample_text: pText,
        overflowing_elements: overflowing,
        clipped_elements: clipped,
        image_count: imgs.length,
        unloaded_images: unloaded,
      };
    })()`,
    });
  const value = evalRes.result?.value ?? null;
  if(!value?.loaded || value.page_url!==pageUrl || !value.has_content || (value.status && value.status!==200))
    throw Error("Preview failed: missing document or HTTP "+(value?.status??"unknown"));
  let screenshot = null, overview=null;
  if (outDir) {
    mkdirSync(outDir, { recursive: true, mode: 0o700 });
    const shot = await sessionCall("Page.captureScreenshot", { format: "png" });
    if (shot?.data) {
      screenshot = resolve(outDir, `mobile-preview-${cssWidth}px-${Date.now()}.png`);
      writeFileSync(screenshot, Buffer.from(shot.data, "base64"), { mode: 0o600 });
    }
  }
    if(outDir && cssWidth===375 && value.page_height>812){
      const shot=await sessionCall("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,
        clip:{x:0,y:0,width:cssWidth,height:value.page_height,scale:Math.min(0.5,2048/value.page_height)}});
      if(shot?.data){
        overview=resolve(outDir,"mobile-overview-375px-"+Date.now()+".png");
        writeFileSync(overview,Buffer.from(shot.data,"base64"),{mode:0o600});
      }
    }
    return { ...value, requested_width: cssWidth, screenshot, overview };
  } finally {
    try { await cdp.send("Target.closeTarget", { targetId }); } catch {}
  }
}


function classifyInnerClippedItem(item) {
  const tag = String(item.tag ?? "").toLowerCase();
  if (!["p", "div", "span", "pre", "code", "section", "li", "h2", "h3", "h4", "blockquote", "td", "th"].includes(tag)) return null;
  if (item.overflowX !== "hidden" && item.overflowX !== "clip") return null;
  if (!(item.scrollWidth > item.clientWidth + 1) || !(item.clientWidth > 0)) return null;
  if (!String(item.text ?? "").trim()) return null;
  // If an ancestor is scrollable AND actually has scrollable range, the overflow is reachable via that ancestor -> not inner-clipped.
  // If ancestor has overflow-x:auto but NO scroll range (scrollWidth <= clientWidth), inner self-clipped text is still unreachable.
  return { tag, width: item.scrollWidth, text: String(item.text).slice(0, 50), inner_clipped: true };
}

function collectOverflowCandidatesInPage(doc) {
  const out = [];
  for (const el of doc.querySelectorAll("p, div, span, pre, code, section, li, h2, h3, h4, blockquote, td, th")) {
    const cs = getComputedStyle(el);
    if (cs.overflowX !== "hidden" && cs.overflowX !== "clip") continue;
    if (!(el.scrollWidth > el.clientWidth + 1)) continue;
    let p = el.parentElement, ancestorScrollable = false, ancestorHasActualScrollRange = null;
    while (p && p !== doc.body) {
      const pcs = getComputedStyle(p);
      if (pcs.overflowX === "auto" || pcs.overflowX === "scroll") {
        ancestorScrollable = true;
        ancestorHasActualScrollRange = p.scrollWidth > p.clientWidth + 1;
        break;
      }
      p = p.parentElement;
    }
    out.push({
      tag: el.tagName.toLowerCase(), text: (el.textContent || "").trim(),
      clientWidth: el.clientWidth, scrollWidth: el.scrollWidth, overflowX: cs.overflowX,
      ancestorScrollable, ancestorHasActualScrollRange,
    });
  }
  return out;
}

export { classifyInnerClippedItem };

export function summarizeMobileMeasurements(results) {
  const issues = [];
  for (const r of results ?? []) {
    if (!r.viewport_css_px) { issues.push("measurement missing viewport_css_px"); continue; }
    if (r.requested_width !== undefined && r.viewport_css_px !== r.requested_width) {
      issues.push(`emulated viewport width is ${r.viewport_css_px}px (expected ${r.requested_width}px)`);
    }
    if (r.page_horizontal_overflow) issues.push(`horizontal overflow at ${r.viewport_css_px}px (scrollWidth=${r.document_scroll_width}px)`);
    if (r.overflowing_elements?.length) issues.push(`${r.overflowing_elements.length}+ non-scrolling elements exceed ${r.viewport_css_px}px viewport (first: <${r.overflowing_elements[0].tag}> width=${r.overflowing_elements[0].width}px)`);
    // Clipped elements reported by measurement EXCLUDE only genuinely locally-scrollable ancestors (inLocalScroll checked in DOM).
    // Therefore ANY entry in clipped_elements (including <pre>/<code> inside overflow:hidden) is clipped content the reader cannot scroll to.
    const clippedReadable = (r.clipped_elements ?? []).filter(el => !["br", "hr"].includes(el.tag));
    if (clippedReadable.length) {
      issues.push(`${clippedReadable.length} content element(s) are clipped by a non-scrollable overflow:hidden container at ${r.viewport_css_px}px viewport (first <${clippedReadable[0].tag}> width=${clippedReadable[0].width}px)`);
    }
    if (r.unloaded_images?.length) issues.push(`${r.unloaded_images.length} images failed to load at ${r.viewport_css_px}px`);
  }
  return issues;
}

export function validatePreviewWidths(widths) {
  if (!Array.isArray(widths) || widths.length === 0) throw new Error("widths must be a non-empty array of integers (default [375, 390])");
  if (widths.length > 8) throw new Error("at most 8 viewport widths allowed per check");
  for (const w of widths) {
    if (typeof w !== "number" || !Number.isInteger(w) || w < 320 || w > 768) throw new Error(`invalid viewport width ${w}: expected integer in 320..768 CSS px`);
  }
  return [...new Set(widths)];
}

export async function checkMobilePreview(htmlPath, { widths = [375, 390], outDir = null } = {}) {
  widths = validatePreviewWidths(widths);
  const abs = resolve(htmlPath);
  if (!existsSync(abs)) return { ok: false, mode: "error", error: "HTML file not found: " + abs };
  const html = readFileSync(abs, "utf8");
  if (!html.trim()) return { ok: false, mode: "error", error: "HTML file is empty: " + abs };
  const chrome = findChrome();
  if (!chrome) return structuralOnly(abs, ["Chrome/Chromium binary not found (set CHROME_BIN to enable mobile emulation)"]);
  const profile = resolve(tmpdir(), `wechat-mobile-profile-${process.pid}-${Date.now()}`);
  let tempPreview = null;
  let serverHandle = null;
  let proc = null;
  let cdp = null;
  try {
    tempPreview = buildPreviewTempDir(abs);
    serverHandle = await startScopedServer(tempPreview.tempRoot, "preview.html");
    const baseUrl = `http://127.0.0.1:${serverHandle.port}/${basename(tempPreview.htmlPath)}`;
    proc = spawn(chrome, [
      "--headless=new", "--disable-gpu", "--disable-dev-shm-usage",
      "--no-first-run", "--no-default-browser-check",
      "--remote-debugging-pipe",
      `--user-data-dir=${profile}`, "about:blank",
    ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
    const loopbackOrigin = `http://127.0.0.1:${serverHandle.port}`;
    cdp = createPipeCdp(proc, loopbackOrigin);
    const results = [];
    for (const w of widths) results.push(await inspectWidthInNewTarget(cdp, w, baseUrl, outDir));
    const issues = summarizeMobileMeasurements(results);
    if (results.length !== widths.length || widths.some((w, i) => results[i]?.viewport_css_px !== w)) {
      issues.push("not all requested viewport widths produced matching measurements");
    }
    return {
      ok: issues.length === 0,
      mode: "browser-emulated",
      file: abs,
      visual_review_performed: true,
      screenshots: results.map((r) => r.screenshot).filter(Boolean),
      measurements: results,
      issues,
      note: "CDP over pipe (--remote-debugging-pipe, no network debug port) + scoped loopback HTTP server (127.0.0.1 ephemeral port, HTML/images only). Uses Emulation.setDeviceMetricsOverride (true CSS viewport width, not outer window width).",
    };
  } catch (error) {
    return { ok: false, mode: "browser-error", file: abs, visual_review_performed: false, error: error.message };
  } finally {
    if (cdp) cdp.close();
    if (proc) {
      try { proc.kill("SIGKILL"); } catch {}
      await new Promise((resolveExit) => {
        if (proc.exitCode !== null || proc.signalCode !== null) { resolveExit(); return; }
        const t = setTimeout(resolveExit, 3000);
        proc.once("exit", () => { clearTimeout(t); resolveExit(); });
      });
    }
    if (serverHandle?.server) {
      try { serverHandle.server.closeAllConnections?.(); } catch {}
      await new Promise((r) => { const t = setTimeout(r, 500); serverHandle.server.close(() => { clearTimeout(t); r(); }); });
    }
    if (tempPreview?.tempRoot) { try { rmSync(tempPreview.tempRoot, { recursive: true, force: true }); } catch {} }
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) {
    process.stderr.write("usage: wechat-mobile-preview.mjs <preview.html> [--widths 375,390] [--out <dir>]\n");
    process.exit(1);
  }
  const wIdx = args.indexOf("--widths");
  let widths = [375, 390];
  try {
    if (wIdx >= 0) {
      const raw = args[wIdx + 1];
      if (raw === undefined) throw new Error("--widths requires comma-separated integers in 320..768");
      widths = raw.split(",").map(s => s.trim()).filter(Boolean).map(Number);
      // Reject non-numeric tokens like 'abc' explicitly rather than filtering to empty.
      if (String(raw).split(",").some(t => !Number.isFinite(Number(t.trim())))) throw new Error(`non-numeric width in "${raw}"`);
    }
    widths = validatePreviewWidths(widths);
  } catch (e) {
    process.stderr.write(`wechat-mobile-preview: ${e.message}\n`);
    process.exit(1);
  }
  const oIdx = args.indexOf("--out");
  const outDir = oIdx >= 0 ? resolve(args[oIdx + 1]) : resolve(dirname(resolve(file)), ".review-previews");
  const result = await checkMobilePreview(file, { widths, outDir });
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.mode === "structural-only" ? 0 : (result.ok ? 0 : 3));
}
