// Shared evaluation harness: rate limit, hard token budget, retries, resumable JSONL results.
//
// Uses the PERSONAL key LLM_EVAL_API_KEY (never the team key LLM_API_KEY) for every call it makes, and
// talks to a local evaluation server (scripts/eval/server.sh) that runs the app's real pipeline with the
// same personal key. Budget = tokens of the harness's own calls + tokens reported by that server.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
export const BASE = (env.LLM_EVAL_BASE_URL || env.LLM_BASE_URL || "").replace(/\/+$/, "");
const KEY = env.LLM_EVAL_API_KEY;
if (!KEY) throw new Error("LLM_EVAL_API_KEY missing in .env.local (the evaluation never uses the team key)");
export const EVAL_SERVER = process.env.EVAL_SERVER ?? "http://localhost:3200";

// EVAL_OUT=eval-pilot/ with EVAL_LIMIT=3 runs a small pilot of every phase into its own folder.
export const OUT = new URL(`../../${process.env.EVAL_OUT ?? "eval/"}`, import.meta.url);
mkdirSync(new URL("results/", OUT), { recursive: true });

/* ---------- limits ---------- */
// Personal key: 60 requests and 1M tokens per minute. We stay at a third of the request rate.
export const RPM = Number(process.env.EVAL_RPM ?? 20);
const PARALLEL = Number(process.env.EVAL_PARALLEL ?? 2);
export const BUDGET = Number(process.env.EVAL_BUDGET ?? 60_000_000);

const statePath = new URL("state.json", OUT);
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : { harnessTokens: 0, serverTokensBase: 0, requests: 0, byPhase: {} };
let serverSeen = 0; // tokens the current server process reported
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 1));

export async function serverTokens() {
  try {
    const r = await fetch(`${EVAL_SERVER}/api/eval/usage`).then((x) => x.json());
    // A restarted server starts from 0 again: fold what we saw before into the base.
    if (r.tokens < serverSeen) state.serverTokensBase += serverSeen;
    serverSeen = r.tokens;
    return state.serverTokensBase + serverSeen;
  } catch {
    return state.serverTokensBase + serverSeen;
  }
}
export async function tokensUsed() {
  return state.harnessTokens + (await serverTokens());
}
export class BudgetExceeded extends Error {}
let stopAt = BUDGET;
/** Phase allotments: each phase stops at its own ceiling so later phases keep their share. */
export function setCeiling(tokens) {
  stopAt = Math.min(BUDGET, tokens);
}
export async function checkBudget() {
  const used = await tokensUsed();
  if (used >= stopAt) throw new BudgetExceeded(`token ceiling reached: ${used} of ${stopAt}`);
  return used;
}

/* ---------- pacing: one slot every 60/RPM seconds, at most PARALLEL in flight ---------- */
let next = 0;
let inFlight = 0;
const waiters = [];
export async function slot(weight = 1) {
  while (inFlight >= PARALLEL) await new Promise((r) => waiters.push(r));
  inFlight++;
  const now = Date.now();
  const at = Math.max(now, next);
  next = at + (60000 / RPM) * weight;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
  state.requests += weight;
}
export function release() {
  inFlight--;
  waiters.shift()?.();
}

let backoffUntil = 0;
async function withRetry(fn, label) {
  for (let attempt = 1; ; attempt++) {
    if (Date.now() < backoffUntil) await new Promise((r) => setTimeout(r, backoffUntil - Date.now()));
    try {
      return await fn();
    } catch (e) {
      const msg = String(e?.message ?? e);
      const rate = /429|rate limit|max_parallel/i.test(msg);
      if (rate) backoffUntil = Date.now() + 60000; // whole harness pauses a minute on any 429
      if (attempt >= 4) throw new Error(`${label}: ${msg}`);
      await new Promise((r) => setTimeout(r, rate ? 61000 : attempt * 5000));
    }
  }
}

/** One chat call on the personal key. Returns { text, tokens }. */
export async function chat(model, messages, { maxTokens = 1500, temperature = 0.2, json = false, phase = "misc" } = {}) {
  await checkBudget();
  const body = { model, messages, max_tokens: maxTokens, temperature };
  if (model === "deepseek-v4.1-flash") Object.assign(body, { chat_template_kwargs: { enable_thinking: false }, reasoning_effort: "none" });
  else body.reasoning_effort = "low";
  await slot();
  try {
    return await withRetry(async () => {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120000),
      });
      const j = await res.json().catch(() => ({}));
      const tokens = j?.usage?.total_tokens ?? 0;
      state.harnessTokens += tokens;
      state.byPhase[phase] = (state.byPhase[phase] ?? 0) + tokens;
      save();
      if (!res.ok) throw new Error(`HTTP ${res.status} ${JSON.stringify(j).slice(0, 160)}`);
      const text = j?.choices?.[0]?.message?.content ?? "";
      if (!text.trim()) throw new Error("empty answer");
      if (json) {
        const parsed = parseJson(text);
        if (!parsed) throw new Error("no JSON in answer");
        return { json: parsed, tokens };
      }
      return { text: text.trim(), tokens };
    }, `${model}`);
  } finally {
    release();
  }
}

/** The app's own /api/ask on the evaluation server (personal key). An answer costs ~2 requests: embed + chat per model. */
export async function appAsk(body, phase = "app") {
  await checkBudget();
  const weight = 1 + (body.evalModels?.length ?? 1);
  await slot(weight);
  try {
    return await withRetry(async () => {
      const before = await serverTokens();
      const res = await fetch(`${EVAL_SERVER}/api/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(240000) });
      const j = await res.json();
      const after = await serverTokens();
      state.byPhase[phase] = (state.byPhase[phase] ?? 0) + Math.max(0, after - before);
      save();
      if (!res.ok) throw new Error(`app HTTP ${res.status}`);
      return j;
    }, "app");
  } finally {
    release();
  }
}

export function parseJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const c = fenced ? fenced[1] : text;
  for (const [o, cl] of [["{", "}"], ["[", "]"]]) {
    const s = c.indexOf(o);
    const e = c.lastIndexOf(cl);
    if (s >= 0 && e > s) {
      try {
        return JSON.parse(c.slice(s, e + 1));
      } catch {}
    }
  }
  return null;
}

/* ---------- resumable results ---------- */
export function results(name) {
  const path = new URL(`results/${name}.jsonl`, OUT);
  const done = new Map();
  if (existsSync(path)) for (const line of readFileSync(path, "utf8").split("\n")) if (line) { const r = JSON.parse(line); done.set(r.id, r); }
  return {
    done,
    add(r) {
      done.set(r.id, r);
      appendFileSync(path, JSON.stringify(r) + "\n");
    },
  };
}

/** Runs items with the shared pacing; stops cleanly at the budget ceiling. */
export async function runAll(items, worker, { label }) {
  if (process.env.EVAL_LIMIT) items = items.slice(0, Number(process.env.EVAL_LIMIT));
  let i = 0;
  let stopped = null;
  const t0 = Date.now();
  const lanes = Array.from({ length: Number(process.env.EVAL_PARALLEL ?? 2) }, async () => {
    while (i < items.length && !stopped) {
      const item = items[i++];
      try {
        await worker(item);
      } catch (e) {
        if (e instanceof BudgetExceeded) stopped = e.message;
        else console.error(`[${label}] ${item.id}: ${String(e.message ?? e).slice(0, 200)}`);
      }
      if (i % 25 === 0) console.log(`[${label}] ${i}/${items.length} · ${Math.round((Date.now() - t0) / 60000)} min · tokens ${(await tokensUsed()).toLocaleString()}`);
    }
  });
  await Promise.all(lanes);
  if (stopped) console.log(`[${label}] stopped early: ${stopped}`);
  return { stopped };
}

export const LANGS = { en: "English", sk: "Slovak", uk: "Ukrainian", de: "German" };
export const MODELS = ["gpt-oss-120b", "glm-5.3-flash", "deepseek-v4.1-flash"];
/** The judge is always a different model from the one that answered. */
export const judgeFor = (m) => (m === "deepseek-v4.1-flash" ? "glm-5.3-flash" : "deepseek-v4.1-flash");

/** Every airport fact, as the app sees it (all JSON files of the airport folder except map data). */
export function loadFacts(code) {
  const dir = new URL(`../../data/airports/${code.toLowerCase()}/`, import.meta.url);
  const out = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "poi.json").sort())
    for (const x of JSON.parse(readFileSync(new URL(f, dir), "utf8")).facts ?? []) out.push(x);
  return out;
}
