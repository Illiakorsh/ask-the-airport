import type { AirportCode, FlightStatus } from "../types";

export interface FlightQuery {
  flightNumber: string;
  date: string; // YYYY-MM-DD local
  airport: AirportCode;
  scheduledDeparture: string; // ISO, from the ticket
  /** Scenario provider only: which scripted step to show. */
  step?: number;
}

/**
 * ok: fresh status. not_found: source has no such flight. not_configured: no live source set up.
 * unavailable: quota/network error; `status` is then the last good one (stale) or null.
 */
export type Availability = "ok" | "not_found" | "not_configured" | "unavailable";

export interface ProviderResult {
  status: FlightStatus | null;
  availability: Availability;
  stale?: boolean;
}

export interface FlightProvider {
  readonly name: "live" | "scenario";
  getStatus(q: FlightQuery): Promise<ProviderResult>;
}
