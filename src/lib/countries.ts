import type { Locale } from "./types";

/**
 * Per country: the time zone for its airports and the main language staff are likely to speak.
 * `locale` is set only when the app has a translation for that language; otherwise Talk to staff
 * falls back to English and says so. Island exceptions are handled in timeZoneFor().
 */
type C = { tz: string; lang: string; name: string; speech: string; locale: Locale | null };

export const COUNTRIES: Record<string, C> = {
  AL: { tz: "Europe/Tirane", lang: "sq", name: "Shqip", speech: "sq-AL", locale: null },
  AT: { tz: "Europe/Vienna", lang: "de", name: "Deutsch", speech: "de-AT", locale: "de" },
  BA: { tz: "Europe/Sarajevo", lang: "bs", name: "Bosanski", speech: "bs-BA", locale: null },
  BE: { tz: "Europe/Brussels", lang: "nl", name: "Nederlands", speech: "nl-BE", locale: null },
  BG: { tz: "Europe/Sofia", lang: "bg", name: "Български", speech: "bg-BG", locale: null },
  CH: { tz: "Europe/Zurich", lang: "de", name: "Deutsch", speech: "de-CH", locale: "de" },
  CY: { tz: "Asia/Nicosia", lang: "el", name: "Ελληνικά", speech: "el-CY", locale: null },
  CZ: { tz: "Europe/Prague", lang: "cs", name: "Čeština", speech: "cs-CZ", locale: "cs" },
  DE: { tz: "Europe/Berlin", lang: "de", name: "Deutsch", speech: "de-DE", locale: "de" },
  DK: { tz: "Europe/Copenhagen", lang: "da", name: "Dansk", speech: "da-DK", locale: null },
  EE: { tz: "Europe/Tallinn", lang: "et", name: "Eesti", speech: "et-EE", locale: null },
  ES: { tz: "Europe/Madrid", lang: "es", name: "Español", speech: "es-ES", locale: "es" },
  FI: { tz: "Europe/Helsinki", lang: "fi", name: "Suomi", speech: "fi-FI", locale: null },
  FO: { tz: "Atlantic/Faroe", lang: "fo", name: "Føroyskt", speech: "fo-FO", locale: null },
  FR: { tz: "Europe/Paris", lang: "fr", name: "Français", speech: "fr-FR", locale: "fr" },
  GB: { tz: "Europe/London", lang: "en", name: "English", speech: "en-GB", locale: "en" },
  GG: { tz: "Europe/Guernsey", lang: "en", name: "English", speech: "en-GB", locale: "en" },
  GI: { tz: "Europe/Gibraltar", lang: "en", name: "English", speech: "en-GB", locale: "en" },
  GR: { tz: "Europe/Athens", lang: "el", name: "Ελληνικά", speech: "el-GR", locale: null },
  HR: { tz: "Europe/Zagreb", lang: "hr", name: "Hrvatski", speech: "hr-HR", locale: null },
  HU: { tz: "Europe/Budapest", lang: "hu", name: "Magyar", speech: "hu-HU", locale: "hu" },
  IE: { tz: "Europe/Dublin", lang: "en", name: "English", speech: "en-IE", locale: "en" },
  IM: { tz: "Europe/Isle_of_Man", lang: "en", name: "English", speech: "en-GB", locale: "en" },
  IS: { tz: "Atlantic/Reykjavik", lang: "is", name: "Íslenska", speech: "is-IS", locale: null },
  IT: { tz: "Europe/Rome", lang: "it", name: "Italiano", speech: "it-IT", locale: "it" },
  JE: { tz: "Europe/Jersey", lang: "en", name: "English", speech: "en-GB", locale: "en" },
  LT: { tz: "Europe/Vilnius", lang: "lt", name: "Lietuvių", speech: "lt-LT", locale: null },
  LU: { tz: "Europe/Luxembourg", lang: "fr", name: "Français", speech: "fr-LU", locale: "fr" },
  LV: { tz: "Europe/Riga", lang: "lv", name: "Latviešu", speech: "lv-LV", locale: null },
  MD: { tz: "Europe/Chisinau", lang: "ro", name: "Română", speech: "ro-MD", locale: null },
  ME: { tz: "Europe/Podgorica", lang: "sr", name: "Crnogorski", speech: "sr-ME", locale: null },
  MK: { tz: "Europe/Skopje", lang: "mk", name: "Македонски", speech: "mk-MK", locale: null },
  MT: { tz: "Europe/Malta", lang: "en", name: "English", speech: "en-MT", locale: "en" },
  NL: { tz: "Europe/Amsterdam", lang: "nl", name: "Nederlands", speech: "nl-NL", locale: null },
  NO: { tz: "Europe/Oslo", lang: "no", name: "Norsk", speech: "nb-NO", locale: null },
  PL: { tz: "Europe/Warsaw", lang: "pl", name: "Polski", speech: "pl-PL", locale: "pl" },
  PT: { tz: "Europe/Lisbon", lang: "pt", name: "Português", speech: "pt-PT", locale: "pt" },
  RO: { tz: "Europe/Bucharest", lang: "ro", name: "Română", speech: "ro-RO", locale: null },
  RS: { tz: "Europe/Belgrade", lang: "sr", name: "Српски", speech: "sr-RS", locale: null },
  SE: { tz: "Europe/Stockholm", lang: "sv", name: "Svenska", speech: "sv-SE", locale: null },
  SI: { tz: "Europe/Ljubljana", lang: "sl", name: "Slovenščina", speech: "sl-SI", locale: null },
  SK: { tz: "Europe/Bratislava", lang: "sk", name: "Slovenčina", speech: "sk-SK", locale: "sk" },
  TR: { tz: "Europe/Istanbul", lang: "tr", name: "Türkçe", speech: "tr-TR", locale: "tr" },
  UA: { tz: "Europe/Kyiv", lang: "uk", name: "Українська", speech: "uk-UA", locale: "uk" },
  XK: { tz: "Europe/Belgrade", lang: "sq", name: "Shqip", speech: "sq-XK", locale: null },
};

/** Time zone for an airport: the country's, except the Atlantic islands of Spain and Portugal. */
export function timeZoneFor(country: string, lat: number, lon: number): string {
  if (country === "ES" && lat < 30) return "Atlantic/Canary";
  if (country === "PT" && lon < -20) return "Atlantic/Azores";
  if (country === "PT" && lat < 34) return "Atlantic/Madeira";
  return COUNTRIES[country]?.tz ?? "UTC";
}
