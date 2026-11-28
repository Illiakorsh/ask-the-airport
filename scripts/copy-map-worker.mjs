// MapLibre loads its tile worker from a separate file that the Next bundler does not emit. Copy it to
// public/ under the installed version, so the browser fetches the matching worker. Runs before dev and build.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync(new URL("../node_modules/maplibre-gl/package.json", import.meta.url), "utf8"));
mkdirSync(new URL("../public/maplibre/", import.meta.url), { recursive: true });
copyFileSync(new URL("../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url), new URL(`../public/maplibre/maplibre-gl-worker-${version}.mjs`, import.meta.url));
console.log(`maplibre worker ${version} -> public/maplibre/`);
