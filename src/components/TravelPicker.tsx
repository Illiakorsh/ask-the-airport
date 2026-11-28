"use client";
import { useState } from "react";
import type { AirportProfile } from "@/lib/airports";
import { addMinutes, formatClock } from "@/lib/time";
import { TRAVEL_MODES, googleMapsUrl, minutesFor, type TravelMode, type TravelState, DEFAULT_MINUTES } from "@/lib/travel";
import { useI18n } from "@/i18n";
import { Icon, type IconName } from "./Icon";
import { SourceChip } from "./SourceChip";

const MODE_ICON: Record<TravelMode, IconName> = { car: "car", transit: "bus", walk: "walk", taxi: "taxi" };
const MANUAL_OPTIONS = [10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180];

/** Choose how to get to the airport; the chosen mode's minutes set the "leave home" step. */
export function TravelPicker({
  airport,
  arriveAt,
  travel,
  setTravel,
}: {
  airport: AirportProfile;
  arriveAt: Date;
  travel: TravelState;
  setTravel: (fn: (p: TravelState) => TravelState) => void;
}) {
  const { t } = useI18n();
  const [geo, setGeo] = useState<"idle" | "busy" | "error" | "denied">("idle");
  // Kept in memory only (for the Maps link), never persisted.
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null);
  const hasGeo = typeof navigator !== "undefined" && "geolocation" in navigator;
  const mode = travel.mode;
  const current = minutesFor(travel, mode);
  const destination = airport.name;

  function locate() {
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const o = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setOrigin(o);
        try {
          const q = new URLSearchParams({ airport: airport.code, lat: String(o.lat), lon: String(o.lon) });
          const res = await fetch(`/api/route-time?${q}`);
          const d = await res.json();
          if (!res.ok) throw new Error();
          setTravel((p) => ({ ...p, route: { carMinutes: d.minutes, km: d.km } }));
          setGeo("idle");
        } catch {
          setGeo("error");
        }
      },
      () => setGeo("denied"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-card p-3" aria-labelledby="travel-h">
      <div className="flex items-center justify-between gap-2">
        <h3 id="travel-h" className="text-[17px] font-extrabold">{t("travel.title")}</h3>
        {hasGeo ? (
          <button type="button" onClick={locate} disabled={geo === "busy"} className="flex min-h-10 items-center gap-1.5 text-[15px] font-bold text-link">
            <Icon name="route" size={18} />
            {geo === "busy" ? t("route.locating") : travel.route ? t("travel.update") : t("travel.locate")}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("travel.title")}>
        {TRAVEL_MODES.map((m) => {
          const { minutes, source } = minutesFor(travel, m);
          const selected = m === mode;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTravel((p) => ({ ...p, mode: m }))}
              className={`rounded-xl border-2 p-3 text-left ${selected ? "border-ink bg-sign-soft" : "border-line bg-surface"}`}
            >
              <span className="flex items-center gap-2">
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${selected ? "bg-sign text-sign-ink" : "bg-card"}`}>
                  <Icon name={MODE_ICON[m]} size={22} />
                </span>
                <span className="text-[16px] font-extrabold leading-tight">{t(`travel.mode.${m}`)}</span>
              </span>
              <span className="mt-2 block text-[15px] font-bold tabular">
                {minutes !== null ? (
                  <>
                    {source === "estimate" ? "≈ " : ""}
                    {t("timeline.travelMin", { min: minutes })}
                    <span className="ml-1 text-[12px] font-semibold text-muted">{source === "estimate" ? t("travel.estimate") : t("travel.yours")}</span>
                  </>
                ) : m === "transit" ? (
                  <span className="text-muted">{t("travel.checkTimetable")}</span>
                ) : (
                  <span className="text-muted">{hasGeo ? t("travel.needLocation") : "—"}</span>
                )}
              </span>
              {minutes !== null ? (
                <span className="block text-[13px] font-semibold text-muted tabular">
                  {t("travel.leaveAt", { time: formatClock(addMinutes(arriveAt, -minutes), airport.timeZone) })}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {mode === "transit" && current.minutes === null ? (
        <p className="rounded-lg bg-warn-soft p-2.5 text-[14px] font-semibold">{t("travel.transitNote", { min: DEFAULT_MINUTES })}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[14px] font-bold text-muted">
          {t("travel.manual")}
          <select
            value={travel.manual[mode] ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              setTravel((p) => {
                const manual = { ...p.manual };
                if (v === "") delete manual[mode];
                else manual[mode] = Number(v);
                return { ...p, manual };
              });
            }}
            className="min-h-10 rounded-lg border-2 border-line bg-card px-2 text-[16px] font-bold text-ink tabular"
          >
            <option value="">{current.source === "estimate" ? t("travel.useEstimate") : "—"}</option>
            {MANUAL_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {t("timeline.travelMin", { min: m })}
              </option>
            ))}
          </select>
        </label>
        <a
          href={googleMapsUrl(mode, destination, origin)}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg border-2 border-ink px-3 text-[15px] font-bold"
        >
          {t("travel.openMaps")}
          <Icon name="external" size={16} />
        </a>
      </div>

      {travel.route && (mode === "car" || mode === "taxi" || mode === "walk") && current.source === "estimate" ? (
        <div className="space-y-1 text-[13px] text-muted">
          <p>{t(`travel.how.${mode}`, { km: travel.route.km, min: travel.route.carMinutes })}</p>
          <SourceChip label="OSRM · © OpenStreetMap contributors" url="https://www.openstreetmap.org/copyright" kind="estimate" />
        </div>
      ) : null}
      {geo === "error" ? <p className="text-[14px] text-bad">{t("route.error")}</p> : null}
      {geo === "denied" ? <p className="text-[14px] text-muted">{t("route.denied")}</p> : null}
      {hasGeo ? <p className="text-[12px] text-muted">{t("route.privacy")}</p> : null}
    </section>
  );
}
