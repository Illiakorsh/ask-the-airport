import { isAirportCode, AIRPORT_PROFILES } from "@/lib/airports";
import { chatJSON, llmConfigured } from "@/lib/llm";
import { retrieve, retrieveKeyword, type Hit } from "@/lib/retrieval";
import type { Fact, Locale } from "@/lib/types";

export const runtime = "nodejs";

const LANG: Record<Locale, string> = {
  en: "English", sk: "Slovak", uk: "Ukrainian", de: "German",
  fr: "French", es: "Spanish", zh: "Simplified Chinese", it: "Italian", pl: "Polish", pt: "Portuguese", cs: "Czech", hu: "Hungarian", tr: "Turkish",
};

type Answer = { answerable: boolean; answer: string; cited_ids: string[] };
const isAnswer = (x: unknown): x is Answer => {
  const o = x as Answer;
  return !!o && typeof o.answerable === "boolean" && typeof o.answer === "string" && Array.isArray(o.cited_ids);
};

const publicFact = (f: Fact) => ({
  id: f.id, text: f.text, source_url: f.source_url, source_name: f.source_name, retrieved_at: f.retrieved_at, lang: f.lang, original: f.original,
});

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { airport?: string; question?: string; locale?: Locale };
  const question = (body.question ?? "").trim().slice(0, 500);
  const locale: Locale = body.locale && body.locale in LANG ? body.locale : "en";
  if (!isAirportCode(body.airport) || !question) return Response.json({ error: "bad_request" }, { status: 400 });
  const airport = body.airport;

  // 1. Retrieve. If embeddings are down, fall back to keywords and show facts verbatim.
  let hits: Hit[] = [];
  let mode: "semantic" | "keyword" = "semantic";
  try {
    if (!llmConfigured()) throw new Error("no llm");
    hits = await retrieve(airport, question);
  } catch {
    mode = "keyword";
    hits = await retrieveKeyword(airport, question);
  }

  if (!hits.length) return Response.json({ status: "no_info", answer: null, citations: [] });
  if (mode === "keyword") return Response.json({ status: "offline", answer: null, citations: hits.map((h) => publicFact(h.fact)) });

  // 2. Answer only from the retrieved facts and cite their ids.
  const factsBlock = hits.map((h) => `[${h.fact.id}] ${h.fact.text}`).join("\n");
  const system = `You answer questions from a first-time air passenger about ${AIRPORT_PROFILES[airport].name}.
Use ONLY the facts below. Never use general knowledge, never guess, never add details that the facts do not state.
If the facts do not answer the question, set "answerable" to false.
Write the answer in ${LANG[locale]}, in plain simple words, at most 3 short sentences, no jargon.
Return ONLY JSON: {"answerable": boolean, "answer": string, "cited_ids": [fact ids you used]}

FACTS:
${factsBlock}`;
  try {
    const r = await chatJSON([{ role: "system", content: system }, { role: "user", content: question }], isAnswer, { effort: "low" });
    const valid = new Set(hits.map((h) => h.fact.id));
    const cited = r.cited_ids.filter((id) => valid.has(id));
    if (!r.answerable || !cited.length || !r.answer.trim()) return Response.json({ status: "no_info", answer: null, citations: [] });
    const citations = hits.filter((h) => cited.includes(h.fact.id)).map((h) => publicFact(h.fact));
    return Response.json({ status: "answer", answer: r.answer.trim(), citations });
  } catch {
    return Response.json({ status: "offline", answer: null, citations: hits.slice(0, 3).map((h) => publicFact(h.fact)) });
  }
}
