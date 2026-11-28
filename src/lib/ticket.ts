import "server-only";
import type { Ticket } from "./types";
import { AIRPORTS } from "./geo";
import { MODELS, chatJSON, llmConfigured } from "./llm";

const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

function inferYear(month: number, day: number, now = new Date()): number {
  const y = now.getUTCFullYear();
  const candidate = Date.UTC(y, month - 1, day);
  // Tickets are for the future; a date more than ~2 months in the past belongs to next year.
  return candidate < now.getTime() - 60 * 86400000 ? y + 1 : y;
}

/** IATA Bar Coded Boarding Pass (BCBP) mandatory fields, if the PDF contains the raw barcode string. */
function parseBcbp(text: string): Partial<Ticket> | null {
  const m = text.match(/M1.{18}.([A-Z0-9 ]{7})([A-Z]{3})([A-Z]{3})([A-Z0-9 ]{3})(\d{4}[A-Z ]?)(\d{3})/);
  if (!m) return null;
  const carrier = m[4].trim();
  const flight = String(Number(m[5].slice(0, 4)));
  const julian = Number(m[6]);
  const now = new Date();
  let date = new Date(Date.UTC(now.getUTCFullYear(), 0, julian));
  if (date.getTime() < now.getTime() - 60 * 86400000) date = new Date(Date.UTC(now.getUTCFullYear() + 1, 0, julian));
  return {
    flightNumber: `${carrier}${flight}`,
    origin: m[2],
    destination: m[3],
    date: date.toISOString().slice(0, 10),
  };
}

/** Deterministic fallback parser; works without the LLM for common ticket layouts. */
export function parseTicketPattern(raw: string): Partial<Ticket> {
  const text = raw.replace(/\s+/g, " ").toUpperCase();
  const out: Partial<Ticket> = { ...parseBcbp(raw.toUpperCase()) };

  if (!out.flightNumber) {
    const labelled = text.match(/FLIGHT(?: NUMBER| NO\.?)?[:\s]+([A-Z0-9]{2})\s?(\d{1,4})\b/);
    const any = text.match(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{2,4})\b/);
    const f = labelled ?? any;
    if (f) out.flightNumber = `${f[1]}${f[2]}`;
  }

  if (!out.date) {
    const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    const eu = text.match(/\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/);
    const named = text.match(/\b(\d{1,2})\s?(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?\s?(20\d{2})?\b/);
    if (iso) out.date = `${iso[1]}-${iso[2]}-${iso[3]}`;
    else if (eu) out.date = `${eu[3]}-${pad(Number(eu[2]))}-${pad(Number(eu[1]))}`;
    else if (named) {
      const mo = MONTHS[named[2]];
      const d = Number(named[1]);
      const y = named[3] ? Number(named[3]) : inferYear(mo, d);
      out.date = `${y}-${pad(mo)}-${pad(d)}`;
    }
  }

  const dep = text.match(/(?:DEPARTURE|DEPARTS|DEP\.?|ODLET|ABFLUG)(?: TIME)?[:\s]+(\d{1,2}):(\d{2})/);
  const anyTime = text.match(/\b(\d{1,2}):(\d{2})\b/);
  const t = dep ?? anyTime;
  if (t) out.scheduledDeparture = `${pad(Number(t[1]))}:${t[2]}`;

  if (!out.origin) {
    const route = text.match(/\b([A-Z]{3})\s?(?:-|–|→|>|TO)\s?([A-Z]{3})\b/);
    if (route && AIRPORTS[route[1]] && AIRPORTS[route[2]]) {
      out.origin = route[1];
      out.destination = route[2];
    } else {
      const from = text.match(/FROM[:\s]+(?:[A-Z .()-]*?\()?([A-Z]{3})\b/);
      const to = text.match(/\bTO[:\s]+(?:[A-Z .()-]*?\()?([A-Z]{3})\b/);
      if (from && AIRPORTS[from[1]]) out.origin = from[1];
      if (to && AIRPORTS[to[1]]) out.destination = to[1];
      if (!out.origin) {
        const codes = [...text.matchAll(/\b([A-Z]{3})\b/g)].map((x) => x[1]).filter((c) => AIRPORTS[c]);
        if (codes[0]) out.origin = codes[0];
        if (codes[1] && !out.destination) out.destination = codes[1];
      }
    }
  }

  if (/HAND (BAGGAGE|LUGGAGE) ONLY|CABIN BAG(GAGE)? ONLY|NO CHECKED (BAG|BAGGAGE)|CHECKED BAG(GAGE)?S?[:\s]+(0|NONE|NO)\b/.test(text)) out.checkedBaggage = false;
  else if (/CHECKED BAG(GAGE)?S?[:\s]+(\d+ ?X|1|2|3|YES|\d+ ?KG)|BAG DROP|HOLD BAG/.test(text)) out.checkedBaggage = true;

  return out;
}

function isLlmTicket(x: unknown): x is {
  flight_number: string | null;
  date: string | null;
  origin: string | null;
  destination: string | null;
  scheduled_departure: string | null;
  checked_baggage: boolean | null;
  airline: string | null;
} {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return "flight_number" in o && "date" in o && "origin" in o;
}

const SYSTEM = `You extract flight details from the text of an airline ticket or boarding pass.
Return ONLY a JSON object with exactly these keys:
{"flight_number": string|null, "date": "YYYY-MM-DD"|null, "origin": IATA 3-letter code|null, "destination": IATA 3-letter code|null, "scheduled_departure": "HH:MM" 24h local time|null, "checked_baggage": true|false|null, "airline": string|null}
Rules: use null when the text does not state a value; never guess. flight_number has no spaces (e.g. "OS712").
checked_baggage is true only if the ticket includes checked/hold baggage, false only if it says cabin/hand baggage only.
Do not output passenger names or booking references.`;

export async function extractTicket(text: string): Promise<{ ticket: Partial<Ticket>; method: "llm" | "pattern" }> {
  const pattern = parseTicketPattern(text);
  if (llmConfigured()) {
    try {
      const r = await chatJSON(
        [
          { role: "system", content: SYSTEM },
          { role: "user", content: text.slice(0, 6000) },
        ],
        isLlmTicket,
        { effort: "low", models: MODELS.extract },
      );
      const up = (s: string | null) => (s ? s.toUpperCase().replace(/\s+/g, "") : null);
      const ticket: Partial<Ticket> = {
        flightNumber: up(r.flight_number) ?? pattern.flightNumber,
        date: r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : pattern.date,
        origin: up(r.origin) ?? pattern.origin,
        destination: up(r.destination) ?? pattern.destination ?? null,
        scheduledDeparture:
          r.scheduled_departure && /^\d{1,2}:\d{2}$/.test(r.scheduled_departure)
            ? r.scheduled_departure.padStart(5, "0")
            : pattern.scheduledDeparture,
        checkedBaggage: typeof r.checked_baggage === "boolean" ? r.checked_baggage : (pattern.checkedBaggage ?? null),
        airline: r.airline,
      };
      return { ticket, method: "llm" };
    } catch {
      // fall through to the pattern result
    }
  }
  return { ticket: pattern, method: "pattern" };
}
