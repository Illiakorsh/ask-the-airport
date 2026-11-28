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

type Banner = { tone: "warn" | "bad" | "info"; text: string } | null;

export function Trip({
  ticket,
  airport,
  status,
  now,
  needsAssistance,
  setNeedsAssistance,
  travelMinutes,
  setTravelMinutes,
  onForget,
  routeSlot,
}: {
  ticket: Ticket;
  airport: AirportProfile;
  status: FlightStatus | null;
  now: Date;
  needsAssistance: boolean;
  setNeedsAssistance: (v: boolean) => void;
  travelMinutes: number;
  setTravelMinutes: (v: number) => void;
  onForget: () => void;
  routeSlot?: React.ReactNode;
}) {
  const { t } = useI18n();
  const tz = airport.timeZone;
  const [facts, setFacts] = useState<Fact[]>([]);
  const [banner, setBanner] = useState<Banner>(null);
  const prev = useRef<FlightStatus | null>(null);

  // Facts that back timeline steps and the disruption screen.
  useEffect(() => {
    const ids = Object.values(airport.factHints).flat();
    if (!ids.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset for airports without hints
      setFacts([]);
      return;
    }
    fetch(`/api/facts?airport=${airport.code}&ids=${ids.join(",")}`)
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

  const scheduled = useMemo(() => zonedToDate(ticket.date, ticket.scheduledDeparture, tz), [ticket, tz]);
  const departure = status?.estimatedDeparture ? new Date(status.estimatedDeparture) : scheduled;
  const schengen = leavesSchengen(ticket.origin, ticket.destination);
  const km = distanceKm(ticket.origin, ticket.destination);

  const steps = useMemo(
    () =>
      buildTimeline({
        departure,
        airport,
        leavesSchengen: schengen,
        checkedBaggage: ticket.checkedBaggage,
        needsAssistance,
        travelMinutes,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [departure.getTime(), airport, schengen, ticket.checkedBaggage, needsAssistance, travelMinutes],
  );

  const byStep: Partial<Record<string, Fact[]>> = {};
  for (const [k, ids] of Object.entries(airport.factHints)) {
    byStep[k] = facts.filter((f) => ids?.includes(f.id));
  }
  const pick = (k: "info" | "assistance") => facts.filter((f) => airport.factHints[k]?.includes(f.id));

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
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="text-[24px] font-extrabold">{t("timeline.title")}</h2>
            <label className="flex items-center text-[14px] font-bold text-muted">
              {t("timeline.travel")}
              <select
                value={travelMinutes}
                onChange={(e) => setTravelMinutes(Number(e.target.value))}
                className="ml-2 min-h-10 rounded-lg border-2 border-line bg-card px-2 text-[16px] font-bold text-ink tabular"
              >
                {[15, 20, 30, 45, 60, 75, 90, 120].concat(travelMinutes && ![15, 20, 30, 45, 60, 75, 90, 120].includes(travelMinutes) ? [travelMinutes] : []).sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>
                    {t("timeline.travelMin", { min: m })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {routeSlot}
          {needsAssistance ? <p className="rounded-lg bg-link-soft p-3 text-[15px] font-semibold">{t("timeline.assistanceOn")}</p> : null}
          {timeline}
        </>
      )}

      <button type="button" onClick={onForget} className="mx-auto block min-h-12 px-4 text-[15px] font-bold text-muted underline underline-offset-4">
        {t("timeline.forget")}
      </button>
    </div>
  );
}
