"use client";
/**
 * On-device OCR of a departure-screen photo with Tesseract.js. The library, its WebAssembly core and the
 * English model load only when the passenger starts a scan, from our own origin (scripts/copy-ocr-assets.mjs).
 * The photo is processed in the browser and is never uploaded.
 */
import { version } from "tesseract.js/package.json";

export type OcrStage = "engine" | "reading";

/** Downscale, greyscale and stretch contrast; invert light-on-dark screens (most boards) to dark-on-light. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let sum = 0;
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = y;
    sum += y;
    if (y < lo) lo = y;
    if (y > hi) hi = y;
  }
  const invert = sum / (d.length / 4) < 110;
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    let y = ((d[i] - lo) / span) * 255;
    if (invert) y = 255 - y;
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export interface OcrJob {
  promise: Promise<string[]>;
  cancel: () => void;
}

/**
 * Reads the photo twice if needed: as a block of rows (psm 6), then as sparse text (psm 11), which
 * copes better with wide boards. `accept` stops early once a pass contains what we look for.
 */
export function readBoardPhoto(file: Blob, onProgress: (stage: OcrStage, pct: number) => void, accept: (text: string) => boolean): OcrJob {
  let cancelled = false;
  let terminate: (() => Promise<unknown>) | null = null;
  const promise = (async () => {
    onProgress("engine", 0);
    const [{ createWorker, PSM }, canvas] = await Promise.all([import("tesseract.js"), prepare(file)]);
    if (cancelled) throw new DOMException("cancelled", "AbortError");
    const base = `/tesseract/${version}`;
    const worker = await createWorker("eng", 1, {
      workerPath: `${base}/worker.min.js`,
      corePath: base,
      langPath: `${base}/lang`,
      workerBlobURL: false,
      logger: (m: { status: string; progress: number }) =>
        onProgress(m.status === "recognizing text" ? "reading" : "engine", Math.round((m.progress ?? 0) * 100)),
    });
    terminate = () => worker.terminate();
    if (cancelled) {
      await worker.terminate();
      throw new DOMException("cancelled", "AbortError");
    }
    const texts: string[] = [];
    try {
      for (const psm of [PSM.SINGLE_BLOCK, PSM.SPARSE_TEXT]) {
        await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
        const { data } = await worker.recognize(canvas);
        texts.push(data.text);
        if (accept(data.text) || cancelled) break;
      }
    } finally {
      await worker.terminate();
    }
    if (cancelled) throw new DOMException("cancelled", "AbortError");
    return texts;
  })();
  return {
    promise,
    cancel: () => {
      cancelled = true;
      terminate?.();
    },
  };
}
