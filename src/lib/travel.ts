export type TravelMode = "car" | "transit" | "walk" | "taxi";
export const TRAVEL_MODES: TravelMode[] = ["car", "transit", "walk", "taxi"];

export interface TravelState {
  mode: TravelMode;
  /** OSRM driving result from the device location, if the passenger asked for it. */
  route: { carMinutes: number; km: number } | null;
  /** Minutes the passenger chose themselves, per mode. Always wins over estimates. */
  manual: Partial<Record<TravelMode, number>>;
}

export const DEFAULT_TRAVEL: TravelState = { mode: "car", route: null, manual: {} };
export const DEFAULT_MINUTES = 45;
const WALK_KMH = 4.5;

const round5 = (m: number) => Math.ceil(m / 5) * 5;

/**
 * Estimated door-to-terminal minutes for a mode, or null if we have no honest estimate.
 * Car: driving time + 20% for traffic + 10 min for parking. Taxi: driving + 20% + 5 min drop-off.
 * Walking: route distance at 4.5 km/h (the public OSRM server has only a driving profile).
 * Public transport: never estimated (no timetable source).
 */
export function estimateMinutes(mode: TravelMode, route: TravelState["route"]): number | null {
  if (!route) return null;
  switch (mode) {
    case "car":
      return round5(route.carMinutes * 1.2 + 10);
    case "taxi":
      return round5(route.carMinutes * 1.2 + 5);
    case "walk":
      return round5((route.km / WALK_KMH) * 60);
    case "transit":
      return null;
  }
}

export function minutesFor(state: TravelState, mode: TravelMode): { minutes: number | null; source: "manual" | "estimate" | null } {
  const manual = state.manual[mode];
  if (typeof manual === "number") return { minutes: manual, source: "manual" };
  const est = estimateMinutes(mode, state.route);
  return est === null ? { minutes: null, source: null } : { minutes: est, source: "estimate" };
}

/** Minutes that drive the "leave home" step. */
export function chosenMinutes(state: TravelState): number {
  return minutesFor(state, state.mode).minutes ?? DEFAULT_MINUTES;
}

const GMAPS_MODE: Record<TravelMode, string> = { car: "driving", taxi: "driving", transit: "transit", walk: "walking" };

/** Google Maps universal directions URL. Without an origin, Maps uses the device's location. */
export function googleMapsUrl(mode: TravelMode, destination: string, origin: { lat: number; lon: number } | null): string {
  const p = new URLSearchParams({ api: "1", destination, travelmode: GMAPS_MODE[mode] });
  if (origin) p.set("origin", `${origin.lat.toFixed(5)},${origin.lon.toFixed(5)}`);
  return `https://www.google.com/maps/dir/?${p}`;
}
