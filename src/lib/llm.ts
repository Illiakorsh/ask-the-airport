import "server-only";

/** Switch models here. The endpoint is OpenAI-compatible. */
export const MODELS = {
  chat: "gpt-oss-120b",
  chatFallbacks: ["glm-5.3-flash", "deepseek-v4.1-flash"],
  /** Fastest model returning valid ticket JSON in scripts/llm-bench.mjs (~245 ms with reasoning_effort "low"). */
  extract: ["glm-5.3-flash", "gpt-oss-120b", "deepseek-v4.1-flash"],
  embedding: "bge-m3",
  /**
   * Translation (Talk to staff). Benchmarked with scripts/translate-bench.mjs: deepseek-v4.1-flash with
   * thinking disabled answered in ~125 ms with no reasoning tokens; glm-5.3-flash with reasoning_effort "low"
   * (~160 ms, still some reasoning) is the fallback. gpt-oss-120b is kept for Q&A and ticket parsing.
   */
  translate: [
    { model: "deepseek-v4.1-flash", extra: { chat_template_kwargs: { enable_thinking: false }, reasoning_effort: "none" } },
    { model: "glm-5.3-flash", extra: { reasoning_effort: "low" } },
  ],
  /**
   * Translation on the Gemini API (free tier, OpenAI-compatible endpoint), used when GEMINI_API_KEY is set.
   * 3.5 Flash-Lite at "minimal" thinking answers fastest; 3.8 Flash at "low" (it has no "minimal") is the
   * fallback and gets a higher token limit because thinking counts against it. The 2.5 models are closed to
   * new API keys. GEMINI_TRANSLATE_MODEL overrides the first model without a code change.
   */
  translateGemini: [
    { model: process.env.GEMINI_TRANSLATE_MODEL || "gemini-3.5-flash-lite", extra: { reasoning_effort: "minimal" } },
    { model: "gemini-3.8-flash", extra: { reasoning_effort: "low", max_tokens: 1000 } },
  ],
} as const;

type Msg = { role: "system" | "user" | "assistant"; content: string };

function cfg() {
  const base = process.env.LLM_BASE_URL?.replace(/\/+$/, "");
  const key = process.env.LLM_API_KEY;
  if (!base || !key) return null;
  return { base, key };
}

export function llmConfigured(): boolean {
  return cfg() !== null;
}

/** An OpenAI-compatible chat endpoint. */
export type Endpoint = { base: string; key: string };

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";

/** Gemini API (OpenAI-compatible), or null without GEMINI_API_KEY. */
export function geminiEndpoint(): Endpoint | null {
  const key = process.env.GEMINI_API_KEY;
  return key ? { base: GEMINI_BASE, key } : null;
}

/** The organizers' endpoint from LLM_BASE_URL / LLM_API_KEY, or null. */
export function defaultEndpoint(): Endpoint | null {
  return cfg();
}

/** Tokens used by this server process (read by the evaluation harness through /api/eval/usage). */
const usage = { requests: 0, tokens: 0 };
export const usageTotals = () => ({ ...usage });

async function post(path: string, body: unknown, timeoutMs: number) {
  const c = cfg();
  if (!c) throw new Error("LLM not configured");
  const res = await fetch(`${c.base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  usage.requests++;
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
  const data = await res.json();
  usage.tokens += Number(data?.usage?.total_tokens ?? data?.usage?.prompt_tokens ?? 0);
  return data;
}

export type Effort = "low" | "medium" | "high";

/** Models known (at runtime) to reject `reasoning_effort`; we stop sending it to them. */
const noEffort = new Set<string>();

async function chatOnce(model: string, messages: Msg[], temperature: number, maxTokens: number, effort?: Effort) {
  const body: Record<string, unknown> = { model, messages, temperature, max_tokens: maxTokens };
  if (effort && !noEffort.has(model)) body.reasoning_effort = effort;
  try {
    return await post("/chat/completions", body, 45000);
  } catch (e) {
    // Endpoint may not accept reasoning_effort for this model: retry once without it.
    if (body.reasoning_effort && e instanceof Error && /HTTP 4\d\d/.test(e.message)) {
      noEffort.add(model);
      delete body.reasoning_effort;
      return post("/chat/completions", body, 45000);
    }
    throw e;
  }
}

/**
 * Chat completion. gpt-oss-120b is a reasoning model: reasoning tokens count against max_tokens and arrive in
 * message.reasoning_content, which we never return. A null answer or finish_reason "length" is a failure:
 * we retry once with a higher limit, then move to the next model.
 */
export async function chat(
  messages: Msg[],
  opts: { model?: string; temperature?: number; maxTokens?: number; effort?: Effort } = {},
): Promise<string> {
  const models = opts.model ? [opts.model] : [MODELS.chat, ...MODELS.chatFallbacks];
  const base = Math.max(2000, opts.maxTokens ?? 2000);
  let lastErr: unknown;
  for (const model of models) {
    for (const limit of [base, base * 2]) {
      try {
        const data = await chatOnce(model, messages, opts.temperature ?? 0.2, limit, opts.effort);
        const choice = data?.choices?.[0];
        const content: string | null | undefined = choice?.message?.content;
        if (choice?.finish_reason !== "length" && content && content.trim()) return content.trim();
        lastErr = new Error(`${model}: ${choice?.finish_reason === "length" ? "hit token limit" : "empty answer"}`);
      } catch (e) {
        lastErr = e;
        break; // transport/HTTP error: next model, not a bigger limit
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("LLM failed");
}

/** Pull the first JSON object out of a model answer (models sometimes wrap it in prose or fences). */
export function parseJsonObject<T>(text: string): T | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

/** Ask for strict JSON; tries each chat model until one returns parseable, valid JSON. */
export async function chatJSON<T>(
  messages: Msg[],
  validate: (x: unknown) => x is T,
  opts: { effort?: Effort; models?: readonly string[] } = {},
): Promise<T> {
  const effort = opts.effort ?? "low";
  let lastErr: unknown = new Error("no valid JSON");
  for (const model of opts.models ?? [MODELS.chat, ...MODELS.chatFallbacks]) {
    try {
      const text = await chat(messages, { model, temperature: 0, effort });
      const obj = parseJsonObject<unknown>(text);
      if (obj && validate(obj)) return obj;
      lastErr = new Error(`invalid JSON from ${model}`);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

export async function embed(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 64) {
    const data = await post("/embeddings", { model: MODELS.embedding, input: texts.slice(i, i + 64) }, 30000);
    const rows = (data?.data ?? []) as { index: number; embedding: number[] }[];
    rows.sort((a, b) => a.index - b.index).forEach((r) => out.push(r.embedding));
  }
  if (out.length !== texts.length) throw new Error("embedding count mismatch");
  return out;
}

/**
 * Streams answer text (never reasoning) from the first model that starts answering.
 * Each candidate carries its own extra body params (e.g. reasoning switched off).
 * Yields { model } once, then text deltas.
 */
export async function* chatStream(
  messages: Msg[],
  candidates: readonly { model: string; extra?: Record<string, unknown> }[],
  opts: { temperature?: number; maxTokens?: number; endpoint?: Endpoint } = {},
): AsyncGenerator<{ model: string } | string> {
  const c = opts.endpoint ?? cfg();
  if (!c) throw new Error("LLM not configured");
  let lastErr: unknown = new Error("no model answered");
  for (const cand of candidates) {
    let res: Response;
    try {
      res = await fetch(`${c.base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.key}` },
        body: JSON.stringify({
          model: cand.model,
          messages,
          temperature: opts.temperature ?? 0.1,
          max_tokens: opts.maxTokens ?? 600,
          stream: true,
          ...cand.extra,
        }),
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      });
    } catch (e) {
      lastErr = e;
      continue;
    }
    if (!res.ok || !res.body) {
      lastErr = new Error(`LLM HTTP ${res.status}`);
      continue;
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let started = false;
    let finish: string | null = null;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          let j: { choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[] };
          try {
            j = JSON.parse(data);
          } catch {
            continue;
          }
          const ch = j.choices?.[0];
          if (ch?.finish_reason) finish = ch.finish_reason;
          const delta = ch?.delta?.content;
          if (delta) {
            if (!started) {
              started = true;
              yield { model: cand.model };
            }
            yield delta;
          }
        }
      }
    } catch (e) {
      if (started) throw e;
      lastErr = e;
      continue;
    }
    if (started) {
      if (finish === "length") yield " …";
      return;
    }
    lastErr = new Error(`${cand.model}: empty answer`);
  }
  throw lastErr;
}
