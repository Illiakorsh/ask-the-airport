// End-to-end check of the Ask pipeline (/api/ask): for labelled questions, does the app answer with a valid
// citation when the knowledge base covers the question, and refuse ("I don't have reliable information")
// when it does not? Prints a per-airport summary and the questions that went the wrong way.
// Usage: node scripts/retrieval-check.mjs [baseUrl]     (default http://localhost:3000; needs the LLM env)
// Paced (RETRIEVAL_DELAY_MS, default 3000) so a check never eats a shared key's per-minute request limit.
import { readFileSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:3000";
const delay = Number(process.env.RETRIEVAL_DELAY_MS ?? 3000);
const cases = JSON.parse(readFileSync(new URL("./retrieval-cases.json", import.meta.url), "utf8"));
const rows = [];
const misses = [];
for (const [airport, sets] of Object.entries(cases)) {
  const r = { airport, answerable: sets.answer.length, answeredWithCitation: 0, refusable: sets.refuse.length, correctlyRefused: 0 };
  for (const [expect, list] of [["answer", sets.answer], ["refuse", sets.refuse]]) {
    for (const question of list) {
      await new Promise((r) => setTimeout(r, delay));
      const res = await fetch(`${base}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ airport, question, locale: "en" }),
      });
      const d = await res.json();
      const answered = d.status === "answer" && Array.isArray(d.citations) && d.citations.length > 0;
      const refused = d.status === "no_info";
      if (expect === "answer" && answered) r.answeredWithCitation++;
      else if (expect === "refuse" && refused) r.correctlyRefused++;
      else misses.push(`${airport} expected ${expect}, got ${d.status}: "${question}"${d.answer ? ` -> ${d.answer}` : ""}`);
    }
  }
  rows.push(r);
}
console.log("| Airport | Answered with a valid citation | Correctly refused |");
console.log("|---|---|---|");
for (const r of rows) console.log(`| ${r.airport} | ${r.answeredWithCitation} / ${r.answerable} | ${r.correctlyRefused} / ${r.refusable} |`);
if (misses.length) console.log("\nWent the other way:\n- " + misses.join("\n- "));
