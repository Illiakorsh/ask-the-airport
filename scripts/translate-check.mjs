// Runs the staff-reply test cases against /api/translate and prints output with timings.
// Usage: node scripts/translate-check.mjs [baseUrl]   (default http://localhost:3123)
import { readFileSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:3123";
const cases = JSON.parse(readFileSync(new URL("./translate-cases.json", import.meta.url), "utf8"));
for (const c of cases) {
  const t0 = performance.now();
  let first = null;
  const res = await fetch(`${base}/api/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "from_staff", text: c.reply, question: c.question, from: c.lang, to: c.to }),
  });
  let text = "";
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("json")) {
    const d = await res.json();
    first = performance.now();
    text = d.text ?? JSON.stringify(d);
  } else {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (first === null && value?.length) first = performance.now();
      text += dec.decode(value, { stream: true });
    }
  }
  const total = performance.now() - t0;
  console.log(`${c.id.padEnd(24)} first ${String(Math.round((first ?? total) - t0)).padStart(5)} ms  total ${String(Math.round(total)).padStart(5)} ms  | ${text.replace(/\n/g, " ")}`);
}
