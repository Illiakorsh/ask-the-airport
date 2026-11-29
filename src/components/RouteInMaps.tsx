"use client";
import { googleMapsUrl } from "@/lib/travel";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";

type Point = { lat: number; lon: number };

/**
 * Walking route to a mapped point in Google Maps (new tab). `from` is the simulated position, used as the
 * origin; null when the real position is inside the airport, so Maps starts from the device's own location.
 */
export function RouteInMaps({ to, from }: { to: Point; from: Point | null }) {
  const { t } = useI18n();
  return (
    <div className="mt-2" data-route-maps>
      <a
        href={googleMapsUrl("walk", `${to.lat.toFixed(6)},${to.lon.toFixed(6)}`, from)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border-2 border-ink bg-card px-3 text-[15px] font-bold"
      >
        {t("map.routeMaps")}
        <Icon name="external" size={16} />
      </a>
      <p className="mt-1.5 text-[13px] leading-snug text-muted">
        {t("map.routeIndoor")}
        {from ? ` ${t("map.routeSimulated")}` : ""}
      </p>
    </div>
  );
}
