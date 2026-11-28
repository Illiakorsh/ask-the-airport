import type { Locale } from "./types";
import { COUNTRIES, timeZoneFor } from "./countries";

/**
 * Two tiers. "full": VIE and KSC, with hand-collected, cited airport facts. "basic": every other
 * European airport with scheduled service (OurAirports): plan, status, rights, travel, map and
 * talk to staff, but no airport facts, and Ask never answers airport-specific questions.
 */
export type AirportTier = "full" | "basic";
export type FullAirportCode = "VIE" | "KSC";

/** One airport from data/airports/europe.json (OurAirports). */
export interface AirportRef {
  iata: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  size?: number;
}

export interface AirportProfile {
  code: string;
  tier: AirportTier;
  name: string;
  city: string;
  country: string;
  timeZone: string;
  /**
   * Language staff are most likely to speak, used by Talk to staff. When the app has no translation
   * for the country's language, this is English and `missing` names the language we could not offer.
   */
  localLanguage: { code: Locale; speechTag: string; name: string; missing?: string };
  lat: number;
  lon: number;
  /**
   * Simulated "you are here" for the map, set by hand in the public departures area of the main
   * terminal (checked on the map). Basic-guide airports compute one from OpenStreetMap instead.
   */
  simPoint?: { lat: number; lon: number };
  /** Official departures board, shown when we have no live status. */
  departuresUrl: string | null;
  website: string | null;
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

export const AIRPORT_PROFILES: Record<FullAirportCode, AirportProfile> = {
  VIE: {
    code: "VIE",
    tier: "full",
    country: "AT",
    name: "Vienna International Airport",
    city: "Vienna",
    timeZone: "Europe/Vienna",
    localLanguage: { code: "de", speechTag: "de-AT", name: "Deutsch" },
    // Routing target: departures road (Abflugstraße), not the airfield centre.
    lat: 48.1205,
    lon: 16.5615,
    // Inside "Terminal 3 (check-in)" (OSM aeroway=terminal), the public departures hall.
    simPoint: { lat: 48.119553, lon: 16.563254 },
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
    tier: "full",
    country: "SK",
    name: "Košice International Airport",
    city: "Košice",
    timeZone: "Europe/Bratislava",
    localLanguage: { code: "sk", speechTag: "sk-SK", name: "Slovenčina" },
    // Routing target: terminal access road (Bielych albatrosov), not the runway.
    lat: 48.6682,
    lon: 21.234,
    // Inside the passenger terminal (OSM aeroway=terminal), on the landside entrance side by the "Letisko" bus stop.
    simPoint: { lat: 48.672751, lon: 21.237058 },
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
    // Hand-collected from the airport website (see data/airports/ksc/*.json "todo" for deep links).
    factHints: {
      security: ["ksc-security-mandatory"],
      assistance: ["ksc-assistance-at-airport", "ksc-assistance-contact-point", "ksc-assistance-how-to-request"],
    },
  },
};

export function isFullAirport(x: unknown): x is FullAirportCode {
  return x === "VIE" || x === "KSC";
}

/** Generic step durations for basic-tier airports: the app's own estimates, labelled as such. */
const BASIC_MINUTES: AirportProfile["minutes"] = {
  arriveBeforeDeparture: 120,
  checkIn: 20,
  security: 20,
  passport: 15,
  walkToGate: 10,
  boardingStartsBefore: 40,
  gateClosesBefore: 20,
  assistanceExtra: 30,
};

export function profileFor(ref: AirportRef): AirportProfile {
  if (isFullAirport(ref.iata)) return AIRPORT_PROFILES[ref.iata];
  const c = COUNTRIES[ref.country];
  const localLanguage = c?.locale
    ? { code: c.locale, speechTag: c.speech, name: c.name }
    : { code: "en" as Locale, speechTag: "en-GB", name: "English", missing: c?.name };
  return {
    code: ref.iata,
    tier: "basic",
    name: ref.name,
    city: ref.city,
    country: ref.country,
    timeZone: timeZoneFor(ref.country, ref.lat, ref.lon),
    localLanguage,
    lat: ref.lat,
    lon: ref.lon,
    departuresUrl: null,
    website: null,
    minutes: BASIC_MINUTES,
    factHints: {},
  };
}

/** The built-in airports as list entries (search suggestions, migration of old saved choices). */
export const FULL_REFS: Record<FullAirportCode, AirportRef> = {
  VIE: { iata: "VIE", name: "Vienna International Airport", city: "Vienna", country: "AT", lat: 48.1103, lon: 16.5697, size: 3 },
  KSC: { iata: "KSC", name: "Košice International Airport", city: "Košice", country: "SK", lat: 48.6631, lon: 21.2411, size: 2 },
};

/** Display name: translated for the built-in airports, the city from the dataset otherwise. */
export function airportName(p: { code: string; city: string } | AirportRef, t: (k: string) => string): string {
  const code = "code" in p ? p.code : p.iata;
  return isFullAirport(code) ? t(`airport.${code}`) : p.city;
}
