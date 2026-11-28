/**
 * Minimal airport reference: IATA -> country, city, approximate coordinates.
 * Used only to decide whether a route leaves the Schengen area and to band flight
 * distance for EU 261/2004 (1500 km / 3500 km thresholds), so rough coordinates suffice.
 * Unknown airports return null and the app says it cannot tell.
 */
type A = [country: string, city: string, lat: number, lon: number];

export const AIRPORTS: Record<string, A> = {
  VIE: ["AT", "Vienna", 48.11, 16.57], SZG: ["AT", "Salzburg", 47.79, 13.0], INN: ["AT", "Innsbruck", 47.26, 11.34], GRZ: ["AT", "Graz", 46.99, 15.44], LNZ: ["AT", "Linz", 48.23, 14.19],
  KSC: ["SK", "Košice", 48.66, 21.24], BTS: ["SK", "Bratislava", 48.17, 17.21], TAT: ["SK", "Poprad", 49.07, 20.24],
  PRG: ["CZ", "Prague", 50.1, 14.26], BRQ: ["CZ", "Brno", 49.15, 16.69], BUD: ["HU", "Budapest", 47.44, 19.26], WAW: ["PL", "Warsaw", 52.17, 20.97], WMI: ["PL", "Warsaw Modlin", 52.45, 20.65], KRK: ["PL", "Kraków", 50.08, 19.78], KTW: ["PL", "Katowice", 50.47, 19.08], GDN: ["PL", "Gdańsk", 54.38, 18.47], WRO: ["PL", "Wrocław", 51.1, 16.89],
  FRA: ["DE", "Frankfurt", 50.04, 8.56], MUC: ["DE", "Munich", 48.35, 11.79], BER: ["DE", "Berlin", 52.36, 13.5], DUS: ["DE", "Düsseldorf", 51.29, 6.77], HAM: ["DE", "Hamburg", 53.63, 9.99], CGN: ["DE", "Cologne", 50.87, 7.14], STR: ["DE", "Stuttgart", 48.69, 9.22], DTM: ["DE", "Dortmund", 51.52, 7.61], NUE: ["DE", "Nuremberg", 49.5, 11.08], HHN: ["DE", "Frankfurt-Hahn", 49.95, 7.26], FMM: ["DE", "Memmingen", 47.99, 10.24],
  ZRH: ["CH", "Zurich", 47.46, 8.55], GVA: ["CH", "Geneva", 46.24, 6.11], BSL: ["CH", "Basel", 47.6, 7.53],
  CDG: ["FR", "Paris", 49.01, 2.55], ORY: ["FR", "Paris Orly", 48.72, 2.38], BVA: ["FR", "Paris Beauvais", 49.45, 2.11], NCE: ["FR", "Nice", 43.66, 7.21], LYS: ["FR", "Lyon", 45.73, 5.08], MRS: ["FR", "Marseille", 43.44, 5.22],
  AMS: ["NL", "Amsterdam", 52.31, 4.76], EIN: ["NL", "Eindhoven", 51.45, 5.37], BRU: ["BE", "Brussels", 50.9, 4.48], CRL: ["BE", "Brussels Charleroi", 50.46, 4.45], LUX: ["LU", "Luxembourg", 49.63, 6.21],
  CPH: ["DK", "Copenhagen", 55.62, 12.65], BLL: ["DK", "Billund", 55.74, 9.15], OSL: ["NO", "Oslo", 60.19, 11.1], TRF: ["NO", "Oslo Torp", 59.19, 10.26], BGO: ["NO", "Bergen", 60.29, 5.22], ARN: ["SE", "Stockholm", 59.65, 17.92], GOT: ["SE", "Gothenburg", 57.66, 12.28], HEL: ["FI", "Helsinki", 60.32, 24.96], KEF: ["IS", "Reykjavík", 63.99, -22.62],
  RIX: ["LV", "Riga", 56.92, 23.97], VNO: ["LT", "Vilnius", 54.63, 25.29], TLL: ["EE", "Tallinn", 59.41, 24.83],
  FCO: ["IT", "Rome", 41.8, 12.24], CIA: ["IT", "Rome Ciampino", 41.8, 12.59], MXP: ["IT", "Milan", 45.63, 8.72], BGY: ["IT", "Milan Bergamo", 45.67, 9.7], LIN: ["IT", "Milan Linate", 45.45, 9.28], VCE: ["IT", "Venice", 45.51, 12.35], TSF: ["IT", "Treviso", 45.65, 12.19], BLQ: ["IT", "Bologna", 44.53, 11.29], NAP: ["IT", "Naples", 40.88, 14.29], CTA: ["IT", "Catania", 37.47, 15.07], PMO: ["IT", "Palermo", 38.18, 13.1], BRI: ["IT", "Bari", 41.14, 16.76], PSA: ["IT", "Pisa", 43.68, 10.39],
  MAD: ["ES", "Madrid", 40.47, -3.57], BCN: ["ES", "Barcelona", 41.3, 2.08], PMI: ["ES", "Palma de Mallorca", 39.55, 2.74], AGP: ["ES", "Málaga", 36.67, -4.5], ALC: ["ES", "Alicante", 38.28, -0.56], VLC: ["ES", "Valencia", 39.49, -0.48], TFS: ["ES", "Tenerife South", 28.04, -16.57], LPA: ["ES", "Gran Canaria", 27.93, -15.39], IBZ: ["ES", "Ibiza", 38.87, 1.37],
  LIS: ["PT", "Lisbon", 38.77, -9.13], OPO: ["PT", "Porto", 41.24, -8.68], FAO: ["PT", "Faro", 37.01, -7.97],
  ATH: ["GR", "Athens", 37.94, 23.94], SKG: ["GR", "Thessaloniki", 40.52, 22.97], HER: ["GR", "Heraklion", 35.34, 25.18], RHO: ["GR", "Rhodes", 36.41, 28.09], CFU: ["GR", "Corfu", 39.6, 19.91],
  ZAG: ["HR", "Zagreb", 45.74, 16.07], SPU: ["HR", "Split", 43.54, 16.3], DBV: ["HR", "Dubrovnik", 42.56, 18.27], LJU: ["SI", "Ljubljana", 46.22, 14.46],
  OTP: ["RO", "Bucharest", 44.57, 26.09], CLJ: ["RO", "Cluj-Napoca", 46.79, 23.69], SOF: ["BG", "Sofia", 42.7, 23.41], VAR: ["BG", "Varna", 43.23, 27.83], BOJ: ["BG", "Burgas", 42.57, 27.52], MLA: ["MT", "Malta", 35.86, 14.48],
  // Outside Schengen
  LHR: ["GB", "London Heathrow", 51.47, -0.45], LGW: ["GB", "London Gatwick", 51.15, -0.19], STN: ["GB", "London Stansted", 51.89, 0.24], LTN: ["GB", "London Luton", 51.87, -0.37], MAN: ["GB", "Manchester", 53.35, -2.27], BHX: ["GB", "Birmingham", 52.45, -1.75], EDI: ["GB", "Edinburgh", 55.95, -3.36], BRS: ["GB", "Bristol", 51.38, -2.72], LPL: ["GB", "Liverpool", 53.33, -2.85], DSA: ["GB", "Doncaster", 53.47, -1.0],
  DUB: ["IE", "Dublin", 53.42, -6.27], LCA: ["CY", "Larnaca", 34.88, 33.62], PFO: ["CY", "Paphos", 34.72, 32.49],
  IST: ["TR", "Istanbul", 41.26, 28.74], SAW: ["TR", "Istanbul Sabiha Gökçen", 40.9, 29.31], AYT: ["TR", "Antalya", 36.9, 30.8],
  BEG: ["RS", "Belgrade", 44.82, 20.31], SJJ: ["BA", "Sarajevo", 43.82, 18.33], TGD: ["ME", "Podgorica", 42.36, 19.25], TIA: ["AL", "Tirana", 41.41, 19.72], SKP: ["MK", "Skopje", 41.96, 21.62], PRN: ["XK", "Pristina", 42.57, 21.04], KIV: ["MD", "Chișinău", 46.93, 28.93],
  TLV: ["IL", "Tel Aviv", 32.01, 34.89], DXB: ["AE", "Dubai", 25.25, 55.36], AUH: ["AE", "Abu Dhabi", 24.43, 54.65], DOH: ["QA", "Doha", 25.27, 51.61], CAI: ["EG", "Cairo", 30.12, 31.41], HRG: ["EG", "Hurghada", 27.18, 33.8], SSH: ["EG", "Sharm el-Sheikh", 27.98, 34.39],
  JFK: ["US", "New York", 40.64, -73.78], EWR: ["US", "Newark", 40.69, -74.17], ORD: ["US", "Chicago", 41.98, -87.9], IAD: ["US", "Washington", 38.95, -77.46], YYZ: ["CA", "Toronto", 43.68, -79.63],
  BKK: ["TH", "Bangkok", 13.69, 100.75], NRT: ["JP", "Tokyo Narita", 35.77, 140.39], PEK: ["CN", "Beijing", 40.08, 116.6], DEL: ["IN", "Delhi", 28.56, 77.1], TBS: ["GE", "Tbilisi", 41.67, 44.95], EVN: ["AM", "Yerevan", 40.15, 44.4], GYD: ["AZ", "Baku", 40.47, 50.05],
};

/** Schengen members as of 2025 (Bulgaria and Romania joined fully on 1 January 2025). */
export const SCHENGEN = new Set([
  "AT", "BE", "BG", "CH", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IS", "IT", "LI", "LT", "LU", "LV", "MT", "NL", "NO", "PL", "PT", "RO", "SE", "SI", "SK",
]);

export function airportInfo(iata: string | null | undefined) {
  if (!iata) return null;
  const a = AIRPORTS[iata.toUpperCase()];
  return a ? { iata: iata.toUpperCase(), country: a[0], city: a[1], lat: a[2], lon: a[3] } : null;
}

/** true = passport control needed, false = Schengen-internal, null = we cannot tell. */
export function leavesSchengen(origin: string, destination: string | null): boolean | null {
  const o = airportInfo(origin);
  const d = airportInfo(destination);
  if (!o || !d) return null;
  return SCHENGEN.has(o.country) !== SCHENGEN.has(d.country) || (!SCHENGEN.has(o.country) && !SCHENGEN.has(d.country));
}

export function distanceKm(origin: string, destination: string | null): number | null {
  const o = airportInfo(origin);
  const d = airportInfo(destination);
  if (!o || !d) return null;
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(d.lat - o.lat);
  const dLon = toRad(d.lon - o.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(o.lat)) * Math.cos(toRad(d.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
