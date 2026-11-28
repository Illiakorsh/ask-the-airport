"use client";
import { useState } from "react";
import { airportName, type AirportProfile } from "@/lib/airports";
import { addMinutes, formatClock } from "@/lib/time";
import { TRAVEL_MODES, googleMapsUrl, minutesFor, pickById, WALK_MAX_MIN, type TravelMode, type TravelState, DEFAULT_MINUTES } from "@/lib/travel";
import { pickTransit, transitEstimate } from "@/lib/transit";
import { useI18n } from "@/i18n";
import { Icon, type IconName } from "./Icon";
import { SourceChip } from "./SourceChip";

const MODE_ICON: Record<TravelMode, IconName> = { car: "car", transit: "bus", walk: "walk", taxi: "taxi" };
const MANUAL_OPTIONS = [10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180];

type GeoState =
  | "idle"
  | "locating"
  | "routing"
  | "geocoding"
  | "denied"
  | "unavailable"
  | "timeout"
  | "route_failed"
  | "not_found"
  | "geocode_failed";
const ERRORS: GeoState[] = ["denied", "unavailable", "timeout", "route_failed", "not_found", "geocode_failed"];
const CODE_NAME: Record<number, string> = { 1: "PERMISSION_DENIED", 2: "POSITION_UNAVAILABLE", 3: "TIMEOUT" };

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }),
  );
}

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
  const { t, locale } = useI18n();
  const [geo, setGeo] = useState<GeoState>("idle");
  // Kept in memory only (for the Maps link), never persisted.
  const [origin, setOrigin] = useState<{ lat: number; lon: number } | null>(null);
  const [place, setPlace] = useState("");
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);
  const busy = geo === "locating" || geo === "routing" || geo === "geocoding";
  const hasGeo = typeof navigator !== "undefined" && "geolocation" in navigator;
  const mode = travel.mode;
  const current = minutesFor(travel, mode, airport.code);
  const transit = travel.route?.farKm ? ({ kind: "far", km: travel.route.farKm } as const) : pickById(airport.code, travel.route?.transitLinkId);
  const toStop = travel.toStopMin ?? 15;
  const destination = airport.name;

  /** Route from a known origin. Failures here are routing failures, not location failures. */
  async function routeFrom(o: { lat: number; lon: number }) {
    setOrigin(o);
    setGeo("routing");
    try {
      const q = new URLSearchParams({ airport: airport.code, lat: String(o.lat), lon: String(o.lon) });
      const res = await fetch(`/api/route-time?${q}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d?.error ?? String(res.status));
      const pick = pickTransit(airport.code, o);
      setTravel((p) => ({
        ...p,
        route: {
          carMinutes: d.minutes,
          km: d.km,
          transitLinkId: pick.kind === "link" ? pick.fact.id : null,
          farKm: pick.kind === "far" ? pick.km : null,
        },
      }));
      setGeo("idle");
    } catch (e) {
      console.warn(`[travel] step=route failed: ${e instanceof Error ? e.message : e}`);
      setGeo("route_failed");
    }
  }

  async function locate() {
    setGeo("locating");
    setPlaceLabel(null);
    let lastCode = 0;
    // TIMEOUT and POSITION_UNAVAILABLE are retried once; PERMISSION_DENIED is final.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const pos = await getPosition();
        await routeFrom({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        return;
      } catch (e) {
        const err = e as GeolocationPositionError;
        lastCode = err?.code ?? 0;
        console.warn(`[travel] step=locate attempt=${attempt + 1} failed: code=${lastCode} (${CODE_NAME[lastCode] ?? "unknown"})`);
        if (lastCode === 1) break;
      }
    }
    setGeo(lastCode === 1 ? "denied" : lastCode === 3 ? "timeout" : "unavailable");
  }

  async function geocodePlace() {
    const q = place.trim();
    if (q.length < 2 || busy) return;
    setGeo("geocoding");
    try {
      // One request per submit (Nominatim usage policy); no search-as-you-type.
      const res = await fetch(`/api/geocode?${new URLSearchParams({ q, lang: locale })}`);
      const d = await res.json();
      if (res.status === 404) {
        setGeo("not_found");
        return;
      }
      if (!res.ok) throw new Error(d?.error ?? String(res.status));
      setPlaceLabel(d.label);
      await routeFrom({ lat: d.lat, lon: d.lon });
    } catch (err) {
      console.warn(`[travel] step=geocode failed: ${err instanceof Error ? err.message : err}`);
      setGeo("geocode_failed");
    }
  }

  return (
    <section className="paper space-y-3 p-3.5" aria-labelledby="travel-h">
      <div className="flex items-center justify-between gap-2">
        <h3 id="travel-h" className="display text-[21px] leading-tight font-extrabold">{t("travel.title")}</h3>
        {hasGeo ? (
          <button type="button" onClick={locate} disabled={busy} className="flex min-h-10 items-center gap-1.5 text-[15px] font-bold text-link">
            <Icon name="route" size={18} />
            {geo === "locating" ? t("travel.locating") : travel.route ? t("travel.update") : t("travel.locate")}
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("travel.title")}>
        {TRAVEL_MODES.map((m) => {
          const { minutes, source } = minutesFor(travel, m, airport.code);
          const selected = m === mode;
          // Walking far beyond an hour is not a realistic way to reach a flight: shown, but disabled.
          const tooFar = m === "walk" && source === "estimate" && minutes !== null && minutes > WALK_MAX_MIN;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={tooFar && !selected}
              disabled={tooFar && !selected}
              onClick={() => setTravel((p) => ({ ...p, mode: m }))}
              className={`min-w-0 rounded-xl border-2 p-3 text-left transition-colors ${selected ? "border-ink bg-card-2 shadow-paper" : "border-line bg-card"} ${tooFar ? "opacity-50" : ""}`}
            >
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${selected ? "bg-ink text-card" : "border-2 border-line"}`}>
                  <Icon name={MODE_ICON[m]} size={22} />
                </span>
                <span className="min-w-0 text-[16px] font-extrabold leading-tight break-words">{t(`travel.mode.${m}`)}</span>
              </span>
              <span className="mt-2 block break-words text-[15px] font-bold tabular hyphens-auto">
                {busy && m !== "transit" && source !== "manual" ? (
                  <span className="skel inline-block h-4 w-24 align-middle" aria-label={t("travel.calculating")} />
                ) : tooFar ? (
                  <span className="text-muted">{t("travel.tooFarWalk", { min: minutes })}</span>
                ) : minutes !== null ? (
                  <>
                    {source === "estimate" ? "≈ " : ""}
                    {t("timeline.travelMin", { min: minutes })}
                    <span className="ml-1 text-[12px] font-semibold text-muted">{source === "estimate" ? t("travel.estimate") : t("travel.yours")}</span>
                  </>
                ) : m === "transit" ? (
                  <span className="text-muted">{t("travel.checkTimetable")}</span>
                ) : (
                  <span className="text-muted">{t("travel.needOrigin")}</span>
                )}
              </span>
              {minutes !== null && !tooFar ? (
                <span className="block text-[13px] font-semibold text-muted tabular">
                  {t("travel.leaveAt", { time: formatClock(addMinutes(arriveAt, -minutes), airport.timeZone) })}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {mode === "transit" ? (
        <div className="space-y-2 rounded-xl border-2 border-dashed border-line bg-card-2 p-3">
          {transit.kind === "link" ? (
            <>
              <p className="text-[16px] font-bold leading-snug">
                {t("travel.transitLink", {
                  name: transit.fact.link.name,
                  from: transit.fact.link.from_name,
                  ride: transit.fact.link.ride_min,
                  every: transit.fact.link.every_min,
                })}
              </p>
              {transit.fact.link.every_note || transit.fact.link.price || transit.fact.link.first ? (
                <p className="text-[14px] text-muted">
                  {[
                    transit.fact.link.every_note,
                    transit.fact.link.first && transit.fact.link.last ? `${transit.fact.link.first}–${transit.fact.link.last}` : null,
                    transit.fact.link.price,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}
              <label className="flex flex-wrap items-center gap-2 text-[14px] font-bold">
                {t("travel.toStop", { stop: transit.fact.link.from_name })}
                <select
                  value={toStop}
                  onChange={(e) => setTravel((p) => ({ ...p, toStopMin: Number(e.target.value) }))}
                  className="min-h-10 rounded-lg border-2 border-edge bg-card px-2 text-[16px] font-bold tabular"
                >
                  {[5, 10, 15, 20, 25, 30, 40, 45, 60].map((m) => (
                    <option key={m} value={m}>
                      {t("timeline.travelMin", { min: m })}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-[13px] text-muted">
                {t("travel.transitHow", {
                  toStop,
                  every: transit.fact.link.every_min,
                  ride: transit.fact.link.ride_min,
                  total: transitEstimate(transit.fact.link, toStop),
                })}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <SourceChip label={transit.fact.source_name} date={transit.fact.retrieved_at} url={transit.fact.source_url} />
                {transit.fact.link.ride_source ? (
                  <SourceChip label={transit.fact.link.ride_source.name} date={transit.fact.link.ride_source.retrieved_at} url={transit.fact.link.ride_source.url} />
                ) : null}
              </div>
            </>
          ) : transit.kind === "info" ? (
            <>
              <p className="text-[16px] font-bold leading-snug">
                {t("travel.transitInfo", { name: transit.fact.link.name, from: transit.fact.link.from_name })}
              </p>
              <p className="text-[14px] text-muted">
                {[transit.fact.link.every_note, transit.fact.link.first && transit.fact.link.last ? `${transit.fact.link.first}–${transit.fact.link.last}` : null, transit.fact.link.price]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p className="rounded-lg border-l-4 border-warn bg-warn-soft p-2.5 text-[14px] font-semibold">{t("travel.transitNoRide", { min: DEFAULT_MINUTES })}</p>
              <SourceChip label={transit.fact.source_name} date={transit.fact.retrieved_at} url={transit.fact.source_url} />
            </>
          ) : transit.kind === "far" ? (
            <p className="text-[15px] font-semibold">{t("travel.transitFar", { km: transit.km, city: airportName(airport, t), min: DEFAULT_MINUTES })}</p>
          ) : (
            <p className="text-[15px] font-semibold">{t("travel.transitNote", { min: DEFAULT_MINUTES })}</p>
          )}
        </div>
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
            className="min-h-10 rounded-lg border-2 border-edge bg-card px-2 text-[16px] font-bold text-ink tabular"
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
      {busy ? (
        <p className="text-[14px] font-semibold text-muted" role="status">
          {geo === "locating" ? t("travel.locating") : geo === "geocoding" ? t("travel.finding") : t("travel.calculating")}
        </p>
      ) : null}
      {ERRORS.includes(geo) ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border-l-4 border-warn bg-warn-soft p-2.5" role="alert">
          <p className="flex-1 text-[14px] font-semibold">{t(`travel.err.${geo}`)}</p>
          {geo !== "denied" && geo !== "not_found" ? (
            <button
              type="button"
              onClick={geo === "route_failed" && origin ? () => routeFrom(origin) : geo === "geocode_failed" ? geocodePlace : locate}
              className="min-h-10 rounded-lg bg-ink px-3 text-[14px] font-bold text-card"
            >
              {t("travel.retry")}
            </button>
          ) : null}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          geocodePlace();
        }}
        className="space-y-1.5"
      >
        <label htmlFor="travel-from" className="block text-[14px] font-bold">
          {t("travel.from")}
        </label>
        <div className="flex gap-2">
          <input
            id="travel-from"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder={t("travel.fromPlaceholder")}
            autoComplete="street-address"
            enterKeyHint="search"
            className="field !min-h-11 min-w-0 flex-1 !text-[16px] !font-semibold"
          />
          <button type="submit" disabled={busy || place.trim().length < 2} className="min-h-11 rounded-lg border-2 border-ink px-3 text-[15px] font-bold disabled:opacity-50">
            {t("travel.fromSubmit")}
          </button>
        </div>
        {placeLabel ? (
          <div className="space-y-1 text-[13px] text-muted">
            <p>{t("travel.fromFound", { place: placeLabel })}</p>
            <SourceChip label="Nominatim · © OpenStreetMap contributors" url="https://www.openstreetmap.org/copyright" kind="estimate" />
          </div>
        ) : null}
      </form>
      <p className="text-[12px] text-muted">{t("route.privacy")}</p>
    </section>
  );
}
