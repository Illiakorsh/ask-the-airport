"use client";
/*
 * The MapLibre canvas. Loaded lazily (next/dynamic, no SSR) from MapTab, so the map library is only
 * downloaded when the passenger opens the Map tab.
 *
 * Tiles: OpenFreeMap public instance (free, no key, no cookies; attribution added by MapLibre from the style).
 * Points: OpenStreetMap data (bundled for VIE/KSC, via /api/poi for other airports). The browser never calls Overpass.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MlMap, StyleSpecification, MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { POI_CATEGORIES, POI_COLOR, POI_ICON, type Poi } from "@/lib/poi";
import { Icon } from "./Icon";

const STYLE = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
};
const POI_CREDIT = 'Points © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL';
const PITCH = 55;
const BLUE = "#1a73e8";

// The worker file is copied to public/ by scripts/copy-map-worker.mjs (the bundler does not emit it).
maplibregl.setWorkerUrl(`/maplibre/maplibre-gl-worker-${maplibregl.getVersion()}.mjs`);

export interface Position {
  lat: number;
  lon: number;
  /** Metres; null for the simulated position. */
  accuracy: number | null;
  simulated: boolean;
}

export interface MapCanvasProps {
  /** Every point of the airport; used to frame the camera. */
  all: Poi[];
  /** Points to draw (after category, level and name filters). */
  visible: Poi[];
  centre: { lat: number; lon: number };
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  dark: boolean;
  tilted: boolean;
  /** Assistance mode: ring wheelchair-tagged points and information desks. */
  highlightAccess: boolean;
  myGateId: string | null;
  /** aeroway=terminal outlines and their name points, faint indoor outlines (OpenStreetMap). */
  terminals: GeoJSON.FeatureCollection | null;
  terminalLabels: GeoJSON.FeatureCollection | null;
  indoor: GeoJSON.FeatureCollection | null;
  me: Position | null;
  meLabel: string;
  /** Pixels covered by the bottom sheet, kept clear when moving the camera. */
  bottomInset: number;
  /** Increment to fly back to the passenger's marker. */
  recenter: number;
  onReady: () => void;
  onError: () => void;
}

function toGeoJSON(pois: Poi[], myGateId: string | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: pois.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lon, p.lat] },
      properties: {
        id: p.id,
        category: p.category,
        label: p.category === "gates" ? (p.ref ?? p.name ?? "") : (p.name_en ?? p.name ?? ""),
        access: p.wheelchair === "yes" || p.wheelchair === "limited" || p.category === "info" ? 1 : 0,
        mine: p.id === myGateId ? 1 : 0,
      },
    })),
  };
}

/** Accuracy ring as a polygon in metres (circle layers are sized in pixels). */
function circle(lat: number, lon: number, metres: number): GeoJSON.Feature {
  const pts: [number, number][] = [];
  const dLat = metres / 111320;
  const dLon = metres / (111320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    pts.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature", geometry: { type: "Polygon", coordinates: [pts] }, properties: {} };
}

function meData(me: Position | null, label: string): { dot: GeoJSON.FeatureCollection; ring: GeoJSON.FeatureCollection } {
  if (!me) return { dot: { type: "FeatureCollection", features: [] }, ring: { type: "FeatureCollection", features: [] } };
  return {
    dot: {
      type: "FeatureCollection",
      features: [{ type: "Feature", geometry: { type: "Point", coordinates: [me.lon, me.lat] }, properties: { sim: me.simulated ? 1 : 0, label } }],
    },
    ring: { type: "FeatureCollection", features: me.accuracy ? [circle(me.lat, me.lon, Math.min(me.accuracy, 500))] : [] },
  };
}

export default function MapCanvas(props: MapCanvasProps) {
  const el = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const [styleTick, setStyleTick] = useState(0);

  // Create the map once.
  useEffect(() => {
    if (!el.current) return;
    const p = latest.current;
    const m = new maplibregl.Map({
      container: el.current,
      style: p.dark ? STYLE.dark : STYLE.light,
      // Open on the terminal (the simulated position sits inside it), not on every mapped point.
      center: [p.centre.lon, p.centre.lat] as [number, number],
      zoom: 16.3,
      pitch: p.tilted ? PITCH : 0,
      bearing: 0,
      maxPitch: 70,
      attributionControl: { compact: true, customAttribution: POI_CREDIT },
    });
    map.current = m;

    m.on("style.load", () => {
      // The base style's own shop/restaurant icons would compete with ours; our points are the sourced ones.
      // Its buildings are replaced by ours, so footprints look the same flat and tilted, in both themes.
      for (const l of m.getStyle()?.layers ?? [])
        if ("source-layer" in l && (l["source-layer"] === "poi" || l["source-layer"] === "building")) m.setLayoutProperty(l.id, "visibility", "none");
      addIcons(m, icons.current);
      addOverlay(m, latest.current.dark);
      el.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      setStyleTick((n) => n + 1);
      latest.current.onReady();
    });
    m.on("error", (e) => {
      if (!m.isStyleLoaded()) latest.current.onError();
      console.warn("[map]", e.error?.message ?? e);
    });
    const pick = (e: MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] }) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (id) latest.current.onSelect(id);
    };
    m.on("click", "poi-icon", pick);
    m.on("click", "poi-cluster", async (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const src = m.getSource("pois") as GeoJSONSource;
      const zoom = await src.getClusterExpansionZoom(f.properties?.cluster_id as number);
      m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: zoom + 0.3, duration: 450 });
    });
    m.on("click", (e) => {
      if (!m.queryRenderedFeatures(e.point, { layers: ["poi-icon", "poi-cluster"] }).length) latest.current.onSelect(null);
    });
    for (const id of ["poi-icon", "poi-cluster"]) {
      m.on("mouseenter", id, () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", id, () => (m.getCanvas().style.cursor = ""));
    }
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Theme change: swap the base style; our images and layers are re-added on style.load.
  const firstDark = useRef(props.dark);
  useEffect(() => {
    if (props.dark === firstDark.current) return;
    firstDark.current = props.dark;
    map.current?.setStyle(props.dark ? STYLE.dark : STYLE.light);
  }, [props.dark]);

  // Data, highlight and selection.
  useEffect(() => {
    const m = map.current;
    if (!m || !m.getSource("pois")) return;
    (m.getSource("pois") as GeoJSONSource).setData(toGeoJSON(props.visible, props.myGateId));
    m.setLayoutProperty("poi-access", "visibility", props.highlightAccess ? "visible" : "none");
    m.setFilter("poi-selected", ["all", ["!", ["has", "point_count"]], ["==", ["get", "id"], props.selectedId ?? ""]]);
  }, [props.visible, props.myGateId, props.highlightAccess, props.selectedId, styleTick]);

  // Terminal and indoor outlines.
  useEffect(() => {
    const m = map.current;
    if (!m || !m.getSource("terminals")) return;
    const empty: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
    (m.getSource("terminals") as GeoJSONSource).setData(props.terminals ?? empty);
    (m.getSource("terminal-labels") as GeoJSONSource).setData(props.terminalLabels ?? empty);
    (m.getSource("indoor") as GeoJSONSource).setData(props.indoor ?? empty);
  }, [props.terminals, props.terminalLabels, props.indoor, styleTick]);

  // The passenger's marker.
  useEffect(() => {
    const m = map.current;
    if (!m || !m.getSource("me")) return;
    const d = meData(props.me, props.meLabel);
    (m.getSource("me") as GeoJSONSource).setData(d.dot);
    (m.getSource("me-ring") as GeoJSONSource).setData(d.ring);
  }, [props.me, props.meLabel, styleTick]);

  // Re-centre on the terminal once it is known (basic-guide data loads after the map is created).
  const framedAt = useRef(`${props.centre.lat},${props.centre.lon}`);
  useEffect(() => {
    const m = map.current;
    const key = `${props.centre.lat},${props.centre.lon}`;
    if (!m || framedAt.current === key || latest.current.selectedId) return;
    framedAt.current = key;
    m.easeTo({ center: [props.centre.lon, props.centre.lat], zoom: 16.3, padding: { top: 130, bottom: latest.current.bottomInset, left: 0, right: 0 }, duration: 600 });
  }, [props.centre]);

  // Bring the selected point into view above the sheet.
  useEffect(() => {
    const m = map.current;
    const p = props.all.find((x) => x.id === props.selectedId);
    if (!m || !p) return;
    m.easeTo({ center: [p.lon, p.lat], zoom: Math.max(m.getZoom(), 17.5), padding: { top: 130, bottom: latest.current.bottomInset, left: 0, right: 0 }, duration: 600 });
    // styleTick: re-run once the map has loaded, for a point selected before that (a gate from Q&A).
  }, [props.selectedId, props.all, styleTick]);

  // Recenter on the passenger's marker.
  useEffect(() => {
    const m = map.current;
    const me = latest.current.me;
    if (!m || !props.recenter || !me) return;
    m.easeTo({ center: [me.lon, me.lat], zoom: 17, padding: { top: 130, bottom: latest.current.bottomInset, left: 0, right: 0 }, duration: 600 });
  }, [props.recenter]);

  // Flat (default) vs tilted.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    m.easeTo({ pitch: props.tilted ? PITCH : 0, bearing: props.tilted ? m.getBearing() : 0, duration: 500 });
    for (const id of extrusionLayers(m)) m.setLayoutProperty(id, "visibility", props.tilted ? "visible" : "none");
  }, [props.tilted, styleTick]);

  // MapLibre sets position: relative on its container, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={el} className="h-full w-full" role="region" aria-label="Map" />
      {/* Source drawings for the map's category icons (read once per style load). */}
      <div ref={icons} hidden>
        {POI_CATEGORIES.map((c) => (
          <Icon key={c} name={POI_ICON[c]} data-cat={c} />
        ))}
      </div>
    </div>
  );
}

/** Our own 3D layer only (the base style's is hidden); the toggle adds height and nothing else. */
function extrusionLayers(m: MlMap) {
  return m.getLayer("ata-building-3d") ? ["ata-building-3d"] : [];
}

/** Category markers: our own pictograms, white on the category colour, rasterised at 2x. */
function addIcons(m: MlMap, host: HTMLDivElement | null) {
  if (!host) return;
  for (const svg of host.querySelectorAll("svg")) {
    const cat = svg.getAttribute("data-cat") as keyof typeof POI_COLOR;
    const id = `poi-${cat}`;
    if (m.hasImage(id)) continue;
    const inner = svg.innerHTML.replaceAll("currentColor", "#fff");
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="${POI_COLOR[cat]}" stroke="#fff" stroke-width="4"/><g transform="translate(16 16) scale(1.333)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
    const img = new Image(64, 64);
    img.onload = () => {
      if (!m.hasImage(id)) m.addImage(id, img, { pixelRatio: 2 });
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  }
}

/** Our layers on top of the base style. Safe to call after every style load. */
function addOverlay(m: MlMap, dark: boolean) {
  const style = m.getStyle() as StyleSpecification;
  if (m.getSource("pois")) return;
  const B = dark
    ? { fill: "#2c3858", line: "#7d8bb3", term: "#45557f", termLine: "#f3eee2", indoor: "#c9d2ee", ink: "#f3eee2", paper: "#182031" }
    : { fill: "#ddd4c2", line: "#8f846d", term: "#c9b48a", termLine: "#1a1d24", indoor: "#4b505e", ink: "#1a1d24", paper: "#fffdf7" };
  // Below the base style's labels, so street and place names stay readable.
  const before = style.layers?.find((l) => l.type === "symbol")?.id;

  // Building footprints, always: a fill set apart from the ground and a visible outline.
  if (style.sources?.openmaptiles) {
    m.addLayer({ id: "ata-building", type: "fill", source: "openmaptiles", "source-layer": "building", minzoom: 13, paint: { "fill-color": B.fill, "fill-opacity": 0.95 } }, before);
    m.addLayer({
      id: "ata-building-line",
      type: "line",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      paint: { "line-color": B.line, "line-width": ["interpolate", ["linear"], ["zoom"], 14, 0.6, 18, 1.4] },
    }, before);
  }
  // Terminals (OSM aeroway=terminal): stronger fill and outline, named where OSM has a name.
  m.addSource("terminals", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addSource("terminal-labels", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addSource("indoor", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addLayer({ id: "ata-terminal", type: "fill", source: "terminals", paint: { "fill-color": B.term, "fill-opacity": 0.9 } }, before);
  // Indoor corridors and rooms, faint, only when zoomed in.
  m.addLayer({ id: "ata-indoor", type: "fill", source: "indoor", minzoom: 17, paint: { "fill-color": B.indoor, "fill-opacity": 0.06 } }, before);
  m.addLayer({ id: "ata-indoor-line", type: "line", source: "indoor", minzoom: 17, paint: { "line-color": B.indoor, "line-opacity": 0.35, "line-width": 0.7 } }, before);
  m.addLayer({
    id: "ata-terminal-line",
    type: "line",
    source: "terminals",
    paint: { "line-color": B.termLine, "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.2, 18, 2.6] },
  }, before);
  // Height only when tilted; the footprints above stay the same.
  if (style.sources?.openmaptiles) {
    m.addLayer({
      id: "ata-building-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      layout: { visibility: "none" },
      paint: {
        "fill-extrusion-color": B.fill,
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.85,
      },
    });
  }
  const font = ["Noto Sans Bold"];
  const ink = dark ? "#f3eee2" : "#1a1d24";
  const paper = dark ? "#182031" : "#fffdf7";
  const accent = dark ? "#ff7d88" : "#b3122b";
  const point: maplibregl.ExpressionSpecification = ["!", ["has", "point_count"]];

  m.addSource("me-ring", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addSource("me", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addSource("pois", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterMaxZoom: 16, clusterRadius: 42 });

  m.addLayer({ id: "me-ring", type: "fill", source: "me-ring", paint: { "fill-color": BLUE, "fill-opacity": 0.14, "fill-outline-color": BLUE } });

  // Clusters at low zoom: ink discs with the count.
  m.addLayer({
    id: "poi-cluster",
    type: "circle",
    source: "pois",
    filter: ["has", "point_count"],
    paint: {
      "circle-color": ink,
      "circle-radius": ["step", ["get", "point_count"], 15, 10, 19, 40, 24],
      "circle-stroke-color": paper,
      "circle-stroke-width": 3,
    },
  });
  m.addLayer({
    id: "poi-cluster-count",
    type: "symbol",
    source: "pois",
    filter: ["has", "point_count"],
    layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": font, "text-size": 13, "text-allow-overlap": true },
    paint: { "text-color": paper },
  });
  m.addLayer({
    id: "poi-access",
    type: "circle",
    source: "pois",
    filter: ["all", point, ["==", ["get", "access"], 1]],
    layout: { visibility: "none" },
    paint: { "circle-radius": 22, "circle-color": "#2563eb", "circle-opacity": 0.22, "circle-stroke-color": "#2563eb", "circle-stroke-width": 2.5 },
  });
  m.addLayer({
    id: "poi-mine",
    type: "circle",
    source: "pois",
    filter: ["all", point, ["==", ["get", "mine"], 1]],
    paint: { "circle-radius": 24, "circle-color": accent, "circle-opacity": 0.25, "circle-stroke-color": accent, "circle-stroke-width": 3 },
  });
  m.addLayer({
    id: "poi-selected",
    type: "circle",
    source: "pois",
    filter: ["==", ["get", "id"], ""],
    paint: { "circle-radius": 22, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": ink, "circle-stroke-width": 4 },
  });
  m.addLayer({
    id: "poi-icon",
    type: "symbol",
    source: "pois",
    filter: point,
    layout: {
      "icon-image": ["concat", "poi-", ["get", "category"]],
      "icon-size": ["interpolate", ["linear"], ["zoom"], 15, 0.75, 18, 1],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
  });
  // Names at high zoom, placed below the icon, dropped where they would collide.
  m.addLayer({
    id: "poi-label",
    type: "symbol",
    source: "pois",
    filter: point,
    minzoom: 17,
    layout: {
      "text-field": ["get", "label"],
      "text-font": font,
      "text-size": 12,
      "text-offset": [0, 1.5],
      "text-anchor": "top",
      "text-max-width": 9,
      "text-optional": true,
    },
    paint: { "text-color": ink, "text-halo-color": paper, "text-halo-width": 1.8 },
  });

  m.addLayer({
    id: "ata-terminal-label",
    type: "symbol",
    source: "terminal-labels",
    minzoom: 14,
    layout: { "text-field": ["get", "name"], "text-font": font, "text-size": ["interpolate", ["linear"], ["zoom"], 14, 12, 18, 16], "text-transform": "uppercase", "text-letter-spacing": 0.06, "text-max-width": 10 },
    paint: { "text-color": B.ink, "text-halo-color": B.paper, "text-halo-width": 2 },
  });

  // The passenger: a standard blue dot, or an ink "simulated position" marker with its label.
  m.addLayer({
    id: "me-halo",
    type: "circle",
    source: "me",
    paint: { "circle-radius": 13, "circle-color": ["case", ["==", ["get", "sim"], 1], ink, BLUE], "circle-opacity": 0.18 },
  });
  m.addLayer({
    id: "me-dot",
    type: "circle",
    source: "me",
    paint: {
      "circle-radius": 8,
      "circle-color": ["case", ["==", ["get", "sim"], 1], paper, BLUE],
      "circle-stroke-color": ["case", ["==", ["get", "sim"], 1], ink, "#ffffff"],
      "circle-stroke-width": 3,
    },
  });
  m.addLayer({
    id: "me-label",
    type: "symbol",
    source: "me",
    layout: { "text-field": ["get", "label"], "text-font": font, "text-size": 12, "text-offset": [0, -1.6], "text-anchor": "bottom", "text-allow-overlap": true },
    paint: { "text-color": ink, "text-halo-color": paper, "text-halo-width": 2 },
  });
}
