import { AIRPORT_PROFILES, isAirportCode } from "@/lib/airports";
import { pickProvider } from "@/lib/flight";
import { zonedToDate } from "@/lib/time";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const flight = (u.searchParams.get("flight") ?? "").toUpperCase().replace(/\s+/g, "");
  const date = u.searchParams.get("date") ?? "";
  const time = u.searchParams.get("time") ?? "";
  const airport = u.searchParams.get("airport");
  const step = Number(u.searchParams.get("step") ?? "0");
  if (!flight || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || !isAirportCode(airport)) {
    return Response.json({ error: "bad_query" }, { status: 400 });
  }
  const scheduled = zonedToDate(date, time, AIRPORT_PROFILES[airport].timeZone);
  const provider = pickProvider(flight, u.searchParams.get("provider"));
  const result = await provider.getStatus({
    flightNumber: flight,
    date,
    airport,
    scheduledDeparture: scheduled.toISOString(),
    step: Number.isFinite(step) ? step : 0,
  });
  return Response.json(
    { provider: provider.name, ...result, checkedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
