import type { AirportRef } from "./airports";

/** Loads the airport list in its own chunk (only the start screen needs it). */
export const loadAirportList = () =>
  import("../../data/airports/europe.json").then((m) => (m.default as unknown as { airports: AirportRef[] }).airports);

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Search by IATA code, city or airport name; exact code first, then prefix matches, then bigger airports. */
export function searchAirports(list: AirportRef[], query: string, limit = 8): AirportRef[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const scored: { a: AirportRef; s: number }[] = [];
  for (const a of list) {
    const code = a.iata.toLowerCase();
    const city = fold(a.city);
    const name = fold(a.name);
    let s = 0;
    if (code === q) s = 100;
    else if (city.startsWith(q)) s = 60;
    else if (name.split(/[\s-]+/).some((w) => w.startsWith(q))) s = 45;
    else if (city.includes(q) || name.includes(q)) s = 25;
    else continue;
    scored.push({ a, s: s + (a.size ?? 1) * 3 });
  }
  return scored.sort((x, y) => y.s - x.s).slice(0, limit).map((x) => x.a);
}
