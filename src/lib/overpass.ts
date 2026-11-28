import "server-only";
import { POI_CATEGORIES, type Poi, type PoiCategory, type PoiFile } from "./poi";

/*
 * Points of interest for basic-tier airports, fetched from OpenStreetMap (Overpass API) by the server
 * on first request and cached (see /api/poi). Same tag rules as scripts/fetch-poi.mjs, which builds the
 * bundled files for VIE and KSC. Data © OpenStreetMap contributors, ODbL 1.0.
 */
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const UA = "AskTheAirport/1.0";

const FOOD_AMENITY = new Set(["restaurant", "cafe", "fast_food", "bar", "pub", "food_court", "ice_cream", "biergarten"]);
const FOOD_SHOP = new Set(["bakery", "coffee", "confectionery", "deli", "pastry", "chocolate"]);
const MED_AMENITY = new Set(["pharmacy", "clinic", "doctors", "hospital", "dentist", "first_aid"]);
const CASH_AMENITY = new Set(["atm", "bureau_de_change", "bank", "money_transfer"]);
const INFO_AMENITY = new Set(["information", "reception_desk", "meeting_point", "lost_property_office", "luggage_locker"]);

type Tags = Record<string, string | undefined>;

export function categorize(t: Tags): PoiCategory | null {
  if (t.aeroway === "gate") return "gates";
  if (t.amenity === "toilets" || (t.toilets === "yes" && !t.amenity && !t.shop)) return "toilets";
  if (MED_AMENITY.has(t.amenity ?? "") || t.healthcare || t.emergency === "defibrillator") return "medical";
  if (CASH_AMENITY.has(t.amenity ?? "") || (t.atm === "yes" && !t.amenity)) return "cash";
  if (FOOD_AMENITY.has(t.amenity ?? "") || FOOD_SHOP.has(t.shop ?? "")) return "food";
  if (t.shop && t.shop !== "vacant") return "shops";
  if (t.tourism === "information" || INFO_AMENITY.has(t.amenity ?? "") || t.office === "information" || t.aeroway === "information") return "info";
  if (
    t.public_transport === "platform" || t.public_transport === "station" || t.highway === "bus_stop" || t.railway === "station" ||
    t.railway === "halt" || t.amenity === "taxi" || t.amenity === "bus_station"
  )
    return "transport";
  return null;
}

/** Kept to the few tag scans that matter inside a terminal, so a busy public instance can answer in time. */
function query(iata: string, lat: number, lon: number, radius = 1000) {
  return `[out:json][timeout:100];
nwr["aeroway"="aerodrome"]["iata"="${iata}"]->.ad;
.ad map_to_area->.apt;
(
  nwr["amenity"](area.apt);
  nwr["shop"](area.apt);
  nwr["aeroway"~"^(gate|terminal)$"](area.apt);
  nwr["tourism"="information"](area.apt);
  nwr["public_transport"~"^(platform|station)$"](area.apt);
  nwr["railway"~"^(station|halt)$"](around:${radius},${lat},${lon});
);
out center tags;`;
}

type El = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Tags };

/** Fetches and converts. Throws on network or server errors; an empty list is a valid answer. */
export async function fetchAirportPois(iata: string, lat: number, lon: number): Promise<PoiFile> {
  // Public instances are often busy: ask both at once and take the first good answer.
  const ask = async (endpoint: string) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": UA },
      body: new URLSearchParams({ data: query(iata, lat, lon) }),
      signal: AbortSignal.timeout(110000),
      // Caching happens in /api/poi, only for answers we checked; an Overpass error can come back as HTTP 200.
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`${endpoint} HTTP ${res.status}`);
    const j = (await res.json()) as { elements?: El[]; remark?: string };
    // A timed-out or failed query returns 200 with a "remark" and partial or no elements.
    if (j.remark && /error|timed out|out of memory/i.test(j.remark)) throw new Error(`${endpoint}: ${j.remark.slice(0, 120)}`);
    return j;
  };
  const json = await Promise.any(ENDPOINTS.map(ask)).catch((e: AggregateError) => {
    throw new Error(e.errors.map((x) => (x instanceof Error ? x.message : String(x))).join("; "));
  });

  const seen = new Set<string>();
  const pois: Poi[] = [];
  const terminals: { lat: number; lon: number }[] = [];
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {};
    const plat = el.lat ?? el.center?.lat;
    const plon = el.lon ?? el.center?.lon;
    if (plat == null || plon == null) continue;
    if (t.aeroway === "terminal") {
      terminals.push({ lat: plat, lon: plon });
      continue;
    }
    const cat = categorize(t);
    const id = `${el.type}/${el.id}`;
    if (!cat || seen.has(id)) continue;
    seen.add(id);
    pois.push({
      id,
      category: cat,
      name: t.name ?? t["name:en"] ?? t.ref ?? t.brand ?? null,
      name_en: t["name:en"] ?? null,
      ref: t.ref ?? null,
      kind: t.amenity ?? t.shop ?? t.aeroway ?? t.tourism ?? t.healthcare ?? t.public_transport ?? t.highway ?? t.railway ?? null,
      level: t.level ?? t["level:ref"] ?? null,
      opening_hours: t.opening_hours ?? null,
      wheelchair: t.wheelchair ?? null,
      lat: Math.round(plat * 1e6) / 1e6,
      lon: Math.round(plon * 1e6) / 1e6,
      source_url: `https://www.openstreetmap.org/${id}`,
    });
  }
  // Terminal centre: the terminal building nearest to the points, else the points' middle, else the airport.
  const mid = pois.length
    ? { lat: pois.reduce((s, p) => s + p.lat, 0) / pois.length, lon: pois.reduce((s, p) => s + p.lon, 0) / pois.length }
    : { lat, lon };
  const d2 = (a: { lat: number; lon: number }) => (a.lat - mid.lat) ** 2 + (a.lon - mid.lon) ** 2;
  const centre = terminals.length ? [...terminals].sort((a, b) => d2(a) - d2(b))[0] : mid;
  const counts = Object.fromEntries(POI_CATEGORIES.map((c) => [c, pois.filter((p) => p.category === c).length])) as PoiFile["counts"];
  return {
    airport: iata,
    retrieved_at: new Date().toISOString().slice(0, 10),
    source: "OpenStreetMap via Overpass API",
    licence: "© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)",
    centre: { lat: Math.round(centre.lat * 1e6) / 1e6, lon: Math.round(centre.lon * 1e6) / 1e6 },
    counts,
    pois,
  };
}
