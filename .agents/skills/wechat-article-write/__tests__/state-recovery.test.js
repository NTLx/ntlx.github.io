import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const script = resolve(import.meta.dir, "../scripts/state.mjs");
const roots = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
function fixture(state) {
  const root = mkdtempSync(join(tmpdir(), "state-recovery-"));
  roots.push(root);
  const slug = "2026-09-13-state-recovery";
  const dir = join(root, slug);
  mkdirSync(dir);
  const path = join(dir, ".pipeline-state.json");
  writeFileSync(path, state);
  return { root, slug, path };
}
function run(f, command, ...args) {
  return spawnSync("bun", [script, command, f.slug, ...args], {
    env: { ...process.env, PIPELINE_POSTS_ROOT: f.root }, encoding: "utf8",
  });
}

test("corrupt state blocks inspection and mutation without replacing the checkpoint", () => {
  for (const raw of ["{broken", "null", "[]", "{}", '{"last_complete_step":7}',
    '{"last_complete_step":5,"publish":{"blog":"unknown","wechat":"done"}}',
    '{"last_complete_step":5,"failed_step":{"step":99}}']) {
    const f = fixture(raw);
    for (const command of ["next", "init", "dump"]) {
      const result = run(f, command);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain("STATE_INVALID");
      expect(readFileSync(f.path, "utf8")).toBe(raw);
    }
  }
});

test("adding strategy to an existing checkpoint survives a fresh process", () => {
  const f = fixture(JSON.stringify({ last_complete_step: 2, publish: { blog: "pending", wechat: "pending" } }));
  expect(run(f, "init", "tutorial").status).toBe(0);
  expect(run(f, "strategy", "get").stdout.trim()).toBe("tutorial");
  expect(run(f, "next").stdout.trim()).toBe("3");
});

test("manual WeChat completion cannot manufacture a remote draft", () => {
  const f = fixture(JSON.stringify({
    last_complete_step: 6,
    publish: { blog: "done", wechat: "failed" },
    failed_step: { step: 6.2 },
    publish_result: { blog: { site_deployed: true, deployed_commit: "abc123" } },
  }));
  expect(run(f, "next").stdout.trim()).toBe("6.2");
  const before=readFileSync(f.path,"utf8");
  expect(run(f, "wechat", "done").status).not.toBe(0);
  expect(run(f, "next").stdout.trim()).toBe("6.2");
  expect(readFileSync(f.path,"utf8")).toBe(before);
});

test("blog completion cannot be asserted manually or inferred without deployment evidence", () => {
  const f = fixture(JSON.stringify({ last_complete_step: 6, publish: { blog: "done", wechat: "done" }, failed_step: null }));
  expect(run(f, "next").stdout.trim()).toBe("6");
  const manual = run(f, "blog", "done");
  expect(manual.status).not.toBe(0);
  expect(manual.stderr).toContain("derived from deployment evidence");
  expect(run(f, "next").stdout.trim()).toBe("6");
});

test("legacy checkpoint remains readable without rewriting during next", () => {
  const raw = JSON.stringify({ last_complete_step: 4 });
  const f = fixture(raw);
  expect(run(f, "next").stdout.trim()).toBe("5");
  expect(readFileSync(f.path, "utf8")).toBe(raw);
});

test("publication activity before build completion blocks without rewriting state", () => {
  for (const [blog, wechat, step] of [
    ["done", "pending", null], ["pending", "failed", null], ["failed", "pending", null],
    ["pending", "pending", 6.1], ["pending", "pending", 6.2], ["pending", "pending", 6],
  ]) {
    const raw = JSON.stringify({ last_complete_step: 2, publish: { blog, wechat }, failed_step: step == null ? null : { step } });
    const f = fixture(raw);
    for (const command of ["next", "init", "dump"]) {
      const result = run(f, command);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain("STATE_INVALID");
      expect(readFileSync(f.path, "utf8")).toBe(raw);
    }
  }
});

test("completed or blocked publication requires the Step 6 checkpoint", () => {
  for (const [blog, wechat] of [["done", "pending"], ["blocked", "pending"], ["pending", "done"]]) {
    const raw = JSON.stringify({ last_complete_step: 5, publish: { blog, wechat } });
    const f = fixture(raw);
    for (const command of ["next", "init", "dump"]) {
      const result = run(f, command);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain("STATE_INVALID");
      expect(readFileSync(f.path, "utf8")).toBe(raw);
    }
  }
});

test("publication failures after build completion remain resumable", () => {
  for (const [blog, wechat, step] of [["failed", "pending", 6.1], ["pending", "failed", 6.2], ["pending", "pending", 6]]) {
    const raw = JSON.stringify({ last_complete_step: 5, publish: { blog, wechat }, failed_step: { step } });
    const f = fixture(raw);
    const result = run(f, "next");
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(String(step));
    expect(readFileSync(f.path, "utf8")).toBe(raw);
  }
});

test("manual done cannot bypass gates or alter durable publication checkpoints", () => {
  for (const [checkpoint, blog, wechat] of [[6, "done", "failed"], [6, "blocked", "pending"], [6, "failed", "done"], [5, "pending", "failed"]]) {
    const f = fixture(JSON.stringify({ last_complete_step: checkpoint, publish: { blog, wechat }, failed_step: { step: 6.2 } }));
    for (const step of [4, 5]) {
      const before=readFileSync(f.path,"utf8");
      expect(run(f, "done", String(step)).status).not.toBe(0);
      expect(readFileSync(f.path,"utf8")).toBe(before);
      expect(run(f, "dump").status).toBe(0);
      const state = JSON.parse(readFileSync(f.path, "utf8"));
      expect(state.last_complete_step).toBe(checkpoint);
      expect(state.publish).toEqual({ blog, wechat });
      expect(state.failed_step).toEqual({step:6.2});
    }
  }
});

test("manual reopening cannot regress an already pushed checkpoint or reset a confirmed draft",()=>{
  const raw=JSON.stringify({last_complete_step:6,commit:"abc123",pushed:true,publish:{blog:"pending",wechat:"pending"}});
  const f=fixture(raw);
  expect(run(f,"fail","3","rewrite").status).not.toBe(0);
  expect(readFileSync(f.path,"utf8")).toBe(raw);
  const done=JSON.stringify({last_complete_step:6,publish:{blog:"done",wechat:"done"},publish_result:{blog:{site_deployed:true}}});
  const fx=fixture(done);
  expect(run(fx,"wechat","failed","retry").status).not.toBe(0);
  expect(readFileSync(fx.path,"utf8")).toBe(done);
});
