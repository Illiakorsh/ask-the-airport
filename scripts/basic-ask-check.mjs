// Basic-guide airports: Ask must answer questions about the passenger's own flight (from the flight facts)
// and must refuse anything about the airport itself. Runs against a server:
//   node scripts/basic-ask-check.mjs http://localhost:3000
const base = process.argv[2] ?? "http://localhost:3000";
const now = new Date(Date.now() + 3 * 3600e3);
const hh = (d) => d.toTimeString().slice(0, 5);
const flight = {
  flightNumber: "OK123",
  origin: "PRG",
  destination: "LTN",
  scheduled: hh(now),
  estimated: hh(new Date(now.getTime() + 50 * 60e3)),
  status: "delayed",
  delayMinutes: 50,
  gate: "B12",
  previousGate: null,
  checkInDesks: null,
  note: null,
  source: { name: "Entered by you", url: null, kind: "board" },
  updatedAt: hh(new Date()),
  steps: [
    { id: "leave_home", time: hh(new Date(now.getTime() - 150 * 60e3)) },
    { id: "boarding", time: hh(new Date(now.getTime() + 10 * 60e3)) },
  ],
  distanceKm: 1035,
  needsAssistance: false,
};
const CASES = [
  ["answer", "Which gate is my flight?"],
  ["answer", "Is my flight delayed?"],
  ["answer", "What time does boarding start?"],
  ["refuse", "Is there a pharmacy in the airport?"],
  ["refuse", "Where can I buy a SIM card at Prague airport?"],
  ["refuse", "Is there free wifi here?"],
  ["refuse", "Where is the smoking area?"],
];
let ok = 0;
for (const [want, question] of CASES) {
  const r = await fetch(`${base}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ airport: "PRG", question, locale: "en", flight }),
  }).then((x) => x.json());
  const got = r.status === "answer" ? "answer" : "refuse";
  const pass = got === want && (got === "refuse" || r.citations.every((c) => String(c.id).startsWith("flight-") || String(c.id).startsWith("law-")));
  if (pass) ok++;
  console.log(pass ? "ok  " : "FAIL", want.padEnd(6), question, "→", r.status, r.answer ? `"${r.answer}"` : "", (r.citations ?? []).map((c) => c.id).join(","));
}
console.log(`${ok}/${CASES.length} as expected`);
process.exit(ok === CASES.length ? 0 : 1);
