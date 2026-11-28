import { chat, llmConfigured } from "@/lib/llm";
import type { Locale } from "@/lib/types";

export const runtime = "nodejs";

const LANG: Record<Locale, string> = {
  en: "English", sk: "Slovak", uk: "Ukrainian", de: "German",
  fr: "French", es: "Spanish", zh: "Simplified Chinese", it: "Italian", pl: "Polish", pt: "Portuguese", cs: "Czech", hu: "Hungarian", tr: "Turkish",
};
const isLocale = (x: unknown): x is Locale => typeof x === "string" && x in LANG;

/**
 * to_staff:   passenger's question -> one short, polite sentence in the airport's language.
 * from_staff: staff reply -> passenger's language, faithfully, no additions.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { mode?: string; text?: string; to?: string; from?: string };
  const text = (b.text ?? "").trim().slice(0, 600);
  if (!text || !isLocale(b.to) || (b.mode !== "to_staff" && b.mode !== "from_staff")) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (!llmConfigured()) return Response.json({ error: "unavailable" }, { status: 503 });
  const system =
    b.mode === "to_staff"
      ? `Rewrite the passenger's message as ONE short, polite sentence (or two at most) that an airport staff member can read quickly, in ${LANG[b.to]}. Start politely (e.g. "Excuse me"). Keep every concrete detail (flight number, gate, wheelchair, etc.). Do not add facts. Output only the sentence.`
      : `Translate what an airport staff member said into ${LANG[b.to]} for a passenger. Translate faithfully and simply; do not add advice or details. If the text is unclear or garbled (speech recognition errors), translate what is there and add "(unclear)" in ${LANG[b.to]}. Output only the translation.`;
  try {
    const out = await chat([{ role: "system", content: system }, { role: "user", content: text }], { effort: "low", temperature: 0.1 });
    return Response.json({ text: out.replace(/^["“„]|["”“]$/g, "").trim() });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
