// Builds data/airports/europe.json: European airports with scheduled passenger service and an IATA code,
// from OurAirports (public domain, https://ourairports.com/data/). Run by hand to refresh:
//   node scripts/fetch-airports.mjs
// Russia and Belarus are left out (no service from the EU).
import { writeFileSync } from "node:fs";

const URL = "https://davidmegginson.github.io/ourairports-data/airports.csv";
const SKIP_COUNTRIES = new Set(["RU", "BY"]);
// European countries whose islands OurAirports files under another continent (Canaries, Cyprus).
const ALSO = new Set(["ES", "PT", "CY"]);
const TYPES = new Set(["large_airport", "medium_airport", "small_airport"]);

/** Minimal RFC 4180 parser (quoted fields, doubled quotes). */
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const res = await fetch(URL, { headers: { "User-Agent": "AskTheAirport/1.0 (data build script)" } });
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const [head, ...rows] = parseCsv(await res.text());
const col = Object.fromEntries(head.map((h, i) => [h, i]));
const out = [];
for (const r of rows) {
  const get = (k) => r[col[k]] ?? "";
  if ((get("continent") !== "EU" && !ALSO.has(get("iso_country"))) || get("scheduled_service") !== "yes" || !/^[A-Z]{3}$/.test(get("iata_code"))) continue;
  if (!TYPES.has(get("type")) || SKIP_COUNTRIES.has(get("iso_country"))) continue;
  out.push({
    iata: get("iata_code"),
    name: get("name"),
    city: [...new Set((get("municipality") || get("name")).split(/,\s*/))].join(", "),
    country: get("iso_country"),
    lat: Math.round(+get("latitude_deg") * 1e4) / 1e4,
    lon: Math.round(+get("longitude_deg") * 1e4) / 1e4,
    size: get("type") === "large_airport" ? 3 : get("type") === "medium_airport" ? 2 : 1,
  });
}
out.sort((a, b) => b.size - a.size || a.iata.localeCompare(b.iata));
const file = {
  source: "OurAirports",
  source_url: "https://ourairports.com/data/",
  licence: "Public domain",
  retrieved_at: new Date().toISOString().slice(0, 10),
  airports: out,
};
writeFileSync("data/airports/europe.json", JSON.stringify(file) + "\n");
console.log(out.length, "airports;", new Set(out.map((a) => a.country)).size, "countries");
