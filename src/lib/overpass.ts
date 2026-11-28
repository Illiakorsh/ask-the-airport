import "server-only";
import type { PoiFile } from "./poi";
// Shared with scripts/fetch-poi.mjs.
import { query, runQuery, toPoiFile } from "./overpass-core.mjs";

/** Fetches and converts one airport's map data. Throws on network or server errors; an empty result is valid. */
export async function fetchAirportPois(iata: string, lat: number, lon: number): Promise<PoiFile> {
  return toPoiFile(iata, await runQuery(query(iata, lat, lon)), { lat, lon }) as unknown as PoiFile;
}
