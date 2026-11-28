"use client";
import { useState } from "react";
import scenario from "../../data/scenarios/demo.json";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";

/** Hidden stage control, shown only with ?demo=1. Drives the scripted scenario and the clock. */
export function DemoPanel({
  step,
  setStep,
  clockOffset,
  setClockOffset,
}: {
  step: number;
  setStep: (n: number) => void;
  clockOffset: number;
  setClockOffset: (n: number) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const steps = scenario.steps;
  return (
    <div className="absolute top-1/2 left-0 z-50 -translate-y-1/2">
      {open ? (
        <div className="paper rise-in ml-2 w-72 border-2 border-ink p-3 text-ink shadow-2xl" data-demo-panel>
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-block rounded-full bg-sign px-2.5 py-0.5 text-[12px] font-extrabold uppercase tracking-widest text-sign-ink">{t("demo.title")}</span>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-line">
              <Icon name="cross" size={18} />
            </button>
          </div>
          <p className="kicker">{t("demo.step")}</p>
          <ol className="mt-1 space-y-1">
            {steps.map((s, i) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => setStep(i)}
                  className={`w-full rounded-lg border-2 px-2 py-1.5 text-left text-[14px] font-bold ${i === step ? "border-ink bg-ink text-card" : "border-line bg-card-2"}`}
                >
                  {i + 1}. {s.label}
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setStep(Math.min(steps.length - 1, step + 1))} className="rounded-lg bg-ink px-2 py-2 text-[14px] font-extrabold text-card">
              {t("demo.next")}
            </button>
            <button type="button" onClick={() => { setStep(0); setClockOffset(0); }} className="rounded-lg border-2 border-ink px-2 py-2 text-[14px] font-bold">
              {t("demo.reset")}
            </button>
          </div>
          <p className="kicker mt-3">
            {t("demo.clock")}: <span className="tabular">{clockOffset >= 0 ? "+" : ""}{clockOffset} min</span>
          </p>
          <input type="range" min={-120} max={240} step={5} value={clockOffset} onChange={(e) => setClockOffset(Number(e.target.value))} className="w-full accent-[var(--sign)]" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("demo.title")}
          className="flex h-12 w-7 items-center justify-center rounded-r-xl bg-ink text-card opacity-80 shadow-xl"
        >
          <Icon name="clock" size={18} />
        </button>
      )}
    </div>
  );
}
