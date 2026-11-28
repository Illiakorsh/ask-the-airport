import type { AirportProfile } from "./airports";
import type { FlightStatus, Ticket } from "./types";
import { buildTimeline, type TimelineStep } from "./timeline";
import { distanceKm, leavesSchengen } from "./geo";
import { formatClock, zonedToDate } from "./time";
import { chosenMinutes, type TravelState } from "./travel";

export interface Plan {
  scheduled: Date;
  departure: Date;
  steps: TimelineStep[];
  km: number | null;
  schengen: boolean | null;
}

/** The passenger's door-to-gate plan, shared by the timeline and the flight-aware Q&A. */
export function computePlan(ticket: Ticket, airport: AirportProfile, status: FlightStatus | null, needsAssistance: boolean, travel: TravelState): Plan {
  const scheduled = zonedToDate(ticket.date, ticket.scheduledDeparture, airport.timeZone);
  const departure = status?.estimatedDeparture ? new Date(status.estimatedDeparture) : scheduled;
  const schengen = leavesSchengen(ticket.origin, ticket.destination);
  const steps = buildTimeline({
    departure,
    airport,
    leavesSchengen: schengen,
    checkedBaggage: ticket.checkedBaggage,
    needsAssistance,
    travelMinutes: chosenMinutes(travel, airport.code),
  });
  return { scheduled, departure, steps, km: distanceKm(ticket.origin, ticket.destination), schengen };
}

/** What the Ask tab sends so questions about "my flight" are answered from the current state. */
export interface FlightContext {
  flightNumber: string;
  origin: string;
  destination: string | null;
  scheduled: string; // HH:MM local
  estimated: string | null; // HH:MM local
  status: FlightStatus["status"];
  delayMinutes: number;
  gate: string | null;
  previousGate: string | null;
  checkInDesks: string | null;
  note: string | null;
  source: { name: string; url: string | null; kind: string } | null;
  updatedAt: string | null; // HH:MM local
  steps: { id: string; time: string }[];
  distanceKm: number | null;
  needsAssistance: boolean;
}

export function flightContext(ticket: Ticket, airport: AirportProfile, status: FlightStatus | null, plan: Plan, needsAssistance: boolean): FlightContext {
  const tz = airport.timeZone;
  return {
    flightNumber: ticket.flightNumber,
    origin: ticket.origin,
    destination: ticket.destination,
    scheduled: ticket.scheduledDeparture,
    estimated: status?.estimatedDeparture ? formatClock(status.estimatedDeparture, tz) : null,
    status: status?.status ?? "unknown",
    delayMinutes: status?.delayMinutes ?? 0,
    gate: status?.gate ?? null,
    previousGate: status?.previousGate ?? null,
    checkInDesks: status?.checkInDesks ?? null,
    note: status?.note ?? null,
    source: status ? status.source : null,
    updatedAt: status ? formatClock(status.updatedAt, tz) : null,
    steps: plan.steps.map((s) => ({ id: s.id, time: formatClock(s.at, tz) })),
    distanceKm: plan.km,
    needsAssistance,
  };
}
