"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { computePlan, flightContext } from "@/lib/plan";
import type { Locale, Ticket } from "@/lib/types";
import { FULL_REFS, isFullAirport, profileFor, type AirportRef } from "@/lib/airports";
import { useFlightStatus, useNow, useStored } from "@/lib/hooks";
import { DEFAULT_TRAVEL, type TravelState } from "@/lib/travel";
import { formatClock } from "@/lib/time";
import { I18nProvider, LOCALES, isOfferedLocale, useI18n } from "@/i18n";
import { Home } from "./Home";
import { Trip } from "./Trip";
import { DemoPanel } from "./DemoPanel";
import { BoardingPass, PassStub } from "./BoardingPass";
import { BoardCheck } from "./BoardCheck";
import { applyBoard, type BoardEntry } from "@/lib/board";
import { TierBadge } from "./AirportPicker";
import { SourceChip } from "./SourceChip";
import { Icon, type IconName } from "./Icon";
import { Ask } from "./Ask";
import { Staff } from "./Staff";
import { ConfirmDialog } from "./ConfirmDialog";
import { MapTab, type MapFocus } from "./MapTab";

export type Tab = "trip" | "ask" | "map" | "staff";

export default function App() {
  const [storedLocale, setLocale, ready] = useStored<Locale>("ata.locale", "en");
  // A language saved while it was offered falls back to English once it is switched off.
  const locale: Locale = isOfferedLocale(storedLocale) ? storedLocale : "en";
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
  // Saved as a full airport entry; older versions saved just "VIE" or "KSC".
  const [savedAirport, setAirport] = useStored<AirportRef | string>("ata.airport", FULL_REFS.VIE);
  const airport: AirportRef =
    typeof savedAirport === "string" ? (isFullAirport(savedAirport) ? FULL_REFS[savedAirport] : FULL_REFS.VIE) : savedAirport;
  const [ticket, setTicket] = useStored<Ticket | null>("ata.ticket", null);
  const [prm, setPrm] = useStored<boolean>("ata.prm", false);
  // Travel mode and minutes persist for the browser session only.
  const [travel, setTravel] = useStored<TravelState>("ata.travelMode", DEFAULT_TRAVEL, "session");
  const [demo, setDemo] = useStored<boolean>("ata.demo", false);
  const [step, setStep] = useStored<number>("ata.step", 0);
  const [clockOffset, setClockOffset] = useStored<number>("ata.clock", 0);
  // What the passenger read on the terminal screen (typed or from their photo); cleared with the trip.
  const [board, setBoard] = useStored<BoardEntry | null>("ata.board", null);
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
    setBoard(null);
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

  const profile = useMemo(() => {
    const ref = ticket && ticket.origin !== airport.iata && isFullAirport(ticket.origin) ? FULL_REFS[ticket.origin] : airport;
    return profileFor(ref);
  }, [ticket, airport]);
  const now = useNow(demo ? clockOffset : 0);
  const flight = useFlightStatus(ticket, profile.code, demo ? step : null);
  const st = useMemo(
    () => applyBoard(flight.status, board, ticket, profile.timeZone, { photo: t("board.fromPhoto"), typed: t("board.typed") }),
    [flight.status, board, ticket, profile.timeZone, t],
  );
  const plan = useMemo(() => (ticket ? computePlan(ticket, profile, st, prm, travel) : null), [ticket, profile, st, prm, travel]);
  const askFlight = useMemo(() => (ticket && plan ? flightContext(ticket, profile, st, plan, prm) : null), [ticket, profile, st, plan, prm]);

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

  // Header and tab-strip heights as CSS variables, so the map can fill exactly the space between them.
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const set = () => {
      const r = rootRef.current;
      if (!r || !headerRef.current || !navRef.current) return;
      r.style.setProperty("--hdr", `${Math.round(headerRef.current.getBoundingClientRect().bottom)}px`);
      r.style.setProperty("--nav", `${Math.round(window.innerHeight - navRef.current.getBoundingClientRect().top)}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    if (headerRef.current) ro.observe(headerRef.current);
    if (navRef.current) ro.observe(navRef.current);
    window.addEventListener("resize", set);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", set);
    };
  }, [ready]);

  const passProps = {
    ticket: ticket!,
    status: st,
    flight,
    airport: profile,
    boardingAt: plan?.steps.find((x) => x.id === "boarding")?.at ?? null,
    stampLabel,
    stampTime,
  };

  return (
    <div ref={rootRef} className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-surface shadow-[0_0_0_1px_var(--line),0_20px_60px_rgb(0_0_0/0.18)] md:my-6 md:min-h-[calc(100dvh-3rem)] md:rounded-[28px] md:overflow-hidden">
      {/* App bar on the desk; on tabs other than the trip it also carries the folded pass stub. */}
      <header ref={headerRef} className="sticky top-0 z-30 bg-surface/85 backdrop-blur-md">
        <div className="flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2.5">
          {ticket ? (
            /* The back arrow leaves the trip ("Change flight", with confirmation). */
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              aria-label={t("trip.change")}
              title={t("trip.change")}
              className="-ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink/80 bg-card"
            >
              <Icon name="back" size={22} />
            </button>
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-card" aria-hidden>
              <Icon name="plane" size={20} className="rotate-45" />
            </span>
          )}
          <span className="display flex-1 truncate text-[20px] font-extrabold">{t("app.name")}</span>
          <label className="sr-only" htmlFor="lang">
            {t("app.language")}
          </label>
          {/* Shows the short code; the native select (transparent, on top) lists full language names. */}
          <div className="relative flex min-h-10 items-center gap-1.5 rounded-full border-2 border-line bg-card/70 px-3 text-[15px] font-extrabold">
            <Icon name="globe" size={18} />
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
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line bg-card/70"
          >
            <Icon name={dark ? "moon" : "sun"} size={20} />
          </button>
        </div>
        {ticket && ready && tab !== "trip" ? <PassStub ticket={ticket} status={st} airport={profile} onOpen={() => goTab("trip")} /> : null}
      </header>

      <main className={`flex-1 px-4 pt-2 ${tab === "map" && ready ? "pb-0" : "pb-28"}`}>
        {!ready ? (
          <Splash label={t("common.loading")} name={t("app.name")} />
        ) : tab === "trip" ? (
          ticket ? (
            <div className="space-y-4">
              <BoardingPass {...passProps} />
              <BoardCheck flightNumber={ticket.flightNumber} status={st} timeZone={profile.timeZone} entry={board} setEntry={setBoard} />
              {/* Which guide applies here, and what that means. */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1" data-trip-tier={profile.tier}>
                <TierBadge tier={profile.tier} />
                <span className="text-[14px] leading-snug text-muted">{t(`tier.${profile.tier}Hint`)}</span>
              </div>
              {!st && flight.checkedAt && flight.availability !== null ? (
                <div className="paper p-4 text-[15px] leading-snug">
                  <p className="flex items-start gap-2 font-bold">
                    <Icon name="info" size={20} className="mt-0.5 shrink-0" />
                    <span>{flight.availability === "unavailable" ? t("status.unavailable") + ". " : ""}{t("status.noLive")}</span>
                  </p>
                  {profile.departuresUrl ? (
                    <div className="mt-3">
                      <SourceChip label={t("status.board")} url={profile.departuresUrl} kind="airport" />
                    </div>
                  ) : null}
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
            </div>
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
                setBoard(null);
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
            demo={demo}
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

      {/* Printed tab strip: the active tab is marked with the accent bar and filled icon tile. */}
      <nav
        ref={navRef}
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[440px] border-t border-line bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgb(0_0_0/0.45)] md:bottom-6 md:rounded-b-[28px]"
      >
        <ul className="grid grid-cols-4">
          {([
            ["trip", "ticket"],
            ["ask", "chat"],
            ["map", "map"],
            ["staff", "people"],
          ] as [Tab, IconName][]).map(([id, icon]) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => goTab(id)}
                aria-current={tab === id ? "page" : undefined}
                className={`flex min-h-16 w-full flex-col items-center justify-center gap-0.5 border-t-[3px] px-0.5 pt-1 pb-1.5 text-center text-[13px] font-extrabold leading-tight hyphens-auto ${tab === id ? "border-sign text-ink" : "border-transparent text-muted"}`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-lg transition-colors ${tab === id ? "bg-ink text-card" : ""}`}>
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

/** First paint while saved state loads: the brand mark on its flight path. */
function Splash({ label, name }: { label: string; name: string }) {
  return (
    <div className="fade-in flex flex-col items-center justify-center gap-4 py-24" role="status" aria-label={label}>
      <span className="flex h-20 w-20 items-center justify-center rounded-[22px] bg-ink text-card shadow-paper">
        <Icon name="plane" size={44} className="rotate-45" />
      </span>
      <span className="display text-[26px] font-extrabold">{name}</span>
      <span className="relative h-3 w-40" aria-hidden>
        <span className="flightpath" />
      </span>
    </div>
  );
}
