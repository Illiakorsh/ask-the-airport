// Validates every fact file in data/airports/<code>/: required fields, ISO date, URL, unique ids, known hints.
// Usage: node scripts/check-facts.mjs
import { readdirSync, readFileSync, statSync } from "node:fs";

const HINTS = new Set(["assistance", "info", "arrive", "checkin", "security", "passport", "walk_gate"]);
let errors = 0;
for (const code of readdirSync("data/airports")) {
  const dir = `data/airports/${code}`;
  if (!statSync(dir).isDirectory()) continue;
  const ids = new Set();
  let n = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    let json;
    try {
      json = JSON.parse(readFileSync(`${dir}/${file}`, "utf8"));
    } catch (e) {
      console.log(`✗ ${dir}/${file}: invalid JSON (${e.message})`);
      errors++;
      continue;
    }
    if (!Array.isArray(json.facts)) continue;
    for (const [i, f] of json.facts.entries()) {
      const where = `${dir}/${file} #${i} ${f.id ?? ""}`;
      const bad = (msg) => (console.log(`✗ ${where}: ${msg}`), errors++);
      for (const k of ["id", "text", "source_url", "source_name", "retrieved_at"]) if (!f[k] || typeof f[k] !== "string") bad(`missing ${k}`);
      if (f.id && ids.has(f.id)) bad("duplicate id");
      if (f.id) ids.add(f.id);
      if (f.retrieved_at && !/^\d{4}-\d{2}-\d{2}$/.test(f.retrieved_at)) bad("retrieved_at must be YYYY-MM-DD");
      if (f.source_url && !/^https?:\/\//.test(f.source_url)) bad("source_url must be http(s)");
      if (f.hints && (!Array.isArray(f.hints) || f.hints.some((h) => !HINTS.has(h)))) bad(`unknown hint (allowed: ${[...HINTS].join(", ")})`);
      if (f.lang && f.lang !== "en" && !f.original) console.log(`! ${where}: lang ${f.lang} without "original" text`);
      n++;
    }
  }
  console.log(`${code.toUpperCase()}: ${n} facts`);
}
process.exit(errors ? 1 : 0);
