import { readFile } from "node:fs/promises";
import path from "node:path";
import { findAirport } from "@/lib/airport-index";
import { isFullAirport } from "@/lib/airports";
import { fetchAirportPois } from "@/lib/overpass";
import type { PoiFile } from "@/lib/poi";

export const runtime = "nodejs";
export const maxDuration = 150;

// Per-instance memory on top of the CDN cache below.
const memory = new Map<string, Promise<PoiFile>>();

/**
 * Map data for a basic-guide airport. The browser never talks to Overpass. The 20 busiest European
 * airports are prefetched at build time (scripts/fetch-poi.mjs, data/airports/poi/) and served from disk.
 * Any other airport is fetched from Overpass on the first request; the checked result is cached in the
 * server instance's memory and at the CDN (1 day fresh, then served stale for up to a week while it
 * refreshes), shared by all passengers. Failures are never cached. VIE and KSC ship in the client bundle.
 */
export async function GET(req: Request) {
  const a = findAirport(new URL(req.url).searchParams.get("airport"));
  if (!a || isFullAirport(a.iata)) return Response.json({ error: "bad_airport" }, { status: 400 });
  let job = memory.get(a.iata);
  if (!job) {
    job = readFile(path.join(process.cwd(), "data", "airports", "poi", `${a.iata}.json`), "utf8")
      .then((s) => JSON.parse(s) as PoiFile)
      .catch(() => fetchAirportPois(a.iata, a.lat, a.lon));
    memory.set(a.iata, job);
  }
  try {
    const data = await job;
    console.info(`[poi] ${a.iata}: ${data.pois.length} points`);
    return Response.json(data, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (e) {
    memory.delete(a.iata);
    console.warn(`[poi] ${a.iata} failed: ${e instanceof Error ? e.message : e}`);
    return Response.json({ error: "overpass_failed" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
