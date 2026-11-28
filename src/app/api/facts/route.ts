import { isAirportCode } from "@/lib/airport-index";
import { isFullAirport } from "@/lib/airports";
import { loadFacts } from "@/lib/facts";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const airport = u.searchParams.get("airport");
  if (!isAirportCode(airport)) return Response.json({ error: "bad_airport" }, { status: 400 });
  // Basic-tier airports have no verified facts.
  if (!isFullAirport(airport)) return Response.json({ facts: [], total: 0 });
  const ids = (u.searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const all = await loadFacts(airport);
  const hinted = u.searchParams.get("hinted") === "1";
  const facts = ids.length || hinted ? all.filter((f) => ids.includes(f.id) || (hinted && f.hints?.length)) : all;
  return Response.json({ facts, total: all.length });
}
