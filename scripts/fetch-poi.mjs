// Prefetches map data from OpenStreetMap (Overpass API) so the map never waits on Overpass for these airports:
//   VIE and KSC (full guide)       -> data/airports/<code>/poi.json
//   the 20 busiest European airports -> data/airports/poi/<code>.json  (served by /api/poi without asking Overpass)
// Run by hand to refresh (one query per airport, with a pause in between):
//   node scripts/fetch-poi.mjs            (all)
//   node scripts/fetch-poi.mjs VIE LHR    (some)
// Other airports are fetched by /api/poi on first request and cached. Data © OpenStreetMap contributors, ODbL 1.0.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { query, runQuery, toPoiFile } from "../src/lib/overpass-core.mjs";

const FULL = ["VIE", "KSC"];
// The 20 busiest European airports by 2024 passenger numbers (ACI Europe; Russia excluded).
export const BUSIEST = ["LHR", "IST", "CDG", "AMS", "MAD", "FRA", "BCN", "FCO", "LGW", "MUC", "SAW", "AYT", "LIS", "ORY", "PMI", "DUB", "ATH", "CPH", "ZRH", "MAN"];

const list = JSON.parse(readFileSync("data/airports/europe.json", "utf8")).airports;
const codes = process.argv.slice(2).length ? process.argv.slice(2).map((c) => c.toUpperCase()) : [...FULL, ...BUSIEST];
const failed = [];
for (const [i, code] of codes.entries()) {
  const a = list.find((x) => x.iata === code);
  if (!a) {
    console.error(code, "not in europe.json");
    continue;
  }
  if (i) await new Promise((r) => setTimeout(r, 8000));
  let out = null;
  for (let attempt = 1; attempt <= 3 && !out; attempt++) {
    try {
      out = toPoiFile(code, await runQuery(query(code, a.lat, a.lon)), { lat: a.lat, lon: a.lon });
    } catch (e) {
      console.error(`${code}: attempt ${attempt} failed: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * 20000));
    }
  }
  if (!out) {
    failed.push(code);
    continue;
  }
  // Too few points means the aerodrome was not matched (e.g. missing iata tag): keep the live route instead.
  if (out.pois.length < 10) {
    console.error(`${code}: only ${out.pois.length} points, not written`);
    failed.push(code);
    continue;
  }
  const file = FULL.includes(code) ? `data/airports/${code.toLowerCase()}/poi.json` : `data/airports/poi/${code}.json`;
  mkdirSync(file.slice(0, file.lastIndexOf("/")), { recursive: true });
  // Keep a hand-set simulated position (see AIRPORT_PROFILES) by never writing it here; the app prefers the profile's.
  writeFileSync(file, JSON.stringify(out) + "\n");
  console.log(
    code, "points", out.pois.length, JSON.stringify(out.counts), "terminals", out.terminals.features.length,
    "indoor", out.indoor.features.length, "sim", out.sim ? `${out.sim.basis} ${out.sim.lat},${out.sim.lon}` : "none",
    `${Math.round(JSON.stringify(out).length / 1024)} kB`,
  );
}
if (failed.length) console.error("FAILED:", failed.join(" "), existsSync("data/airports/poi") ? "(earlier files kept)" : "");
