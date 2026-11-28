import type { FlightStatus, Ticket } from "./types";
import type { BoardStatus } from "./board-parse";
import { zonedToDate } from "./time";

/**
 * What the passenger read on the terminal's departure screen: typed by them ("I can see my gate") or
 * read from their photo and confirmed. It is shown instead of the flight status until they remove it,
 * and its source says where it came from.
 */
export interface BoardEntry {
  gate: string | null;
  status: BoardStatus;
  /** New departure time "HH:MM", when delayed. */
  time: string | null;
  source: "photo" | "typed";
  /** When the passenger saved it (ISO). */
  at: string;
}

export function applyBoard(
  base: FlightStatus | null,
  b: BoardEntry | null,
  ticket: Ticket | null,
  timeZone: string,
  label: { photo: string; typed: string },
): FlightStatus | null {
  if (!b || !ticket) return base;
  const scheduled = base?.scheduledDeparture ?? zonedToDate(ticket.date, ticket.scheduledDeparture, timeZone).toISOString();
  let est: Date | null = b.status === "delayed" && b.time ? zonedToDate(ticket.date, b.time, timeZone) : null;
  // A new time just after midnight belongs to the next day.
  if (est && est.getTime() < new Date(scheduled).getTime() - 6 * 3600e3) est = new Date(est.getTime() + 24 * 3600e3);
  const delay = est ? Math.max(0, Math.round((est.getTime() - new Date(scheduled).getTime()) / 60000)) : 0;
  const gate = b.gate?.trim().toUpperCase() || base?.gate || null;
  const previousGate = base?.gate && gate && base.gate !== gate ? base.gate : (base?.previousGate ?? null);
  return {
    flightNumber: ticket.flightNumber,
    status: b.status,
    scheduledDeparture: scheduled,
    estimatedDeparture: est ? est.toISOString() : null,
    delayMinutes: delay,
    gate,
    previousGate,
    checkInDesks: base?.checkInDesks ?? null,
    note: null,
    source: { name: b.source === "photo" ? label.photo : label.typed, url: null, kind: "board" },
    updatedAt: b.at,
  };
}
