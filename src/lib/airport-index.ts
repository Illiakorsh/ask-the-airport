import data from "../../data/airports/europe.json";
import { isFullAirport, profileFor, FULL_REFS, type AirportProfile, type AirportRef } from "./airports";

/** All European airports with scheduled service (OurAirports, public domain). Server-side lookups. */
export const AIRPORT_LIST = (data as { airports: AirportRef[] }).airports;
const BY_CODE = new Map(AIRPORT_LIST.map((a) => [a.iata, a]));

export function findAirport(code: unknown): AirportRef | null {
  if (typeof code !== "string") return null;
  const c = code.toUpperCase();
  return isFullAirport(c) ? FULL_REFS[c] : (BY_CODE.get(c) ?? null);
}

export function isAirportCode(x: unknown): x is string {
  return findAirport(x) !== null;
}

export function getProfile(code: unknown): AirportProfile | null {
  const a = findAirport(code);
  return a ? profileFor(a) : null;
}
