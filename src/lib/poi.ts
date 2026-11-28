import type { IconName } from "@/components/Icon";

/** Map filter categories, in the order the chips show them. Matches scripts/fetch-poi.mjs. */
export const POI_CATEGORIES = ["food", "shops", "toilets", "medical", "cash", "info", "gates", "transport"] as const;
export type PoiCategory = (typeof POI_CATEGORIES)[number];

export const isPoiCategory = (x: unknown): x is PoiCategory => POI_CATEGORIES.includes(x as PoiCategory);

/** Marker colours: distinct hues, all dark enough for a white outline to read on light and dark tiles. */
export const POI_COLOR: Record<PoiCategory, string> = {
  food: "#c2410c",
  shops: "#7c3aed",
  toilets: "#1d4ed8",
  medical: "#dc2626",
  cash: "#15803d",
  info: "#0e7490",
  gates: "#111827",
  transport: "#be185d",
};

export const POI_ICON: Record<PoiCategory, IconName> = {
  food: "food",
  shops: "shop",
  toilets: "toilet",
  medical: "medical",
  cash: "cash",
  info: "info",
  gates: "gate",
  transport: "bus",
};

export interface Poi {
  id: string;
  category: PoiCategory;
  name: string | null;
  name_en: string | null;
  ref: string | null;
  kind: string | null;
  level: string | null;
  opening_hours: string | null;
  wheelchair: string | null;
  lat: number;
  lon: number;
  source_url: string;
}

export interface PoiFile {
  airport: string;
  retrieved_at: string;
  source: string;
  licence: string;
  centre: { lat: number; lon: number };
  /** Simulated "you are here": inside the largest terminal, else the median of the points; null when neither exists. */
  sim?: { lat: number; lon: number; basis: "terminal" | "points" | "hand" } | null;
  counts: Record<PoiCategory, number>;
  pois: Poi[];
  /** aeroway=terminal outlines, with label points where OSM has a name. */
  terminals?: GeoJSON.FeatureCollection;
  terminalLabels?: GeoJSON.FeatureCollection;
  /** indoor=corridor/room/area outlines, drawn faintly at high zoom. */
  indoor?: GeoJSON.FeatureCollection;
}

/** Gate refs are compared loosely: "C 35", "c35" and "C35" are the same gate. */
export const sameGate = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.replace(/\s+/g, "").toUpperCase() === b.replace(/\s+/g, "").toUpperCase();
