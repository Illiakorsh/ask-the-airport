import vie from "../../data/airports/vie/transit-links.json";
import ksc from "../../data/airports/ksc/transit-links.json";
import type { AirportCode } from "./types";

export interface TransitLink {
  mode: string;
  name: string;
  from_name: string;
  from_lat?: number | null;
  from_lon?: number | null;
  ride_min: number | null;
  every_min: number | null;
  every_note?: string | null;
  first?: string | null;
  last?: string | null;
  price?: string | null;
  primary?: boolean;
  /** Where the ride time comes from, when it is not the timetable's own source. */
  ride_source?: { name: string; url: string; retrieved_at: string } | null;
  /** Links leaving the airport are kept for Q&A but never used to plan the trip there. */
  direction?: "to_airport" | "from_airport";
}

export interface TransitFact {
  id: string;
  text: string;
  source_url: string;
  source_name: string;
  retrieved_at: string;
  link?: TransitLink;
}

type TransitFile = { city_centre?: { name: string; lat: number; lon: number }; facts: TransitFact[] };
// Official city links exist only for the full-guide airports.
const FILES: Partial<Record<AirportCode, TransitFile>> = { VIE: vie as TransitFile, KSC: ksc as TransitFile };

/** Beyond this distance from the city centre we don't apply city links (we can't estimate). */
export const FAR_KM = 30;

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const toAirport = (f: TransitFact): f is TransitFact & { link: TransitLink } => !!f.link && f.link.direction !== "from_airport";
const estimable = (f: TransitFact): f is TransitFact & { link: TransitLink & { ride_min: number; every_min: number } } =>
  toAirport(f) && typeof f.link.ride_min === "number" && typeof f.link.every_min === "number";

export type TransitPick =
  | { kind: "link"; fact: TransitFact & { link: TransitLink & { ride_min: number; every_min: number } }; stopKm: number | null }
  | { kind: "far"; km: number }
  /** A link exists but the source does not give enough to estimate (e.g. no published ride time). */
  | { kind: "info"; fact: TransitFact & { link: TransitLink } }
  | { kind: "none" };

/**
 * Best city link for an origin: the nearest boarding stop, then the shortest ride + interval.
 * Without an origin: the link marked primary (or the quickest one).
 */
export function pickTransit(airport: AirportCode, origin: { lat: number; lon: number } | null): TransitPick {
  const file = FILES[airport];
  if (!file) return { kind: "none" };
  const links = file.facts.filter(estimable);
  if (origin && file.city_centre) {
    const km = haversineKm(origin, file.city_centre);
    if (km > FAR_KM) return { kind: "far", km: Math.round(km) };
  }
  if (!links.length) {
    const any = file.facts.filter(toAirport);
    const info = any.find((f) => f.link.primary) ?? any[0];
    return info ? { kind: "info", fact: info } : { kind: "none" };
  }
  const total = (f: (typeof links)[number]) => f.link.ride_min + f.link.every_min;
  if (origin) {
    const withDist = links.map((f) => ({
      f,
      d: f.link.from_lat != null && f.link.from_lon != null ? haversineKm(origin, { lat: f.link.from_lat, lon: f.link.from_lon }) : Infinity,
    }));
    const nearest = Math.min(...withDist.map((x) => x.d));
    // Stops within 1 km of the nearest one count as equally close; then prefer the quickest link.
    const best = withDist.filter((x) => x.d <= nearest + 1).sort((a, b) => total(a.f) - total(b.f))[0];
    return { kind: "link", fact: best.f, stopKm: Number.isFinite(best.d) ? Math.round(best.d * 10) / 10 : null };
  }
  const primary = links.find((f) => f.link.primary) ?? [...links].sort((a, b) => total(a) - total(b))[0];
  return { kind: "link", fact: primary, stopKm: null };
}

/** Time to reach the stop + one full interval (worst-case wait) + ride. */
export function transitEstimate(link: { ride_min: number; every_min: number }, toStopMin: number) {
  return toStopMin + link.every_min + link.ride_min;
}

export function allLinks(airport: AirportCode) {
  return FILES[airport]?.facts.filter(estimable) ?? [];
}
