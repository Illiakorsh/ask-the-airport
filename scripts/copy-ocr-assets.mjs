// On-device OCR for "Scan the departure screen": Tesseract.js fetches its worker, its WebAssembly core and
// the English model at runtime. We serve them from our own origin (public/tesseract/<version>/) instead of
// a CDN, so a scan touches no third party. Only the LSTM builds are copied (the app uses LSTM only).
// Runs before dev and build. The photo itself never leaves the device.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
const nm = (p) => new URL(`../node_modules/${p}`, import.meta.url);
const { version } = JSON.parse(readFileSync(nm("tesseract.js/package.json"), "utf8"));
const out = new URL(`../public/tesseract/${version}/`, import.meta.url);
mkdirSync(new URL("lang/", out), { recursive: true });
copyFileSync(nm("tesseract.js/dist/worker.min.js"), new URL("worker.min.js", out));
for (const f of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]) {
  copyFileSync(nm(`tesseract.js-core/${f}`), new URL(f, out));
}
copyFileSync(nm("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"), new URL("lang/eng.traineddata.gz", out));
console.log(`tesseract ${version} -> public/tesseract/${version}/`);
