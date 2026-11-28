"use client";
import { useState } from "react";
import type { AirportProfile } from "@/lib/airports";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { SourceChip } from "./SourceChip";

/** Optional: set "leave home" from the device location. Manual travel time stays available. */
export function RouteTime({ airport, onMinutes }: { airport: AirportProfile; onMinutes: (m: number) => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "busy" | "error" | "denied">("idle");
  const [result, setResult] = useState<{ minutes: number; km: number; source: { name: string; url: string } } | null>(null);

  if (typeof navigator !== "undefined" && !("geolocation" in navigator)) return null;

  function locate() {
    setState("busy");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const q = new URLSearchParams({ airport: airport.code, lat: String(pos.coords.latitude), lon: String(pos.coords.longitude) });
          const res = await fetch(`/api/route-time?${q}`);
          const d = await res.json();
          if (!res.ok) throw new Error();
          setResult(d);
          // Driving time plus a buffer for traffic and parking/drop-off, rounded up to 5 minutes.
          onMinutes(Math.ceil((d.minutes * 1.2 + 10) / 5) * 5);
          setState("idle");
        } catch {
          setState("error");
        }
      },
      () => setState("denied"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <div className="rounded-xl border border-line bg-card p-3">
      <button type="button" onClick={locate} disabled={state === "busy"} className="flex min-h-11 items-center gap-2 text-[16px] font-bold text-link">
        <Icon name="route" size={20} />
        {state === "busy" ? t("route.locating") : t("route.use")}
      </button>
      {result ? (
        <div className="mt-1 space-y-1.5 text-[14px]">
          <p>{t("route.result", { min: result.minutes, km: result.km })}</p>
          <SourceChip label={result.source.name} url={result.source.url} kind="estimate" />
        </div>
      ) : null}
      {state === "error" ? <p className="mt-1 text-[14px] text-bad">{t("route.error")}</p> : null}
      {state === "denied" ? <p className="mt-1 text-[14px] text-muted">{t("route.denied")}</p> : null}
      <p className="mt-1 text-[12px] text-muted">{t("route.privacy")}</p>
    </div>
  );
}
