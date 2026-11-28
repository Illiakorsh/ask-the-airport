export const runtime = "nodejs";

/**
 * Geocodes a typed starting point (address or city) with OSM Nominatim.
 * Usage policy: one request per explicit submit (no autocomplete), identifying User-Agent and Referer,
 * results cached. The query is not logged or stored.
 */
const cache = new Map<string, { at: number; body: unknown }>();
const UA = "AskTheAirport/1.0 (hackathon demo app; +https://ask-the-airport.vercel.app)";

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 200);
  const lang = new URL(req.url).searchParams.get("lang") ?? "en";
  if (q.length < 2) return Response.json({ error: "bad_request" }, { status: 400 });
  const key = `${lang}:${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return Response.json(hit.body);
  const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: "jsonv2", limit: "1", "accept-language": lang })}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Referer: "https://ask-the-airport.vercel.app/" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(String(res.status));
    const rows = (await res.json()) as { lat: string; lon: string; display_name: string }[];
    const body = rows[0]
      ? { lat: Number(rows[0].lat), lon: Number(rows[0].lon), label: rows[0].display_name }
      : { error: "not_found" };
    cache.set(key, { at: Date.now(), body });
    return Response.json(body, { status: rows[0] ? 200 : 404 });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
