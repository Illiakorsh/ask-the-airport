import scenario from "../../../data/scenarios/demo.json";
import type { FlightStatus, FlightStatusKind } from "../types";
import type { FlightProvider, FlightQuery, ProviderResult } from "./provider";
import { addMinutes } from "../time";

export const SCENARIO = scenario;
export const SCENARIO_STEPS = scenario.steps.length;

export const scenarioProvider: FlightProvider = {
  name: "scenario",
  async getStatus(q: FlightQuery): Promise<ProviderResult> {
    const idx = Math.max(0, Math.min(SCENARIO_STEPS - 1, q.step ?? 0));
    const s = scenario.steps[idx] as (typeof scenario.steps)[number] & { previousGate?: string };
    const scheduled = new Date(q.scheduledDeparture);
    const status = s.status as FlightStatusKind;
    const status_: FlightStatus = {
      flightNumber: q.flightNumber,
      status,
      scheduledDeparture: scheduled.toISOString(),
      estimatedDeparture: status === "cancelled" ? null : addMinutes(scheduled, s.delayMinutes).toISOString(),
      delayMinutes: s.delayMinutes,
      gate: s.gate,
      previousGate: s.previousGate ?? null,
      checkInDesks: scenario.flight.checkInDesks,
      note: s.note,
      source: { name: "Demo scenario (recorded, not live)", url: null, kind: "scenario" },
      // The scenario "reports" at the moment it is asked, like a live board would.
      updatedAt: new Date().toISOString(),
    };
    return { status: status_, availability: "ok" };
  },
};
