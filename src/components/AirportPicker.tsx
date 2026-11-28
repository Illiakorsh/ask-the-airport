"use client";
import { useEffect, useId, useMemo, useState } from "react";
import { FULL_REFS, airportName, isFullAirport, type AirportRef, type AirportTier } from "@/lib/airports";
import { loadAirportList, searchAirports } from "@/lib/airport-search";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";

export const tierOf = (code: string): AirportTier => (isFullAirport(code) ? "full" : "basic");

/** "Full guide" / "Basic guide": printed like a ticket class. */
export function TierBadge({ tier, size = "md" }: { tier: AirportTier; size?: "sm" | "md" }) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border-2 font-extrabold uppercase tracking-wider whitespace-nowrap ${
        size === "sm" ? "px-1.5 py-px text-[11px]" : "px-2 py-0.5 text-[12px]"
      } ${tier === "full" ? "border-ink bg-ink text-card" : "border-ink/70 border-dashed text-ink"}`}
      data-tier={tier}
    >
      <Icon name={tier === "full" ? "check" : "info"} size={size === "sm" ? 12 : 14} />
      {t(`tier.${tier}`)}
    </span>
  );
}

/**
 * Find your airport: type a city, airport name or IATA code. Vienna and Košice (full guide) are
 * offered as chips. The list (OurAirports) loads in its own chunk on first focus.
 */
export function AirportPicker({ value, onChange }: { value: AirportRef; onChange: (a: AirportRef) => void }) {
  const { t } = useI18n();
  const id = useId();
  const [q, setQ] = useState("");
  const [list, setList] = useState<AirportRef[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const want = q.trim().length >= 2;

  useEffect(() => {
    if (!want || list) return;
    let live = true;
    loadAirportList().then(
      (l) => live && setList(l),
      () => live && setLoadFailed(true),
    );
    return () => {
      live = false;
    };
  }, [want, list]);

  const results = useMemo(() => (list && want ? searchAirports(list, q) : []), [list, q, want]);
  const pick = (a: AirportRef) => {
    onChange(a);
    setQ("");
  };
  const tier = tierOf(value.iata);

  return (
    <div className="space-y-2.5">
      <label htmlFor={id} className="block text-[16px] font-extrabold">
        {t("home.findAirport")}
      </label>
      <div className="relative">
        <Icon name="search" size={22} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("home.findPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          className="field !pl-12 !text-[17px]"
          aria-controls={`${id}-results`}
          aria-expanded={want}
        />
      </div>

      {want ? (
        <div id={`${id}-results`} className="paper fade-in overflow-hidden" aria-live="polite">
          {!list && !loadFailed ? (
            <div className="space-y-2 p-3" aria-label={t("common.loading")}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="skel block h-12" />
              ))}
            </div>
          ) : loadFailed ? (
            <p className="p-3 text-[15px] font-semibold">{t("home.airportListFailed")}</p>
          ) : results.length ? (
            <ul className="divide-y divide-line">
              {results.map((a) => (
                <li key={a.iata}>
                  <button type="button" onClick={() => pick(a)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-card-2">
                    <span className="display-num w-14 shrink-0 text-[26px] leading-none font-extrabold">{a.iata}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-extrabold">{airportName(a, t)}</span>
                      <span className="block truncate text-[13px] text-muted">
                        {a.name} · {a.country}
                      </span>
                    </span>
                    <TierBadge tier={tierOf(a.iata)} size="sm" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-3 text-[15px] font-semibold">{t("home.noAirportMatch")}</p>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="kicker">{t("home.suggested")}</span>
          {Object.values(FULL_REFS).map((a) => (
            <button
              key={a.iata}
              type="button"
              aria-pressed={value.iata === a.iata}
              onClick={() => pick(a)}
              className={`flex min-h-10 items-center gap-1.5 rounded-full border-2 px-3 text-[15px] font-bold ${value.iata === a.iata ? "border-ink bg-ink text-card" : "border-edge bg-card"}`}
            >
              <span className="display-num text-[16px] font-extrabold">{a.iata}</span>
              {airportName(a, t)}
            </button>
          ))}
        </div>
      )}

      {/* The chosen airport, as a ticket stub with its guide tier. */}
      <div className="paper flex items-stretch overflow-hidden" data-selected-airport={value.iata}>
        <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-3">
          <span className="block text-[19px] leading-tight font-extrabold break-words">{airportName(value, t)}</span>
          <span className="block truncate text-[13px] text-muted">{value.name}</span>
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <TierBadge tier={tier} />
          </span>
          <span className="mt-1.5 text-[14px] leading-snug text-muted">{t(`tier.${tier}Hint`)}</span>
        </div>
        <div className="flex w-[88px] shrink-0 items-center justify-center border-l-2 border-dashed border-line bg-card-2">
          <span className="display-num text-[34px] leading-none font-extrabold">{value.iata}</span>
        </div>
      </div>
    </div>
  );
}
