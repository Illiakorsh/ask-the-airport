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
    <div className="fixed bottom-20 right-3 z-50">
      {open ? (
        <div className="w-72 rounded-2xl border-2 border-sign bg-[#0e1116] p-3 text-white shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-extrabold uppercase tracking-widest text-sign">{t("demo.title")}</span>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")} className="h-8 w-8 rounded bg-white/10">
              ×
            </button>
          </div>
          <p className="text-[12px] font-bold uppercase text-white/60">{t("demo.step")}</p>
          <ol className="mt-1 space-y-1">
            {steps.map((s, i) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => setStep(i)}
                  className={`w-full rounded-lg px-2 py-1.5 text-left text-[14px] font-bold ${i === step ? "bg-sign text-black" : "bg-white/10"}`}
                >
                  {i + 1}. {s.label}
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setStep(Math.min(steps.length - 1, step + 1))} className="rounded-lg bg-sign px-2 py-2 text-[14px] font-extrabold text-black">
              {t("demo.next")}
            </button>
            <button type="button" onClick={() => { setStep(0); setClockOffset(0); }} className="rounded-lg bg-white/15 px-2 py-2 text-[14px] font-bold">
              {t("demo.reset")}
            </button>
          </div>
          <p className="mt-3 text-[12px] font-bold uppercase text-white/60">
            {t("demo.clock")}: <span className="tabular">{clockOffset >= 0 ? "+" : ""}{clockOffset} min</span>
          </p>
          <input type="range" min={-120} max={240} step={5} value={clockOffset} onChange={(e) => setClockOffset(Number(e.target.value))} className="w-full accent-[#ffc20e]" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("demo.title")}
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-sign bg-[#0e1116] text-sign shadow-xl"
        >
          <Icon name="clock" size={22} />
        </button>
      )}
    </div>
  );
}
