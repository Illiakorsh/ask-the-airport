import type { AirportCode, Locale } from "./types";

export interface AirportProfile {
  code: AirportCode;
  name: string;
  city: string;
  timeZone: string;
  /** Language staff are most likely to speak, used by Talk to staff. */
  localLanguage: { code: Locale; speechTag: string; name: string };
  lat: number;
  lon: number;
  /** Official departures board, shown when we have no live status. */
  departuresUrl: string;
  website: string;
  /**
   * Minutes each step usually takes. These are the app's own planning estimates,
   * not airport rules, and the UI labels them as estimates.
   */
  minutes: {
    arriveBeforeDeparture: number;
    checkIn: number;
    security: number;
    passport: number;
    walkToGate: number;
    boardingStartsBefore: number;
    gateClosesBefore: number;
    assistanceExtra: number;
  };
  /** Fact ids from data/airports/<code>/ that back specific timeline steps, when such facts exist. */
  factHints: Partial<Record<"arrive" | "checkin" | "security" | "passport" | "walk_gate" | "assistance" | "info", string[]>>;
}

export const AIRPORT_PROFILES: Record<AirportCode, AirportProfile> = {
  VIE: {
    code: "VIE",
    name: "Vienna International Airport",
    city: "Vienna",
    timeZone: "Europe/Vienna",
    localLanguage: { code: "de", speechTag: "de-AT", name: "Deutsch" },
    // Routing target: departures road (Abflugstraße), not the airfield centre.
    lat: 48.1205,
    lon: 16.5615,
    departuresUrl: "https://www.viennaairport.com/en/passengers/arrival__departure/departures",
    website: "https://www.viennaairport.com",
    minutes: {
      arriveBeforeDeparture: 120,
      checkIn: 25,
      security: 25,
      passport: 20,
      walkToGate: 15,
      boardingStartsBefore: 40,
      gateClosesBefore: 20,
      assistanceExtra: 30,
    },
    factHints: {
      arrive: ["vie-general-arrival-time-standard", "vie-general-arrival-time-long-haul"],
      checkin: ["vie-general-checkin-counter", "vie-general-online-checkin"],
      security: ["vie-security-liquids-2000ml"],
      walk_gate: ["vie-general-gate-display"],
      assistance: ["vie-assistance-mobility-desks", "vie-assistance-call-point", "vie-assistance-no-booking"],
      info: ["vie-general-service-counters", "vie-general-contact-center"],
    },
  },
  KSC: {
    code: "KSC",
    name: "Košice International Airport",
    city: "Košice",
    timeZone: "Europe/Bratislava",
    localLanguage: { code: "sk", speechTag: "sk-SK", name: "Slovenčina" },
    // Routing target: terminal access road (Bielych albatrosov), not the runway.
    lat: 48.6682,
    lon: 21.234,
    departuresUrl: "https://www.airportkosice.sk",
    website: "https://www.airportkosice.sk",
    minutes: {
      arriveBeforeDeparture: 120,
      checkIn: 15,
      security: 15,
      passport: 10,
      walkToGate: 5,
      boardingStartsBefore: 35,
      gateClosesBefore: 20,
      assistanceExtra: 30,
    },
    factHints: {},
  },
};

export function isAirportCode(x: unknown): x is AirportCode {
  return x === "VIE" || x === "KSC";
}
