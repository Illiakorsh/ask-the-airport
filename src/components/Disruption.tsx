"use client";
import { useState } from "react";
import { airportName, type AirportProfile } from "@/lib/airports";
import type { Fact, FlightStatus } from "@/lib/types";
import { ARTICLES, LAW_SOURCES, computeRights } from "@/lib/rights";
import { formatClock } from "@/lib/time";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { SourceChip } from "./SourceChip";

function ArticleChip({ id }: { id: string }) {
  const a = ARTICLES[id];
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  if (!a) return null;
  const src = LAW_SOURCES.find((s) => s.id === a.source);
  return (
    <span className="inline-block">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="tag hover:!border-l-sign hover:text-ink"
      >
        <Icon name="law" size={14} />
        {src?.title.replace("Regulation (EC) No ", "Reg. ")} · <b>{a.article}</b>
        <Icon name="chevron" size={12} className={`transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open ? (
        <span className="rise-in mt-2 block rounded-lg border border-line bg-card-2 p-3 text-[14px] leading-relaxed whitespace-pre-line">
          <span className="mb-1 block font-bold">
            {src?.title}, {a.article}
            {a.title ? ` – ${a.title}` : ""}
          </span>
          {a.text.length > 1400 ? `${a.text.slice(0, 1400)}…` : a.text}
          <span className="mt-2 flex flex-wrap gap-2">
            <SourceChip label={`EUR-Lex · ${t("disruption.readArticle")}`} date={src?.retrieved_at} url={a.url} kind="law" />
          </span>
        </span>
      ) : null}
    </span>
  );
}

export function Disruption({
  status,
  airport,
  distanceKm,
  needsAssistance,
  facts,
  children,
}: {
  status: FlightStatus;
  airport: AirportProfile;
  distanceKm: number | null;
  needsAssistance: boolean;
  facts: { info: Fact[]; assistance: Fact[] };
  children?: React.ReactNode; // the updated timeline, for delays
}) {
  const { t } = useI18n();
  const [showPlan, setShowPlan] = useState(false);
  const cancelled = status.status === "cancelled";
  const rights = computeRights(status, distanceKm, needsAssistance);
  const airportLabel = airportName(airport, t);
  const steps = cancelled ? ["s1", "s2", "s3", "s4", "s5"].map((k) => t(`disruption.cancel.${k}`)) : ["s1", "s2", "s3", "s4"].map((k) => t(`disruption.delay.${k}`));
  if (needsAssistance) steps.unshift(t("disruption.prm.s0"));

  return (
    <section className="space-y-4">
      <div className={`relative overflow-hidden rounded-2xl border-2 p-4 pl-5 shadow-paper ${cancelled ? "border-bad bg-bad-soft" : "border-warn bg-warn-soft"}`}>
        <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${cancelled ? "bg-bad" : "bg-warn"}`} />
        <h2 className="display flex items-start gap-2 text-[27px] font-extrabold leading-[1.05]">
          <Icon name={cancelled ? "cross" : "clock"} size={28} className={`mt-0.5 shrink-0 ${cancelled ? "text-bad" : "text-warn"}`} />
          {cancelled ? t("disruption.cancelledTitle") : t("disruption.delayedTitle")}
        </h2>
        {!cancelled && status.estimatedDeparture ? (
          <p className="mt-2 text-[18px] font-bold tabular">
            {t("status.newTime")}: {formatClock(status.estimatedDeparture, airport.timeZone)} ({t("status.delayedBy", { min: status.delayMinutes })})
          </p>
        ) : null}
        {status.note ? <p className="mt-1 text-[16px]">{status.note}</p> : null}
        <p className="mt-2 text-[16px] text-muted">{t("disruption.stayCalm")}</p>
      </div>

      <div className="paper p-4">
        <h3 className="display text-[24px] font-extrabold leading-tight">{t("disruption.title")}</h3>
        <ol className="relative mt-3 space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="relative flex gap-3">
              {i < steps.length - 1 ? <span aria-hidden className="absolute left-[19px] top-10 -bottom-3 border-l-2 border-dashed border-muted/60" /> : null}
              <span
                className={`display-num relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[19px] font-extrabold ${
                  i === 0 ? "bg-sign text-sign-ink" : "border-2 border-ink bg-card"
                }`}
              >
                {i + 1}
              </span>
              <span className={`pt-1.5 leading-snug ${i === 0 ? "text-[18px] font-bold" : "text-[17px]"}`}>{s}</span>
            </li>
          ))}
        </ol>
      </div>

      {needsAssistance ? (
        <div className="rounded-2xl border-2 border-link bg-link-soft p-4 shadow-paper">
          <h3 className="display flex items-center gap-2 text-[22px] font-extrabold leading-tight">
            <Icon name="wheelchair" size={24} />
            {t("disruption.prm.contact")}
          </h3>
          {facts.assistance.length ? (
            <ul className="mt-2 space-y-2">
              {facts.assistance.map((f) => (
                <li key={f.id} className="rounded-lg bg-card p-3 text-[15px] leading-snug">
                  {f.text}
                  <div className="mt-2">
                    <SourceChip label={f.source_name} date={f.retrieved_at} url={f.source_url} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[16px] font-semibold">{t("disruption.prm.noContact", { airport: airportLabel })}</p>
          )}
        </div>
      ) : null}

      <div className="paper p-4">
        <h3 className="display flex items-center gap-2 text-[22px] font-extrabold leading-tight">
          <Icon name="info" size={22} className="shrink-0" />
          {t("disruption.whereToGo")}
        </h3>
        {facts.info.length ? (
          <ul className="mt-2 space-y-2">
            {facts.info.map((f) => (
              <li key={f.id} className="rounded-lg bg-card-2 p-3 text-[15px] leading-snug">
                {f.text}
                <div className="mt-2">
                  <SourceChip label={f.source_name} date={f.retrieved_at} url={f.source_url} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[16px]">{t("disruption.unknownPlace", { airport: airportLabel })}</p>
        )}
      </div>

      <div className="paper p-4">
        <h3 className="display flex items-center gap-2 text-[22px] font-extrabold leading-tight">
          <Icon name="law" size={22} className="shrink-0" />
          {t("disruption.rightsTitle")}
        </h3>
        <p className="mt-1 text-[15px] text-muted">{t("disruption.rightsNote")}</p>
        <p className="mt-2 text-[15px]">
          {t("rights.scope")} <ArticleChip id="ec261-art3" />
        </p>
        <p className="mt-1 text-[15px] text-muted">
          {rights.distanceKm !== null ? t("rights.distance", { km: rights.distanceKm }) : t("rights.distanceUnknown")}
        </p>
        {rights.careFromHours !== null ? (
          <p className="mt-3 rounded-lg border-l-4 border-warn bg-warn-soft p-3 text-[16px]">
            {t("rights.notYet", { h: rights.careFromHours })} <ArticleChip id="ec261-art6" />
          </p>
        ) : null}
        <ul className="mt-3 space-y-3">
          {rights.entitlements.map((e) => (
            <li key={e.key} className="relative rounded-xl border-2 border-dashed border-edge bg-card-2 p-3.5">
              <p className="kicker">{t("disruption.mayBe")}</p>
              <p className="display mt-0.5 text-[21px] font-extrabold leading-tight">{t(`rights.${e.key}.title`)}</p>
              <p className="mt-1 text-[15px] leading-snug">
                <span className="font-bold">{t("disruption.conditions")}: </span>
                {t(`rights.${e.key}.cond`)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {e.articles.map((id) => (
                  <ArticleChip key={id} id={id} />
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-muted">{t("disruption.notLegal")}</p>
      </div>

      {children ? (
        <div>
          <button
            type="button"
            onClick={() => setShowPlan(!showPlan)}
            className="btn-secondary w-full"
          >
            <Icon name="clock" size={20} />
            {showPlan ? t("disruption.hidePlan") : t("disruption.showPlan")}
          </button>
          {showPlan ? <div className="mt-4">{children}</div> : null}
        </div>
      ) : null}
    </section>
  );
}
