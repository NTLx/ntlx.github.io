#!/usr/bin/env bun
/**
 * wechat-mobile-preview.mjs — read-only mobile viewport check for an existing WeChat HTML/preview.
 *
 * Simulates a real 375 / 390 CSS px viewport via Chrome DevTools Protocol
 * `Emulation.setDeviceMetricsOverride` (never relies on outer window size, which Chrome clamps to
 * >=500px). Measures actual content width, horizontal overflow (distinguishing local scrollable
 * code blocks from whole-page overflow), image loading and captures a screenshot.
 *
 * Read-only: does not modify the HTML, never renders a theme itself, never uploads anything.
 * When Chrome/Chromium is unavailable, reports `mode: "structural-only"` and states plainly that
 * visual/mobile review was NOT performed.
 *
 * Usage:
 *   bun run scripts/wechat-mobile-preview.mjs <preview.html> [--widths 375,390] [--out <dir>]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";

function findChrome() {
  if (process.env.CHROME_BIN && existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const candidates = [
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

async function cdpCall(ws, id, method, params = {}) {
  return new Promise((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error("CDP timeout: " + method)), 15000);
    const onMsg = (ev) => {
      let msg;
      try { msg = JSON.parse(String(ev.data ?? "")); } catch { return; }
      if (msg.id === id) {
        clearTimeout(timer);
        ws.removeEventListener("message", onMsg);
        if (msg.error) reject(new Error(method + ": " + JSON.stringify(msg.error)));
        else resolvePromise(msg.result);
      }
    };
    ws.addEventListener("message", onMsg);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function waitForWsUrl(port, deadlineMs) {
  const start = Date.now();
  while (Date.now() - start < deadlineMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("Chrome DevTools endpoint did not become ready");
}

async function inspectWidth(wsUrl, fileUrl, cssWidth, outDir) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    ws.addEventListener("open", resolveOpen, { once: true });
    ws.addEventListener("error", rejectOpen, { once: true });
  });
  let nextId = 1;
  const call = (method, params) => cdpCall(ws, nextId++, method, params);
  try {
    await call("Page.enable");
    await call("Page.navigate", { url: fileUrl });
    await new Promise((r) => setTimeout(r, 300));
    await call("Emulation.setDeviceMetricsOverride", { width: cssWidth, height: 812, deviceScaleFactor: 2, mobile: true });
    await call("Page.reload", { ignoreCache: true });
    await new Promise((r) => setTimeout(r, 700));
    const evalRes = await call("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const vw = document.documentElement.clientWidth || window.innerWidth;
        const docScrollWidth = document.documentElement.scrollWidth;
        // Candidate article roots: WeChat preview wrapper (#js_content, #content, .article-content), or outer <section>.
        const root = document.querySelector('#js_content') || document.querySelector('#content') || document.querySelector('article') || document.querySelector('section') || document.body;
        const rootRect = root.getBoundingClientRect();
        const overflowing = [];
        const clipped = [];
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const cs = getComputedStyle(el);
          if (cs.position === 'fixed') continue;
          // Elements wider than viewport: skip if their parent is a locally scrollable container (overflow-x auto/scroll) whose own scrollWidth fits the viewport box.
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
        const imgs = [...document.images].map(img => ({ src: (img.getAttribute('src') || '').slice(0, 120), complete: img.complete, naturalWidth: img.naturalWidth, renderedWidth: Math.round(img.getBoundingClientRect().width) }));
        const unloaded = imgs.filter(i => !i.complete || i.naturalWidth === 0);
        return {
          viewport_css_px: vw,
          document_scroll_width: docScrollWidth,
          page_horizontal_overflow: docScrollWidth > vw + 1,
          content_root_tag: root.tagName.toLowerCase(),
          content_root_width_css_px: Math.round(rootRect.width * 10) / 10,
          content_root_left_css_px: Math.round(rootRect.left * 10) / 10,
          overflowing_elements: overflowing,
          clipped_elements: clipped,
          image_count: imgs.length,
          unloaded_images: unloaded,
        };
      })()`,
    });
    const value = evalRes.result?.value ?? null;
    let screenshot = null;
    if (outDir) {
      mkdirSync(outDir, { recursive: true });
      const shot = await call("Page.captureScreenshot", { format: "png" });
      if (shot?.data) {
        const name = `mobile-preview-${cssWidth}px-${Date.now()}.png`;
        screenshot = resolve(outDir, name);
        writeFileSync(screenshot, Buffer.from(shot.data, "base64"), { mode: 0o600 });
      }
    }
    return { ...value, requested_width: cssWidth, screenshot };
  } finally {
    ws.close();
  }
}

export async function checkMobilePreview(htmlPath, { widths = [375, 390], outDir = null } = {}) {
  const abs = resolve(htmlPath);
  if (!existsSync(abs)) return { ok: false, mode: "error", error: "HTML file not found: " + abs };
  const html = readFileSync(abs, "utf8");
  if (!html.trim()) return { ok: false, mode: "error", error: "HTML file is empty: " + abs };
  const chrome = findChrome();
  if (!chrome) return structuralOnly(abs, ["Chrome/Chromium binary not found (set CHROME_BIN to enable mobile emulation)"]);
  const port = 19222 + Math.floor(Math.random() * 1000);
  const profile = resolve(tmpdir(), `wechat-mobile-profile-${process.pid}-${Date.now()}`);
  const proc = spawn(chrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--no-first-run", "--no-default-browser-check", "--remote-allow-origins=*",
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--allow-file-access-from-files", "about:blank",
  ], { stdio: "ignore" });
  try {
    const wsUrl = await waitForWsUrl(port, 10000);
    // Note: wsUrl per page target persists across navigations in the same tab.
    const results = [];
    for (const w of widths) results.push(await inspectWidth(wsUrl, "file://" + abs, w, outDir));
    const issues = [];
    for (const r of results) {
      const expectedWidth = r.requested_width ?? r.viewport_css_px;
      if (r.page_horizontal_overflow) issues.push(`horizontal overflow at ${r.viewport_css_px}px (scrollWidth=${r.document_scroll_width}px)`);
      if (r.overflowing_elements?.length) issues.push(`${r.overflowing_elements.length}+ non-scrolling elements exceed ${r.viewport_css_px}px viewport (first: <${r.overflowing_elements[0].tag}> width=${r.overflowing_elements[0].width}px)`);
      if (r.unloaded_images?.length) issues.push(`${r.unloaded_images.length} images failed to load at ${r.viewport_css_px}px`);
    }
    return {
      ok: issues.length === 0,
      mode: "browser-emulated",
      file: abs,
      visual_review_performed: true,
      screenshots: results.map((r) => r.screenshot).filter(Boolean),
      measurements: results,
      issues,
      note: "Uses Emulation.setDeviceMetricsOverride (true CSS viewport width, not outer window width). Local scrollable <pre>/code overflow is distinguished from whole-page overflow. Open screenshots to visually confirm rendering.",
    };
  } catch (error) {
    return { ok: false, mode: "browser-error", file: abs, visual_review_performed: false, error: error.message };
  } finally {
    proc.kill("SIGTERM");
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
  const widths = wIdx >= 0 ? String(args[wIdx + 1]).split(",").map(Number).filter(n => Number.isInteger(n) && n >= 320 && n <= 768) : [375, 390];
  const oIdx = args.indexOf("--out");
  const outDir = oIdx >= 0 ? resolve(args[oIdx + 1]) : resolve(dirname(resolve(file)), ".review-previews");
  const result = await checkMobilePreview(file, { widths, outDir });
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.mode === "structural-only" ? 0 : (result.ok ? 0 : 3));
}
