import { AIRPORT_PROFILES, isFullAirport } from "@/lib/airports";
import { getProfile, isAirportCode } from "@/lib/airport-index";
import { chatJSON, llmConfigured } from "@/lib/llm";
import { embedQuestion, retrieve, retrieveKeyword, type Hit } from "@/lib/retrieval";
import { mapCategory, mapCategoryScores } from "@/lib/map-category";
import type { PoiCategory } from "@/lib/poi";
import type { Fact, Locale } from "@/lib/types";
import type { FlightContext } from "@/lib/plan";
import { buildFlightFacts, type AnswerFact } from "@/lib/flight-facts";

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

const publicFact = (f: Fact): AnswerFact => ({
  id: f.id, text: f.text, source_url: f.source_url, source_name: f.source_name, retrieved_at: f.retrieved_at, lang: f.lang, original: f.original, kind: "airport",
});

function isFlightContext(x: unknown): x is FlightContext {
  const f = x as FlightContext;
  return !!f && typeof f.flightNumber === "string" && typeof f.scheduled === "string" && Array.isArray(f.steps);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { airport?: string; question?: string; locale?: Locale; flight?: unknown; evalModels?: string[] };
  // Evaluation only (scripts/eval): answer the same retrieval with several models. Ignored unless the
  // server runs with EVAL_MODE=1, which is never set on Vercel.
  const evalModels = process.env.EVAL_MODE === "1" && Array.isArray(body.evalModels) ? body.evalModels.filter((m) => typeof m === "string").slice(0, 3) : null;
  const question = (body.question ?? "").trim().slice(0, 500);
  const locale: Locale = body.locale && body.locale in LANG ? body.locale : "en";
  if (!isAirportCode(body.airport) || !question) return Response.json({ error: "bad_request" }, { status: 400 });
  const json = (o: object) => Response.json({ ...o, map });
  // Basic-guide airports: we hold no verified airport facts, so airport questions are never answered.
  // Questions about the passenger's own flight (time, gate, plan, rights) are, from the flight facts only.
  if (!isFullAirport(body.airport)) {
    const noMap = { category: null, gate: null };
    const flightFacts = isFlightContext(body.flight) ? buildFlightFacts(body.flight) : [];
    const none = () => Response.json({ status: "no_info", tier: "basic", answer: null, citations: [], map: noMap });
    if (!flightFacts.length || !llmConfigured()) return none();
    const name = getProfile(body.airport)?.name ?? body.airport;
    if (evalModels) {
      const results = Object.fromEntries(
        await Promise.all(evalModels.map(async (m) => [m, await answerFrom(flightFacts, question, locale, name, true, m).catch((e) => ({ status: "error", error: String(e) }))])),
      );
      return Response.json({ eval: true, tier: "basic", results, offered: flightFacts });
    }
    const r = await answerFrom(flightFacts, question, locale, name, true).catch(() => null);
    return r ? Response.json({ ...r, tier: "basic", map: noMap }) : none();
  }
  const airport = body.airport;

  // 1. Retrieve. If embeddings are down, fall back to keywords and show facts verbatim.
  let hits: Hit[] = [];
  let mode: "semantic" | "keyword" = "semantic";
  // Map link: which community-map filter the question is about (only picks a link, never an answer).
  const map: { category: PoiCategory | null; gate: string | null; scores?: unknown } = { category: null, gate: gateIn(question) };
  try {
    if (!llmConfigured()) throw new Error("no llm");
    const qv = await embedQuestion(question);
    const [h, cat] = await Promise.all([retrieve(airport, question, qv), mapCategory(qv).catch(() => null)]);
    hits = h;
    map.category = cat ?? (map.gate ? "gates" : null);
    if (process.env.NODE_ENV !== "production") map.scores = (await mapCategoryScores(qv)).slice(0, 3);
  } catch {
    mode = "keyword";
    hits = await retrieveKeyword(airport, question);
  }

  // Facts about the passenger's own flight (current status, gate, the app's timeline estimates, EU rights).
  // They are always offered to the model when a flight is loaded; airport facts stay retrieval-only.
  const flightFacts = isFlightContext(body.flight) ? buildFlightFacts(body.flight) : [];

  if (!hits.length && !flightFacts.length) return json({ status: "no_info", answer: null, citations: [] });
  if (mode === "keyword") {
    if (!hits.length) return json({ status: "no_info", answer: null, citations: [] });
    return json({ status: "offline", answer: null, citations: hits.map((h) => publicFact(h.fact)) });
  }

  // 2. Answer only from the given facts and cite their ids.
  const all: AnswerFact[] = [...flightFacts, ...hits.map((h) => publicFact(h.fact))];
  if (evalModels) {
    const results: Record<string, unknown> = {};
    for (const m of evalModels) {
      results[m] = await answerFrom(all, question, locale, AIRPORT_PROFILES[airport].name, false, m).catch((e) => ({ status: "error", error: String(e) }));
    }
    return json({ eval: true, mode, results, offered: all });
  }
  try {
    return json(await answerFrom(all, question, locale, AIRPORT_PROFILES[airport].name, false));
  } catch {
    if (!hits.length) return json({ status: "error", answer: null, citations: [] });
    return json({ status: "offline", answer: null, citations: hits.slice(0, 3).map((h) => publicFact(h.fact)) });
  }
}

/**
 * Answers only from the given facts and keeps only citations the model actually used. With
 * `flightOnly` (basic-guide airports) there are no airport facts at all, and anything about the
 * airport itself must come back as unanswerable.
 */
async function answerFrom(all: AnswerFact[], question: string, locale: Locale, airportName: string, flightOnly: boolean, model?: string) {
  const factsBlock = all.map((f) => `[${f.id}] ${f.text}`).join("\n");
  const system = `You answer questions from a first-time air passenger about ${flightOnly ? `their flight from ${airportName}` : airportName}.
Use ONLY the facts below. Never use general knowledge, never guess, never add details that the facts do not state.
Facts whose id starts with "flight-" describe the passenger's own flight right now; "law-" facts summarise EU passenger rights. Say "may be entitled" for rights. If you use a fact marked ESTIMATE, the answer itself must say the time is an estimate (e.g. "about 17:50, this is an estimate"). Mention a gate change if the facts state one.${
    flightOnly
      ? `\nThere are NO facts about the airport itself (places, services, shops, rules, where things are). If the question is about the airport rather than this flight, its times, gate, plan or rights, set "answerable" to false.`
      : ""
  }
If the facts do not answer the question, set "answerable" to false.
Write the answer in ${LANG[locale]}, in plain simple words, at most 3 short sentences, no jargon. Write clock times in 24-hour form (17:50), never AM/PM.
Return ONLY JSON: {"answerable": boolean, "answer": string, "cited_ids": [fact ids you used]}

FACTS:
${factsBlock}`;
  const r = await chatJSON([{ role: "system", content: system }, { role: "user", content: question }], isAnswer, { effort: "low", ...(model ? { models: [model] } : {}) });
  const valid = new Set(all.map((f) => f.id));
  const cited = r.cited_ids.filter((id) => valid.has(id));
  if (!r.answerable || !cited.length || !r.answer.trim()) return { status: "no_info" as const, answer: null, citations: [] };
  return { status: "answer" as const, answer: r.answer.trim(), citations: all.filter((f) => cited.includes(f.id)) };
}

/** A gate reference written in the question, e.g. "gate C35" / "Gate B 32" / "brána 4". */
function gateIn(q: string): string | null {
  const m = q.match(/(?:^|[^\p{L}])(?:gate|gates|brána|bráne|gaten?|ворота|гейт\p{L}*|вихід|porte|puerta|cancello|bramk\p{L}*|portão|kapu|kapı\p{L}*|登机口)\s*(?:no\.?\s*)?([A-Z]?\s?\d{1,3}[A-Z]?|[A-Z])(?![\p{L}\d])/iu);
  return m ? m[1].replace(/\s+/g, "").toUpperCase() : null;
}
