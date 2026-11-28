"use client";
import { useState } from "react";
import type { TimelineStep, StepId } from "@/lib/timeline";
import { currentStepIndex } from "@/lib/timeline";
import { formatClock } from "@/lib/time";
import type { Fact } from "@/lib/types";
import { useI18n, hasKey } from "@/i18n";
import { Icon, type IconName } from "./Icon";
import { SourceChip } from "./SourceChip";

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

export function Timeline({
  steps,
  now,
  timeZone,
  facts,
  gate,
}: {
  steps: TimelineStep[];
  now: Date;
  timeZone: string;
  facts: Partial<Record<string, Fact[]>>;
  gate: string | null;
}) {
  const { t } = useI18n();
  const cur = currentStepIndex(steps, now);
  const [open, setOpen] = useState<StepId | null>(null);

  return (
    <section aria-label={t("timeline.title")}>
      {cur === -1 && steps[0] ? (
        <p className="mb-3 rounded-xl bg-card px-4 py-3 text-[17px] font-semibold border border-line">
          {t("timeline.beforeStart", { time: formatClock(steps[0].at, timeZone) })}
        </p>
      ) : null}
      {cur === steps.length ? (
        <p className="mb-3 rounded-xl bg-card px-4 py-3 text-[17px] font-semibold border border-line">{t("timeline.after")}</p>
      ) : null}
      <ol className="relative">
        {steps.map((s, i) => {
          const state = i < cur ? "done" : i === cur ? "now" : i === cur + 1 || (cur === -1 && i === 0) ? "next" : "later";
          const isNow = state === "now";
          const doKey = s.variant && hasKey(`steps.${s.id}.do_${s.variant}`) ? `steps.${s.id}.do_${s.variant}` : `steps.${s.id}.do`;
          const explainKey =
            s.variant && hasKey(`steps.${s.id}.explain_${s.variant}`) ? `steps.${s.id}.explain_${s.variant}` : `steps.${s.id}.explain`;
          const stepFacts = facts[s.id] ?? [];
          const expanded = open === s.id;
          return (
            <li key={s.id} className="relative flex gap-3 pb-3">
              {/* rail */}
              {i < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={`absolute left-[27px] top-14 bottom-0 w-1 rounded ${i < cur ? "bg-ok" : "bg-line"}`}
                />
              ) : null}
              <div
                className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${
                  isNow
                    ? "bg-sign text-sign-ink pulse-now"
                    : state === "done"
                      ? "bg-ok-soft text-ok"
                      : "bg-card text-ink border-2 border-line"
                }`}
              >
                <Icon name={state === "done" ? "check" : STEP_ICON[s.id]} size={30} />
              </div>
              <div
                className={`min-w-0 flex-1 rounded-xl border-2 ${
                  isNow ? "border-sign bg-sign-soft" : "border-line bg-card"
                } ${state === "done" ? "opacity-70" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : s.id)}
                  aria-expanded={expanded}
                  className="w-full px-4 pt-3 pb-3 text-left"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-extrabold uppercase tracking-wider text-muted">
                      {state === "now" ? (
                        <span className="rounded bg-sign px-1.5 py-0.5 text-sign-ink">{t("timeline.now")}</span>
                      ) : state === "next" ? (
                        t("timeline.next")
                      ) : state === "done" ? (
                        t("timeline.done")
                      ) : null}
                    </span>
                    <span className="tabular text-[26px] font-extrabold leading-none">{formatClock(s.at, timeZone)}</span>
                  </div>
                  <h3 className="mt-1 text-[21px] font-extrabold leading-tight">
                    {t(`steps.${s.id}.title`)}
                    {s.id === "walk_gate" && gate ? (
                      <span className="ml-2 inline-block rounded-md bg-ink px-2 py-0.5 align-middle text-[17px] text-surface">
                        {t("status.gate")} {gate}
                      </span>
                    ) : null}
                  </h3>
                  <p className="mt-1 text-[17px] leading-snug">{t(doKey)}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[15px] font-bold text-link">
                    <Icon name="info" size={17} />
                    {t("timeline.whatHappens")}
                    <Icon name="chevron" size={16} className={`transition-transform ${expanded ? "rotate-90" : ""}`} />
                  </span>
                </button>
                {expanded ? (
                  <div className="border-t border-line px-4 pb-4 pt-3">
                    <p className="text-[16px] leading-relaxed">{t(explainKey)}</p>
                    {stepFacts.length ? (
                      <ul className="mt-3 space-y-2">
                        {stepFacts.map((f) => (
                          <li key={f.id} className="rounded-lg bg-surface p-3 text-[15px] leading-snug">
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
