import "server-only";

/**
 * Fixed-window request limits per client IP, kept in this server instance's memory.
 * On Vercel each warm function instance has its own counters, so the effective limit can be a few times
 * higher under load; it is meant to stop one visitor from draining the free translation quota, not as a
 * hard guarantee. No IP is logged or stored beyond the window.
 */
type Window = { limit: number; ms: number };
type Entry = { start: number; count: number };

const buckets = new Map<string, Entry>();
let lastSweep = 0;

function sweep(now: number, longestMs: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, e] of buckets) if (now - e.start >= longestMs) buckets.delete(k);
}

/** Returns null when allowed, or the seconds to wait when a window is full. Counts the request only if allowed. */
export function rateLimit(scope: string, ip: string, windows: Window[]): number | null {
  const now = Date.now();
  sweep(now, Math.max(...windows.map((w) => w.ms)));
  const entries = windows.map((w) => {
    const key = `${scope}:${w.ms}:${ip}`;
    let e = buckets.get(key);
    if (!e || now - e.start >= w.ms) {
      e = { start: now, count: 0 };
      buckets.set(key, e);
    }
    return { w, e };
  });
  for (const { w, e } of entries) {
    if (e.count >= w.limit) return Math.max(1, Math.ceil((e.start + w.ms - now) / 1000));
  }
  for (const { e } of entries) e.count++;
  return null;
}

/** Client IP as set by Vercel's edge (first x-forwarded-for entry); "unknown" locally. */
export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  const first = xff?.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip")?.trim() || "unknown";
}
