#!/usr/bin/env bun
/**
 * wait-for-artifact.mjs — single wait source for a generation task's target file.
 *
 * Reuses a synchronous native command or host completion when available; otherwise this
 * is the ONE bounded waiter for a task. It never dispatches a duplicate generation, and
 * on timeout it does not re-dispatch (check the original task state first).
 *
 * Completion is bound to this task's actual output in one of two positive ways:
 * 1. COMPLETION RECEIPT (preferred): the producer atomically writes
 *    `<target>.done.json` = {"taskId": "...", "sha256": "...", "path": "..."} after the
 *    artifact is finished. The waiter verifies the receipt's taskId equals the expected
 *    one and its sha256 equals the actual file bytes (and the file decodes). This works
 *    even when the file was already produced before waiting started, and when the new
 *    content happens to be byte-identical to the old one.
 * 2. CONTENT CHANGE FALLBACK (no receipt): `<target>.task-id` must equal the task id AND
 *    the file's CONTENT DIGEST must differ from what existed when waiting began (a mere
 *    mtime touch does not count), and the file must decode. This rejects an old image
 *    left at the same path under a fresh task id.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

export function artifactTaskId(target) {
  const idFile = target + ".task-id";
  return existsSync(idFile) ? readFileSync(idFile, "utf8").trim() : null;
}

export function completionReceiptPath(target) {
  return target + ".done.json";
}

export function readCompletionReceipt(target) {
  const p = completionReceiptPath(target);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; }
}

const IMAGE_EXT = /\.(?:png|jpe?g|webp|gif)$/iu;

async function decodeImage(path) {
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(path, { limitInputPixels: 80000000, failOn: "error" }).metadata();
    if (!meta.format || !meta.width || !meta.height || (meta.pages ?? 1) > 1) return false;
    await sharp(path, { failOn: "error" }).stats();
    return true;
  } catch { return false; }
}

function digestFile(path) {
  try { return createHash("sha256").update(readFileSync(path)).digest("hex"); } catch { return null; }
}

/**
 * Wait for `target` to be produced by `taskId`, be valid and complete. Returns
 * {status, ...}. `status` is "ready" | "timeout" | "partial".
 */
export async function waitForArtifact({
  target,
  taskId = null,
  timeoutMs = 5000,
  pollMs = 50,
  isComplete = null,
} = {}) {
  if (!target) throw Error("waitForArtifact: target is required");
  if (!taskId) throw Error("waitForArtifact: taskId is required (completion is bound to the task identity)");
  const deadline = Date.now() + Math.max(0, timeoutMs);
  const isImage = IMAGE_EXT.test(target);
  const checkComplete = isComplete ?? (isImage ? (p) => decodeImage(p) : (p) => statSync(p).size > 0);
  // Initial content digest: fallback requires the content to actually change after waiting
  // starts; an old file that only gets an mtime touch is not new output.
  const initialDigest = existsSync(target) ? digestFile(target) : null;
  let lastSignature = null;
  let stable = 0;
  let lastReason = "missing";
  while (true) {
    // 1) Authoritative completion receipt.
    const receipt = readCompletionReceipt(target);
    if (receipt || existsSync(completionReceiptPath(target))) {
      lastSignature = null;
      stable = 0;
    }
    if (receipt && receipt.taskId === taskId && existsSync(target)) {
      const currentDigest = digestFile(target);
      if (receipt.sha256 && currentDigest === receipt.sha256) {
        let valid = false;
        try { valid = await Promise.resolve(checkComplete(target)); } catch { valid = false; }
        if (valid && digestFile(target) === currentDigest) {
          return { status: "ready", target, taskId, via: "receipt", sha256: currentDigest };
        }
        lastReason = valid ? "receipt-digest-mismatch" : "receipt-digest-ok-but-invalid";
      } else {
        lastReason = "receipt-digest-mismatch";
      }
    } else if (receipt && receipt.taskId !== taskId) {
      lastReason = "receipt-other-task";
    } else if (existsSync(completionReceiptPath(target))) {
      lastReason = receipt ? "receipt-target-missing" : "receipt-invalid";
    } else if (existsSync(target)) {
      // Only when no receipt exists. Never downgrade conflicting evidence.
      const identity = artifactTaskId(target);
      if (identity !== taskId) {
        lastReason = identity ? `stale-identity:${identity}` : "missing-identity";
        lastSignature = null; stable = 0;
      } else {
        const currentDigest = digestFile(target);
        if (initialDigest !== null && currentDigest === initialDigest) {
          // same bytes as before waiting started (possibly only mtime touched)
          lastReason = lastReason === "missing" ? "pre-existing-output-not-replaced" : lastReason;
          lastSignature = null; stable = 0;
        } else {
          let sig = null;
          try { const st = statSync(target); sig = st.size + ":" + st.mtimeMs + ":" + currentDigest; } catch { sig = null; }
          let valid = false;
          try { valid = sig !== null && (await Promise.resolve(checkComplete(target))); } catch { valid = false; }
          if (valid) {
            if (sig === lastSignature) stable += 1; else stable = 0;
            lastSignature = sig;
            if (stable >= 1 && !existsSync(completionReceiptPath(target)) &&
                artifactTaskId(target) === taskId && digestFile(target) === currentDigest) {
              return { status: "ready", target, taskId: identity, via: "content-change", sha256: currentDigest };
            }
            lastReason = "stabilizing";
          } else {
            lastReason = "invalid-or-partial";
            lastSignature = sig; stable = 0;
          }
        }
      }
    } else if (lastReason === "missing") {
      lastReason = "missing";
    }
    if (Date.now() >= deadline) {
      const partial = existsSync(target) && lastReason === "stabilizing";
      return {
        status: partial ? "partial" : "timeout",
        target,
        taskId: artifactTaskId(target) ?? taskId ?? null,
        reason: lastReason,
        redispatch: false,
        instruction: "Timeout: check the original task state before any retry; do not re-dispatch a duplicate generation and do not stack sleep/ps/ls polls.",
      };
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

function parseArgs(argv) {
  const o = { target: null, taskId: null, timeoutMs: 5000, pollMs: 50 };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--task-id") o.taskId = argv[++i];
    else if (a === "--timeout-ms") o.timeoutMs = Number(argv[++i]);
    else if (a === "--poll-ms") o.pollMs = Number(argv[++i]);
    else if (a === "--help") { process.stdout.write("usage: wait-for-artifact.mjs <target> --task-id ID [--timeout-ms N] [--poll-ms N]\n"); process.exit(0); }
    else if (!o.target) o.target = a;
    else throw Error("unexpected argument: " + a);
  }
  if (!o.target) throw Error("usage: wait-for-artifact.mjs <target> --task-id ID [--timeout-ms N] [--poll-ms N]");
  if (!o.taskId) throw Error("--task-id is required: completion must be bound to the task identity");
  return o;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  const result = await waitForArtifact({ target: resolve(opts.target), taskId: opts.taskId, timeoutMs: opts.timeoutMs, pollMs: opts.pollMs });
  process.stdout.write(JSON.stringify(result) + "\n");
  process.exitCode = result.status === "ready" ? 0 : 2;
}