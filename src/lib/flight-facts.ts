import "server-only";
import type { FlightContext } from "./plan";

/** A fact the Q&A may cite. `kind` tells the UI how to label its source chip. */
export interface AnswerFact {
  id: string;
  text: string;
  source_name: string;
  source_url: string | null;
  retrieved_at: string | null;
  kind: "airport" | "flight" | "estimate" | "law";
  /** HH:MM when the flight source last reported (flight facts only). */
  updated_at?: string | null;
  lang?: string;
  original?: string;
}

const STEP_NAME: Record<string, string> = {
  leave_home: "leave home",
  arrive: "arrive at the airport",
  assistance: "meet assistance",
  checkin: "check in / drop bags",
  security: "security check",
  passport: "passport control",
  walk_gate: "walk to the gate",
  boarding: "boarding starts",
  gate_closes: "gate closes",
};

const STATUS_NAME: Record<string, string> = {
  on_time: "on time",
  delayed: "delayed",
  cancelled: "cancelled",
  boarding: "boarding",
  departed: "departed",
  unknown: "no live status",
};

const EURLEX_261 = "https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32004R0261";
const EURLEX_1107 = "https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32006R1107";

/**
 * Facts about the passenger's own flight, built from the state the app is showing right now.
 * Status facts cite the status source and its update time; timeline times are labelled as the app's estimates.
 */
export function buildFlightFacts(f: FlightContext): AnswerFact[] {
  const route = `${f.origin}${f.destination ? ` to ${f.destination}` : ""}`;
  const out: AnswerFact[] = [];
  const statusSource = f.source
    ? { source_name: f.source.name, source_url: f.source.url, kind: "flight" as const, updated_at: f.updatedAt }
    : { source_name: "Your ticket", source_url: null, kind: "flight" as const, updated_at: null };

  out.push({
    id: "flight-status",
    text: f.source
      ? `Flight ${f.flightNumber} from ${route}: ${STATUS_NAME[f.status] ?? f.status}. Scheduled departure ${f.scheduled}${
          f.status === "delayed" && f.estimated ? `, new expected departure ${f.estimated} (${f.delayMinutes} minutes late)` : ""
        }${f.status === "cancelled" ? ". The flight is cancelled" : ""}${f.note ? `. Note from the source: ${f.note}` : ""}.`
      : `There is no live status for flight ${f.flightNumber} from ${route}. The departure time ${f.scheduled} comes from the passenger's ticket; the departure screens in the airport are the place to check status.`,
    retrieved_at: null,
    ...statusSource,
  });
  out.push({
    id: "flight-gate",
    text: f.gate
      ? `Departure gate for flight ${f.flightNumber}: ${f.gate}${f.previousGate ? ` (changed from gate ${f.previousGate})` : ""}.`
      : `The departure gate for flight ${f.flightNumber} has not been announced yet.`,
    retrieved_at: null,
    ...statusSource,
  });
  if (f.checkInDesks) {
    out.push({ id: "flight-checkin", text: `Check-in desks for flight ${f.flightNumber}: ${f.checkInDesks}.`, retrieved_at: null, ...statusSource });
  }
  const at = (id: string) => f.steps.find((s) => s.id === id)?.time;
  if (f.status !== "cancelled" && at("boarding")) {
    out.push({
      id: "flight-boarding",
      text: `ESTIMATE by the app (not an airline time): boarding for flight ${f.flightNumber} is expected to start at about ${at("boarding")} and the gate to close at about ${at("gate_closes")}. The time on the boarding pass and the airport screens takes precedence.`,
      source_name: "Ask the Airport estimate",
      source_url: null,
      retrieved_at: null,
      kind: "estimate",
    });
    out.push({
      id: "flight-plan",
      text: `ESTIMATE by the app: the passenger's door-to-gate plan for flight ${f.flightNumber}: ${f.steps.map((s) => `${STEP_NAME[s.id] ?? s.id} ${s.time}`).join(", ")}.`,
      source_name: "Ask the Airport estimate",
      source_url: null,
      retrieved_at: null,
      kind: "estimate",
    });
  }
  const km = f.distanceKm;
  out.push({
    id: "law-delay",
    text: `EU Regulation 261/2004 applies to flights departing from an EU airport (Article 3). If a flight is delayed by at least 2 hours (flights up to 1500 km), 3 hours (1500–3500 km) or 4 hours (longer), the airline must offer meals and refreshments and two phone calls or emails, and a hotel with transport if the new departure is the next day (Articles 6 and 9). From a delay of at least 5 hours the passenger may choose a refund (Articles 6 and 8).${
      km ? ` This flight is about ${km} km.` : ""
    } Eligibility depends on details the app cannot check.`,
    source_name: "EUR-Lex – Regulation (EC) No 261/2004",
    source_url: EURLEX_261,
    retrieved_at: "2026-11-28",
    kind: "law",
  });
  out.push({
    id: "law-cancel",
    text: "If a flight is cancelled, the airline must offer the choice of a refund or a new flight (Articles 5 and 8 of Regulation 261/2004) and care while waiting (Article 9). Compensation of €250, €400 or €600 depending on distance may be due, unless the passenger was told at least 14 days before departure or the cancellation was caused by extraordinary circumstances (Articles 5 and 7). Eligibility depends on details the app cannot check.",
    source_name: "EUR-Lex – Regulation (EC) No 261/2004",
    source_url: EURLEX_261,
    retrieved_at: "2026-11-28",
    kind: "law",
  });
  if (f.needsAssistance) {
    out.push({
      id: "law-prm",
      text: "Passengers with reduced mobility are entitled to free assistance at EU airports (Regulation 1107/2006, Article 7), and during delays and cancellations airlines must give them and their companions priority (Regulation 261/2004, Article 11).",
      source_name: "EUR-Lex – Regulation (EC) No 1107/2006",
      source_url: EURLEX_1107,
      retrieved_at: "2026-11-28",
      kind: "law",
    });
  }
  return out;
}
