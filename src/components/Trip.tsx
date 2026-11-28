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
    byStep[k] = facts.filter((f) => ids?.includes(f.id));
  }
  for (const f of facts) for (const h of f.hints ?? []) if (!byStep[h]?.some((x) => x.id === f.id)) byStep[h] = [...(byStep[h] ?? []), f];
  const pick = (k: "info" | "assistance") => byStep[k] ?? [];

  const disrupted = status && (status.status === "cancelled" || status.status === "delayed");
  const timeline = <Timeline steps={steps} now={now} timeZone={tz} facts={byStep} gate={status?.gate ?? null} />;

  return (
    <div className="space-y-4">
      {banner ? (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-2xl border-2 p-4 ${
            banner.tone === "bad" ? "border-[#dc2626] bg-bad-soft" : banner.tone === "warn" ? "border-[#f59e0b] bg-warn-soft" : "border-link bg-link-soft"
          }`}
        >
          <Icon name="alert" size={26} className="shrink-0" />
          <div className="flex-1">
            <p className="text-[18px] font-extrabold leading-snug">{banner.text}</p>
            <button type="button" onClick={() => setBanner(null)} className="mt-2 min-h-10 rounded-lg bg-ink px-4 text-[15px] font-bold text-surface">
              {t("banner.dismiss")}
            </button>
          </div>
        </div>
      ) : null}

      <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-line bg-card px-4 py-2">
        <Icon name="wheelchair" size={26} />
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
          className="relative h-8 w-14 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-link after:absolute after:left-1 after:top-1 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-6"
        />
      </label>

      {disrupted ? (
        <Disruption status={status} airport={airport} distanceKm={km} needsAssistance={needsAssistance} facts={{ info: pick("info"), assistance: pick("assistance") }}>
          {status.status === "delayed" ? timeline : null}
        </Disruption>
      ) : (
        <>
          <h2 className="text-[24px] font-extrabold">{t("timeline.title")}</h2>
          <TravelPicker airport={airport} arriveAt={steps.find((x) => x.id === "arrive")?.at ?? departure} travel={travel} setTravel={setTravel} />
          {needsAssistance ? <p className="rounded-lg bg-link-soft p-3 text-[15px] font-semibold">{t("timeline.assistanceOn")}</p> : null}
          {timeline}
        </>
      )}

      {/* Secondary action: leave this plan (confirmation dialog clears ticket, flight and route). */}
      <button
        type="button"
        onClick={onForget}
        className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-card px-4 text-[17px] font-extrabold"
      >
        <Icon name="back" size={20} />
        {t("trip.change")}
      </button>
    </div>
  );
}
