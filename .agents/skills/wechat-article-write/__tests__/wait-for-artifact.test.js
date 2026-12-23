import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { waitForArtifact } from "../scripts/wait-for-artifact.mjs";

test("wait-for-artifact: ready when file appears and is stable", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target + ".task-id", "task-1");
    setTimeout(() => writeFileSync(target, "PNGDATA"), 80);
    const result = await waitForArtifact({ target, taskId: "task-1", timeoutMs: 2000, pollMs: 20 });
    expect(result.status).toBe("ready");
    expect(result.redispatch).toBeUndefined();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: ignores stale task identity from an older notification", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target + ".task-id", "old-task");
    writeFileSync(target, "OLD");
    const result = await waitForArtifact({ target, taskId: "new-task", timeoutMs: 200, pollMs: 20 });
    expect(result.status).toBe("stale-identity");
    expect(result.redispatch).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: timeout never re-dispatches and partial detects incomplete file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    const timedOut = await waitForArtifact({ target, taskId: "t", timeoutMs: 100, pollMs: 20 });
    expect(timedOut.status).toBe("timeout");
    expect(timedOut.redispatch).toBe(false);
    writeFileSync(target, ""); // zero-byte partial file
    const partial = await waitForArtifact({ target, taskId: "t", timeoutMs: 100, pollMs: 20 });
    expect(partial.status).toBe("partial");
    expect(partial.redispatch).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
