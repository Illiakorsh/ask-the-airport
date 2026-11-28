import { isAirportCode } from "@/lib/airports";
import { loadFacts } from "@/lib/facts";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const airport = u.searchParams.get("airport");
  if (!isAirportCode(airport)) return Response.json({ error: "bad_airport" }, { status: 400 });
  const ids = (u.searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const all = await loadFacts(airport);
  const facts = ids.length ? all.filter((f) => ids.includes(f.id)) : all;
  return Response.json({ facts, total: all.length });
}
