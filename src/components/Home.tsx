"use client";
import { useEffect, useRef, useState } from "react";
import type { Ticket } from "@/lib/types";
import { airportName, type AirportRef } from "@/lib/airports";
import { loadAirportList } from "@/lib/airport-search";
import { AirportPicker, tierOf } from "./AirportPicker";
import { useI18n } from "@/i18n";
import { TimeInput } from "./TimeInput";
import { Icon } from "./Icon";

type Draft = {
  flightNumber: string;
  date: string;
  origin: AirportRef;
  scheduledDeparture: string;
  destination: string;
  checkedBaggage: "yes" | "no" | "unknown";
};

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function Home({
  airport,
  setAirport,
  onTicket,
  draftOpen,
  onOpenDraft,
  onCloseDraft,
}: {
  airport: AirportRef;
  setAirport: (a: AirportRef) => void;
  onTicket: (t: Ticket) => void;
  /** Controlled by the app so the browser Back button can close the form. */
  draftOpen: boolean;
  onOpenDraft: () => void;
  onCloseDraft: () => void;
}) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  // The departure airport read from the ticket, shown with its guide tier.
  const [fromTicket, setFromTicket] = useState<AirportRef | null>(null);
  const [foundBy, setFoundBy] = useState<"llm" | "pattern" | "typed" | "sample" | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Closing via Back (in-app or browser) discards the form.
  useEffect(() => {
    if (!draftOpen && draft) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- follow the app's navigation state
      setDraft(null);
      setError(null);
    }
  }, [draftOpen, draft]);

  function showDraft(d: Draft) {
    setDraft(d);
    onOpenDraft();
  }

  function cancelReading() {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setError(null);
  }

  async function readTicket(file: Blob, name: string, sample = false) {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, name);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const res = await fetch("/api/ticket", { method: "POST", body: fd, signal: ctrl.signal });
      const data = await res.json();
      if (!res.ok || !data.ticket) throw new Error("read");
      const tk = data.ticket as Partial<Ticket>;
      const origin = tk.origin?.toUpperCase();
      // Select the departure airport from the ticket automatically.
      const found = origin ? ((await loadAirportList().catch(() => [])).find((a) => a.iata === origin) ?? null) : null;
      if (origin && !found) setError(t("home.notSupported"));
      if (found) {
        setAirport(found);
        setFromTicket(found);
      }
      const d: Draft = {
        flightNumber: tk.flightNumber ?? "",
        date: tk.date ?? todayLocal(),
        origin: found ?? airport,
        scheduledDeparture: tk.scheduledDeparture ?? "",
        destination: tk.destination ?? "",
        checkedBaggage: tk.checkedBaggage === true ? "yes" : tk.checkedBaggage === false ? "no" : "unknown",
      };
      setFoundBy(sample ? "sample" : data.method);
      // A complete sample goes straight to the plan; anything else is shown for checking.
      if (sample && d.flightNumber && d.scheduledDeparture) {
        submit(d, "sample");
      } else {
        showDraft(d);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // passenger cancelled
      setError(t("home.readFailed"));
      showDraft(emptyDraft());
      setFoundBy("typed");
    } finally {
      abortRef.current = null;
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function loadSample() {
    setBusy(true);
    try {
      const pdf = await (await fetch("/api/demo-ticket", { cache: "no-store" })).blob();
      await readTicket(pdf, "sample-boarding-pass.pdf", true);
    } catch {
      setBusy(false);
      setError(t("home.readFailed"));
    }
  }

  function emptyDraft(): Draft {
    return { flightNumber: "", date: todayLocal(), origin: airport, scheduledDeparture: "", destination: "", checkedBaggage: "unknown" };
  }

  function submit(d: Draft, method: Ticket["extractedBy"]) {
    if (!d.flightNumber || !d.date || !d.scheduledDeparture) return;
    setAirport(d.origin);
    onTicket({
      flightNumber: d.flightNumber.toUpperCase().replace(/\s+/g, ""),
      date: d.date,
      origin: d.origin.iata,
      destination: d.destination ? d.destination.toUpperCase().trim().slice(0, 3) : null,
      scheduledDeparture: d.scheduledDeparture,
      checkedBaggage: d.checkedBaggage === "yes" ? true : d.checkedBaggage === "no" ? false : null,
      extractedBy: method,
    });
  }

  const input = "field mt-1.5";
  const label = "kicker block !text-[13px] !text-ink";

  return (
    <div className="space-y-5 pt-2">
      <div>
        <h1 className="display text-[44px] font-extrabold leading-[0.98]">{t("home.title")}</h1>
        <p className="mt-3 text-[18px] leading-snug text-muted">{t("home.lead")}</p>
      </div>

      <AirportPicker
        value={airport}
        onChange={(a) => {
          setAirport(a);
          setFromTicket(null);
          if (draft) setDraft({ ...draft, origin: a });
        }}
      />
      {fromTicket ? (
        <p className="fade-in flex items-start gap-2 rounded-xl border-l-4 border-ink bg-card-2 p-3 text-[15px] font-semibold" role="status">
          <Icon name="ticket" size={20} className="mt-0.5 shrink-0" />
          {t("home.fromTicket", { airport: `${airportName(fromTicket, t)} (${fromTicket.iata})`, tier: t(`tier.${tierOf(fromTicket.iata)}`) })}
        </p>
      ) : null}

      {!draft ? (
        <div className="space-y-3">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            id="ticket-file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readTicket(f, f.name);
            }}
          />
          {/* The main action looks like a pass: a perforated stub on the right. */}
          <label
            htmlFor="ticket-file"
            className={`pass-btn grid min-h-[84px] cursor-pointer grid-cols-[1fr_58px] overflow-hidden rounded-2xl bg-ink text-card shadow-paper active:scale-[0.99] ${busy ? "pointer-events-none" : ""}`}
            aria-busy={busy}
          >
            <span className="flex items-center gap-3.5 px-4 py-3">
              <Icon name={busy ? "ticket" : "upload"} size={28} className={`shrink-0 ${busy ? "animate-pulse" : ""}`} />
              <span className="min-w-0">
                <span className="block text-[20px] font-extrabold leading-tight">{busy ? t("home.reading") : t("home.upload")}</span>
                <span className="block text-[15px] font-semibold opacity-80">{t("home.uploadHint")}</span>
              </span>
            </span>
            <span className="flex items-center justify-center border-l-2 border-dashed border-card/40" aria-hidden>
              <Icon name="chevron" size={24} />
            </span>
          </label>
          {busy ? (
            <div className="space-y-2">
              <span className="relative block h-2 overflow-hidden rounded-full bg-card-2" aria-hidden>
                <span className="reading-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-sign" />
              </span>
              <button type="button" onClick={cancelReading} className="btn-secondary w-full !min-h-11 !text-[16px]">
                {t("home.cancelReading")}
              </button>
            </div>
          ) : null}
          <p className="flex items-start gap-2 text-[14px] font-semibold text-muted">
            <Icon name="lock" size={18} className="mt-0.5 shrink-0" />
            {t("home.privacy")}
          </p>
          {error ? (
            <p className="flex items-start gap-2 rounded-xl border-2 border-bad bg-bad-soft p-3 text-[16px] font-semibold" role="alert">
              <Icon name="alert" size={20} className="mt-0.5 shrink-0 text-bad" />
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => {
              showDraft(emptyDraft());
              setFoundBy("typed");
            }}
            className="btn-secondary w-full"
          >
            <Icon name="keyboard" size={22} />
            {t("home.orType")}
          </button>
          <button
            type="button"
            onClick={loadSample}
            disabled={busy}
            className="paper flex min-h-14 w-full items-center justify-between gap-3 !rounded-xl px-4 py-2.5 text-left disabled:opacity-60"
          >
            <Icon name="plane" size={22} className="shrink-0 rotate-45 text-sign" />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-extrabold">{t("home.sample")}</span>
              <span className="block text-[14px] font-semibold text-muted">{t("home.sampleHint")}</span>
            </span>
            <Icon name="chevron" size={20} className="shrink-0" />
          </button>
        </div>
      ) : (
        /* Manual entry: a blank boarding pass to fill in. */
        <form
          className="paper rise-in overflow-hidden bg-gradient-to-b from-card to-card-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit(draft, foundBy === "llm" || foundBy === "pattern" ? foundBy : "typed");
          }}
        >
          <div className="space-y-4 p-4">
            {foundBy === "llm" || foundBy === "pattern" ? (
              <p className="flex items-start gap-2 rounded-lg border-l-4 border-sign bg-sign-soft p-3 text-[15px] font-semibold">
                <Icon name="ticket" size={20} className="mt-0.5 shrink-0" />
                <span>
                  {t("home.checkDetails")}. {t(`home.foundBy_${foundBy}`)}
                </span>
              </p>
            ) : null}
            {error ? (
              <p className="flex items-start gap-2 rounded-lg border-2 border-bad bg-bad-soft p-3 text-[15px] font-semibold" role="alert">
                <Icon name="alert" size={20} className="mt-0.5 shrink-0 text-bad" />
                {error}
              </p>
            ) : null}
            <label className={label}>
              {t("home.flightNumber")}
              <input
                className={`${input} display-num !text-[26px] uppercase`}
                value={draft.flightNumber}
                onChange={(e) => setDraft({ ...draft, flightNumber: e.target.value })}
                required
                autoCapitalize="characters"
                autoComplete="off"
                inputMode="text"
                placeholder="OS712"
              />
              <span className="mt-1 block text-[13px] font-normal tracking-normal normal-case text-muted">{t("home.flightNumberHint")}</span>
            </label>
            <div className="grid gap-3">
              <label className={label}>
                {t("home.date")}
                <input type="date" className={`${input} tabular`} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} required />
              </label>
              <label className={label}>
                {t("home.departureTime")}
                <TimeInput
                  className={input}
                  value={draft.scheduledDeparture}
                  onChange={(v) => setDraft({ ...draft, scheduledDeparture: v })}
                  invalidLabel={t("common.timeInvalid")}
                  required
                  data-departure-time
                />
              </label>
            </div>
            <label className={label}>
              {t("home.destination")}
              <input
                className={`${input} display-num !text-[26px] uppercase`}
                value={draft.destination}
                maxLength={3}
                onChange={(e) => setDraft({ ...draft, destination: e.target.value.replace(/[^a-z]/gi, "") })}
                placeholder="LTN"
                autoCapitalize="characters"
                autoComplete="off"
              />
              <span className="mt-1 block text-[13px] font-normal tracking-normal normal-case text-muted">{t("home.destinationHint")}</span>
            </label>
          </div>
          <div className="perf" aria-hidden />
          <div className="space-y-4 p-4">
            <fieldset>
              <legend className={label}>{t("home.bags")}</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["yes", "no", "unknown"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={draft.checkedBaggage === v}
                    onClick={() => setDraft({ ...draft, checkedBaggage: v })}
                    className={`min-h-13 min-w-0 break-words rounded-xl border-2 px-2 text-[15px] font-bold leading-tight hyphens-auto ${
                      draft.checkedBaggage === v ? "border-ink bg-ink text-card" : "border-edge bg-card"
                    }`}
                  >
                    {t(`home.bags${v[0].toUpperCase()}${v.slice(1)}`)}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="btn-primary w-full !min-h-16 !text-[20px]">
              {t("home.continue")}
              <Icon name="chevron" size={22} />
            </button>
            <button type="button" onClick={onCloseDraft} className="w-full min-h-12 text-[16px] font-bold text-muted">
              {t("common.back")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
