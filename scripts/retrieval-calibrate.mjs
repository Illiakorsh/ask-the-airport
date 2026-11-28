// Prints top retrieval scores for sample questions, to calibrate MIN_SCORE in src/lib/retrieval.ts.
// Usage: node --env-file=.env.local scripts/retrieval-calibrate.mjs
import { readFileSync, readdirSync } from "node:fs";
const base = process.env.LLM_BASE_URL.replace(/\/+$/, ""), key = process.env.LLM_API_KEY;
const dir = "data/airports/vie";
const facts = readdirSync(dir).flatMap((f) => { const j = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")); return j.facts.map((x) => ({ ...x, topic: j.topic })); });
async function embed(input) {
  const out = [];
  for (let i = 0; i < input.length; i += 64) {
    const r = await fetch(base + "/embeddings", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model: "bge-m3", input: input.slice(i, i + 64) }) });
    const d = await r.json(); d.data.sort((a, b) => a.index - b.index).forEach((x) => out.push(x.embedding));
  }
  return out.map((v) => { const n = Math.hypot(...v); return v.map((x) => x / n); });
}
const fv = await embed(facts.map((f) => `${f.topic}: ${f.text}${f.original ? "\n" + f.original : ""}`));
const qs = {
  relevant: ["Is there a pharmacy?", "How do I get to the city centre?", "Can I take liquids through security?", "Where can I leave my luggage?", "Kde je lekáreň?", "Gibt es eine Gepäckaufbewahrung?", "Де можна помолитися?", "I need wheelchair help", "Is there free wifi?"],
  unrelated: ["Is there a casino?", "Is there a swimming pool?", "What's the weather in London?", "Can I smoke on the plane?", "Where can I buy a SIM card?", "Is there a cinema?"],
};
for (const [kind, list] of Object.entries(qs)) {
  const qv = await embed(list);
  list.forEach((q, i) => {
    const s = fv.map((v, j) => [v.reduce((a, x, k) => a + x * qv[i][k], 0), facts[j].id]).sort((a, b) => b[0] - a[0]);
    console.log(kind.padEnd(9), s[0][0].toFixed(3), q.padEnd(40), s[0][1]);
  });
}
