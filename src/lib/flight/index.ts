import type { FlightProvider } from "./provider";
import { liveProvider } from "./live";
import { scenarioProvider, SCENARIO } from "./scenario";

export function isScenarioFlight(flightNumber: string): boolean {
  return flightNumber.toUpperCase().replace(/\s+/g, "") === SCENARIO.flight.flightNumber;
}

/** The scripted scenario is used for the sample flight or when demo mode asks for it; real flights go to live. */
export function pickProvider(flightNumber: string, requested: string | null): FlightProvider {
  if (requested === "scenario" || isScenarioFlight(flightNumber)) return scenarioProvider;
  return liveProvider;
}
