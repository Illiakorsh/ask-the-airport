/** Static content for the design previews: the sample flight in the delayed state. Same copy as the app. */
export const FLIGHT = {
  number: "XY123",
  airline: "Demo Air",
  from: { code: "KSC", city: "Košice" },
  to: { code: "LTN", city: "London Luton" },
  scheduled: "18:55",
  estimated: "19:45",
  delay: 50,
  gate: "2",
  boarding: "19:15",
  updated: "16:32",
  source: "Demo scenario (recorded, not live)",
};

export type StepState = "done" | "now" | "next" | "later";
export const STEPS: { id: string; icon: string; time: string; title: string; body: string; state: StepState; source: string }[] = [
  { id: "leave", icon: "home", time: "16:50", title: "Leave home", body: "By car, about 18 min to the terminal. Estimate.", state: "done", source: "Estimate by the app" },
  { id: "arrive", icon: "door", time: "17:10", title: "Arrive at the airport", body: "Go to the departures hall on the upper level.", state: "now", source: "Košice Airport · 2026-11-28" },
  { id: "checkin", icon: "checkin", time: "17:20", title: "Check in and drop your bag", body: "Desks open 2 h before departure. Have your passport ready.", state: "next", source: "Your ticket" },
  { id: "security", icon: "security", time: "18:45", title: "Security check", body: "Liquids in a clear bag, max 100 ml each.", state: "later", source: "Estimate by the app" },
  { id: "passport", icon: "passport", time: "19:00", title: "Passport control", body: "You are leaving the Schengen area.", state: "later", source: "Estimate by the app" },
  { id: "gate", icon: "gate", time: "19:15", title: "Boarding at gate 2", body: "Gate closes 15 min before departure.", state: "later", source: "Demo scenario · 16:32" },
];

export const CHANGE = {
  title: "Your flight is delayed by 50 min",
  body: "New departure 19:45. Your plan below has moved with it.",
  rights: "From 3 h of delay you may be entitled to meals and refreshments.",
  article: "EC 261/2004 Art. 6",
};

export const NAV = ["My trip", "Ask", "Map", "Talk to staff"] as const;
