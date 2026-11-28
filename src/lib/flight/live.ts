import type { FlightStatus, FlightStatusKind } from "../types";
import type { FlightProvider, FlightQuery, ProviderResult } from "./provider";

/**
 * Live status from AeroDataBox (RapidAPI, Basic plan).
 * Budget: 400 units/month hard limit; flight status is Tier 2 = 2 units/request, so ~200 calls in total.
 * Hence: 10-minute cache per flight shared by all users (in-memory per server instance, plus Next's
 * shared data cache via fetch revalidate), no calls in development/tests unless explicitly enabled,
 * and on errors we return the last good status marked as stale instead of failing.
 * The airports' own boards are not used: Vienna's terms prohibit automated access and Košice's site blocks it.
 */
const CACHE_MS = 10 * 60_000;
const cache = new Map<string, { at: number; value: FlightStatus | null }>();
const lastGood = new Map<string, FlightStatus>();

export const AERODATABOX_SOURCE = { name: "AeroDataBox", url: "https://aerodatabox.com" } as const;

export function liveEnabled(): boolean {
  if (!process.env.AERODATABOX_RAPIDAPI_KEY) return false;
  // Protect the monthly quota: only the deployed app spends units. Local dev, local `next start`
  // and tests never call the API unless LIVE_STATUS_IN_DEV=1 is set explicitly.
  if (process.env.LIVE_STATUS_IN_DEV === "1") return true;
  return process.env.NODE_ENV === "production" && !!process.env.VERCEL;
}

type AdbFlight = {
  status?: string;
  departure?: {
    airport?: { iata?: string };
    scheduledTime?: { utc?: string };
    revisedTime?: { utc?: string };
    gate?: string;
    checkInDesk?: string;
  };
};

function mapStatus(s: string | undefined, delay: number): FlightStatusKind {
  switch ((s ?? "").toLowerCase()) {
    case "canceled":
    case "cancelled":
    case "canceleduncertain":
      return "cancelled";
    case "boarding":
    case "gateclosed":
      return "boarding";
    case "departed":
    case "enroute":
    case "arrived":
    case "approaching":
      return "departed";
    case "delayed":
      return "delayed";
    case "expected":
    case "checkin":
      return delay >= 15 ? "delayed" : "on_time";
    default:
      return "unknown";
  }
}

const utc = (s?: string) => (s ? new Date(s.replace(" ", "T").replace(/Z?$/, "Z")) : null);

function logQuota(h: Headers) {
  const pick = (re: RegExp) => [...h.entries()].filter(([k]) => re.test(k)).map(([k, v]) => `${k}=${v}`);
  const q = pick(/ratelimit.*(remaining|limit)|units/i);
  // Only quota counters; never request or passenger data.
  if (q.length) console.info(`[aerodatabox] quota ${q.join(" ")}`);
}

async function fetchLive(q: FlightQuery): Promise<FlightStatus | null> {
  const key = process.env.AERODATABOX_RAPIDAPI_KEY!;
  const url = `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(q.flightNumber)}/${q.date}?dateLocalRole=Departure&withAircraftImage=false&withLocation=false`;
  const res = await fetch(url, {
    headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": "aerodatabox.p.rapidapi.com" },
    signal: AbortSignal.timeout(10000),
    next: { revalidate: CACHE_MS / 1000 },
  });
  logQuota(res.headers);
  if (res.status === 204 || res.status === 404) return null; // flight not known to the source
  if (!res.ok) {
    console.warn(`[aerodatabox] HTTP ${res.status}`);
    throw new Error(`AeroDataBox HTTP ${res.status}`);
  }
  const rows = (await res.json()) as AdbFlight[];
  const f = rows.find((r) => r.departure?.airport?.iata === q.airport) ?? null;
  if (!f?.departure) return null;
  const sched = utc(f.departure.scheduledTime?.utc) ?? new Date(q.scheduledDeparture);
  const revised = utc(f.departure.revisedTime?.utc);
  const delay = revised ? Math.max(0, Math.round((revised.getTime() - sched.getTime()) / 60000)) : 0;
  const status = mapStatus(f.status, delay);
  return {
    flightNumber: q.flightNumber,
    status,
    scheduledDeparture: sched.toISOString(),
    estimatedDeparture: status === "cancelled" ? null : (revised ?? sched).toISOString(),
    delayMinutes: delay,
    gate: f.departure.gate ?? null,
    previousGate: null,
    checkInDesks: f.departure.checkInDesk ?? null,
    note: null,
    source: { name: AERODATABOX_SOURCE.name, url: AERODATABOX_SOURCE.url, kind: "live" },
    updatedAt: new Date().toISOString(),
  };
}

export const liveProvider: FlightProvider = {
  name: "live",
  async getStatus(q: FlightQuery): Promise<ProviderResult> {
    if (!liveEnabled()) return { status: null, availability: "not_configured" };
    const key = `${q.airport}:${q.flightNumber}:${q.date}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return { status: hit.value, availability: hit.value ? "ok" : "not_found" };
    try {
      const value = await fetchLive(q);
      cache.set(key, { at: Date.now(), value });
      if (value) lastGood.set(key, value);
      return { status: value, availability: value ? "ok" : "not_found" };
    } catch {
      // Quota or network error: keep serving the last good answer (stale), and don't retry for a while.
      const stale = lastGood.get(key) ?? null;
      cache.set(key, { at: Date.now() - CACHE_MS + 60_000, value: stale });
      return { status: stale, availability: "unavailable", stale: !!stale };
    }
  },
};
