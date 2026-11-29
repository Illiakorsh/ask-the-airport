"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AirportProfile } from "@/lib/airports";
import type { Fact, FlightStatus, Ticket } from "@/lib/types";
import { buildTimeline } from "@/lib/timeline";
import { distanceKm, leavesSchengen } from "@/lib/geo";
import { formatClock, zonedToDate } from "@/lib/time";
import { useI18n } from "@/i18n";
import { Timeline } from "./Timeline";
import { Disruption } from "./Disruption";
import { Icon } from "./Icon";
import { TravelPicker } from "./TravelPicker";
import type { TravelState } from "@/lib/travel";
import { computePlan } from "@/lib/plan";
import { sameGate } from "@/lib/poi";
import { haversineKm } from "@/lib/transit";
import { INSIDE_KM, loadPoiFile } from "./MapTab";

type Banner = { tone: "warn" | "bad" | "info"; text: string } | null;

export function Trip({
  ticket,
  airport,
  status,
  now,
  needsAssistance,
  setNeedsAssistance,
  travel,
  setTravel,
  onForget,
  demo,
}: {
  ticket: Ticket;
  airport: AirportProfile;
  status: FlightStatus | null;
  now: Date;
  needsAssistance: boolean;
  setNeedsAssistance: (v: boolean) => void;
  travel: TravelState;
  setTravel: (fn: (p: TravelState) => TravelState) => void;
  onForget: () => void;
  /** Demo mode always uses the simulated position. */
  demo: boolean;
}) {
  const { t } = useI18n();
  const tz = airport.timeZone;
  const [facts, setFacts] = useState<Fact[]>([]);
  const [banner, setBanner] = useState<Banner>(null);
  const prev = useRef<FlightStatus | null>(null);

  // Facts that back timeline steps and the disruption screen.
  // Two ways a fact gets here: listed in the airport profile's factHints, or tagged with `hints` in its data file
  // (e.g. hand-collected facts), so new data shows up without code changes.
  useEffect(() => {
    const ids = Object.values(airport.factHints).flat();
    fetch(`/api/facts?airport=${airport.code}&ids=${ids.join(",")}&hinted=1`)
      .then((r) => r.json())
      .then((d) => setFacts(d.facts ?? []))
      .catch(() => setFacts([]));
  }, [airport]);

  // Gate step: the mapped gate point, and the simulated position used as the Maps origin unless the
  // device already shares a position inside the airport (same rule as the map tab).
  const gate = status?.gate ?? null;
  const routeKey = gate ? `${airport.code}:${gate}` : null;
  const [found, setFound] = useState<{ key: string; to: { lat: number; lon: number }; sim: { lat: number; lon: number } | null } | null>(null);
  const gateRoute = found && found.key === routeKey ? found : null;
  const [inside, setInside] = useState(false);
  useEffect(() => {
    if (!gate || !routeKey) return;
    let live = true;
    loadPoiFile(airport.code)
      .then((d) => {
        const p = d.pois.find((x) => x.category === "gates" && sameGate(x.ref ?? x.name, gate));
        const sim = airport.simPoint ?? d.sim ?? null;
        if (live && p) setFound({ key: routeKey, to: { lat: p.lat, lon: p.lon }, sim: sim ? { lat: sim.lat, lon: sim.lon } : null });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [airport, gate, routeKey]);
  const hasRoute = gateRoute !== null;
  useEffect(() => {
    if (demo || !hasRoute || !navigator.permissions || !navigator.geolocation) return;
    let live = true;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((s) => {
        if (s.state !== "granted") return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const ref = airport.simPoint ?? { lat: airport.lat, lon: airport.lon };
            if (live) setInside(haversineKm({ lat: pos.coords.latitude, lon: pos.coords.longitude }, ref) <= INSIDE_KM);
          },
          () => {},
          { maximumAge: 60_000, timeout: 10_000 },
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [demo, hasRoute, airport]);

  // Status-change banner.
  useEffect(() => {
    const p = prev.current;
    prev.current = status;
    if (!p || !status) return;
    let b: Banner = null;
    if (status.status === "cancelled" && p.status !== "cancelled") b = { tone: "bad", text: t("banner.cancelled") };
    else if (status.gate && p.gate && status.gate !== p.gate) b = { tone: "warn", text: t("banner.gate", { gate: status.gate, old: p.gate }) };
    else if (status.delayMinutes !== p.delayMinutes && status.status === "delayed" && status.estimatedDeparture)
      b = { tone: "warn", text: t("banner.delayed", { min: status.delayMinutes, time: formatClock(status.estimatedDeparture, tz) }) };
    else if (status.status !== p.status) b = { tone: "info", text: t("banner.back", { status: t(`status.${status.status}`) }) };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- derived from a status transition
    if (b) setBanner(b);
  }, [status, t, tz]);

  const plan = useMemo(
    () => computePlan(ticket, airport, status, needsAssistance, travel),
    [ticket, airport, status, needsAssistance, travel],
  );
  const { departure, steps, km } = plan;

  const byStep: Partial<Record<string, Fact[]>> = {};
  for (const [k, ids] of Object.entries(airport.factHints)) {
    // In the order the profile lists them (most useful first).
    byStep[k] = (ids ?? []).map((id) => facts.find((f) => f.id === id)).filter((f): f is Fact => !!f);
  }
  for (const f of facts) for (const h of f.hints ?? []) if (!byStep[h]?.some((x) => x.id === f.id)) byStep[h] = [...(byStep[h] ?? []), f];
  const pick = (k: "info" | "assistance") => byStep[k] ?? [];

  const disrupted = status && (status.status === "cancelled" || status.status === "delayed");
  const timeline = <Timeline steps={steps} now={now} timeZone={tz} facts={byStep} gate={gate} gateRoute={gateRoute ? { to: gateRoute.to, from: inside && !demo ? null : gateRoute.sim } : null} />;

  return (
    <div className="space-y-4">
      {banner ? (
        <div
          role="alert"
          className={`rise-in relative overflow-hidden rounded-2xl border-2 p-4 pl-5 shadow-paper ${
            banner.tone === "bad" ? "border-bad bg-bad-soft" : banner.tone === "warn" ? "border-warn bg-warn-soft" : "border-link bg-link-soft"
          }`}
        >
          <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${banner.tone === "bad" ? "bg-bad" : banner.tone === "warn" ? "bg-warn" : "bg-link"}`} />
          <div className="flex items-start gap-3">
            <Icon name={banner.tone === "bad" ? "cross" : "alert"} size={26} className={`mt-0.5 shrink-0 ${banner.tone === "bad" ? "text-bad" : banner.tone === "warn" ? "text-warn" : "text-link"}`} />
            <div className="min-w-0 flex-1">
              <p className="display text-[21px] font-extrabold leading-tight">{banner.text}</p>
              <button type="button" onClick={() => setBanner(null)} className="mt-3 min-h-11 rounded-xl bg-ink px-4 text-[15px] font-extrabold text-card">
                {t("banner.dismiss")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <label className="paper flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5">
        <Icon name="wheelchair" size={26} className="shrink-0" />
        <span className="flex-1 text-[17px] font-bold leading-tight">{t("timeline.assistanceToggle")}</span>
        <input
          type="checkbox"
          role="switch"
          checked={needsAssistance}
          onChange={(e) => setNeedsAssistance(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className="relative h-8 w-14 shrink-0 rounded-full border-2 border-edge bg-card-2 transition-colors peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:outline-3 peer-focus-visible:outline-link after:absolute after:left-0.5 after:top-0.5 after:h-6 after:w-6 after:rounded-full after:bg-edge after:shadow after:transition-transform peer-checked:after:translate-x-6 peer-checked:after:bg-card"
        />
      </label>

      {disrupted ? (
        <Disruption status={status} airport={airport} distanceKm={km} needsAssistance={needsAssistance} facts={{ info: pick("info"), assistance: pick("assistance") }}>
          {status.status === "delayed" ? timeline : null}
        </Disruption>
      ) : (
        <>
          <h2 className="display pt-2 text-[30px] font-extrabold leading-none">{t("timeline.title")}</h2>
          <TravelPicker airport={airport} arriveAt={steps.find((x) => x.id === "arrive")?.at ?? departure} travel={travel} setTravel={setTravel} />
          {needsAssistance ? (
            <p className="flex items-start gap-2 rounded-xl border-2 border-link bg-link-soft p-3 text-[15px] font-semibold">
              <Icon name="wheelchair" size={20} className="mt-0.5 shrink-0 text-link" />
              {t("timeline.assistanceOn")}
            </p>
          ) : null}
          {timeline}
        </>
      )}

      {/* Secondary action: leave this plan (confirmation dialog clears ticket, flight and route). */}
      <button
        type="button"
        onClick={onForget}
        className="btn-secondary w-full"
      >
        <Icon name="back" size={20} />
        {t("trip.change")}
      </button>
    </div>
  );
}
