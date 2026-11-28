"use client";
import { useEffect, useRef, useState } from "react";
import type { AirportCode, Ticket } from "@/lib/types";
import { isAirportCode } from "@/lib/airports";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";

type Draft = {
  flightNumber: string;
  date: string;
  origin: AirportCode;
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
  airport: AirportCode;
  setAirport: (a: AirportCode) => void;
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
      if (origin && !isAirportCode(origin)) {
        setError(t("home.notSupported"));
      }
      const d: Draft = {
        flightNumber: tk.flightNumber ?? "",
        date: tk.date ?? todayLocal(),
        origin: isAirportCode(origin) ? origin : airport,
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
      origin: d.origin,
      destination: d.destination ? d.destination.toUpperCase().trim().slice(0, 3) : null,
      scheduledDeparture: d.scheduledDeparture,
      checkedBaggage: d.checkedBaggage === "yes" ? true : d.checkedBaggage === "no" ? false : null,
      extractedBy: method,
    });
  }

  const input =
    "mt-1 block w-full min-h-13 rounded-xl border-2 border-line bg-card px-4 text-[19px] font-semibold focus:border-link outline-none";
  const label = "block text-[15px] font-bold";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-tight">{t("home.title")}</h1>
        <p className="mt-2 text-[18px] leading-snug text-muted">{t("home.lead")}</p>
      </div>

      <fieldset>
        <legend className={label}>{t("airport.choose")}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["VIE", "KSC"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setAirport(code);
                if (draft) setDraft({ ...draft, origin: code });
              }}
              aria-pressed={airport === code}
              className={`min-h-16 rounded-xl border-2 px-3 text-left ${
                airport === code ? "border-ink bg-ink text-surface" : "border-line bg-card"
              }`}
            >
              <span className="block text-[13px] font-extrabold tracking-widest opacity-75">{code}</span>
              <span className="block text-[19px] font-extrabold">{t(`airport.${code}`)}</span>
            </button>
          ))}
        </div>
      </fieldset>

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
          <label
            htmlFor="ticket-file"
            className={`flex min-h-20 cursor-pointer items-center gap-4 rounded-2xl bg-sign px-5 py-4 text-sign-ink shadow-sm active:scale-[0.99] ${busy ? "pointer-events-none opacity-70" : ""}`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-sign-ink text-sign">
              <Icon name="upload" size={28} />
            </span>
            <span>
              <span className="block text-[21px] font-extrabold leading-tight">{busy ? t("home.reading") : t("home.upload")}</span>
              <span className="block text-[15px] font-semibold opacity-80">{t("home.uploadHint")}</span>
            </span>
          </label>
          {busy ? (
            <button type="button" onClick={cancelReading} className="min-h-11 w-full rounded-xl border-2 border-line text-[16px] font-bold">
              {t("home.cancelReading")}
            </button>
          ) : null}
          <p className="flex items-start gap-2 text-[14px] font-semibold text-muted">
            <Icon name="lock" size={18} className="mt-0.5 shrink-0" />
            {t("home.privacy")}
          </p>
          {error ? <p className="rounded-xl bg-bad-soft p-3 text-[16px] font-semibold text-bad" role="alert">{error}</p> : null}
          <button
            type="button"
            onClick={() => {
              showDraft(emptyDraft());
              setFoundBy("typed");
            }}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-ink px-4 text-[18px] font-bold"
          >
            <Icon name="keyboard" size={22} />
            {t("home.orType")}
          </button>
          <button
            type="button"
            onClick={loadSample}
            disabled={busy}
            className="flex min-h-14 w-full items-center justify-between gap-2 rounded-xl px-4 text-left text-[16px] font-bold text-link"
          >
            <span>
              {t("home.sample")}
              <span className="block text-[14px] font-semibold text-muted">{t("home.sampleHint")}</span>
            </span>
            <Icon name="chevron" size={20} />
          </button>
        </div>
      ) : (
        <form
          className="space-y-4 rounded-2xl border border-line bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit(draft, foundBy === "llm" || foundBy === "pattern" ? foundBy : "typed");
          }}
        >
          {foundBy === "llm" || foundBy === "pattern" ? (
            <p className="rounded-lg bg-sign-soft p-3 text-[15px] font-semibold">
              {t("home.checkDetails")}. {t(`home.foundBy_${foundBy}`)}
            </p>
          ) : null}
          {error ? <p className="rounded-lg bg-bad-soft p-3 text-[15px] font-semibold text-bad" role="alert">{error}</p> : null}
          <label className={label}>
            {t("home.flightNumber")}
            <input
              className={`${input} uppercase tabular`}
              value={draft.flightNumber}
              onChange={(e) => setDraft({ ...draft, flightNumber: e.target.value })}
              required
              autoCapitalize="characters"
              autoComplete="off"
              inputMode="text"
              placeholder="OS712"
            />
            <span className="mt-1 block text-[13px] font-normal text-muted">{t("home.flightNumberHint")}</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={label}>
              {t("home.date")}
              <input type="date" className={`${input} tabular`} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} required />
            </label>
            <label className={label}>
              {t("home.departureTime")}
              <input
                type="time"
                className={`${input} tabular`}
                value={draft.scheduledDeparture}
                onChange={(e) => setDraft({ ...draft, scheduledDeparture: e.target.value })}
                required
              />
            </label>
          </div>
          <label className={label}>
            {t("home.destination")}
            <input
              className={`${input} uppercase`}
              value={draft.destination}
              maxLength={3}
              onChange={(e) => setDraft({ ...draft, destination: e.target.value.replace(/[^a-z]/gi, "") })}
              placeholder="LTN"
              autoCapitalize="characters"
              autoComplete="off"
            />
            <span className="mt-1 block text-[13px] font-normal text-muted">{t("home.destinationHint")}</span>
          </label>
          <fieldset>
            <legend className={label}>{t("home.bags")}</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["yes", "no", "unknown"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={draft.checkedBaggage === v}
                  onClick={() => setDraft({ ...draft, checkedBaggage: v })}
                  className={`min-h-13 rounded-xl border-2 px-2 text-[15px] font-bold leading-tight ${
                    draft.checkedBaggage === v ? "border-ink bg-ink text-surface" : "border-line"
                  }`}
                >
                  {t(`home.bags${v[0].toUpperCase()}${v.slice(1)}`)}
                </button>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-sign text-[20px] font-extrabold text-sign-ink">
            {t("home.continue")}
            <Icon name="chevron" size={22} />
          </button>
          <button type="button" onClick={onCloseDraft} className="w-full min-h-12 text-[16px] font-bold text-muted">
            {t("common.back")}
          </button>
        </form>
      )}
    </div>
  );
}
