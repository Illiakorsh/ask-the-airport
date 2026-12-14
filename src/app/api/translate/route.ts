import { MODELS, chatStream, defaultEndpoint, geminiEndpoint } from "@/lib/llm";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { Locale } from "@/lib/types";

export const runtime = "nodejs";

const LANG: Record<Locale, string> = {
  en: "English", sk: "Slovak", uk: "Ukrainian", de: "German",
  fr: "French", es: "Spanish", zh: "Simplified Chinese", it: "Italian", pl: "Polish", pt: "Portuguese", cs: "Czech", hu: "Hungarian", tr: "Turkish",
};
const isLocale = (x: unknown): x is Locale => typeof x === "string" && x in LANG;

/**
 * Per-IP limits that protect the free Gemini quota. A real staff conversation takes a handful of calls
 * (one sentence, a few replies), so these leave plenty of room for a passenger.
 */
const LIMITS = [
  { limit: 8, ms: 60_000 },
  { limit: 60, ms: 24 * 60 * 60_000 },
];

/** Gemini when GEMINI_API_KEY is set, otherwise the organizers' endpoint (local runs with the old key). */
function provider() {
  const gemini = geminiEndpoint();
  if (gemini) return { endpoint: gemini, models: MODELS.translateGemini };
  const fallback = defaultEndpoint();
  return fallback ? { endpoint: fallback, models: MODELS.translate } : null;
}

function toStaffPrompt(to: Locale) {
  return `Rewrite the passenger's message as ONE short, polite sentence (two at most) that an airport staff member can read quickly, in ${LANG[to]}. Start politely (e.g. "Excuse me"). Keep every concrete detail (flight number, gate, wheelchair, etc.). Do not add facts. Use the standard spelling of ${LANG[to]} with all diacritics. Write clock times in 24-hour form (15:00), never AM/PM. Output only the sentence.`;
}

function fromStaffPrompt(to: Locale, from: Locale | null, question: string) {
  return `You help a first-time air passenger understand an airport staff member.
The passenger asked staff: "${question || "(question not given)"}"
The user message is the staff member's SPOKEN reply${from ? ` in ${LANG[from]}` : ""}, captured by speech recognition or typed quickly on a foreign keyboard: fragments, missing punctuation and missing diacritics (e.g. "Gepack" = "Gepäck", "prepazke" = "prepážke") are normal.

Write what the staff member MEANS, as a natural answer to the passenger's question, in ${LANG[to]}: one or two short, simple sentences. Translate the meaning, not word for word. Do not add advice or facts that were not said.
Keep every direction, place, time, gate, desk/counter number, bus number or other number exactly as said, and wrap each of them in **double asterisks** (e.g. **gate C34**, **counter 3**, **10 minutes**, **turn left**).
If the reply cannot be understood with confidence on its own (for example it only says "there" or "over there" without saying where, or is garbled), start your output with [UNCLEAR] and then say in one short sentence what was said and what is missing. Never guess a place.
Write any clock time in 24-hour form (e.g. "3 pm" becomes **15:00**), never AM/PM.
Write in the standard script and spelling of ${LANG[to]} (Cyrillic for Ukrainian, Chinese characters for Chinese). Output only the text, no quotes.`;
}

/** Which service translates, so the client can say so next to the composer. Never returns a key or URL. */
export function GET() {
  const gemini = geminiEndpoint() !== null;
  const any = gemini || defaultEndpoint() !== null;
  return Response.json({ provider: gemini ? "gemini" : any ? "other" : null }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Streams plain text. to_staff: passenger message -> polite sentence in the airport's language.
 * from_staff: staff reply (+ the passenger's question) -> meaning in the passenger's language.
 * Only timings and the model name are logged, never the text or the IP.
 * Limited per IP (LIMITS); over the limit it answers 429 with Retry-After, which the client shows as
 * "Translation is not available right now. Use a ready-made phrase."
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { mode?: string; text?: string; to?: string; from?: string; question?: string };
  const text = (b.text ?? "").trim().slice(0, 600);
  if (!text || !isLocale(b.to) || (b.mode !== "to_staff" && b.mode !== "from_staff")) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const prov = provider();
  if (!prov) return Response.json({ error: "unavailable" }, { status: 503 });
  const wait = rateLimit("translate", clientIp(req), LIMITS);
  if (wait !== null) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(wait) } });
  }
  const system =
    b.mode === "to_staff"
      ? toStaffPrompt(b.to)
      : fromStaffPrompt(b.to, isLocale(b.from) ? b.from : null, (b.question ?? "").trim().slice(0, 300));

  const t0 = Date.now();
  const gen = chatStream(
    [
      { role: "system", content: system },
      { role: "user", content: text },
    ],
    prov.models,
    { temperature: 0.1, maxTokens: 300, endpoint: prov.endpoint },
  );
  // Wait for the first token before answering, so a total failure can still return 503.
  let first: IteratorResult<{ model: string } | string>;
  try {
    first = await gen.next();
  } catch (e) {
    // The message is a status or model name only (see chatStream), never the passenger's text.
    console.warn(`[translate] mode=${b.mode} failed: ${e instanceof Error ? e.message : "unknown"}`);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  if (first.done) return Response.json({ error: "unavailable" }, { status: 503 });
  const model = typeof first.value === "string" ? "?" : first.value.model;
  const ttft = Date.now() - t0;
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      if (typeof first.value === "string") controller.enqueue(enc.encode(first.value));
      try {
        for await (const chunk of gen) if (typeof chunk === "string") controller.enqueue(enc.encode(chunk));
      } catch {
        controller.enqueue(enc.encode(" …"));
      }
      console.info(`[translate] mode=${b.mode} model=${model} first_token_ms=${ttft} total_ms=${Date.now() - t0}`);
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Model": model, "X-First-Token-Ms": String(ttft) },
  });
}
