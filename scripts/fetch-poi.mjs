// Fetches points of interest around each airport terminal from OpenStreetMap (Overpass API)
// and writes data/airports/<code>/poi.json. Run by hand when the data should be refreshed:
//   node scripts/fetch-poi.mjs            (both airports)
//   node scripts/fetch-poi.mjs VIE
// The app never queries Overpass at runtime. One query per airport, with a pause in between.
// Data © OpenStreetMap contributors, ODbL 1.0.
import { writeFileSync, mkdirSync } from "node:fs";

const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const UA = "AskTheAirport/1.0"; // overpass-api.de rejects longer UAs with a URL (HTTP 406)

// Search area: the aerodrome polygon (gates, piers) plus a radius around the terminal (stations, bus stops).
const AIRPORTS = {
  VIE: { iata: "VIE", lat: 48.1205, lon: 16.5635, radius: 1200 },
  KSC: { iata: "KSC", lat: 48.6667, lon: 21.2386, radius: 700 },
};

const CATEGORIES = ["food", "shops", "toilets", "medical", "cash", "info", "gates", "transport"];

const FOOD_AMENITY = new Set(["restaurant", "cafe", "fast_food", "bar", "pub", "food_court", "ice_cream", "biergarten"]);
const FOOD_SHOP = new Set(["bakery", "coffee", "confectionery", "deli", "pastry", "chocolate"]);
const MED_AMENITY = new Set(["pharmacy", "clinic", "doctors", "hospital", "dentist", "first_aid"]);
const CASH_AMENITY = new Set(["atm", "bureau_de_change", "bank", "money_transfer"]);
const INFO_AMENITY = new Set(["information", "reception_desk", "meeting_point", "lost_property_office", "luggage_locker"]);

/** Maps OSM tags to one of our categories, or null to drop the element. */
function categorize(t) {
  if (t.aeroway === "gate") return "gates";
  if (t.amenity === "toilets" || t.toilets === "yes" && !t.amenity && !t.shop) return "toilets";
  if (MED_AMENITY.has(t.amenity) || t.healthcare || t.emergency === "defibrillator") return "medical";
  if (CASH_AMENITY.has(t.amenity) || t.atm === "yes" && !t.amenity) return "cash";
  if (FOOD_AMENITY.has(t.amenity) || FOOD_SHOP.has(t.shop)) return "food";
  if (t.shop && t.shop !== "vacant") return "shops";
  if (t.tourism === "information" || INFO_AMENITY.has(t.amenity) || t.office === "information" || t.aeroway === "information") return "info";
  if (t.public_transport === "platform" || t.public_transport === "station" || t.highway === "bus_stop" || t.railway === "station" || t.railway === "halt" || t.amenity === "taxi" || t.amenity === "bus_station") return "transport";
  return null;
}

function query(a) {
  const sel = [
    'nwr["amenity"]', 'nwr["shop"]', 'nwr["aeroway"="gate"]', 'nwr["tourism"="information"]', 'nwr["healthcare"]',
    'nwr["emergency"="defibrillator"]', 'nwr["public_transport"~"platform|station"]', 'nwr["highway"="bus_stop"]',
    'nwr["railway"~"station|halt"]', 'nwr["office"="information"]',
  ];
  const area = `(around:${a.radius},${a.lat},${a.lon})`;
  return `[out:json][timeout:60];
way["aeroway"="aerodrome"]["iata"="${a.iata}"]->.ad;
.ad map_to_area->.apt;
(
${sel.map((s) => `  ${s}(area.apt);\n  ${s}${area};`).join("\n")}
);
out center tags;`;
}

async function fetchAirport(code) {
  const a = AIRPORTS[code];
  // Public Overpass instances are often busy (HTTP 429/502/504): retry politely, then try the next instance.
  let json = null;
  let lastErr = null;
  outer: for (const endpoint of ENDPOINTS) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json, */*", "User-Agent": UA },
          body: new URLSearchParams({ data: query(a) }),
          signal: AbortSignal.timeout(90000),
        });
        if (res.ok) {
          json = await res.json();
          console.error(`${code}: ${endpoint} ok (attempt ${attempt})`);
          break outer;
        }
        lastErr = new Error(`${endpoint} HTTP ${res.status}`);
      } catch (e) {
        lastErr = e;
      }
      console.error(`${code}: ${lastErr.message}; waiting ${attempt * 15}s`);
      await new Promise((r) => setTimeout(r, attempt * 15000));
    }
  }
  if (!json) throw lastErr;
  const seen = new Set();
  const pois = [];
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {};
    const cat = categorize(t);
    if (!cat) continue;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || lon == null) continue;
    const id = `${el.type}/${el.id}`;
    if (seen.has(id)) continue;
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
      lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6,
      source_url: `https://www.openstreetmap.org/${id}`,
    });
  }
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c, pois.filter((p) => p.category === c).length]));
  const out = {
    airport: code,
    retrieved_at: new Date().toISOString().slice(0, 10),
    source: "OpenStreetMap via Overpass API",
    licence: "© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)",
    centre: { lat: a.lat, lon: a.lon },
    counts,
    with_level: pois.filter((p) => p.level).length,
    with_hours: pois.filter((p) => p.opening_hours).length,
    with_wheelchair: pois.filter((p) => p.wheelchair).length,
    pois,
  };
  mkdirSync(`data/airports/${code.toLowerCase()}`, { recursive: true });
  writeFileSync(`data/airports/${code.toLowerCase()}/poi.json`, JSON.stringify(out, null, 1) + "\n");
  return out;
}

const codes = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(AIRPORTS);
for (const [i, code] of codes.entries()) {
  if (i) await new Promise((r) => setTimeout(r, 5000));
  const o = await fetchAirport(code);
  console.log(code, "total", o.pois.length, JSON.stringify(o.counts), "level:", o.with_level, "hours:", o.with_hours, "wheelchair:", o.with_wheelchair);
}
