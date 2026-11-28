import type { AirportProfile } from "./airports";
import { addMinutes } from "./time";

export type StepId =
  | "leave_home"
  | "arrive"
  | "assistance"
  | "checkin"
  | "security"
  | "passport"
  | "walk_gate"
  | "boarding"
  | "gate_closes";

export interface TimelineStep {
  id: StepId;
  at: Date;
  /** Variant picks a different instruction text (e.g. no bags, unknown Schengen). */
  variant?: string;
  /** true when the time is our planning estimate rather than an official time. */
  estimate: boolean;
}

export interface TimelineInput {
  departure: Date; // estimated departure if known, else scheduled
  airport: AirportProfile;
  leavesSchengen: boolean | null;
  checkedBaggage: boolean | null;
  needsAssistance: boolean;
  travelMinutes: number;
}

/** Build the door-to-gate plan, counted backwards from departure. */
export function buildTimeline(i: TimelineInput): TimelineStep[] {
  const m = i.airport.minutes;
  const gateCloses = addMinutes(i.departure, -m.gateClosesBefore);
  const boarding = addMinutes(i.departure, -m.boardingStartsBefore);
  const atGate = addMinutes(boarding, -m.walkToGate);
  // Unknown route: plan for passport control so the passenger is never late.
  const hasPassport = i.leavesSchengen !== false;
  const passport = addMinutes(atGate, -(hasPassport ? m.passport : 0));
  const security = addMinutes(passport, -m.security);
  const checkin = addMinutes(security, -m.checkIn);

  const chainStart = addMinutes(checkin, i.needsAssistance ? -m.assistanceExtra : 0);
  const recommended = addMinutes(i.departure, -(m.arriveBeforeDeparture + (i.needsAssistance ? m.assistanceExtra : 0)));
  const arrive = chainStart < recommended ? chainStart : recommended;
  const leave = addMinutes(arrive, -i.travelMinutes);

  const steps: TimelineStep[] = [
    { id: "leave_home", at: leave, estimate: true },
    { id: "arrive", at: arrive, estimate: true },
  ];
  if (i.needsAssistance) steps.push({ id: "assistance", at: arrive, estimate: true });
  steps.push({
    id: "checkin",
    at: i.needsAssistance ? addMinutes(arrive, m.assistanceExtra / 2) : arrive,
    estimate: true,
    variant: i.checkedBaggage === false ? "no_bags" : i.checkedBaggage === null ? "unknown_bags" : undefined,
  });
  steps.push({ id: "security", at: security < arrive ? arrive : security, estimate: true });
  if (hasPassport) {
    steps.push({ id: "passport", at: passport, estimate: true, variant: i.leavesSchengen === null ? "maybe" : undefined });
  }
  steps.push({ id: "walk_gate", at: hasPassport ? addMinutes(passport, m.passport) : passport, estimate: true });
  steps.push({ id: "boarding", at: boarding, estimate: true });
  steps.push({ id: "gate_closes", at: gateCloses, estimate: true });
  // Keep times monotonic.
  for (let k = 1; k < steps.length; k++) {
    if (steps[k].at < steps[k - 1].at) steps[k].at = steps[k - 1].at;
  }
  return steps;
}

/** Index of the step the passenger should be doing now; -1 = before leaving home; length = gate closed. */
export function currentStepIndex(steps: TimelineStep[], now: Date): number {
  if (steps.length === 0) return -1;
  if (now < steps[0].at) return -1;
  let idx = 0;
  for (let k = 0; k < steps.length; k++) if (steps[k].at <= now) idx = k;
  if (now > steps[steps.length - 1].at) return steps.length;
  return idx;
}
