#!/usr/bin/env bun
/**
 * wait-for-artifact.mjs — single wait source for a generation task's target file.
 *
 * Reuses a synchronous native command or host completion when available; otherwise this
 * is the ONE bounded waiter for a task. It never dispatches a duplicate generation, and
 * on timeout it does not re-dispatch (check the original task state first).
 *
 * Completion is bound to this task's actual output:
 * - Task identity (a sibling `<target>.task-id` file written by the dispatcher) must
 *   positively equal the expected task id. A missing or different identity is an old /
 *   unrelated notification: it is ignored and the waiter keeps waiting until the deadline
 *   (it never returns ready on an unidentified file).
 * - The file must be valid for its kind (an image must decode via sharp) and be stable
 *   (same size+mtime across two polls). A partial/non-decodable file is not ready.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

export function artifactTaskId(target) {
  const idFile = target + ".task-id";
  return existsSync(idFile) ? readFileSync(idFile, "utf8").trim() : null;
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

/**
 * Wait for `target` to be produced, belong to `taskId` (when given), be stable and be
 * valid. Returns {status, ...}. `status` is "ready" | "timeout" | "partial".
 */
export async function waitForArtifact({
  target,
  taskId = null,
  timeoutMs = 5000,
  pollMs = 50,
  isComplete = null,
} = {}) {
  if (!target) throw Error("waitForArtifact: target is required");
  const deadline = Date.now() + Math.max(0, timeoutMs);
  let lastSignature = null;
  let stable = 0;
  let lastReason = null;
  const isImage = IMAGE_EXT.test(target);
  const checkComplete = isComplete ?? (isImage ? (p) => decodeImage(p) : (p) => statSync(p).size > 0);
  while (true) {
    if (existsSync(target)) {
      const identity = artifactTaskId(target);
      if (taskId) {
        if (identity !== taskId) {
          // Missing or stale identity from an older task: ignore this notification and
          // keep waiting for our own task's output until the deadline.
          lastReason = identity ? `stale-identity:${identity}` : "missing-identity";
          lastSignature = null; stable = 0;
        } else {
          let sig = null;
          try { const st = statSync(target); sig = st.size + ":" + st.mtimeMs; } catch { sig = null; }
          let valid = false;
          try { valid = sig !== null && (await Promise.resolve(checkComplete(target))); } catch { valid = false; }
          if (valid) {
            if (sig === lastSignature) stable += 1; else stable = 0;
            lastSignature = sig;
            if (stable >= 1) return { status: "ready", target, taskId: identity };
            lastReason = "stabilizing";
          } else {
            lastReason = "invalid-or-partial";
            lastSignature = sig; stable = 0;
          }
        }
      } else {
        let sig = null;
        try { const st = statSync(target); sig = st.size + ":" + st.mtimeMs; } catch { sig = null; }
        let valid = false;
        try { valid = sig !== null && (await Promise.resolve(checkComplete(target))); } catch { valid = false; }
        if (valid) {
          if (sig === lastSignature) stable += 1; else stable = 0;
          lastSignature = sig;
          if (stable >= 1) return { status: "ready", target, taskId: identity ?? null };
        } else {
          lastSignature = sig; stable = 0;
        }
      }
    } else {
      lastReason = "missing";
    }
    if (Date.now() >= deadline) {
      return {
        status: existsSync(target) && lastReason !== "missing" && lastReason !== "invalid-or-partial" && !String(lastReason ?? "").startsWith("stale-identity") && lastReason !== "missing-identity" ? "partial" : "timeout",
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
    else if (a === "--help") { process.stdout.write("usage: wait-for-artifact.mjs <target> [--task-id ID] [--timeout-ms N] [--poll-ms N]\n"); process.exit(0); }
    else if (!o.target) o.target = a;
    else throw Error("unexpected argument: " + a);
  }
  if (!o.target) throw Error("usage: wait-for-artifact.mjs <target> [--task-id ID] [--timeout-ms N] [--poll-ms N]");
  return o;
}

if (import.meta.main) {
  const opts = parseArgs(process.argv.slice(2));
  const result = await waitForArtifact({ target: resolve(opts.target), taskId: opts.taskId, timeoutMs: opts.timeoutMs, pollMs: opts.pollMs });
  process.stdout.write(JSON.stringify(result) + "\n");
  process.exitCode = result.status === "ready" ? 0 : 2;
}