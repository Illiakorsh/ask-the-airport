"use client";
import { useEffect, useRef, useState } from "react";
import type { AirportProfile } from "@/lib/airports";
import type { Fact } from "@/lib/types";
import type { FlightContext } from "@/lib/plan";

/** Citation as returned by /api/ask: airport facts, the passenger's flight, app estimates or EU law. */
type Cited = Fact & { kind?: "airport" | "flight" | "estimate" | "law"; updated_at?: string | null };
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { SourceChip } from "./SourceChip";
import type { MapFocus } from "./MapTab";
import { isPoiCategory, POI_ICON, type PoiCategory } from "@/lib/poi";

type Item = {
  q: string;
  status: "pending" | "answer" | "no_info" | "offline" | "error";
  answer?: string | null;
  citations?: Cited[];
  map?: { category: PoiCategory | null; gate: string | null };
};

export function Ask({
  airport,
  onAskStaff,
  onShowOnMap,
  flight,
}: {
  onShowOnMap: (f: MapFocus) => void;
  airport: AirportProfile;
  onAskStaff: (question: string) => void;
  /** Current flight state, so questions about "my flight" are answered from it. */
  flight: FlightContext | null;
}) {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [q, setQ] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const airportName = t(`airport.${airport.code}`);
  const staffLang = t(`lang.${airport.localLanguage.code}`);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text) return;
    setQ("");
    const idx = items.length;
    setItems((xs) => [...xs, { q: text, status: "pending" }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ airport: airport.code, question: text, locale, flight }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error();
      setItems((xs) => xs.map((x, i) => (i === idx ? { q: text, status: d.status, answer: d.answer, citations: d.citations, map: d.map && isPoiCategory(d.map.category) ? d.map : undefined } : x)));
    } catch {
      setItems((xs) => xs.map((x, i) => (i === idx ? { q: text, status: "error" } : x)));
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight">{t("ask.title", { airport: airportName })}</h1>
        <p className="mt-1 text-[17px] text-muted">{t("ask.lead")}</p>
      </div>

      {items.length === 0 ? (
        <div>
          <p className="text-[14px] font-bold uppercase tracking-wider text-muted">{t("ask.suggestions")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(flight ? ["f1", "f2", "f3", "f4", "s1", "s3"] : ["s1", "s2", "s3", "s4"]).map((k) => (
              <button key={k} type="button" onClick={() => ask(t(`ask.${k}`))} className="min-h-11 rounded-full border-2 border-line bg-card px-4 text-[16px] font-semibold">
                {t(`ask.${k}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <ul className="space-y-4" aria-live="polite">
        {items.map((it, i) => (
          <li key={i} className="space-y-2">
            <div className="ml-10 rounded-2xl rounded-br-md bg-ink px-4 py-3 text-[17px] font-semibold text-surface">{it.q}</div>
            {it.status === "pending" ? (
              <div className="mr-10 rounded-2xl rounded-bl-md border border-line bg-card px-4 py-3 text-[16px] text-muted">{t("ask.thinking")}</div>
            ) : it.status === "answer" ? (
              <div className="mr-4 rounded-2xl rounded-bl-md border border-line bg-card px-4 py-3">
                <p className="text-[17px] leading-snug">{it.answer}</p>
                <Citations facts={it.citations ?? []} />
              </div>
            ) : it.status === "offline" ? (
              <div className="mr-4 rounded-2xl rounded-bl-md border border-line bg-card px-4 py-3">
                <p className="text-[15px] font-semibold text-muted">{t("ask.offline")}</p>
                <ul className="mt-2 space-y-2">
                  {(it.citations ?? []).map((f) => (
                    <li key={f.id} className="text-[16px] leading-snug">{f.text}</li>
                  ))}
                </ul>
                <Citations facts={it.citations ?? []} />
              </div>
            ) : (
              <div className="mr-4 rounded-2xl rounded-bl-md border-2 border-[#f59e0b] bg-warn-soft px-4 py-3">
                <p className="flex items-start gap-2 text-[18px] font-extrabold leading-snug">
                  <Icon name="info" size={22} className="mt-0.5 shrink-0" />
                  {it.status === "error" ? t("ask.error") : t("ask.noInfo")}
                </p>
                <p className="mt-1 text-[15px]">{t("ask.noInfoHint")}</p>
                <button
                  type="button"
                  onClick={() => onAskStaff(it.q)}
                  className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[17px] font-extrabold text-surface"
                >
                  <Icon name="people" size={22} />
                  {t("ask.talkToStaff", { lang: staffLang })}
                </button>
              </div>
            )}
            {it.map?.category ? (
              <button
                type="button"
                onClick={() => onShowOnMap({ category: it.map!.category, gate: it.map!.gate })}
                className="mr-4 flex min-h-11 items-center gap-2 rounded-xl border-2 border-line bg-card px-3 text-left text-[15px] font-bold"
              >
                <Icon name="map" size={20} className="shrink-0" />
                <span className="flex-1">
                  {t("map.showOnMap", { category: t(`map.cat.${it.map.category}`) })}
                  {it.status !== "answer" ? <span className="block text-[13px] font-semibold text-muted">{t("map.communityHint")}</span> : null}
                </span>
                <Icon name={POI_ICON[it.map.category]} size={18} className="shrink-0 text-muted" />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div ref={endRef} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="sticky bottom-24 flex gap-2 rounded-2xl border-2 border-line bg-card p-2 shadow-lg"
      >
        <label htmlFor="ask-input" className="sr-only">
          {t("ask.placeholder")}
        </label>
        <input
          id="ask-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("ask.placeholder")}
          className="min-h-12 flex-1 rounded-xl bg-transparent px-3 text-[17px] outline-none"
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" className="flex min-h-12 items-center gap-1.5 rounded-xl bg-sign px-4 text-[17px] font-extrabold text-sign-ink" disabled={!q.trim()}>
          {t("ask.send")}
          <Icon name="send" size={18} />
        </button>
      </form>
    </div>
  );
}

function Citations({ facts }: { facts: Cited[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  if (!facts.length) return null;
  return (
    <div className="mt-3 border-t border-line pt-2">
      <p className="text-[12px] font-extrabold uppercase tracking-wider text-muted">{t("ask.sources")}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {facts.map((f) => (
          <SourceChip
            key={f.id}
            label={f.kind === "estimate" ? t("timeline.sourceEstimate") : f.kind === "flight" && !f.source_url && f.source_name === "Your ticket" ? t("ask.yourTicket") : f.source_name}
            date={
              f.kind === "flight"
                ? f.updated_at
                  ? t("status.updated", { time: f.updated_at })
                  : null
                : f.retrieved_at
                  ? t("ask.retrieved", { date: f.retrieved_at })
                  : null
            }
            url={f.source_url}
            kind={f.kind === "law" ? "law" : f.kind === "flight" ? "live" : f.kind === "estimate" ? "estimate" : "airport"}
            title={f.text}
          />
        ))}
      </div>
      {facts.some((f) => f.original) ? (
        <div className="mt-2 space-y-1">
          {facts
            .filter((f) => f.original)
            .map((f) => (
              <details key={f.id} open={open === f.id} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open ? f.id : null)}>
                <summary className="cursor-pointer text-[13px] font-bold text-link">
                  {t("ask.original")} ({f.lang})
                </summary>
                <p lang={f.lang} className="mt-1 rounded-lg bg-surface p-2 text-[14px] italic">{f.original}</p>
              </details>
            ))}
        </div>
      ) : null}
    </div>
  );
}
