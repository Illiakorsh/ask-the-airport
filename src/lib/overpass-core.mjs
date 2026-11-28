// Shared by the build script (scripts/fetch-poi.mjs) and the server route (/api/poi via src/lib/overpass.ts).
// Plain JavaScript so Node can run it directly. Data © OpenStreetMap contributors, ODbL 1.0.

export const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
export const UA = "AskTheAirport/1.0"; // overpass-api.de rejects long UAs with a URL (HTTP 406)
export const CATEGORIES = ["food", "shops", "toilets", "medical", "cash", "info", "gates", "transport"];

const FOOD_AMENITY = new Set(["restaurant", "cafe", "fast_food", "bar", "pub", "food_court", "ice_cream", "biergarten"]);
const FOOD_SHOP = new Set(["bakery", "coffee", "confectionery", "deli", "pastry", "chocolate"]);
const MED_AMENITY = new Set(["pharmacy", "clinic", "doctors", "hospital", "dentist", "first_aid"]);
const CASH_AMENITY = new Set(["atm", "bureau_de_change", "bank", "money_transfer"]);
const INFO_AMENITY = new Set(["information", "reception_desk", "meeting_point", "lost_property_office", "luggage_locker"]);
const INDOOR = new Set(["corridor", "room", "area", "level"]);

/** Maps OSM tags to one of our categories, or null to drop the element. */
export function categorize(t) {
  if (t.aeroway === "gate") return "gates";
  if (t.amenity === "toilets" || (t.toilets === "yes" && !t.amenity && !t.shop)) return "toilets";
  if (MED_AMENITY.has(t.amenity) || t.healthcare || t.emergency === "defibrillator") return "medical";
  if (CASH_AMENITY.has(t.amenity) || (t.atm === "yes" && !t.amenity)) return "cash";
  if (FOOD_AMENITY.has(t.amenity) || FOOD_SHOP.has(t.shop)) return "food";
  if (t.shop && t.shop !== "vacant") return "shops";
  if (t.tourism === "information" || INFO_AMENITY.has(t.amenity) || t.office === "information" || t.aeroway === "information") return "info";
  if (
    t.public_transport === "platform" || t.public_transport === "station" || t.highway === "bus_stop" || t.railway === "station" ||
    t.railway === "halt" || t.amenity === "taxi" || t.amenity === "bus_station"
  )
    return "transport";
  return null;
}

/**
 * One query per airport, kept to the tag scans that matter so a busy public instance answers in time.
 * Points come with their centre; terminals and indoor outlines come with their geometry.
 */
export function query(iata, lat, lon, radius = 1000) {
  return `[out:json][timeout:120];
nwr["aeroway"="aerodrome"]["iata"="${iata}"]->.ad;
.ad map_to_area->.apt;
(
  nwr["amenity"](area.apt);
  nwr["shop"](area.apt);
  nwr["aeroway"="gate"](area.apt);
  nwr["tourism"="information"](area.apt);
  nwr["public_transport"~"^(platform|station)$"](area.apt);
  nwr["railway"~"^(station|halt)$"](around:${radius},${lat},${lon});
)->.pts;
.pts out center tags;
(
  way["aeroway"="terminal"](area.apt);
  relation["aeroway"="terminal"](area.apt);
)->.term;
.term out geom tags;
way["indoor"~"^(corridor|room|area)$"](area.apt);
out geom tags 4000;`;
}

export async function runQuery(q, { timeoutMs = 110000 } = {}) {
  // Public instances are often busy: ask all at once and take the first good answer.
  const ask = async (endpoint) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": UA },
      body: new URLSearchParams({ data: q }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`${endpoint} HTTP ${res.status}`);
    const j = await res.json();
    // A timed-out query returns 200 with a "remark" and partial data.
    if (j.remark && /error|timed out|out of memory/i.test(j.remark)) throw new Error(`${endpoint}: ${j.remark.slice(0, 120)}`);
    return j;
  };
  try {
    return await Promise.any(ENDPOINTS.map(ask));
  } catch (e) {
    throw new Error((e.errors ?? [e]).map((x) => x?.message ?? String(x)).join("; "));
  }
}

const r6 = (x) => Math.round(x * 1e6) / 1e6;

/** Rings of a way (geometry) or a multipolygon relation (outer members joined end to end). */
function rings(el) {
  if (el.type === "way" && el.geometry?.length > 3) return [el.geometry.map((p) => [r6(p.lon), r6(p.lat)])];
  if (el.type !== "relation") return [];
  const parts = (el.members ?? []).filter((m) => m.role !== "inner" && m.geometry?.length > 1).map((m) => m.geometry.map((p) => [r6(p.lon), r6(p.lat)]));
  const out = [];
  while (parts.length) {
    let ring = parts.shift();
    for (let guard = 0; guard < 500 && parts.length; guard++) {
      const end = ring[ring.length - 1];
      const i = parts.findIndex((p) => (p[0][0] === end[0] && p[0][1] === end[1]) || (p.at(-1)[0] === end[0] && p.at(-1)[1] === end[1]));
      if (i < 0) break;
      const next = parts.splice(i, 1)[0];
      ring = ring.concat(next[0][0] === end[0] && next[0][1] === end[1] ? next.slice(1) : next.reverse().slice(1));
    }
    if (ring.length > 3) out.push(ring);
  }
  return out;
}

/** Ring area in square degrees scaled by latitude (only used to compare sizes). */
function area(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(a / 2) * Math.cos((ring[0][1] * Math.PI) / 180);
}

/**
 * A point guaranteed to lie inside the polygon (like JTS InteriorPoint): on several horizontal lines
 * through the shape, take the widest stretch that is inside, and return its middle. A centroid can
 * fall outside an L- or U-shaped terminal; this cannot.
 */
export function pointOnSurface(ring) {
  const ys = ring.map((p) => p[1]);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  let best = null;
  for (let k = 1; k <= 9; k++) {
    const y = minY + ((maxY - minY) * k) / 10;
    const xs = [];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j];
      const [x2, y2] = ring[i];
      if ((y1 > y) !== (y2 > y)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const w = xs[i + 1] - xs[i];
      if (!best || w > best.w) best = { w, x: (xs[i] + xs[i + 1]) / 2, y };
    }
  }
  return best ? { lat: r6(best.y), lon: r6(best.x) } : null;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/**
 * Converts an Overpass answer into our map file: points by category, terminal outlines with labels,
 * faint indoor outlines, and the simulated "you are here" point (inside the largest terminal, else the
 * median of the points, else none).
 */
export function toPoiFile(iata, json, fallback) {
  const seen = new Set();
  const pois = [];
  const terminals = [];
  const indoor = [];
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {};
    if (t.aeroway === "terminal") {
      for (const ring of rings(el)) terminals.push({ ring, name: t["name:en"] ?? t.name ?? t.ref ?? null, area: area(ring) });
      continue;
    }
    if (t.indoor && INDOOR.has(t.indoor) && el.type === "way" && el.geometry) {
      const ring = rings(el)[0];
      if (ring) indoor.push({ ring, kind: t.indoor });
      continue;
    }
    const cat = categorize(t);
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const id = `${el.type}/${el.id}`;
    if (!cat || lat == null || lon == null || seen.has(id)) continue;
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
      lat: r6(lat),
      lon: r6(lon),
      source_url: `https://www.openstreetmap.org/${id}`,
    });
  }
  terminals.sort((a, b) => b.area - a.area);
  const main = terminals[0];
  const sim = main
    ? { ...pointOnSurface(main.ring), basis: "terminal" }
    : pois.length
      ? { lat: r6(median(pois.map((p) => p.lat))), lon: r6(median(pois.map((p) => p.lon))), basis: "points" }
      : null;
  const centre = sim ? { lat: sim.lat, lon: sim.lon } : fallback;
  return {
    airport: iata,
    retrieved_at: new Date().toISOString().slice(0, 10),
    source: "OpenStreetMap via Overpass API",
    licence: "© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)",
    centre,
    sim,
    counts: Object.fromEntries(CATEGORIES.map((c) => [c, pois.filter((p) => p.category === c).length])),
    pois,
    terminals: {
      type: "FeatureCollection",
      features: terminals.map((x) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: [x.ring] }, properties: { name: x.name } })),
    },
    terminalLabels: {
      type: "FeatureCollection",
      features: terminals
        .filter((x) => x.name)
        .map((x) => ({ type: "Feature", geometry: { type: "Point", coordinates: (({ lon, lat }) => [lon, lat])(pointOnSurface(x.ring)) }, properties: { name: x.name } })),
    },
    indoor: {
      type: "FeatureCollection",
      features: indoor.map((x) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: [x.ring] }, properties: { kind: x.kind } })),
    },
  };
}
