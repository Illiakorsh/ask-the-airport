// Times each chat model on the ticket-parsing prompt and checks reasoning_effort support.
// Usage: node --env-file=.env.local scripts/llm-bench.mjs
// Prints timings only; never prints keys or reasoning_content.
const base = process.env.LLM_BASE_URL?.replace(/\/+$/, "");
const key = process.env.LLM_API_KEY;
if (!base || !key) { console.error("Set LLM_BASE_URL and LLM_API_KEY in .env.local"); process.exit(1); }

const models = ["gpt-oss-120b", "glm-5.3-flash", "deepseek-v4.1-flash"];
const ticket = `BOARDING PASS - SAMPLE\nAirline: Demo Air\nFlight: XY123\nDate: 2026-11-28\nFrom: Kosice (KSC) To: London Luton (LTN)\nDeparture: 16:35\nPassenger: SAMPLE/PASSENGER\nChecked baggage: 1 x 20 kg`;
const system = `You extract flight details from the text of an airline ticket or boarding pass.
Return ONLY a JSON object with exactly these keys:
{"flight_number": string|null, "date": "YYYY-MM-DD"|null, "origin": IATA|null, "destination": IATA|null, "scheduled_departure": "HH:MM"|null, "checked_baggage": true|false|null, "airline": string|null}
Use null when not stated; never guess.`;
const expected = { flight_number: "XY123", date: "2026-11-28", origin: "KSC", destination: "LTN", scheduled_departure: "16:35", checked_baggage: true };

async function run(model, effort) {
  const body = { model, temperature: 0, max_tokens: 2000, messages: [{ role: "system", content: system }, { role: "user", content: ticket }] };
  if (effort) body.reasoning_effort = effort;
  const t0 = performance.now();
  const res = await fetch(`${base}/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  const ms = Math.round(performance.now() - t0);
  if (!res.ok) return { model, effort, ms, ok: false, note: `HTTP ${res.status}` };
  const data = await res.json();
  const c = data.choices?.[0];
  const text = c?.message?.content ?? "";
  let json = null;
  try { const m = text.match(/\{[\s\S]*\}/); json = m ? JSON.parse(m[0]) : null; } catch {}
  const correct = json && Object.entries(expected).every(([k, v]) => String(json[k]).toUpperCase() === String(v).toUpperCase());
  return { model, effort, ms, ok: !!json, correct: !!correct, finish: c?.finish_reason, tokens: data.usage?.completion_tokens };
}

const rows = [];
for (const model of models) {
  for (const effort of [undefined, "low"]) {
    for (let i = 0; i < 2; i++) {
      try { rows.push(await run(model, effort)); } catch (e) { rows.push({ model, effort, ok: false, note: String(e.message) }); }
    }
  }
}
console.table(rows.map((r) => ({ ...r, effort: r.effort ?? "-" })));
