// Benchmarks fast chat models for staff-reply translation, with reasoning-off variants.
// Usage: node --env-file=.env.local scripts/translate-bench.mjs
const base = process.env.LLM_BASE_URL.replace(/\/+$/, ""), key = process.env.LLM_API_KEY;
const phrases = [
  ["Is there a pharmacy here?", "direkt und genau dort", "English"],
  ["Where is my gate?", "Gate C 34, gehen Sie geradeaus und dann links", "English"],
  ["Where can I collect my suitcase?", "Ihr Gepack konnen Sie am Schalter 3 abholen", "Ukrainian"],
  ["My flight was cancelled. Where should I go?", "chodte k prepazke 2 tam vam daju novy let", "English"],
  ["I use a wheelchair. I need assistance, please.", "hned, pockajte tu, kolega pride o 5 minut", "Ukrainian"],
];
const variants = {
  plain: {},
  effort_low: { reasoning_effort: "low" },
  effort_none: { reasoning_effort: "none" },
  thinking_off: { chat_template_kwargs: { enable_thinking: false } },
  thinking_disabled: { thinking: { type: "disabled" } },
};
const models = ["glm-5.3-flash", "deepseek-v4.1-flash"];
const rows = [];
for (const model of models) for (const [vname, extra] of Object.entries(variants)) {
  let ms = 0, ok = 0, rtoks = 0, ctoks = 0, status = 200, sample = "";
  for (const [q, reply, to] of phrases) {
    const body = { model, temperature: 0.1, max_tokens: 400, ...extra, messages: [
      { role: "system", content: `Translate a short spoken reply from airport staff into natural ${to} for a passenger. The passenger asked: "${q}". Output only the translation.` },
      { role: "user", content: reply } ] };
    const t0 = performance.now();
    const r = await fetch(base + "/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify(body) });
    ms += performance.now() - t0;
    status = r.status;
    if (!r.ok) break;
    const d = await r.json();
    const m = d.choices?.[0]?.message ?? {};
    if (m.content?.trim()) ok++;
    rtoks += (m.reasoning_content ?? m.reasoning ?? "").length;
    ctoks += d.usage?.completion_tokens ?? 0;
    if (!sample) sample = m.content?.trim().slice(0, 60);
  }
  rows.push({ model, variant: vname, status, avg_ms: Math.round(ms / phrases.length), answers: ok, reasoning_chars: rtoks, completion_tokens: ctoks, first: sample });
}
console.table(rows);
