#!/usr/bin/env bun
/** Small state-v2 CLI used to resume the article workflow. */

import {
  initState, loadState, readState, saveState,
  nextStep, getPublishState, setStrategy,
} from "./state-lib.mjs";

const STRATEGIES = new Set(["reader-response", "tutorial", "news-digest"]);
const COMMANDS = new Set(["init", "get", "next", "done", "fail", "blog", "wechat", "dump", "strategy"]);

function usage() {
  process.stdout.write(`state.mjs <command> <date-slug> [args...]\n\ninit/get/next/dump: inspect or create state\ndone: retired; only a successful Gate may advance state\nfail: request recovery of a numeric Step 1-6\nblog: get（由发布与部署脚本记录状态，不允许手动声明 blocked/done）\nwechat: get (publication state is recorded by its owning script)\nstrategy: set|get (reader-response|tutorial|news-digest)\n`);
}

function fail(message) { process.stderr.write(`state.mjs: ${message}\n`); process.exit(1); }

const args = process.argv.slice(2);
if (args[0] === "--help" || args.length === 0) { usage(); process.exit(args.length ? 0 : 1); }
const cmd = args[0];
if (!COMMANDS.has(cmd)) fail(`unknown command ${cmd}`);
let slug = args[1];
let rest = args.slice(2);
if (slug === "--slug") { slug = args[2]; rest = args.slice(3); }
if (!slug || !/^\d{4}-\d{2}-\d{2}-[\p{L}\p{N}_-]+$/u.test(slug)) fail("missing or invalid <date-slug>");

switch (cmd) {
  case "init": if (rest[0] && !STRATEGIES.has(rest[0])) fail("invalid strategy"); initState(slug, rest[0]); process.stdout.write("ok\n"); break;
  case "get": process.stdout.write(`${loadState(slug)?.last_complete_step ?? 0}\n`); break;
  case "next": process.stdout.write(`${nextStep(slug)}\n`); break;
  case "done": {
    fail("manual completion is retired; run the owning Gate"); break;
  }
  case "fail": {
    const step = Number(rest[0]);
    const state=readState(slug);
    if (!state||!Number.isInteger(step)||step<1||step>Math.min(state.last_complete_step+1,6)) fail("fail must refer to an existing or next business phase");
    if (state.workflow_cursor?.stage === "publish" && (state.workflow_cursor.pending || state.workflow_cursor.wechatConfirmation)) fail("unresolved publication operation; reconcile before reopening a phase");
    if (step < 6 && (state.last_complete_step === 6 || Object.values(state.publish ?? {}).some(v => v !== "pending"))) fail("publication activity exists; preserve published checkpoints and use an explicit update/recovery task");
    const error = rest.slice(1).join(" ");
    if (!error) fail("explicit recovery reason required");
    // Request revalidation of the owning phase; retain the earlier durable checkpoint.
    delete state.workflow_cursor;
    state.failed_step = {step,error,at:new Date().toISOString()};
    saveState(slug,state); process.stdout.write(`ok: step ${step} failed\n`); break;
  }
  case "blog": {
    const action = rest[0];
    if (action === "done") fail("blog done is derived from deployment evidence; run reconcile-blog-deploy.mjs");
    else if (action === "blocked") fail("blog blocked requires actual publication evidence; use the owning publish/reconcile command");
    else if (action === "get") { process.stdout.write(`${getPublishState(slug).blog}\n`); break; }
    else fail("blog expects get");
    process.stdout.write(`ok: blog ${action}\n`); break;
  }
  case "wechat": {
    const action = rest[0];
    if (action === "done") fail("manual WeChat completion is retired; use the validated publication boundary");
    else if (action === "failed") fail("manual WeChat failure is retired; resume via advance.mjs and verify any existing draft");
    else if (action === "get") { process.stdout.write(`${getPublishState(slug).wechat}\n`); break; }
    else fail("wechat expects get");
    process.stdout.write(`ok: wechat ${action}\n`); break;
  }
  case "strategy": {
    const action = rest[0];
    if (action === "set") {
      if (!STRATEGIES.has(rest[1])) fail(`invalid strategy: ${rest[1] ?? "(missing)"}`);
      setStrategy(slug, rest[1]); process.stdout.write(`ok: strategy=${rest[1]}\n`);
    } else if (action === "get") process.stdout.write(`${loadState(slug)?.strategy ?? "unset"}\n`);
    else fail("strategy expects set|get");
    break;
  }
  case "dump": {
    const state = loadState(slug);
    if (!state) fail(`no state for ${slug}`);
    process.stdout.write(JSON.stringify(state, null, 2) + "\n"); break;
  }
}
