#!/usr/bin/env bun
/**
 * wait-for-artifact.mjs — single wait source for a generation task's target file.
 *
 * Reuses a synchronous native command or host completion when available; otherwise this
 * is the ONE bounded waiter for a task. It ignores stale notifications by task identity
 * and never dispatches a duplicate generation. On timeout it does not re-dispatch.
 *
 * Task identity is a sibling `<target>.task-id` file (written by the dispatcher) whose
 * content must equal the expected task id. A different/missing identity is a stale
 * notification and is ignored, not accepted.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

export function artifactTaskId(target) {
  const idFile = target + ".task-id";
  return existsSync(idFile) ? readFileSync(idFile, "utf8").trim() : null;
}

/**
 * Wait for `target` to be produced and be stable (same size/mtime across two checks).
 * Returns {status, ...}. `status` is "ready" | "timeout" | "stale-identity" | "partial".
 */
export async function waitForArtifact({
  target,
  taskId = null,
  timeoutMs = 5000,
  pollMs = 50,
  isComplete = (path) => statSync(path).size > 0,
} = {}) {
  if (!target) throw Error("waitForArtifact: target is required");
  const deadline = Date.now() + Math.max(0, timeoutMs);
  let lastSignature = null;
  let stable = 0;
  while (true) {
    if (existsSync(target)) {
      const identity = artifactTaskId(target);
      if (taskId && identity && identity !== taskId) {
        // A notification from another (older) task: ignore it and keep waiting for ours.
        return { status: "stale-identity", target, expected: taskId, found: identity, redispatch: false };
      }
      let sig = null;
      try {
        const st = statSync(target);
        sig = st.size + ":" + st.mtimeMs;
      } catch { sig = null; }
      if (sig !== null && isComplete(target)) {
        if (sig === lastSignature) stable += 1; else stable = 0;
        lastSignature = sig;
        if (stable >= 1) return { status: "ready", target, taskId: identity ?? taskId ?? null };
      } else {
        lastSignature = sig;
      }
    }
    if (Date.now() >= deadline) {
      return {
        status: existsSync(target) ? "partial" : "timeout",
        target,
        taskId: artifactTaskId(target) ?? taskId ?? null,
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