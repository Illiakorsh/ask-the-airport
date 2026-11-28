"use client";
import { useState } from "react";
import type { AirportProfile } from "@/lib/airports";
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
        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-[13px] font-semibold text-muted hover:border-link hover:text-link"
      >
        <Icon name="law" size={14} />
        {src?.title.replace("Regulation (EC) No ", "Reg. ")} · {a.article}
      </button>
      {open ? (
        <span className="mt-2 block rounded-lg border border-line bg-surface p-3 text-[13px] leading-relaxed whitespace-pre-line">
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
  const airportName = t(`airport.${airport.code}`);
  const steps = cancelled ? ["s1", "s2", "s3", "s4", "s5"].map((k) => t(`disruption.cancel.${k}`)) : ["s1", "s2", "s3", "s4"].map((k) => t(`disruption.delay.${k}`));
  if (needsAssistance) steps.unshift(t("disruption.prm.s0"));

  return (
    <section className="space-y-4">
      <div className={`rounded-2xl border-2 p-4 ${cancelled ? "border-[#dc2626] bg-bad-soft" : "border-[#f59e0b] bg-warn-soft"}`}>
        <h2 className="flex items-center gap-2 text-[24px] font-extrabold leading-tight">
          <Icon name="alert" size={28} className={cancelled ? "text-bad" : "text-warn"} />
          {cancelled ? t("disruption.cancelledTitle") : t("disruption.delayedTitle")}
        </h2>
        {!cancelled && status.estimatedDeparture ? (
          <p className="mt-1 text-[18px] font-bold tabular">
            {t("status.newTime")}: {formatClock(status.estimatedDeparture, airport.timeZone)} ({t("status.delayedBy", { min: status.delayMinutes })})
          </p>
        ) : null}
        {status.note ? <p className="mt-1 text-[16px]">{status.note}</p> : null}
        <p className="mt-2 text-[16px] text-muted">{t("disruption.stayCalm")}</p>
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <h3 className="text-[20px] font-extrabold">{t("disruption.title")}</h3>
        <ol className="mt-3 space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[18px] font-extrabold ${i === 0 ? "bg-sign text-sign-ink" : "bg-surface"}`}>
                {i + 1}
              </span>
              <span className="pt-1 text-[17px] leading-snug">{s}</span>
            </li>
          ))}
        </ol>
      </div>

      {needsAssistance ? (
        <div className="rounded-2xl border-2 border-link bg-link-soft p-4">
          <h3 className="flex items-center gap-2 text-[19px] font-extrabold">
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
            <p className="mt-2 text-[16px] font-semibold">{t("disruption.prm.noContact", { airport: airportName })}</p>
          )}
        </div>
      ) : null}

      <div className="rounded-2xl border border-line bg-card p-4">
        <h3 className="flex items-center gap-2 text-[20px] font-extrabold">
          <Icon name="info" size={22} />
          {t("disruption.whereToGo")}
        </h3>
        {facts.info.length ? (
          <ul className="mt-2 space-y-2">
            {facts.info.map((f) => (
              <li key={f.id} className="rounded-lg bg-surface p-3 text-[15px] leading-snug">
                {f.text}
                <div className="mt-2">
                  <SourceChip label={f.source_name} date={f.retrieved_at} url={f.source_url} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[16px]">{t("disruption.unknownPlace", { airport: airportName })}</p>
        )}
      </div>

      <div className="rounded-2xl border border-line bg-card p-4">
        <h3 className="flex items-center gap-2 text-[20px] font-extrabold">
          <Icon name="law" size={22} />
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
          <p className="mt-3 rounded-lg bg-surface p-3 text-[16px]">
            {t("rights.notYet", { h: rights.careFromHours })} <ArticleChip id="ec261-art6" />
          </p>
        ) : null}
        <ul className="mt-3 space-y-3">
          {rights.entitlements.map((e) => (
            <li key={e.key} className="rounded-xl border border-line p-3">
              <p className="text-[13px] font-extrabold uppercase tracking-wider text-muted">{t("disruption.mayBe")}</p>
              <p className="text-[18px] font-extrabold leading-snug">{t(`rights.${e.key}.title`)}</p>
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
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-ink px-4 text-[17px] font-bold"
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
