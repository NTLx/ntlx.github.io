import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, utimesSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { waitForArtifact } from "../scripts/wait-for-artifact.mjs";

const PNG = await sharp({ create: { width: 24, height: 24, channels: 3, background: "white" } }).png().toBuffer();
const PNG_BLUE = await sharp({ create: { width: 24, height: 24, channels: 3, background: "blue" } }).png().toBuffer();

test("wait-for-artifact: ready when this task's valid image appears and is stable", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target + ".task-id", "task-1");
    setTimeout(() => writeFileSync(target, PNG), 80);
    const result = await waitForArtifact({ target, taskId: "task-1", timeoutMs: 2000, pollMs: 20 });
    expect(result.status).toBe("ready");
    expect(result.taskId).toBe("task-1");
    expect(result.redispatch).toBeUndefined();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: ignores a stale task identity and keeps waiting for the current one", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    // Old file from a previous task with an old identity.
    writeFileSync(target + ".task-id", "old-task");
    writeFileSync(target, PNG);
    // New task's output arrives later (different content).
    setTimeout(() => { writeFileSync(target + ".task-id", "new-task"); writeFileSync(target, PNG_BLUE); }, 60);
    const result = await waitForArtifact({ target, taskId: "new-task", timeoutMs: 1500, pollMs: 20 });
    expect(result.status).toBe("ready");
    expect(result.taskId).toBe("new-task");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: missing identity is never accepted as ready, times out instead", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target, PNG); // valid image but no .task-id at all
    const result = await waitForArtifact({ target, taskId: "new-task", timeoutMs: 150, pollMs: 20 });
    expect(result.status).toBe("timeout");
    expect(result.redispatch).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: non-image bytes are not ready; timeout does not re-dispatch", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target + ".task-id", "t");
    writeFileSync(target, "not an image");
    const result = await waitForArtifact({ target, taskId: "t", timeoutMs: 150, pollMs: 20 });
    expect(result.status).toBe("timeout");
    expect(result.redispatch).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: no file at all times out and never re-dispatches", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    const timedOut = await waitForArtifact({ target, taskId: "t", timeoutMs: 100, pollMs: 20 });
    expect(timedOut.status).toBe("timeout");
    expect(timedOut.redispatch).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: an old image under a fresh task id is not accepted as new output", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target, PNG);
    writeFileSync(target + ".task-id", "new");
    const result = await waitForArtifact({ target, taskId: "new", timeoutMs: 200, pollMs: 20 });
    expect(result.status).not.toBe("ready");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: requires a task id", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    await expect(waitForArtifact({ target })).rejects.toThrow(/taskId is required/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});


test("wait-for-artifact: a completion receipt validates pre-generated output and identical content", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target, PNG); // already written before waiting starts
    const sha = createHash("sha256").update(readFileSync(target)).digest("hex");
    writeFileSync(target + ".done.json", JSON.stringify({ taskId: "t-1", sha256: sha, path: target }));
    const result = await waitForArtifact({ target, taskId: "t-1", timeoutMs: 300, pollMs: 20 });
    expect(result.status).toBe("ready");
    expect(result.via).toBe("receipt");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: an mtime-only touch of the old image is not accepted", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    writeFileSync(target, PNG);
    writeFileSync(target + ".task-id", "new");
    const timer = setTimeout(() => { const t = new Date(Date.now() + 5000); utimesSync(target, t, t); }, 60);
    const result = await waitForArtifact({ target, taskId: "new", timeoutMs: 300, pollMs: 20 });
    clearTimeout(timer);
    expect(result.status).not.toBe("ready");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("wait-for-artifact: a conflicting receipt is never downgraded to the content-change fallback", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wait-artifact-"));
  try {
    const target = join(dir, "cover.png");
    const sha = (b) => createHash("sha256").update(b).digest("hex");
    writeFileSync(target, PNG);
    writeFileSync(target + ".task-id", "t");
    const timer = setTimeout(() => {
      writeFileSync(target, PNG_BLUE);
      writeFileSync(target + ".done.json", JSON.stringify({ taskId: "t", sha256: sha(PNG) }));
    }, 60);
    const result = await waitForArtifact({ target, taskId: "t", timeoutMs: 300, pollMs: 20 });
    clearTimeout(timer);
    expect(result.status).not.toBe("ready");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
