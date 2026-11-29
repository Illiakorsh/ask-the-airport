"use client";
import { useState } from "react";
import type { TimelineStep, StepId } from "@/lib/timeline";
import { currentStepIndex } from "@/lib/timeline";
import { formatClock } from "@/lib/time";
import type { Fact } from "@/lib/types";
import { useI18n, hasKey } from "@/i18n";
import { Icon, type IconName } from "./Icon";
import { SourceChip } from "./SourceChip";
import { RouteInMaps } from "./RouteInMaps";

const STEP_ICON: Record<StepId, IconName> = {
  leave_home: "home",
  arrive: "door",
  assistance: "wheelchair",
  checkin: "checkin",
  security: "security",
  passport: "passport",
  walk_gate: "walk",
  boarding: "boarding",
  gate_closes: "lock",
};

type State = "done" | "now" | "next" | "later";

/**
 * The journey: the boarding pass's dashed flight path continues down the page. Done steps are
 * struck through on a solid line, the current step is a raised card with a live marker, the next
 * step is outlined, later steps are quiet.
 */
export function Timeline({
  steps,
  now,
  timeZone,
  facts,
  gate,
  gateRoute,
}: {
  steps: TimelineStep[];
  now: Date;
  timeZone: string;
  facts: Partial<Record<string, Fact[]>>;
  gate: string | null;
  /** Mapped gate point for "Route in Google Maps"; `from` is the simulated position or null. */
  gateRoute: { to: { lat: number; lon: number }; from: { lat: number; lon: number } | null } | null;
}) {
  const { t } = useI18n();
  const cur = currentStepIndex(steps, now);
  const [open, setOpen] = useState<StepId | null>(null);

  return (
    <section aria-label={t("timeline.title")}>
      {cur === -1 && steps[0] ? (
        <p className="paper mb-3 flex items-start gap-2 px-4 py-3 text-[17px] font-bold">
          <Icon name="clock" size={22} className="mt-0.5 shrink-0" />
          {t("timeline.beforeStart", { time: formatClock(steps[0].at, timeZone) })}
        </p>
      ) : null}
      {cur === steps.length ? (
        <p className="paper mb-3 flex items-start gap-2 px-4 py-3 text-[17px] font-bold">
          <Icon name="plane" size={22} className="mt-0.5 shrink-0" />
          {t("timeline.after")}
        </p>
      ) : null}
      <ol className="relative">
        {steps.map((s, i) => {
          const state: State = i < cur ? "done" : i === cur ? "now" : i === cur + 1 || (cur === -1 && i === 0) ? "next" : "later";
          const doKey = s.variant && hasKey(`steps.${s.id}.do_${s.variant}`) ? `steps.${s.id}.do_${s.variant}` : `steps.${s.id}.do`;
          const explainKey =
            s.variant && hasKey(`steps.${s.id}.explain_${s.variant}`) ? `steps.${s.id}.explain_${s.variant}` : `steps.${s.id}.explain`;
          const stepFacts = facts[s.id] ?? [];
          const expanded = open === s.id;
          const isNow = state === "now";
          const last = i === steps.length - 1;
          return (
            <li key={s.id} className="relative grid grid-cols-[48px_1fr] gap-3 pb-3" aria-current={isNow ? "step" : undefined} data-state={state}>
              {/* Path segment to the next step: solid once walked, dashed ahead. */}
              {!last ? (
                <span
                  aria-hidden
                  className={`absolute left-[23px] top-12 -bottom-0 ${i < cur ? "border-l-[3px] border-solid border-ink" : "border-l-2 border-dashed border-muted/60"}`}
                />
              ) : null}
              <div className={`relative z-10 flex justify-center ${isNow ? "pt-4" : ""}`}>
                <span
                  className={`relative flex h-12 w-12 items-center justify-center rounded-full ${
                    isNow
                      ? "live-ring bg-sign text-sign-ink shadow-paper"
                      : state === "done"
                        ? "bg-ink text-card"
                        : state === "next"
                          ? "border-[2.5px] border-ink bg-card text-ink"
                          : "border-2 border-line bg-card text-muted"
                  }`}
                >
                  <Icon name={state === "done" ? "check" : STEP_ICON[s.id]} size={isNow ? 26 : 22} strokeWidth={state === "done" ? 2.8 : 2.2} />
                </span>
              </div>

              <div className={`min-w-0 ${isNow ? "paper border-2 border-ink" : ""} ${state === "done" ? "opacity-70" : ""}`}>
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : s.id)}
                  aria-expanded={expanded}
                  className={`w-full text-left ${isNow ? "px-4 pt-3.5 pb-4" : "px-1 pt-2.5 pb-2"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {isNow ? (
                        <span className="inline-block rounded-full bg-sign px-2.5 py-0.5 text-[12px] font-extrabold uppercase tracking-widest text-sign-ink">
                          {t("timeline.now")}
                        </span>
                      ) : state === "next" ? (
                        <span className="inline-block rounded-full border-2 border-ink px-2 py-px text-[12px] font-extrabold uppercase tracking-widest">
                          {t("timeline.next")}
                        </span>
                      ) : state === "done" ? (
                        <span className="sr-only">{t("timeline.done")}</span>
                      ) : null}
                      <h3
                        className={`${
                          isNow
                            ? "display mt-1.5 text-[26px] leading-[1.05] font-extrabold"
                            : state === "next"
                              ? "mt-1 text-[19px] leading-tight font-extrabold"
                              : `text-[17px] leading-tight font-bold ${state === "later" ? "text-muted" : "line-through decoration-2"}`
                        }`}
                      >
                        {t(`steps.${s.id}.title`)}
                        {s.id === "walk_gate" && gate ? (
                          <span className="ml-2 inline-block rounded-md bg-ink px-2 py-0.5 align-middle text-[15px] font-extrabold text-card no-underline">
                            {t("status.gate")} <span className="tabular">{gate}</span>
                          </span>
                        ) : null}
                      </h3>
                    </div>
                    <span
                      className={`display-num shrink-0 font-extrabold leading-none ${isNow ? "pt-0.5 text-[34px]" : state === "next" ? "pt-1 text-[24px]" : "text-[19px]"} ${state === "later" ? "text-muted" : ""}`}
                    >
                      {formatClock(s.at, timeZone)}
                    </span>
                  </div>
                  {isNow || state === "next" ? <p className={`mt-1.5 leading-snug ${isNow ? "text-[17px]" : "text-[16px] text-muted"}`}>{t(doKey)}</p> : null}
                  <span className={`mt-2 inline-flex items-center gap-1 font-bold text-link ${isNow || state === "next" ? "text-[15px]" : "text-[14px]"}`}>
                    <Icon name="info" size={16} />
                    {t("timeline.whatHappens")}
                    <Icon name="chevron" size={15} className={`transition-transform duration-200 ${expanded ? "rotate-90" : ""}`} />
                  </span>
                </button>
                {expanded ? (
                  <div className={`rise-in ${isNow ? "mx-3 mb-3" : "mt-1 mb-2"} rounded-xl bg-card-2 px-3.5 py-3`}>
                    {!isNow && state !== "next" ? <p className="mb-2 text-[16px] font-semibold leading-snug">{t(doKey)}</p> : null}
                    <p className="text-[16px] leading-relaxed">{t(explainKey)}</p>
                    {s.id === "walk_gate" && gateRoute ? <RouteInMaps to={gateRoute.to} from={gateRoute.from} /> : null}
                    {stepFacts.length ? (
                      <ul className="mt-3 space-y-2">
                        {stepFacts.map((f) => (
                          <li key={f.id} className="rounded-lg bg-card p-3 text-[15px] leading-snug">
                            {f.text}
                            <div className="mt-2">
                              <SourceChip label={f.source_name} date={f.retrieved_at} url={f.source_url} />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {s.estimate ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[14px] text-muted">
                        <SourceChip label={t("timeline.sourceEstimate")} kind="estimate" />
                        <span>{t("timeline.estimate")}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
