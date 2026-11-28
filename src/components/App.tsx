"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computePlan, flightContext } from "@/lib/plan";
import type { AirportCode, Locale, Ticket } from "@/lib/types";
import { AIRPORT_PROFILES, isAirportCode } from "@/lib/airports";
import { useFlightStatus, useNow, useStored } from "@/lib/hooks";
import { DEFAULT_TRAVEL, type TravelState } from "@/lib/travel";
import { formatClock } from "@/lib/time";
import { I18nProvider, LOCALES, useI18n } from "@/i18n";
import { Home } from "./Home";
import { Trip } from "./Trip";
import { DemoPanel } from "./DemoPanel";
import { StatusPill } from "./StatusPill";
import { SourceChip } from "./SourceChip";
import { Icon, type IconName } from "./Icon";
import { Ask } from "./Ask";
import { Staff } from "./Staff";
import { ConfirmDialog } from "./ConfirmDialog";
import { MapTab, type MapFocus } from "./MapTab";

export type Tab = "trip" | "ask" | "map" | "staff";

export default function App() {
  const [locale, setLocale, ready] = useStored<Locale>("ata.locale", "en");
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <I18nProvider locale={locale}>
      <Shell locale={locale} setLocale={setLocale} ready={ready} />
    </I18nProvider>
  );
}

function Shell({ locale, setLocale, ready }: { locale: Locale; setLocale: (l: Locale) => void; ready: boolean }) {
  const { t } = useI18n();
  const [airport, setAirport] = useStored<AirportCode>("ata.airport", "VIE");
  const [ticket, setTicket] = useStored<Ticket | null>("ata.ticket", null);
  const [prm, setPrm] = useStored<boolean>("ata.prm", false);
  // Travel mode and minutes persist for the browser session only.
  const [travel, setTravel] = useStored<TravelState>("ata.travelMode", DEFAULT_TRAVEL, "session");
  const [demo, setDemo] = useStored<boolean>("ata.demo", false);
  const [step, setStep] = useStored<number>("ata.step", 0);
  const [clockOffset, setClockOffset] = useStored<number>("ata.clock", 0);
  const [tab, setTab] = useState<Tab>("trip");
  const [staffText, setStaffText] = useState("");
  const [mapFocus, setMapFocus] = useState<MapFocus | null>(null);
  const [dark, setDark] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  /*
   * Browser history mirrors the app's own navigation, so the browser Back button behaves like the
   * in-app back actions: draft form -> start screen, tabs -> previous tab, trip -> start (with confirmation).
   */
  type Nav = { ata: 1; ticket: boolean; tab: Tab; draft: boolean };
  const nav = useRef<Nav>({ ata: 1, ticket: false, tab: "trip", draft: false });
  const ticketRef = useRef(ticket);
  useEffect(() => {
    ticketRef.current = ticket;
  }, [ticket]);
  const navTo = useCallback((patch: Partial<Nav>, mode: "push" | "replace" = "push") => {
    const next = { ...nav.current, ...patch };
    nav.current = next;
    if (mode === "push") history.pushState(next, "");
    else history.replaceState(next, "");
  }, []);

  // Seed history once storage has loaded: a restored trip gets a start-screen entry behind it.
  const seeded = useRef(false);
  useEffect(() => {
    if (!ready || seeded.current) return;
    seeded.current = true;
    navTo({ ticket: false, tab: "trip", draft: false }, "replace");
    if (ticket) navTo({ ticket: true });
  }, [ready, ticket, navTo]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const s = (e.state && e.state.ata ? e.state : { ata: 1, ticket: false, tab: "trip", draft: false }) as Nav;
      if (ticketRef.current && !s.ticket) {
        // Leaving the trip needs confirmation: restore the entry and ask.
        history.pushState(nav.current, "");
        setConfirmReset(true);
        return;
      }
      const fixed = { ...s, ticket: !!ticketRef.current };
      if (fixed.ticket !== s.ticket) history.replaceState(fixed, "");
      nav.current = fixed;
      setTab(fixed.tab);
      setDraftOpen(fixed.draft && !ticketRef.current);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const goTab = (id: Tab) => {
    if (id === nav.current.tab) return;
    if (id === "map") setMapFocus(null);
    setTab(id);
    navTo({ tab: id });
    window.scrollTo({ top: 0 });
  };

  /** Start over: clear ticket, flight scenario and route state; keep the airport choice and preferences. */
  function resetTrip() {
    setConfirmReset(false);
    setTicket(null);
    setStep(0);
    setTravel(DEFAULT_TRAVEL);
    setTab("trip");
    setDraftOpen(false);
    navTo({ ticket: false, tab: "trip", draft: false });
    window.scrollTo({ top: 0 });
  }

  // Hidden demo control: ?demo=1 turns it on, ?demo=0 turns it off.
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("demo");
    if (p === "1") setDemo(true);
    if (p === "0") setDemo(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync with class set before paint
    setDark(document.documentElement.classList.contains("dark"));
  }, [setDemo]);

  const profile = AIRPORT_PROFILES[ticket && isAirportCode(ticket.origin) ? ticket.origin : airport];
  const now = useNow(demo ? clockOffset : 0);
  const flight = useFlightStatus(ticket, profile.code, demo ? step : null);
  const st = flight.status;
  const askFlight = useMemo(
    () => (ticket ? flightContext(ticket, profile, st, computePlan(ticket, profile, st, prm, travel), prm) : null),
    [ticket, profile, st, prm, travel],
  );

  // "Updated 16:32" split into a tile label and value; the label is the locale string without the time.
  const stampTime = st
    ? formatClock(flight.stale && flight.lastSuccessAt ? flight.lastSuccessAt : st.updatedAt, profile.timeZone)
    : flight.checkedAt
      ? formatClock(flight.checkedAt, profile.timeZone)
      : null;
  const stampLabel = t(st || !flight.checkedAt ? "status.updated" : "status.checked", { time: "" }).replace(/[:\s]+$|^\s+/g, "");

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("ata.theme", next ? "dark" : "light");
    } catch {}
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-surface shadow-[0_0_0_1px_var(--line),0_20px_60px_rgb(0_0_0/0.18)] md:my-6 md:min-h-[calc(100dvh-3rem)] md:rounded-[28px] md:overflow-hidden">
      {/* Signage header */}
      <header className="sticky top-0 z-30 bg-[#0e1116] text-white">
        <div className="flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sign text-sign-ink">
            <Icon name="plane" size={24} />
          </span>
          <span className="flex-1 truncate text-[19px] font-extrabold tracking-tight">{t("app.name")}</span>
          <label className="sr-only" htmlFor="lang">
            {t("app.language")}
          </label>
          {/* Shows the short code; the native select (transparent, on top) lists full language names. */}
          <div className="relative flex min-h-10 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-[15px] font-extrabold">
            <Icon name="globe" size={18} className="opacity-80" />
            <span aria-hidden>{locale.toUpperCase()}</span>
            <select
              id="lang"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            >
              {LOCALES.map((l) => (
                <option key={l.code} value={l.code} className="text-black">
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`${t("app.theme")}: ${dark ? t("app.themeDark") : t("app.themeLight")}`}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10"
          >
            <Icon name={dark ? "moon" : "sun"} size={20} />
          </button>
        </div>

        {ticket ? (
          <div className="border-t border-white/10 px-4 pb-3 pt-2">
            <div className="flex items-start gap-2">
              {/* The back arrow is the header's only way out of the trip ("Change flight", with confirmation). */}
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                aria-label={t("trip.change")}
                title={t("trip.change")}
                className="-ml-1 mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/10"
              >
                <Icon name="back" size={22} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-bold uppercase tracking-widest text-white/60">
                  {ticket.origin}
                  {ticket.destination ? ` → ${ticket.destination}` : ""}
                </div>
                {/* Flight number and status share a row; the pill wraps below when space is tight, never overlaps. */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="text-[28px] font-extrabold leading-none tracking-tight tabular">{ticket.flightNumber}</span>
                  <StatusPill status={st?.status ?? "unknown"} extra={st?.status === "delayed" ? ` ${t("status.delayedBy", { min: st.delayMinutes })}` : undefined} />
                </div>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-[1.15fr_0.8fr_1.05fr] gap-2">
              <div className="rounded-lg bg-white/8 px-2.5 py-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/60">{t("status.departs")}</div>
                <div className="flex flex-wrap items-baseline gap-x-1 text-[20px] font-extrabold tabular">
                  {st?.status === "delayed" && st.estimatedDeparture ? (
                    <>
                      <s className="text-[14px] text-white/50">{ticket.scheduledDeparture}</s>
                      <span className="text-[#fbbf24]">{formatClock(st.estimatedDeparture, profile.timeZone)}</span>
                    </>
                  ) : (
                    ticket.scheduledDeparture
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-sign px-2.5 py-1.5 text-sign-ink">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">{t("status.gate")}</div>
                <div className="text-[20px] font-extrabold tabular">{st?.gate ?? <span className="text-[15px]">{t("status.gateTbd")}</span>}</div>
              </div>
              <div className="min-w-0 rounded-lg bg-white/8 px-2.5 py-1.5">
                {/* Label and time on separate lines, like the other tiles, so long words (AKTUALISIERT) fit at 360px. */}
                <div className="text-[11px] font-bold uppercase tracking-normal text-white/60 hyphens-auto">{stampLabel}</div>
                <div className="text-[17px] font-extrabold tabular text-white/90">{stampTime ?? "…"}</div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-white/75">
              {st?.source.url ? (
                <a href={st.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-semibold underline-offset-2 hover:underline">
                  <Icon name="clock" size={12} />
                  {t("status.source")}: {st.source.name}
                  <Icon name="link" size={11} />
                </a>
              ) : st ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-semibold">
                  <Icon name="clock" size={12} />
                  {t("status.source")}: {st.source.name}
                </span>
              ) : null}
              {flight.availability === "unavailable" ? (
                <span className="rounded-full bg-[#f59e0b] px-2 py-0.5 font-bold text-black">
                  {flight.lastSuccessAt
                    ? t("status.unavailableSince", { time: formatClock(flight.lastSuccessAt, profile.timeZone) })
                    : t("status.unavailable")}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1 px-4 pb-28 pt-4">
        {!ready ? (
          <p className="py-20 text-center text-muted">{t("common.loading")}</p>
        ) : tab === "trip" ? (
          ticket ? (
            <>
              {!st && flight.checkedAt && flight.availability !== null ? (
                <div className="mb-4 rounded-xl border-2 border-line bg-card p-3 text-[15px] leading-snug">
                  <p className="font-semibold">{flight.availability === "unavailable" ? t("status.unavailable") + ". " : ""}{t("status.noLive")}</p>
                  <div className="mt-2">
                    <SourceChip label={t("status.board")} url={profile.departuresUrl} kind="airport" />
                  </div>
                </div>
              ) : null}
              <Trip
                ticket={ticket}
                airport={profile}
                status={st}
                now={now}
                needsAssistance={prm}
                setNeedsAssistance={setPrm}
                travel={travel}
                setTravel={setTravel}
                onForget={() => setConfirmReset(true)}
              />
            </>
          ) : (
            <Home
              airport={airport}
              setAirport={setAirport}
              draftOpen={draftOpen}
              onOpenDraft={() => {
                if (!nav.current.draft) navTo({ draft: true });
                setDraftOpen(true);
              }}
              onCloseDraft={() => history.back()}
              onTicket={(tk) => {
                setStep(0);
                setTravel(DEFAULT_TRAVEL);
                setTicket(tk);
                setDraftOpen(false);
                // The filled-in form is replaced by the trip, so Back from the trip goes to the start screen.
                navTo({ ticket: true, draft: false, tab: "trip" }, nav.current.draft ? "replace" : "push");
              }}
            />
          )
        ) : tab === "ask" ? (
          <Ask
            airport={profile}
            flight={askFlight}
            onAskStaff={(q) => {
              setStaffText(q);
              goTab("staff");
            }}
            onShowOnMap={(f) => {
              goTab("map");
              setMapFocus(f);
            }}
          />
        ) : tab === "map" ? (
          <MapTab
            airport={profile}
            dark={dark}
            highlightAccess={prm}
            myGate={st?.gate ?? null}
            focus={mapFocus}
            onAskStaff={() => {
              setStaffText("");
              goTab("staff");
            }}
          />
        ) : (
          <Staff airport={profile} initialText={staffText} />
        )}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[440px] border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:bottom-6 md:rounded-b-[28px]"
      >
        <ul className="grid grid-cols-4">
          {([
            ["trip", "plane"],
            ["ask", "chat"],
            ["map", "map"],
            ["staff", "people"],
          ] as [Tab, IconName][]).map(([id, icon]) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => goTab(id)}
                aria-current={tab === id ? "page" : undefined}
                className={`flex min-h-16 w-full flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[13px] font-extrabold leading-tight ${tab === id ? "text-ink" : "text-muted"}`}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${tab === id ? "bg-sign text-sign-ink" : ""}`}>
                  <Icon name={icon} size={22} />
                </span>
                {t(`nav.${id}`)}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {confirmReset ? (
        <ConfirmDialog
          title={t("trip.confirmTitle")}
          body={t("trip.confirmBody")}
          confirmLabel={t("trip.confirmYes")}
          cancelLabel={t("trip.confirmNo")}
          onConfirm={resetTrip}
          onCancel={() => setConfirmReset(false)}
        />
      ) : null}

      {demo ? (
        <DemoPanel
          step={step}
          setStep={setStep}
          clockOffset={clockOffset}
          setClockOffset={setClockOffset}
        />
      ) : null}
    </div>
  );
}
