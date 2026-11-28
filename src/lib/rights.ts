import rights from "../../data/rights/eu-rights.json";
import type { FlightStatus } from "./types";

export type Article = (typeof rights.articles)[number];
export const ARTICLES: Record<string, Article> = Object.fromEntries(rights.articles.map((a) => [a.id, a]));
export const LAW_SOURCES = rights.sources;

export type EntitlementKey = "care" | "hotel" | "refund" | "compensation" | "priority" | "assistance";

export interface Entitlement {
  key: EntitlementKey;
  articles: string[]; // ids in ARTICLES
}

export interface RightsResult {
  entitlements: Entitlement[];
  /** For delays below the care threshold: hours at which meals start. */
  careFromHours: number | null;
  distanceKm: number | null;
}

/** Delay threshold for care under Art. 6(1) of Regulation 261/2004, by distance band. */
export function careThresholdHours(km: number | null): number {
  if (km === null || km <= 1500) return 2;
  if (km <= 3500) return 3;
  return 4;
}

export function computeRights(status: FlightStatus, distanceKm: number | null, needsAssistance: boolean): RightsResult {
  const out: Entitlement[] = [];
  let careFromHours: number | null = null;
  if (status.status === "cancelled") {
    out.push({ key: "refund", articles: ["ec261-art5", "ec261-art8"] });
    out.push({ key: "care", articles: ["ec261-art5", "ec261-art9"] });
    out.push({ key: "hotel", articles: ["ec261-art9"] });
    out.push({ key: "compensation", articles: ["ec261-art5", "ec261-art7"] });
  } else if (status.status === "delayed") {
    const h = careThresholdHours(distanceKm);
    if (status.delayMinutes >= h * 60) {
      out.push({ key: "care", articles: ["ec261-art6", "ec261-art9"] });
      out.push({ key: "hotel", articles: ["ec261-art6", "ec261-art9"] });
    } else {
      careFromHours = h;
    }
    if (status.delayMinutes >= 300) out.push({ key: "refund", articles: ["ec261-art6", "ec261-art8"] });
  }
  if (needsAssistance) {
    out.unshift({ key: "assistance", articles: ["ec1107-art7", "ec1107-annexi"] });
    out.unshift({ key: "priority", articles: ["ec261-art11"] });
  }
  return { entitlements: out, careFromHours, distanceKm };
}
