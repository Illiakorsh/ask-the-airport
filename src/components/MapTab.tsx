"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { airportName, type AirportProfile } from "@/lib/airports";
import { POI_CATEGORIES, POI_COLOR, POI_ICON, sameGate, type Poi, type PoiCategory, type PoiFile } from "@/lib/poi";
import { haversineKm } from "@/lib/transit";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { SourceChip } from "./SourceChip";
import { RouteInMaps } from "./RouteInMaps";
import type { Position } from "./MapCanvas";

// The map library (~800 kB) only loads when this tab opens.
const MapCanvas = dynamic(() => import("./MapCanvas"), { ssr: false });

// Build-time OpenStreetMap extracts for the full-guide airports (scripts/fetch-poi.mjs), in their own chunks.
const BUNDLED: Record<string, () => Promise<PoiFile>> = {
  VIE: () => import("../../data/airports/vie/poi.json").then((m) => m.default as unknown as PoiFile),
  KSC: () => import("../../data/airports/ksc/poi.json").then((m) => m.default as unknown as PoiFile),
};

/** Points: bundled for the full guide, from our server (OpenStreetMap via Overpass, cached) otherwise. */
export const loadPoiFile = (code: string): Promise<PoiFile> =>
  BUNDLED[code]
    ? BUNDLED[code]()
    : fetch(`/api/poi?airport=${code}`).then((r) => (r.ok ? (r.json() as Promise<PoiFile>) : Promise.reject(new Error(String(r.status)))));

/** Floors a point is on, from its OSM `level` tag ("1", "-2", "1;2" = on both). Empty when untagged or unreadable. */
const levelsOf = (p: Poi) => (p.level ?? "").split(";").map((s) => s.trim()).filter((s) => /^-?\d+(\.\d+)?$/.test(s));
/** Within this distance of the terminal we trust the real position; beyond it we simulate one. */
export const INSIDE_KM = 2.5;
/** Walking: straight line × 1.3 for corridors, at 80 m per minute. */
const walkMin = (km: number) => Math.max(1, Math.round((km * 1000 * 1.3) / 80));

export interface MapFocus {
  category?: PoiCategory | null;
  gate?: string | null;
}

type Load = { state: "loading" } | { state: "ready"; data: PoiFile } | { state: "failed" };
type Geo = { state: "off" | "asking" | "denied" | "unavailable" } | { state: "on"; lat: number; lon: number; accuracy: number };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function MapTab({
  airport,
  dark,
  demo,
  highlightAccess,
  myGate,
  focus,
  onAskStaff,
}: {
  airport: AirportProfile;
  dark: boolean;
  /** Demo mode always uses the simulated position. */
  demo: boolean;
  highlightAccess: boolean;
  /** The passenger's gate from the flight status, if known. */
  myGate: string | null;
  focus: MapFocus | null;
  onAskStaff: () => void;
}) {
  const { t, locale } = useI18n();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [mapState, setMapState] = useState<"loading" | "ready" | "failed">("loading");
  const [category, setCategory] = useState<PoiCategory | null>(focus?.category ?? null);
  const [level, setLevel] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tilted, setTilted] = useState(false);
  const [geo, setGeo] = useState<Geo>({ state: "off" });
  const [recenter, setRecenter] = useState(0);
  const [sheet, setSheet] = useState<"peek" | "half" | "full">("peek");
  const watchId = useRef<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const listRef = useRef<HTMLDivElement>(null);

  const focusGate = focus?.gate ?? null;
  useEffect(() => {
    let live = true;
    const job = loadPoiFile(airport.code);
    job.then(
      (d) => {
        if (!live) return;
        setLoad({ state: "ready", data: d });
        const p = focusGate ? d.pois.find((x) => x.category === "gates" && sameGate(x.ref ?? x.name, focusGate)) : null;
        if (p) {
          setSelectedId(p.id);
          setSheet("half");
        }
      },
      () => live && setLoad({ state: "failed" }),
    );
    return () => {
      live = false;
    };
  }, [airport.code, focusGate, attempt]);

  // Real position: only when permission is already granted, or after the passenger taps "Use my location".
  // Kept in memory only.
  const startWatch = useCallback(() => {
    if (!("geolocation" in navigator) || watchId.current !== null) return;
    setGeo({ state: "asking" });
    watchId.current = navigator.geolocation.watchPosition(
      (p) => setGeo({ state: "on", lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => {
        setGeo({ state: e.code === 1 ? "denied" : "unavailable" });
        if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  }, []);
  useEffect(() => {
    let live = true;
    if (!demo && "permissions" in navigator) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((s) => live && s.state === "granted" && startWatch())
        .catch(() => {});
    }
    return () => {
      live = false;
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    };
  }, [demo, startWatch]);

  const data = load.state === "ready" ? load.data : null;
  const all = useMemo(() => data?.pois ?? [], [data]);
  // Simulated "you are here": set by hand for the full-guide airports (public departures area), else a
  // point inside the largest mapped terminal, else the median of the mapped points; none without either.
  const sim = airport.simPoint ?? data?.sim ?? null;
  const cLat = sim?.lat ?? data?.centre.lat ?? airport.lat;
  const cLon = sim?.lon ?? data?.centre.lon ?? airport.lon;
  const centre = useMemo(() => ({ lat: cLat, lon: cLon }), [cLat, cLon]);
  const simLat = sim?.lat ?? null;
  const simLon = sim?.lon ?? null;

  // Marker: the real position inside the airport; otherwise (or in demo mode) the simulated one.
  const realKm = geo.state === "on" ? haversineKm(geo, centre) : null;
  const me: Position | null = useMemo(
    () =>
      !demo && geo.state === "on" && realKm !== null && realKm <= INSIDE_KM
        ? { lat: geo.lat, lon: geo.lon, accuracy: geo.accuracy, simulated: false }
        : simLat !== null && simLon !== null
          ? { lat: simLat, lon: simLon, accuracy: null, simulated: true }
          : null,
    [demo, geo, realKm, simLat, simLon],
  );

  const myGatePoi = useMemo(() => (myGate ? all.find((p) => p.category === "gates" && sameGate(p.ref ?? p.name, myGate)) ?? null : null), [all, myGate]);
  // Floor selector: only the levels this airport's points are tagged with; hidden with fewer than two.
  const levels = useMemo(() => {
    const s = new Set(all.flatMap(levelsOf));
    return s.size >= 2 ? [...s].sort((a, b) => +a - +b) : [];
  }, [all]);
  // Points per floor for the current category ("all" = every point, untagged ones included).
  const levelCount = useMemo(() => {
    const n = new Map<string, number>([["all", 0]]);
    for (const p of all) {
      if (category && p.category !== category) continue;
      n.set("all", n.get("all")! + 1);
      for (const l of levelsOf(p)) n.set(l, (n.get(l) ?? 0) + 1);
    }
    return n;
  }, [all, category]);
  // A floor that is not in this airport's data, or has nothing for the current category, falls back to all floors.
  const activeLevel = level !== "all" && levels.includes(level) && levelCount.get(level) ? level : "all";
  const untagged = useMemo(() => all.filter((p) => (!category || p.category === category) && !levelsOf(p).length).length, [all, category]);

  const nameOf = useCallback(
    (p: Poi) =>
      (locale !== "de" && locale !== "sk" ? p.name_en : null) ??
      p.name ??
      (p.category === "gates" && p.ref ? t("map.gate", { ref: p.ref }) : t(`map.cat.${p.category}`)),
    [locale, t],
  );
  const q = fold(query.trim());
  const visible = useMemo(
    () =>
      all.filter(
        (p) =>
          (!category || p.category === category) &&
          (activeLevel === "all" || levelsOf(p).includes(activeLevel)) &&
          (!q || fold(`${p.name ?? ""} ${p.name_en ?? ""} ${p.ref ?? ""}`).includes(q)),
      ),
    [all, category, activeLevel, q],
  );
  // The list: nearest first, by walking distance from the marker.
  // Without any marker there is nothing to measure from: alphabetical, no walking times.
  const sorted = useMemo(
    () =>
      me
        ? visible.map((p) => ({ p, km: haversineKm(me, p) as number | null })).sort((a, b) => a.km! - b.km!)
        : visible.map((p) => ({ p, km: null as number | null })).sort((a, b) => (a.p.name ?? "").localeCompare(b.p.name ?? "")),
    [visible, me],
  );
  const counts = useMemo(() => {
    const c = Object.fromEntries(POI_CATEGORIES.map((k) => [k, 0])) as Record<PoiCategory, number>;
    for (const p of all) c[p.category]++;
    return c;
  }, [all]);

  const select = (id: string | null, from: "map" | "list") => {
    setSelectedId(id);
    if (id && from === "map") {
      setSheet((s) => (s === "peek" ? "half" : s));
    }
  };
  const pick = (c: PoiCategory | null) => {
    setCategory(c);
    setSelectedId(null);
  };

  // Sheet geometry: snap heights relative to the map area; dragging follows the finger, then snaps.
  const [areaH, setAreaH] = useState(600);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAreaH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const SNAP = { peek: 150, half: Math.round(areaH * 0.48), full: Math.max(150, areaH - 96) };
  const [drag, setDrag] = useState<number | null>(null);
  const dragStart = useRef<{ y: number; h: number } | null>(null);
  const sheetH = drag ?? SNAP[sheet];

  // Keep the selected place fully visible in the list, below the sheet header: after any selection (map,
  // list, "Your gate", "Show on map") and after the sheet changes height. It runs once the height transition
  // (200 ms) has finished, because measuring during it scrolls against the old, shorter list.
  useEffect(() => {
    if (!selectedId || drag !== null) return;
    const id = setTimeout(() => {
      const list = listRef.current;
      const row = rows.current.get(selectedId);
      if (!list || !row) return;
      const gap = 8;
      const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
      const visible = top - gap >= list.scrollTop && top + row.offsetHeight + gap <= list.scrollTop + list.clientHeight;
      // When it has to move, put the row at the top of the list, just under the header, so no half-cut row
      // is left between the header and the selection.
      const target = visible ? null : top - gap;
      if (target !== null) {
        // Smooth only for short moves; a long way down the list jumps, so the row is there at once.
        const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches && Math.abs(target - list.scrollTop) < 2 * list.clientHeight;
        list.scrollTo({ top: Math.max(0, target), behavior: smooth ? "smooth" : "auto" });
      }
    }, 240);
    return () => clearTimeout(id);
  }, [selectedId, sheet, drag, data]);
  const onDown = (e: React.PointerEvent) => {
    dragStart.current = { y: e.clientY, h: SNAP[sheet] };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragStart.current) return;
    setDrag(Math.min(SNAP.full, Math.max(110, dragStart.current.h + dragStart.current.y - e.clientY)));
  };
  const onUp = (e: React.PointerEvent) => {
    const start = dragStart.current;
    dragStart.current = null;
    if (!start) return;
    const h = drag ?? start.h;
    setDrag(null);
    if (Math.abs(e.clientY - start.y) < 6) {
      setSheet((s) => (s === "peek" ? "half" : s === "half" ? "full" : "peek"));
      return;
    }
    const best = (Object.entries(SNAP) as [keyof typeof SNAP, number][]).sort((a, b) => Math.abs(a[1] - h) - Math.abs(b[1] - h))[0][0];
    setSheet(best);
  };

  const fmtDist = (km: number) => (km < 1 ? `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m` : `${km.toFixed(1)} km`);
  const meLabel = me?.simulated ? t("map.simulated") : t("map.youAreHere");
  const emptyCategory = !!data && all.length > 0 && visible.length === 0;
  const name = airportName(airport, t);
  const hasGeo = typeof navigator !== "undefined" && "geolocation" in navigator;

  return (
    <div
      ref={wrap}
      className="absolute inset-0 z-10 overflow-hidden bg-card-2"
      data-map-tab
    >
      <h1 className="sr-only">{t("map.title", { airport: name })}</h1>
      {mapState !== "failed" ? (
        <MapCanvas
          all={all}
          visible={visible}
          centre={centre}
          selectedId={selectedId}
          onSelect={(id) => select(id, "map")}
          dark={dark}
          tilted={tilted}
          highlightAccess={highlightAccess}
          myGateId={myGatePoi?.id ?? null}
          terminals={data?.terminals ?? null}
          terminalLabels={data?.terminalLabels ?? null}
          indoor={data?.indoor ?? null}
          me={me}
          meLabel={meLabel}
          bottomInset={sheetH}
          recenter={recenter}
          onReady={() => setMapState("ready")}
          onError={() => setMapState("failed")}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-8 pb-48 text-center">
          <p className="paper flex flex-col items-center gap-2 p-5 text-[16px] font-semibold" role="alert">
            <Icon name="map" size={30} className="text-muted" />
            {t("map.failed")}
          </p>
        </div>
      )}
      {mapState === "loading" ? <div className="skel pointer-events-none absolute inset-0 !rounded-none opacity-60" role="status" aria-label={t("map.loading")} /> : null}

      {/* Top: search, then one scrollable row of category chips with icons and counts. */}
      <div className="absolute inset-x-0 top-0 z-20 space-y-2 bg-gradient-to-b from-surface via-surface/80 to-transparent px-3 pt-2 pb-4">
        <div className="relative">
          <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <label htmlFor="map-search" className="sr-only">
            {t("map.search")}
          </label>
          <input
            id="map-search"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedId(null);
            }}
            onFocus={() => setSheet((s) => (s === "peek" ? "half" : s))}
            placeholder={t("map.search")}
            autoComplete="off"
            enterKeyHint="search"
            className="field !min-h-12 !rounded-full !pl-11 !text-[16px] !font-semibold shadow-paper"
          />
        </div>
        <div className="-mx-3 overflow-x-auto px-3 [scrollbar-width:none]" role="group" aria-label={t("map.filters")}>
          <div className="flex w-max gap-2 pb-1">
            <Chip active={!category} onClick={() => pick(null)} label={t("map.all")} count={data ? all.length : undefined} />
            {POI_CATEGORIES.map((c) => (
              <Chip
                key={c}
                active={category === c}
                onClick={() => pick(category === c ? null : c)}
                label={t(`map.cat.${c}`)}
                count={data ? counts[c] : undefined}
                color={POI_COLOR[c]}
                icon={POI_ICON[c]}
              />
            ))}
          </div>
        </div>
        {levels.length ? (
          <div className="flex w-max max-w-full gap-1 overflow-x-auto rounded-full bg-card p-1 shadow-paper" role="group" aria-label={t("map.levelPicker")}>
            <Icon name="layers" size={18} className="mx-1.5 shrink-0 self-center text-muted" />
            {["all", ...levels].map((l) => {
              const n = levelCount.get(l) ?? 0;
              return (
                <button
                  key={l}
                  type="button"
                  aria-pressed={activeLevel === l}
                  disabled={l !== "all" && n === 0}
                  data-level={l}
                  onClick={() => {
                    setLevel(l);
                    setSelectedId(null);
                  }}
                  className={`min-h-9 shrink-0 rounded-full px-3 text-[14px] font-extrabold disabled:opacity-40 ${activeLevel === l ? "bg-ink text-card" : "text-muted"}`}
                >
                  {l === "all" ? t("map.allLevels") : t("map.level", { n: l })}
                  <span className="tabular ml-1.5 font-bold opacity-75">{n}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Right-hand controls, kept above the sheet. */}
      {mapState === "ready" ? (
        <div className="absolute right-3 z-20 flex flex-col items-end gap-2 transition-[bottom] duration-200" style={{ bottom: Math.min(sheetH, SNAP.half) + 12 }}>
          {!demo && hasGeo && geo.state !== "on" && geo.state !== "denied" ? (
            <button type="button" onClick={startWatch} className="flex h-12 items-center gap-1.5 rounded-full bg-card px-3.5 text-[14px] font-extrabold shadow-paper" aria-busy={geo.state === "asking"}>
              <Icon name="locate" size={20} />
              {t("map.useLocation")}
            </button>
          ) : null}
          {me ? (
            <button type="button" onClick={() => setRecenter((n) => n + 1)} aria-label={t("map.recenter")} title={t("map.recenter")} className="flex h-12 w-12 items-center justify-center rounded-full bg-card shadow-paper">
              <Icon name="you" size={22} className={me.simulated ? "text-ink" : "text-[#1a73e8]"} />
            </button>
          ) : null}
          <button type="button" onClick={() => setTilted((v) => !v)} aria-pressed={tilted} className="flex h-12 min-w-12 items-center justify-center gap-1 rounded-full bg-card px-3 text-[14px] font-extrabold shadow-paper">
            <Icon name={tilted ? "map" : "cube"} size={20} />
            {tilted ? t("map.flat") : t("map.tilt")}
          </button>
        </div>
      ) : null}

      {/* Bottom sheet: places for the active filter, nearest first. */}
      <section
        className={`absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-[22px] bg-card shadow-[0_-12px_30px_-14px_rgb(0_0_0/0.5)] ${drag === null ? "transition-[height] duration-200 ease-out" : ""}`}
        style={{ height: sheetH }}
        aria-label={t("map.listTitle")}
        data-sheet={sheet}
      >
        <button
          type="button"
          className="flex shrink-0 cursor-grab touch-none flex-col items-center px-4 pt-2.5 pb-1.5 active:cursor-grabbing"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            dragStart.current = null;
            setDrag(null);
          }}
          aria-expanded={sheet !== "peek"}
          aria-label={sheet === "full" ? t("map.sheetCollapse") : t("map.sheetExpand")}
          data-sheet-handle
        >
          <span className="h-1.5 w-11 rounded-full bg-edge/60" aria-hidden />
        </button>
        <div className="flex shrink-0 items-baseline justify-between gap-2 px-4">
          <h2 className="display text-[21px] leading-tight font-extrabold">{data ? t("map.places", { n: visible.length }) : name}</h2>
          {data && visible.length && me ? <span className="text-right text-[12px] font-bold text-muted">{t("map.nearestFirst")}</span> : null}
        </div>
        <p className="flex shrink-0 items-start gap-1.5 px-4 pt-0.5 pb-2 text-[13px] leading-snug text-muted" data-position-note>
          <Icon name="you" size={15} className={`mt-px shrink-0 ${me && !me.simulated ? "text-[#1a73e8]" : ""}`} />
          <span>
            {!me
              ? load.state === "ready"
                ? t("map.noSim")
                : t("map.fetching")
              : me.simulated
              ? demo
                ? t("map.simDemo")
                : realKm !== null
                  ? t("map.away", { km: realKm < 10 ? realKm.toFixed(1) : Math.round(realKm) })
                  : t("map.simNoGps")
              : t("map.fromYou")}
          </span>
        </p>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4" data-sheet-list>
          {load.state === "loading" ? (
            <div className="space-y-2 pt-1" role="status">
              <p className="px-1 text-[14px] font-semibold">
                {t("map.fetching")}
                {airport.tier === "basic" ? <span className="block text-[13px] font-normal text-muted">{t("map.fetchingSlow")}</span> : null}
              </p>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="skel block h-14" />
              ))}
            </div>
          ) : load.state === "failed" ? (
            <div className="rounded-xl border-l-4 border-warn bg-warn-soft p-3" role="alert" data-map-error>
              <p className="text-[15px] font-semibold">{t("map.fetchFailed")}</p>
              <button
                type="button"
                onClick={() => {
                  setLoad({ state: "loading" });
                  setAttempt((n) => n + 1);
                }}
                className="btn-secondary mt-2 w-full !min-h-11 !text-[15px]"
              >
                {t("map.retry")}
              </button>
            </div>
          ) : all.length === 0 ? (
            <div className="rounded-xl border-l-4 border-warn bg-warn-soft p-3" role="status" data-map-empty>
              <p className="text-[15px] font-semibold">{t("map.noPoints")}</p>
            </div>
          ) : (
            <>
              {myGate ? (
                myGatePoi ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLevel("all");
                      setQuery("");
                      setCategory((c) => (c && c !== "gates" ? null : c));
                      select(myGatePoi.id, "list");
                      setSheet((v) => (v === "peek" ? "half" : v)); // the peek list is too short to show the row
                    }}
                    className="mb-2 flex min-h-11 w-full items-center gap-2 rounded-xl bg-ink px-3 text-left text-[15px] font-extrabold text-card"
                  >
                    <Icon name="gate" size={20} />
                    <span className="flex-1">{t("map.yourGate", { gate: myGate })}</span>
                    <Icon name="pin" size={20} />
                  </button>
                ) : (
                  <p className="mb-2 flex items-start gap-2 rounded-xl bg-card-2 px-3 py-2 text-[14px] leading-snug">
                    <Icon name="gate" size={18} className="mt-0.5 shrink-0" />
                    {t("map.gateMissing", { gate: myGate })}
                  </p>
                )
              ) : null}
              {highlightAccess ? (
                <p className="mb-2 flex items-start gap-2 rounded-xl bg-link-soft px-3 py-2 text-[14px] leading-snug">
                  <Icon name="wheelchair" size={18} className="mt-0.5 shrink-0" />
                  {t("map.accessNote")}
                </p>
              ) : null}

              {emptyCategory ? (
                <div className="rounded-xl border-l-4 border-warn bg-warn-soft p-3" role="status">
                  <p className="text-[16px] leading-snug font-extrabold">{q ? t("map.noMatch", { q: query.trim() }) : t("map.empty")}</p>
                  {!q ? (
                    <button type="button" onClick={onAskStaff} className="btn-primary mt-2 w-full !min-h-12 !text-[16px]">
                      <Icon name="people" size={20} />
                      {t("nav.staff")}
                    </button>
                  ) : null}
                </div>
              ) : (
                <ul className="space-y-1">
                  {sorted.map(({ p, km }) => {
                    const on = p.id === selectedId;
                    const label = nameOf(p);
                    return (
                      <li
                        key={p.id}
                        ref={(el) => {
                          if (el) rows.current.set(p.id, el);
                          else rows.current.delete(p.id);
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => select(on ? null : p.id, "list")}
                          aria-pressed={on}
                          className={`flex w-full items-center gap-3 rounded-xl border-2 px-2.5 py-2 text-left ${on ? "border-ink bg-card-2" : "border-transparent hover:bg-card-2"}`}
                          data-poi={p.id}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white" style={{ background: POI_COLOR[p.category] }}>
                            <Icon name={POI_ICON[p.category]} size={19} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[16px] font-extrabold">
                              {label}
                              {p.category === "gates" && p.ref && !label.includes(p.ref) ? ` ${p.ref}` : ""}
                            </span>
                            <span className="block truncate text-[13px] text-muted">
                              {t(`map.cat.${p.category}`)}
                              {p.id === myGatePoi?.id ? ` · ${t("map.yourGateShort")}` : ""}
                            </span>
                          </span>
                          {km !== null ? (
                            <span className="shrink-0 text-right tabular">
                              <span className="block text-[15px] font-extrabold">≈ {t("map.walk", { min: walkMin(km) })}</span>
                              <span className="block text-[12px] text-muted">{fmtDist(km)}</span>
                            </span>
                          ) : null}
                        </button>
                        {on ? <PointDetails poi={p} retrieved={data?.retrieved_at ?? ""} from={me?.simulated ? me : null} /> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
              {levels.length && activeLevel !== "all" && untagged ? <p className="mt-3 text-[13px] text-muted">{t("map.untaggedNote", { n: untagged })}</p> : null}
            </>
          )}
          <div className="mt-4 space-y-2 border-t-2 border-dashed border-line pt-3 text-[13px] text-muted">
            <p className="flex items-start gap-1.5 leading-snug">
              <Icon name="info" size={15} className="mt-px shrink-0" />
              {t("map.honesty")}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <SourceChip label="OpenStreetMap" date={data ? t("ask.retrieved", { date: data.retrieved_at }) : null} url="https://www.openstreetmap.org/copyright" kind="map" />
              <span>{t("map.credit")}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Chip({ active, onClick, label, count, color, icon }: { active: boolean; onClick: () => void; label: string; count?: number; color?: string; icon?: Parameters<typeof Icon>[0]["name"] }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex min-h-10 items-center gap-1.5 rounded-full border-2 pr-3 text-[14px] font-bold whitespace-nowrap shadow-paper ${icon ? "pl-1" : "pl-3"} ${active ? "border-ink bg-ink text-card" : "border-transparent bg-card"}`}
    >
      {icon ? (
        <span className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: color }}>
          <Icon name={icon} size={16} strokeWidth={2.4} />
        </span>
      ) : null}
      {label}
      {count !== undefined ? <span className={`tabular text-[13px] ${active ? "opacity-80" : "text-muted"}`}>{count}</span> : null}
    </button>
  );
}

function PointDetails({ poi, retrieved, from }: { poi: Poi; retrieved: string; from: { lat: number; lon: number } | null }) {
  const { t } = useI18n();
  return (
    <div className="rise-in mx-1 mt-1 mb-2 rounded-xl bg-card-2 p-3" data-point-details>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px]">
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
        <SourceChip label="OpenStreetMap" date={t("ask.retrieved", { date: retrieved })} url={poi.source_url} kind="map" />
      </div>
      <RouteInMaps to={poi} from={from} />
    </div>
  );
}
