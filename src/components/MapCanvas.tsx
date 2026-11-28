"use client";
/*
 * The MapLibre canvas. Loaded lazily (next/dynamic, no SSR) from MapTab, so the map library is only
 * downloaded when the passenger opens the Map tab.
 *
 * Tiles: OpenFreeMap public instance (free, no key, no cookies; attribution added by MapLibre from the style).
 * Points: OpenStreetMap data collected at build time by scripts/fetch-poi.mjs. Nothing here calls Overpass.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MlMap, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { POI_COLOR, type Poi } from "@/lib/poi";

const STYLE = {
  light: "https://tiles.openfreemap.org/styles/liberty",
  dark: "https://tiles.openfreemap.org/styles/dark",
};
const POI_CREDIT = 'Points © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, ODbL';
const PITCH = 55;

// The worker file is copied to public/ by scripts/copy-map-worker.mjs (the bundler does not emit it).
maplibregl.setWorkerUrl(`/maplibre/maplibre-gl-worker-${maplibregl.getVersion()}.mjs`);

export interface MapCanvasProps {
  /** Every point of the airport; used once to frame the camera. */
  all: Poi[];
  /** Points to draw (after category and level filters). */
  visible: Poi[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  dark: boolean;
  tilted: boolean;
  /** Assistance mode: ring wheelchair-tagged points and information desks. */
  highlightAccess: boolean;
  myGateId: string | null;
  onReady: () => void;
  onError: () => void;
}

const color = ["match", ["get", "category"], ...Object.entries(POI_COLOR).flat(), "#4b5563"] as unknown as string;

function toGeoJSON(pois: Poi[], myGateId: string | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: pois.map((p) => ({
      type: "Feature",
      id: p.id,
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

export default function MapCanvas(props: MapCanvasProps) {
  const el = useRef<HTMLDivElement>(null);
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
    const bounds = new maplibregl.LngLatBounds();
    for (const x of p.all) bounds.extend([x.lon, x.lat]);
    const m = new maplibregl.Map({
      container: el.current,
      style: p.dark ? STYLE.dark : STYLE.light,
      bounds: p.all.length ? bounds : undefined,
      fitBoundsOptions: { padding: 30 },
      pitch: p.tilted ? PITCH : 0,
      bearing: 0,
      maxPitch: 70,
      attributionControl: { compact: true, customAttribution: POI_CREDIT },
      cooperativeGestures: false,
    });
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showZoom: true }), "top-left");
    map.current = m;

    m.on("style.load", () => {
      // The base style's own shop/restaurant icons would compete with ours; our points are the sourced ones.
      for (const l of m.getStyle()?.layers ?? []) if ("source-layer" in l && l["source-layer"] === "poi") m.setLayoutProperty(l.id, "visibility", "none");
      addOverlay(m);
      // Start with the attribution collapsed (the full credit line is printed under the map).
      el.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      setStyleTick((n) => n + 1);
      latest.current.onReady();
    });
    m.on("error", (e) => {
      // Tile/style network failures before the first render mean no usable map.
      if (!m.isStyleLoaded()) latest.current.onError();
      console.warn("[map]", e.error?.message ?? e);
    });
    m.on("click", "poi-circle", (e) => {
      const id = e.features?.[0]?.properties?.id as string | undefined;
      if (id) latest.current.onSelect(id);
    });
    m.on("click", (e) => {
      const hit = m.queryRenderedFeatures(e.point, { layers: ["poi-circle"] });
      if (!hit.length) latest.current.onSelect(null);
    });
    m.on("mouseenter", "poi-circle", () => (m.getCanvas().style.cursor = "pointer"));
    m.on("mouseleave", "poi-circle", () => (m.getCanvas().style.cursor = ""));
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Theme change: swap the base style; our layers are re-added on style.load.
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
    m.setFilter("poi-selected", ["==", ["get", "id"], props.selectedId ?? ""]);
  }, [props.visible, props.myGateId, props.highlightAccess, props.selectedId, styleTick]);

  // Bring the selected point into view, leaving room for the card at the bottom.
  useEffect(() => {
    const m = map.current;
    const p = props.all.find((x) => x.id === props.selectedId);
    if (!m || !p) return;
    m.easeTo({ center: [p.lon, p.lat], zoom: Math.max(m.getZoom(), 17), offset: [0, -60], duration: 600 });
    // styleTick: re-run once the map has loaded, for a point selected before that (a gate from Q&A).
  }, [props.selectedId, props.all, styleTick]);

  // 3D vs flat.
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
    </div>
  );
}

function extrusionLayers(m: MlMap) {
  return (m.getStyle()?.layers ?? []).filter((l) => l.type === "fill-extrusion").map((l) => l.id);
}

/** Our layers on top of the base style. Safe to call after every style load. */
function addOverlay(m: MlMap) {
  const style = m.getStyle() as StyleSpecification;
  // Some base styles (dark) have no 3D buildings; add them from the same OpenMapTiles source.
  if (!extrusionLayers(m).length && style.sources?.openmaptiles) {
    m.addLayer({
      id: "ata-building-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 14,
      paint: {
        "fill-extrusion-color": "#3a4150",
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.75,
      },
    });
  }
  if (m.getSource("pois")) return;
  const font = ["Noto Sans Bold"];
  m.addSource("pois", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addLayer({
    id: "poi-access",
    type: "circle",
    source: "pois",
    filter: ["==", ["get", "access"], 1],
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 8, 18, 15], "circle-color": "#2563eb", "circle-opacity": 0.35, "circle-stroke-color": "#2563eb", "circle-stroke-width": 2 },
  });
  m.addLayer({
    id: "poi-mine",
    type: "circle",
    source: "pois",
    filter: ["==", ["get", "mine"], 1],
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 10, 18, 18], "circle-color": "#ffc20e", "circle-stroke-color": "#0e1116", "circle-stroke-width": 3 },
  });
  m.addLayer({
    id: "poi-circle",
    type: "circle",
    source: "pois",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 4, 17, 7, 19, 10],
      "circle-color": color,
      "circle-stroke-color": ["case", ["==", ["get", "category"], "gates"], "#ffc20e", "#ffffff"],
      "circle-stroke-width": 2,
    },
  });
  m.addLayer({
    id: "poi-selected",
    type: "circle",
    source: "pois",
    filter: ["==", ["get", "id"], ""],
    paint: { "circle-radius": 13, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#ffc20e", "circle-stroke-width": 4 },
  });
  m.addLayer({
    id: "poi-label",
    type: "symbol",
    source: "pois",
    minzoom: 16.5,
    layout: {
      "text-field": ["get", "label"],
      "text-font": font,
      "text-size": 12,
      "text-offset": [0, 1.1],
      "text-anchor": "top",
      "text-max-width": 8,
      "text-optional": true,
    },
    paint: { "text-color": "#0e1116", "text-halo-color": "#ffffff", "text-halo-width": 1.6 },
  });
}
