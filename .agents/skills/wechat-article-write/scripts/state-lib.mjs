#!/usr/bin/env bun
/**
 * 流水线状态库 — v2（支持 Step 6 博客/微信子状态）
 *
 * 状态结构:
 *   {
 *     slug, started_at,
 *     last_complete_step: number,   // phase-level durable checkpoint; 1-6（Step 6 表示至少一项发布完成）
 *     publish: {
 *       blog: "done" | "blocked" | "failed" | "pending",
 *       wechat: "done" | "failed" | "pending"
 *     },
 *     failed_step: { step, error, at } | null
 *   }
 *
 * Step 0: 尚未开始；Step 1: Research + Understanding 完成；Step 2: Draft checkpoint；
 * Step 3-5: 对应完成 phase；Step 6: 发布（至少一项进入发布状态）
 * nextStep() 仅在博客 done + site_deployed=true + 微信 done 时返回 "done"
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";
import { statePath } from "./path-resolver.mjs";

const DEFAULT_PUBLISH = { blog: "pending", wechat: "pending" };
const RESERVED_STATE_KEYS = new Set([
  "slug",
  "started_at",
  "last_complete_step",
  "publish",
  "failed_step",
  "workflow_cursor",
]);

function applyExtra(state, extra = {}) {
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (RESERVED_STATE_KEYS.has(key)) continue;
    // blog 与 wechat 各自写自己的详细发布状态；整体覆盖会让先完成的一轨丢失。
    if (key === "publish_result" && value !== null && typeof value === "object" && !Array.isArray(value)) {
      const previous = state.publish_result;
      state.publish_result = {
        ...(previous !== null && typeof previous === "object" && !Array.isArray(previous) ? previous : {}),
        ...value,
      };
      continue;
    }
    state[key] = value;
  }
}

/** 加载已有状态，不存在则返回 null */
export function loadState(slug) {
  const state = readState(slug);
  if (!state) return null;
  let changed = false;
  if (state.slug !== slug) {
    state.slug = slug;
    changed = true;
  }
  if (!state.publish) {
    state.publish = { ...DEFAULT_PUBLISH };
    changed = true;
  }
  if (changed) saveState(slug, state);
  return state;
}

/** Read existing state without performing the v1→v2 migration write. */
export function readState(slug) {
  const p = statePath(slug);
  if (!existsSync(p)) return null;
  try {
    const state = JSON.parse(readFileSync(p, "utf8"));
    if (!state || typeof state !== "object" || Array.isArray(state)
      || !Number.isInteger(state.last_complete_step)
      || state.last_complete_step < 0 || state.last_complete_step > 6
      || (state.publish !== undefined && (!state.publish
        || !["pending", "done", "blocked", "failed"].includes(state.publish.blog)
        || !["pending", "done", "failed"].includes(state.publish.wechat)))
      || (state.failed_step != null && ![1, 2, 3, 4, 5, 6, 6.1, 6.2].includes(state.failed_step.step))) {
      throw new Error("invalid business checkpoint");
    }
    const publish = state.publish ?? DEFAULT_PUBLISH;
    if (state.last_complete_step < 5 && (publish.blog !== "pending"
      || publish.wechat !== "pending" || state.failed_step?.step >= 6)) {
      throw new Error("publication activity requires completed Step 5");
    }
    if (state.last_complete_step !== 6 && (["done", "blocked"].includes(publish.blog)
      || publish.wechat === "done")) {
      throw new Error("completed or blocked publication requires Step 6 checkpoint");
    }
    return state;
  } catch (error) {
    throw new Error(`STATE_INVALID: ${p}: ${error.message}; restore the last valid state before resuming; existing artifacts must be preserved`);
  }
}

/** 写状态文件（自动创建目录） */
export function saveState(slug, state) {
  const p = statePath(slug);
  mkdirSync(dirname(p), { recursive: true });
  const temporary = p + "." + randomUUID() + ".tmp";
  try { writeFileSync(temporary, JSON.stringify(state, null, 2) + "\n", {mode:0o600}); renameSync(temporary,p); }
  finally { rmSync(temporary,{force:true}); }
}

/** 初始化状态（如果不存在）；可按需携带初始 strategy（Step 0 选定） */
export function initState(slug, strategy) {
  const existing = loadState(slug);
  if (existing) {
    // v1→v2 迁移: 补 publish 字段
    if (!existing.publish) existing.publish = { ...DEFAULT_PUBLISH };
    if (strategy && !existing.strategy) {
      existing.strategy = strategy;
      saveState(slug, existing);
    }
    return existing;
  }
  const state = {
    slug,
    started_at: new Date().toISOString(),
    last_complete_step: 0,
    publish: { ...DEFAULT_PUBLISH },
    failed_step: null,
  };
  if (strategy) state.strategy = strategy;
  saveState(slug, state);
  return state;
}

/** 显式设置当前文章的写作策略（Step 0）。返回 false 表示策略名不合法。 */
export function setStrategy(slug, name) {
  const state = initState(slug);
  state.strategy = name;
  saveState(slug, state);
  return true;
}

/** Gate prerequisites are checked before side effects, and again at the durable state transition. */
export function assertStepPrerequisite(slug, step) {
  const state = readState(slug);
  if (!Number.isInteger(step) || step < 1 || step > 6) throw Error("invalid Gate step");
  if ((state?.last_complete_step ?? 0) < step - 1) throw Error(`Step ${step} requires completed Step ${step - 1}`);
  return state;
}

/** Only an owning Gate may advance Steps 1-5. Publication has its own transitions. */
export function markStepDone(slug, step, extra = {}) {
  if (step === 6) throw Error("Step 6 requires channel-specific publication evidence");
  assertStepPrerequisite(slug, step);
  const state = initState(slug);
  // Revalidating upstream artifacts must not erase durable publication progress.
  const hasPublicationActivity = state.last_complete_step === 6 || Object.values(state.publish).some(status => status !== "pending");
  state.last_complete_step = step < 6 && hasPublicationActivity
    ? Math.max(state.last_complete_step, step) : step;
  state.failed_step = null;
  applyExtra(state, extra);
  saveState(slug, state);
  return true;
}

/** 标记某一步失败 */
export function markStepFailed(slug, step, error) {
  if (step >= 6) assertStepPrerequisite(slug, 6);
  const state = initState(slug);
  // A failed later probe must not erase a confirmed external operation.
  if (step === 6.1 && state.publish.blog === "done" && state.publish_result?.blog?.site_deployed === true) return false;
  if (step === 6.2 && state.publish.wechat === "done") return false;
  state.failed_step = { step, error, at: new Date().toISOString() };
  // 同时写 publish 子状态（如果是 Step 6.1/6.2）
  if (step === 6.1) state.publish = { ...state.publish, blog: "failed" };
  if (step === 6.2) state.publish = { ...state.publish, wechat: "failed" };
  saveState(slug, state);
  return true;
}

/** Local commit is durable evidence, not a pushed or deployed article. */
export function markBlogCommitted(slug,extra={}) {
  assertStepPrerequisite(slug,6);
  const state=initState(slug);
  if(state.publish.blog==="done")throw Error("cannot replace confirmed publication");
  state.last_complete_step=6;state.failed_step=null;
  state.publish={...state.publish,blog:"pending"};
  applyExtra(state,extra);saveState(slug,state);return true;
}

/** 记录博客 commit 已推送，但 Pages 尚未确认部署。 */
export function markBlogPushed(slug, extra = {}) {
  assertStepPrerequisite(slug, 6);
  const state = initState(slug);
  state.last_complete_step = 6;
  state.failed_step = null;
  state.publish = { ...state.publish, blog: "pending" };
  applyExtra(state, extra);
  saveState(slug, state);
  return true;
}

/** 标记博客发布被阻塞；保留已完成的 commit/push 事实供恢复。 */
export function markBlogBlocked(slug, extra = {}) {
  assertStepPrerequisite(slug, 6);
  const state = initState(slug);
  state.last_complete_step = 6;
  state.failed_step = null;
  state.publish = { ...state.publish, blog: "blocked" };
  applyExtra(state, extra);
  saveState(slug, state);
  return true;
}

/** 标记博客已完成：仅用于确认 Pages deploy 且最终 URL 可达之后。 */
export function markBlogDone(slug, { extra = {} } = {}) {
  assertStepPrerequisite(slug, 6);
  const state = initState(slug);
  state.last_complete_step = 6;
  state.failed_step = null;
  state.publish = { ...state.publish, blog: "done" };
  applyExtra(state, extra);
  delete state.push_error;delete state.resume_file;delete state.local_only;delete state.no_push;
  saveState(slug, state);
  return true;
}

/** 标记微信发布完成 */
export function markWechatDone(slug, extra = {}) {
  assertStepPrerequisite(slug, 6);
  const state = initState(slug);
  state.last_complete_step = 6;
  state.failed_step = null;
  state.publish = { ...state.publish, wechat: "done" };
  applyExtra(state, extra);
  saveState(slug, state);
  return true;
}

/** 标记微信发布失败 */
export function markWechatFailed(slug, error) {
  assertStepPrerequisite(slug, 6);
  const state = initState(slug);
  if (state.publish.wechat === "done") return false;
  state.publish = { ...state.publish, wechat: "failed" };
  state.failed_step = { step: 6.2, error, at: new Date().toISOString() };
  saveState(slug, state);
  return true;
}

/** 获取下一个应执行的步骤编号 */
export function nextStep(slug) {
  const state = readState(slug);
  if (!state) return 1;

  // 有失败步骤 → 从失败步骤恢复
  if (state.failed_step) return state.failed_step.step;

  const pub = state.publish ?? DEFAULT_PUBLISH;
  const blogDeploymentVerified = pub.blog === "done" && state.publish_result?.blog?.site_deployed === true;
  const allDone = state.last_complete_step >= 6 && blogDeploymentVerified && pub.wechat === "done";

  // Step 6 只有在博客部署证据与微信发布都完成后才真正结束。
  if (allDone) return "done";

  // 如果 Step 5 完成但发布未全部完成 → 返回 6
  if (state.last_complete_step >= 6) return 6;

  // 如果发布部分完成但 last_complete_step < 6，需要补足
  if ((pub.blog !== "pending" || pub.wechat !== "pending") && state.last_complete_step < 6) {
    return 6;
  }

  return Math.min(state.last_complete_step + 1, 6);
}

/** 检查流水线是否全部完成 */
export function isComplete(slug) {
  return nextStep(slug) === "done";
}

/** 获取发布子状态 */
export function getPublishState(slug) {
  const state = readState(slug);
  if (!state) return { ...DEFAULT_PUBLISH };
  return state.publish ?? { ...DEFAULT_PUBLISH };
}
