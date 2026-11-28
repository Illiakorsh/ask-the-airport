import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { AirportCode, Fact } from "./types";

const cache = new Map<AirportCode, Fact[]>();

/** Loads data/airports/<code>/*.json. Missing folders simply yield no facts. */
export async function loadFacts(airport: AirportCode): Promise<Fact[]> {
  const hit = cache.get(airport);
  if (hit) return hit;
  const dir = path.join(process.cwd(), "data", "airports", airport.toLowerCase());
  const facts: Fact[] = [];
  try {
    for (const file of (await readdir(dir)).filter((f) => f.endsWith(".json")).sort()) {
      const json = JSON.parse(await readFile(path.join(dir, file), "utf8")) as { topic?: string; facts?: Fact[] };
      for (const f of json.facts ?? []) facts.push({ ...f, topic: json.topic });
    }
  } catch {
    // no data for this airport
  }
  cache.set(airport, facts);
  return facts;
}
