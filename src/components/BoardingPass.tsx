"use client";
import type { AirportProfile } from "@/lib/airports";
import type { FlightStatus, Ticket } from "@/lib/types";
import type { FlightState } from "@/lib/hooks";
import { airportInfo } from "@/lib/geo";
import { airportName } from "@/lib/airports";
import { formatClock } from "@/lib/time";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { Flap } from "./Flap";
import { StatusStamp, type StampKind } from "./StatusPill";

/** Which stamps the pass carries: the flight status, plus "gate changed" when the gate moved. */
export function stampsFor(st: FlightStatus | null): StampKind[] {
  if (!st) return ["unknown"];
  const out: StampKind[] = [st.status];
  if (st.status !== "cancelled" && st.previousGate && st.gate && st.previousGate !== st.gate) out.push("gate");
  return out;
}

function cityOf(code: string | null, t: (k: string) => string) {
  if (!code) return null;
  if (code === "VIE" || code === "KSC") return t(`airport.${code}`);
  return airportInfo(code)?.city ?? null;
}

interface PassProps {
  ticket: Ticket;
  status: FlightStatus | null;
  flight: Pick<FlightState, "availability" | "lastSuccessAt" | "checkedAt">;
  airport: AirportProfile;
  boardingAt: Date | null;
  stampLabel: string;
  stampTime: string | null;
}

/**
 * The hero object: the passenger's boarding pass. Route printed large with a dashed flight path,
 * status stamped on, a perforated stub with time, gate and boarding, and the printed source tag.
 */
export function BoardingPass({ ticket, status: st, flight, airport, boardingAt, stampLabel, stampTime }: PassProps) {
  const { t, locale } = useI18n();
  const tz = airport.timeZone;
  const delayed = st?.status === "delayed" && !!st.estimatedDeparture;
  const cancelled = st?.status === "cancelled";
  const departs = delayed ? formatClock(st!.estimatedDeparture!, tz) : ticket.scheduledDeparture;
  const gateMoved = !!st?.previousGate && !!st.gate && st.previousGate !== st.gate;
  const date = new Date(`${ticket.date}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const from = ticket.origin === airport.code ? airportName(airport, t) : cityOf(ticket.origin, t);
  const to = cityOf(ticket.destination, t);
  const stamps = stampsFor(st);

  return (
    <article
      className="paper relative overflow-hidden bg-gradient-to-b from-card to-card-2"
      aria-label={`${ticket.flightNumber}, ${from ?? ticket.origin}${ticket.destination ? ` → ${to ?? ticket.destination}` : ""}`}
      data-pass
    >
      <div className="flex items-baseline justify-between gap-3 px-4 pt-3.5">
        <span className="kicker min-w-0 truncate">
          {ticket.airline ? `${ticket.airline} · ` : ""}
          <span className="tabular">{date}</span>
        </span>
        <span className="display-num text-[24px] font-extrabold leading-none text-ink" data-flight-number>
          {ticket.flightNumber}
        </span>
      </div>

      <div className="grid grid-cols-[auto_1fr_auto] items-end gap-2.5 px-4 pt-1.5 pb-3">
        <div className="min-w-0">
          <div className="display-num text-[56px] font-extrabold leading-[0.9]">{ticket.origin}</div>
          {from ? <div className="mt-1 max-w-[7.5rem] truncate text-[14px] font-bold text-muted">{from}</div> : null}
        </div>
        <div className="relative mb-7 h-8" aria-hidden>
          <span className="flightpath" />
          <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 rounded-full bg-card p-0.5 text-ink ${cancelled ? "left-[8%]" : "left-[14%]"}`}>
            <Icon name="plane" size={20} />
          </span>
        </div>
        <div className="min-w-0 text-right">
          <div className="display-num text-[56px] font-extrabold leading-[0.9]">{ticket.destination ?? "···"}</div>
          {to ? <div className="ml-auto mt-1 max-w-[7.5rem] truncate text-[14px] font-bold text-muted">{to}</div> : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-2 px-4 pb-3.5" role="status" aria-live="polite">
        {!st && !flight.checkedAt ? <span className="skel inline-block h-8 w-32" aria-label={t("common.loading")} /> : stamps.map((k) => (
          <StatusStamp
            key={k}
            kind={k}
            extra={k === "delayed" && st ? ` ${t("status.delayedBy", { min: st.delayMinutes })}` : k === "gate" && st?.gate ? ` → ${st.gate}` : undefined}
          />
        ))}
      </div>

      <div className="perf" aria-hidden />

      <dl className="grid grid-cols-[1.2fr_0.85fr_1fr] gap-x-3 px-4 pt-3 pb-1">
        <div className="min-w-0">
          <dt className="kicker hyphens-auto break-words">{t("status.departs")}</dt>
          <dd className="mt-0.5">
            {delayed ? (
              <s className="block text-[15px] font-bold leading-tight text-muted tabular decoration-2" aria-label={`${t("status.departs")} ${ticket.scheduledDeparture}`}>
                {ticket.scheduledDeparture}
              </s>
            ) : null}
            <Flap
              value={departs}
              className={`display-num block text-[34px] font-extrabold leading-none ${delayed ? "text-sign" : ""} ${cancelled ? "text-muted [&_.flap-cell]:line-through [&_.flap-cell]:decoration-[3px]" : ""}`}
            />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="kicker hyphens-auto break-words">{t("status.gate")}</dt>
          <dd className="mt-0.5">
            {gateMoved ? (
              <s className="block text-[15px] font-bold leading-tight text-muted tabular decoration-2">{st!.previousGate}</s>
            ) : null}
            {st?.gate ? (
              <Flap value={st.gate} className={`display-num block text-[40px] font-extrabold leading-[0.85] ${gateMoved ? "text-link" : ""}`} />
            ) : (
              <a href="#board-h" className="block pt-1.5 text-[15px] font-bold leading-tight text-muted underline decoration-dotted underline-offset-2 hyphens-auto" data-gate-tbd>
                {t("status.gateTbd")}
              </a>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="kicker hyphens-auto break-words">{t("status.boarding")}</dt>
          <dd className="mt-0.5">
            {delayed ? <span className="block text-[15px] leading-tight">&nbsp;</span> : null}
            {boardingAt && !cancelled ? (
              <Flap value={formatClock(boardingAt, tz)} className="display-num block text-[34px] font-extrabold leading-none" />
            ) : (
              <span className="display-num block text-[34px] font-extrabold leading-none text-muted" aria-label="—">–</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-2 px-3.5 pt-2.5 pb-3.5">
        <SourceLine status={st} stampLabel={stampLabel} stampTime={stampTime} />
        {flight.availability === "unavailable" ? (
          <span className="tag !border-l-warn bg-warn-soft text-ink" role="status">
            <Icon name="alert" size={14} />
            {flight.lastSuccessAt ? t("status.unavailableSince", { time: formatClock(flight.lastSuccessAt, tz) }) : t("status.unavailable")}
          </span>
        ) : null}
      </div>
    </article>
  );
}

function SourceLine({ status: st, stampLabel, stampTime }: { status: FlightStatus | null; stampLabel: string; stampTime: string | null }) {
  const { t } = useI18n();
  const body = (
    <>
      <Icon name="clock" size={14} className="shrink-0" />
      {st ? (
        <span className="min-w-0 break-words">{st.source.kind === "board" ? st.source.name : `${t("status.source")}: ${st.source.name}`}</span>
      ) : null}
      <b className="whitespace-nowrap" data-updated>
        {stampLabel.charAt(0).toLocaleUpperCase() + stampLabel.slice(1)} {stampTime ?? "…"}
      </b>
      {st?.source.url ? <Icon name="external" size={12} className="shrink-0 opacity-70" /> : null}
    </>
  );
  return st?.source.url ? (
    <a href={st.source.url} target="_blank" rel="noopener noreferrer" className="tag">
      {body}
    </a>
  ) : (
    <span className="tag">{body}</span>
  );
}

/** The pass folded down to its stub, pinned under the app bar on the other tabs. */
export function PassStub({ ticket, status: st, airport, onOpen }: { ticket: Ticket; status: FlightStatus | null; airport: AirportProfile; onOpen: () => void }) {
  const { t } = useI18n();
  const delayed = st?.status === "delayed" && !!st.estimatedDeparture;
  const departs = delayed ? formatClock(st!.estimatedDeparture!, airport.timeZone) : ticket.scheduledDeparture;
  const stamps = stampsFor(st);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="paper mx-4 mb-2 flex w-[calc(100%-2rem)] flex-wrap items-center gap-x-3 gap-y-1 !rounded-xl px-3 py-2 text-left"
      data-pass-stub
    >
      <span className="display-num text-[20px] font-extrabold leading-none">{ticket.flightNumber}</span>
      <span className="text-[13px] font-bold text-muted">
        {ticket.origin}
        {ticket.destination ? ` → ${ticket.destination}` : ""}
      </span>
      <span className="ml-auto flex items-baseline gap-3">
        <span className="flex items-baseline gap-1">
          <span className="kicker !tracking-normal">{t("status.departs")}</span>
          <Flap value={departs} className={`display-num text-[20px] font-extrabold leading-none ${delayed ? "text-sign" : ""} ${st?.status === "cancelled" ? "text-muted line-through" : ""}`} />
        </span>
        <span className="flex items-baseline gap-1">
          <span className="kicker !tracking-normal">{t("status.gate")}</span>
          <Flap value={st?.gate ?? "–"} className="display-num text-[20px] font-extrabold leading-none" />
        </span>
      </span>
      <span className="flex basis-full flex-wrap gap-2 [&_.stamp]:!rotate-0 [&_.stamp]:py-0.5 [&_.stamp]:text-[12px] [&_.stamp]:border-2">
        {stamps.map((k) => (
          <StatusStamp key={k} kind={k} animate={false} extra={k === "delayed" && st ? ` ${t("status.delayedBy", { min: st.delayMinutes })}` : undefined} />
        ))}
      </span>
    </button>
  );
}
