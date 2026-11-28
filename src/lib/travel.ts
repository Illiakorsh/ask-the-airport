import type { AirportCode } from "./types";
import { allLinks, pickTransit, transitEstimate, type TransitPick } from "./transit";

export type TravelMode = "car" | "transit" | "walk" | "taxi";
export const TRAVEL_MODES: TravelMode[] = ["car", "transit", "walk", "taxi"];

export interface TravelState {
  mode: TravelMode;
  /**
   * OSRM driving result from the passenger's starting point, if they gave one. The origin itself is not
   * stored; only what the estimates need (transit link choice / far-away flag).
   */
  route: { carMinutes: number; km: number; transitLinkId?: string | null; farKm?: number | null } | null;
  /** Minutes from home to the public transport stop (public transport estimate). */
  toStopMin?: number;
  /** Minutes the passenger chose themselves, per mode. Always wins over estimates. */
  manual: Partial<Record<TravelMode, number>>;
}

export const DEFAULT_TRAVEL: TravelState = { mode: "car", route: null, manual: {}, toStopMin: 15 };
/** Walking estimates above this are greyed out as unrealistic. */
export const WALK_MAX_MIN = 60;
export const DEFAULT_MINUTES = 45;
const WALK_KMH = 4.5;

const round5 = (m: number) => Math.ceil(m / 5) * 5;

/**
 * Estimated door-to-terminal minutes for a mode, or null if we have no honest estimate.
 * Car: driving time + 20% for traffic + 10 min for parking. Taxi: driving + 20% + 5 min drop-off.
 * Walking: route distance at 4.5 km/h (the public OSRM server has only a driving profile).
 * Public transport: time to the stop + one full interval + published ride time of the best official
 * city link (see src/lib/transit.ts); none when the origin is far from the city or no link is known.
 */
export function estimateMinutes(mode: TravelMode, route: TravelState["route"], ctx?: { airport: AirportCode; toStopMin?: number }): number | null {
  if (mode === "transit") {
    if (!ctx || route?.farKm) return null;
    const pick = route?.transitLinkId !== undefined ? pickById(ctx.airport, route.transitLinkId) : pickTransit(ctx.airport, null);
    return pick.kind === "link" ? round5(transitEstimate(pick.fact.link, ctx.toStopMin ?? 15)) : null;
  }
  if (!route) return null;
  switch (mode) {
    case "car":
      return round5(route.carMinutes * 1.2 + 10);
    case "taxi":
      return round5(route.carMinutes * 1.2 + 5);
    case "walk":
      return round5((route.km / WALK_KMH) * 60);
  }
  return null;
}

/** The link chosen for a known origin (stored by id), or the default link without an origin. */
export function pickById(airport: AirportCode, id: string | null | undefined): TransitPick {
  if (!id) return pickTransit(airport, null);
  const p = pickTransit(airport, null);
  const all = allLinks(airport);
  const f = all.find((x) => x.id === id);
  return f ? { kind: "link", fact: f, stopKm: null } : p;
}

export function minutesFor(
  state: TravelState,
  mode: TravelMode,
  airport: AirportCode,
): { minutes: number | null; source: "manual" | "estimate" | null } {
  const manual = state.manual[mode];
  if (typeof manual === "number") return { minutes: manual, source: "manual" };
  const est = estimateMinutes(mode, state.route, { airport, toStopMin: state.toStopMin });
  return est === null ? { minutes: null, source: null } : { minutes: est, source: "estimate" };
}

/** Minutes that drive the "leave home" step. */
export function chosenMinutes(state: TravelState, airport: AirportCode): number {
  return minutesFor(state, state.mode, airport).minutes ?? DEFAULT_MINUTES;
}

const GMAPS_MODE: Record<TravelMode, string> = { car: "driving", taxi: "driving", transit: "transit", walk: "walking" };

/** Google Maps universal directions URL. Without an origin, Maps uses the device's location. */
export function googleMapsUrl(mode: TravelMode, destination: string, origin: { lat: number; lon: number } | null): string {
  const p = new URLSearchParams({ api: "1", destination, travelmode: GMAPS_MODE[mode] });
  if (origin) p.set("origin", `${origin.lat.toFixed(5)},${origin.lon.toFixed(5)}`);
  return `https://www.google.com/maps/dir/?${p}`;
}
