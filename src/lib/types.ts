/** IATA code of the departure airport (any airport in data/airports/europe.json). */
export type AirportCode = string;
export type Locale = "en" | "sk" | "uk" | "de" | "fr" | "es" | "zh" | "it" | "pl" | "pt" | "cs" | "hu" | "tr";

/** What we keep from a ticket. Deliberately no passenger name or booking reference. */
export interface Ticket {
  flightNumber: string; // "XY123"
  date: string; // "YYYY-MM-DD", local date at origin
  origin: string; // IATA, e.g. "KSC"
  destination: string | null; // IATA, e.g. "LTN"
  scheduledDeparture: string; // "HH:MM" local time at origin
  checkedBaggage: boolean | null; // null = unknown
  airline?: string | null;
  /** How we got the data, shown to the passenger. */
  extractedBy: "llm" | "pattern" | "typed" | "sample";
}

export type FlightStatusKind =
  | "on_time"
  | "delayed"
  | "cancelled"
  | "boarding"
  | "departed"
  | "unknown";

export interface SourceRef {
  name: string;
  url: string | null;
  kind: "scenario" | "live" | "ticket" | "airport" | "law" | "estimate" | "board";
}

export interface FlightStatus {
  flightNumber: string;
  status: FlightStatusKind;
  scheduledDeparture: string; // ISO
  estimatedDeparture: string | null; // ISO
  delayMinutes: number;
  gate: string | null;
  previousGate: string | null;
  checkInDesks: string | null;
  note: string | null;
  source: SourceRef;
  updatedAt: string; // ISO, when the source last reported
}

export interface Fact {
  id: string;
  text: string;
  source_url: string;
  source_name: string;
  retrieved_at: string;
  lang?: string;
  original?: string;
  topic?: string;
  /** Screens that should show this fact besides Ask (see data/airports/README.md). */
  hints?: string[];
  collected?: "manual" | string;
}
