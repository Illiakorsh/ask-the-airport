"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { AirportProfile } from "@/lib/airports";
import { POI_CATEGORIES, POI_COLOR, POI_ICON, sameGate, type Poi, type PoiCategory, type PoiFile } from "@/lib/poi";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { SourceChip } from "./SourceChip";

// The map library (~800 kB) only loads when this tab opens.
const MapCanvas = dynamic(() => import("./MapCanvas"), { ssr: false });

// Build-time OpenStreetMap extracts (scripts/fetch-poi.mjs), split into their own chunks.
const LOADERS: Record<string, () => Promise<PoiFile>> = {
  VIE: () => import("../../data/airports/vie/poi.json").then((m) => m.default as unknown as PoiFile),
  KSC: () => import("../../data/airports/ksc/poi.json").then((m) => m.default as unknown as PoiFile),
};

/** Levels with at least this many points get a button; fewer means the tagging is too thin to filter by. */
const MIN_PER_LEVEL = 3;

export interface MapFocus {
  category?: PoiCategory | null;
  gate?: string | null;
}

export function MapTab({
  airport,
  dark,
  highlightAccess,
  myGate,
  focus,
  onAskStaff,
}: {
  airport: AirportProfile;
  dark: boolean;
  highlightAccess: boolean;
  /** The passenger's gate from the flight status, if known. */
  myGate: string | null;
  focus: MapFocus | null;
  onAskStaff: () => void;
}) {
  const { t, locale } = useI18n();
  const [data, setData] = useState<PoiFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [category, setCategory] = useState<PoiCategory | null>(focus?.category ?? null);
  const [level, setLevel] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tilted, setTilted] = useState(true);

  // Load the points; a gate asked about in Q&A is selected as soon as they arrive.
  const focusGate = focus?.gate ?? null;
  useEffect(() => {
    let live = true;
    LOADERS[airport.code]?.().then(
      (d) => {
        if (!live) return;
        setData(d);
        const p = focusGate ? d.pois.find((x) => x.category === "gates" && sameGate(x.ref ?? x.name, focusGate)) : null;
        if (p) setSelectedId(p.id);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [airport.code, focusGate]);

  const all = useMemo(() => data?.pois ?? [], [data]);
  const myGatePoi = useMemo(() => (myGate ? all.find((p) => p.category === "gates" && sameGate(p.ref ?? p.name, myGate)) ?? null : null), [all, myGate]);


  const levels = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of all) if (p.level !== null && /^-?\d+$/.test(p.level)) n.set(p.level, (n.get(p.level) ?? 0) + 1);
    const usable = [...n].filter(([, c]) => c >= MIN_PER_LEVEL).map(([l]) => l).sort((a, b) => +a - +b);
    return usable.length >= 2 ? usable : [];
  }, [all]);
  const untagged = useMemo(() => all.filter((p) => p.level === null || !/^-?\d+$/.test(p.level)).length, [all]);

  const visible = useMemo(
    () => all.filter((p) => (!category || p.category === category) && (level === "all" || p.level === level)),
    [all, category, level],
  );
  const selected = all.find((p) => p.id === selectedId) ?? null;
  const counts = data?.counts;
  const emptyCategory = !!data && !!category && visible.length === 0;

  const pick = (c: PoiCategory | null) => {
    setCategory(c);
    setSelectedId(null);
  };

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight">{t("map.title", { airport: t(`airport.${airport.code}`) })}</h1>
        <p className="mt-1 flex items-start gap-1.5 text-[15px] leading-snug text-muted">
          <Icon name="info" size={18} className="mt-0.5 shrink-0" />
          {t("map.honesty")}
        </p>
      </div>

      {/* Category chips: one at a time, so the map stays readable. */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1" role="group" aria-label={t("map.filters")}>
        <div className="flex w-max gap-2">
          <Chip active={!category} onClick={() => pick(null)} label={t("map.all")} count={all.length || undefined} />
          {POI_CATEGORIES.map((c) => (
            <Chip
              key={c}
              active={category === c}
              onClick={() => pick(category === c ? null : c)}
              label={t(`map.cat.${c}`)}
              count={counts?.[c]}
              color={POI_COLOR[c]}
              icon={POI_ICON[c]}
            />
          ))}
        </div>
      </div>

      {levels.length ? (
        <div className="flex items-center gap-2" role="group" aria-label={t("map.levelPicker")}>
          <Icon name="layers" size={20} className="shrink-0 text-muted" />
          <div className="flex flex-1 gap-1 overflow-x-auto rounded-xl bg-card p-1 ring-1 ring-line">
            {["all", ...levels].map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={level === l}
                onClick={() => {
                  setLevel(l);
                  setSelectedId(null);
                }}
                className={`min-h-10 shrink-0 rounded-lg px-3 text-[15px] font-extrabold ${level === l ? "bg-ink text-surface" : "text-muted"}`}
              >
                {l === "all" ? t("map.allLevels") : t("map.level", { n: l })}
              </button>
            ))}
          </div>
        </div>
      ) : null}



      {emptyCategory ? (
        <div className="rounded-xl border-2 border-[#f59e0b] bg-warn-soft p-3" role="status">
          <p className="flex items-start gap-2 text-[17px] font-extrabold leading-snug">
            <Icon name="info" size={22} className="mt-0.5 shrink-0" />
            {t("map.empty")}
          </p>
          <button type="button" onClick={onAskStaff} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[16px] font-extrabold text-surface">
            <Icon name="people" size={20} />
            {t("nav.staff")}
          </button>
        </div>
      ) : null}

      <div className="relative h-[58dvh] min-h-[340px] overflow-hidden rounded-2xl border-2 border-line bg-card">
        {failed ? (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-[16px] font-semibold text-muted">{t("map.failed")}</p>
        ) : data ? (
          <MapCanvas
            all={all}
            visible={visible}
            selectedId={selectedId}
            onSelect={setSelectedId}
            dark={dark}
            tilted={tilted}
            highlightAccess={highlightAccess}
            myGateId={myGatePoi?.id ?? null}
            onReady={() => setMapReady(true)}
            onError={() => setFailed(true)}
          />
        ) : null}
        {!mapReady && !failed ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[16px] font-semibold text-muted">{t("map.loading")}</p>
        ) : null}

        {mapReady ? (
          <button
            type="button"
            onClick={() => setTilted((v) => !v)}
            aria-pressed={tilted}
            className="absolute right-2 top-2 z-10 flex min-h-10 items-center gap-1.5 rounded-lg bg-card px-3 text-[14px] font-extrabold shadow ring-1 ring-line"
          >
            <Icon name={tilted ? "map" : "cube"} size={18} />
            {tilted ? t("map.flat") : t("map.tilt")}
          </button>
        ) : null}

        {!emptyCategory && selected ? (
          <PointCard poi={selected} retrieved={data?.retrieved_at ?? ""} isMine={selected.id === myGatePoi?.id} locale={locale} onClose={() => setSelectedId(null)} />
        ) : null}
      </div>

      {myGate ? (
        myGatePoi ? (
          <button
            type="button"
            onClick={() => {
              setLevel("all");
              setCategory((c) => (c && c !== "gates" ? null : c));
              setSelectedId(myGatePoi.id);
            }}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-sign px-3 text-left text-[16px] font-extrabold text-sign-ink"
          >
            <Icon name="gate" size={20} />
            <span className="flex-1">{t("map.yourGate", { gate: myGate })}</span>
            <Icon name="pin" size={20} />
          </button>
        ) : data ? (
          <p className="flex items-start gap-2 rounded-xl border-2 border-line bg-card px-3 py-2 text-[15px] leading-snug">
            <Icon name="gate" size={20} className="mt-0.5 shrink-0" />
            {t("map.gateMissing", { gate: myGate })}
          </p>
        ) : null
      ) : null}

      {highlightAccess ? (
        <p className="flex items-start gap-2 rounded-xl bg-link-soft px-3 py-2 text-[15px] leading-snug">
          <Icon name="wheelchair" size={20} className="mt-0.5 shrink-0" />
          {t("map.accessNote")}
        </p>
      ) : null}

      {levels.length && level !== "all" && untagged ? <p className="text-[14px] text-muted">{t("map.untaggedNote", { n: untagged })}</p> : null}

      <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
        <SourceChip label="OpenStreetMap" date={data ? t("ask.retrieved", { date: data.retrieved_at }) : null} url="https://www.openstreetmap.org/copyright" kind="airport" />
        <span>{t("map.credit")}</span>
      </div>
    </div>
  );
}

function Chip({ active, onClick, label, count, color, icon }: { active: boolean; onClick: () => void; label: string; count?: number; color?: string; icon?: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border-2 px-3 text-[15px] font-bold ${active ? "border-ink bg-ink text-surface" : "border-line bg-card"}`}
    >
      {icon ? (
        <span className="flex h-6 w-6 items-center justify-center rounded-full text-white" style={{ background: color }}>
          <Icon name={icon} size={15} strokeWidth={2.4} />
        </span>
      ) : null}
      {label}
      {count !== undefined ? <span className={`tabular text-[13px] ${active ? "opacity-80" : "text-muted"}`}>{count}</span> : null}
    </button>
  );
}

function PointCard({ poi, retrieved, isMine, locale, onClose }: { poi: Poi; retrieved: string; isMine: boolean; locale: string; onClose: () => void }) {
  const { t } = useI18n();
  const name =
    (locale !== "de" && locale !== "sk" ? poi.name_en : null) ??
    poi.name ??
    (poi.category === "gates" && poi.ref ? t("map.gate", { ref: poi.ref }) : t(`map.cat.${poi.category}`));
  const gateLabel = poi.category === "gates" && poi.ref && !name.includes(poi.ref) ? ` ${poi.ref}` : "";
  return (
    <div className="absolute inset-x-2 bottom-2 z-10 rounded-xl border-2 border-line bg-card p-3 shadow-lg">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white" style={{ background: POI_COLOR[poi.category] }}>
          <Icon name={POI_ICON[poi.category]} size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-extrabold leading-tight">
            {name}
            {gateLabel}
          </p>
          {name !== t(`map.cat.${poi.category}`) || isMine ? (
            <p className="text-[14px] font-semibold text-muted">
              {t(`map.cat.${poi.category}`)}
              {isMine ? ` · ${t("map.yourGateShort")}` : ""}
            </p>
          ) : null}
        </div>
        <button type="button" onClick={onClose} aria-label={t("map.close")} className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted">
          <Icon name="cross" size={22} />
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px]">
        <dt className="font-bold text-muted">{t("map.levelLabel")}</dt>
        <dd>{poi.level !== null ? t("map.level", { n: poi.level }) : t("map.levelUnknown")}</dd>
        <dt className="font-bold text-muted">{t("map.hours")}</dt>
        <dd className="break-words">{poi.opening_hours ?? t("map.hoursUnknown")}</dd>
        {poi.wheelchair ? (
          <>
            <dt className="font-bold text-muted">
              <Icon name="wheelchair" size={16} className="inline align-[-3px]" />
            </dt>
            <dd>{t(`map.wheelchair.${poi.wheelchair === "yes" || poi.wheelchair === "limited" || poi.wheelchair === "no" ? poi.wheelchair : "other"}`)}</dd>
          </>
        ) : null}
      </dl>
      <div className="mt-2">
        <SourceChip label="OpenStreetMap" date={t("ask.retrieved", { date: retrieved })} url={poi.source_url} kind="airport" />
      </div>
    </div>
  );
}
