// Which "Show on map" link does Ask offer for a question? Labelled multilingual questions, printed with
// the top category scores (dev server only returns scores). Usage: node scripts/map-category-check.mjs [baseUrl]
const base = process.argv[2] ?? "http://localhost:3000";
const cases = [
  ["toilets", "Where is the nearest toilet?"], ["toilets", "Kde je WC?"], ["toilets", "Wo sind die Toiletten?"], ["toilets", "Де туалет?"], ["toilets", "Où sont les toilettes ?"],
  ["food", "Where can I get a coffee?"], ["food", "Is there a restaurant after security?"], ["food", "Kde sa dá najesť?"], ["food", "Dónde puedo comer algo?"],
  ["shops", "Is there a duty free shop?"], ["shops", "Where can I buy a phone charger?"], ["shops", "Gdzie są sklepy?"],
  ["medical", "Is there a pharmacy here?"], ["medical", "I need a doctor"], ["medical", "Gibt es eine Apotheke?"], ["medical", "Kde je lekáreň?"],
  ["cash", "Where is an ATM?"], ["cash", "Can I exchange money?"], ["cash", "Wo ist ein Geldautomat?"], ["cash", "Де банкомат?"],
  ["info", "Where is the information desk?"], ["info", "I lost my bag, where is lost and found?"], ["info", "Dove posso chiedere informazioni?"],
  ["gates", "Where is gate C35?"], ["gates", "How do I find my gate?"], ["gates", "Kde je brána 4?"],
  ["transport", "Where does the bus to the city leave?"], ["transport", "Where is the train station?"], ["transport", "Kde je zastávka autobusu?"], ["transport", "Where can I get a taxi?"],
  [null, "How much liquid can I take in my hand luggage?"], [null, "When should I arrive for my flight?"], [null, "Can I take my cat on the plane?"],
  [null, "What are my rights if my flight is cancelled?"], [null, "Is there wifi?"], [null, "How early does check-in open?"], [null, "Can I smoke at the airport?"],
  [null, "Do I need my passport for London?"], [null, "Kedy otvárajú check-in?"], [null, "Wie viel Gepäck darf ich mitnehmen?"],
];
let ok = 0;
for (const [expect, question] of cases) {
  const d = await (await fetch(`${base}/api/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ airport: "VIE", question, locale: "en" }) })).json();
  const got = d.map?.category ?? null;
  if (got === expect) ok++;
  const s = (d.map?.scores ?? []).map(([c, v]) => `${c} ${v.toFixed(3)}`).join(", ");
  console.log(`${got === expect ? "ok  " : "MISS"} ${String(expect).padEnd(9)} got ${String(got).padEnd(9)} | ${s} | ${question}`);
}
console.log(`\n${ok} / ${cases.length} as expected`);
