import { AIRPORT_PROFILES, isAirportCode } from "@/lib/airports";

export const runtime = "nodejs";

/**
 * Driving time from the passenger's location to the airport via the public OSRM demo server
 * (OpenStreetMap data, no key). Coordinates are rounded to ~100 m and not stored or logged.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const airport = u.searchParams.get("airport");
  const lat = Number(u.searchParams.get("lat"));
  const lon = Number(u.searchParams.get("lon"));
  if (!isAirportCode(airport) || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const a = AIRPORT_PROFILES[airport];
  const from = `${lon.toFixed(3)},${lat.toFixed(3)}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${from};${a.lon},${a.lat}?overview=false`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "ask-the-airport hackathon demo" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 600 },
    });
    if (!res.ok) throw new Error(String(res.status));
    const d = (await res.json()) as { code?: string; routes?: { duration: number; distance: number }[] };
    const r = d.routes?.[0];
    if (d.code !== "Ok" || !r) return Response.json({ error: "no_route" }, { status: 404 });
    return Response.json({
      minutes: Math.round(r.duration / 60),
      km: Math.round(r.distance / 1000),
      source: { name: "OSRM · © OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright" },
      retrievedAt: new Date().toISOString(),
    });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
