"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AirportCode, FlightStatus, Ticket } from "./types";

/** localStorage-backed state. Returns `ready=false` until loaded, so SSR and first paint match. */
export function useStored<T>(
  key: string,
  initial: T,
  storageKind: "local" | "session" = "local",
): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const store = () => (storageKind === "session" ? sessionStorage : localStorage);
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = store().getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage after mount
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {}
    setReady(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T | ((p: T) => T)) => {
      setValue((prev) => {
        const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
        try {
          if (next === null || next === undefined) store().removeItem(key);
          else store().setItem(key, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set, ready];
}

/** Device clock, ticking every 20 s, optionally shifted by the demo clock offset. */
export function useNow(offsetMinutes = 0): Date {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(id);
  }, []);
  return new Date(now + offsetMinutes * 60000);
}

export interface FlightState {
  status: FlightStatus | null;
  provider: "live" | "scenario" | null;
  availability: "ok" | "not_found" | "not_configured" | "unavailable" | null;
  /** true when `status` is an older answer kept because the source is currently unavailable. */
  stale: boolean;
  /** When we last received a fresh status (ISO). */
  lastSuccessAt: string | null;
  checkedAt: string | null;
  loading: boolean;
}

const POLL_MS = 60_000;

/**
 * Fetches /api/flight when inputs change (e.g. the demo step). Polls every 60 s only for a live flight,
 * only while the tab is visible, and never in development (the live source has a small monthly quota).
 * The scenario provider is never polled: it only changes when the demo control changes the step.
 */
export function useFlightStatus(ticket: Ticket | null, airport: AirportCode, demoStep: number | null): FlightState & { refresh: () => void } {
  const [state, setState] = useState<FlightState>({
    status: null, provider: null, availability: null, stale: false, lastSuccessAt: null, checkedAt: null, loading: false,
  });
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    if (!ticket) return;
    const my = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    const q = new URLSearchParams({ flight: ticket.flightNumber, date: ticket.date, time: ticket.scheduledDeparture, airport });
    if (demoStep !== null) {
      q.set("provider", "scenario");
      q.set("step", String(demoStep));
    }
    try {
      const res = await fetch(`/api/flight?${q}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (my !== seq.current) return;
      setState((prev) => {
        const fresh = data.availability === "ok" && data.status && !data.stale;
        // Keep our own last good status if the server has none to give us.
        const status: FlightStatus | null = data.status ?? (data.availability === "unavailable" ? prev.status : null);
        return {
          status,
          provider: data.provider ?? null,
          availability: data.availability ?? null,
          stale: data.availability === "unavailable" && !!status,
          lastSuccessAt: fresh ? data.status.updatedAt : prev.lastSuccessAt,
          checkedAt: data.checkedAt ?? null,
          loading: false,
        };
      });
    } catch {
      if (my !== seq.current) return;
      setState((s) => ({ ...s, availability: "unavailable", stale: !!s.status, loading: false, checkedAt: new Date().toISOString() }));
    }
  }, [ticket, airport, demoStep]);

  useEffect(() => {
    if (!ticket) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on input change
    refresh();
  }, [refresh, ticket]);

  const isLive = state.provider === "live" && state.availability !== "not_configured";
  useEffect(() => {
    if (!ticket || !isLive || process.env.NODE_ENV !== "production") return;
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (id === null && document.visibilityState === "visible") id = setInterval(refresh, POLL_MS);
    };
    const stop = () => {
      if (id !== null) clearInterval(id);
      id = null;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        refresh();
        start();
      } else stop();
    };
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ticket, isLive, refresh]);

  return { ...state, refresh };
}
