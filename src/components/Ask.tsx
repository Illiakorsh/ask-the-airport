"use client";
import { useEffect, useRef, useState } from "react";
import { airportName, type AirportProfile } from "@/lib/airports";
import type { Fact } from "@/lib/types";
import type { FlightContext } from "@/lib/plan";

/** Citation as returned by /api/ask: airport facts, the passenger's flight, app estimates or EU law. */
type Cited = Fact & { kind?: "airport" | "flight" | "estimate" | "law"; updated_at?: string | null };
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";
import { SourceChip } from "./SourceChip";
import { TierBadge } from "./AirportPicker";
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
  const airportLabel = airportName(airport, t);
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

  // Basic guide without a flight: no verified airport facts and nothing else to answer from.
  const basic = airport.tier === "basic";
  if (basic && !flight) {
    return (
      <div className="space-y-4 pt-2">
        <h1 className="display text-[34px] leading-[1.02] font-extrabold">{t("ask.title", { airport: airportLabel })}</h1>
        <div className="paper relative overflow-hidden p-4 pl-5" data-basic-ask>
          <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-ink" />
          <p className="mb-2">
            <TierBadge tier="basic" />
          </p>
          <p className="display text-[22px] leading-tight font-extrabold">{t("ask.basicTitle", { airport: airportLabel })}</p>
          <p className="mt-2 text-[16px] leading-snug">{t("ask.basicBody")}</p>
          <button type="button" onClick={() => onAskStaff("")} className="btn-primary mt-4 w-full">
            <Icon name="people" size={22} />
            {t("ask.talkToStaff", { lang: staffLang })}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <div>
        <h1 className="display text-[34px] leading-[1.02] font-extrabold">{t("ask.title", { airport: airportLabel })}</h1>
        <p className="mt-2 text-[17px] text-muted">{basic ? t("ask.basicFlightLead") : t("ask.lead")}</p>
      </div>
      {basic ? (
        /* Basic guide: only questions about the passenger's own flight are answered. */
        <div className="relative overflow-hidden rounded-xl border-2 border-dashed border-edge bg-card-2 p-3 pl-4" data-basic-ask>
          <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
            <TierBadge tier="basic" size="sm" />
            {t("ask.basicTitle", { airport: airportLabel })}
          </p>
          <button type="button" onClick={() => onAskStaff("")} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-[15px] font-bold text-link underline underline-offset-2">
            <Icon name="people" size={18} />
            {t("ask.talkToStaff", { lang: staffLang })}
          </button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <div>
          <p className="kicker">{t("ask.suggestions")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(basic ? ["f1", "f2", "f3", "f4"] : flight ? ["f1", "f2", "f3", "f4", "s1", "s3"] : ["s1", "s2", "s3", "s4"]).map((k) => (
              <button key={k} type="button" onClick={() => ask(t(`ask.${k}`))} className="min-h-11 rounded-full border-2 border-edge bg-card px-4 text-left text-[16px] font-semibold">
                {t(`ask.${k}`)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <ul className="space-y-4" aria-live="polite">
        {items.map((it, i) => (
          <li key={i} className="space-y-2">
            <div className="rise-in ml-10 rounded-2xl rounded-br-md bg-ink px-4 py-3 text-[17px] font-semibold text-card">{it.q}</div>
            {it.status === "pending" ? (
              <div className="paper mr-10 space-y-2 !rounded-bl-md px-4 py-3.5" role="status" aria-label={t("ask.thinking")}>
                <span className="skel block h-4 w-11/12" />
                <span className="skel block h-4 w-3/4" />
                <span className="skel block h-7 w-40 !rounded-full" />
              </div>
            ) : it.status === "answer" ? (
              <div className="paper rise-in mr-4 !rounded-bl-md px-4 py-3">
                <p className="text-[17px] leading-snug">{it.answer}</p>
                <Citations facts={it.citations ?? []} />
              </div>
            ) : it.status === "offline" ? (
              <div className="paper rise-in mr-4 !rounded-bl-md px-4 py-3">
                <p className="text-[15px] font-semibold text-muted">{t("ask.offline")}</p>
                <ul className="mt-2 space-y-2">
                  {(it.citations ?? []).map((f) => (
                    <li key={f.id} className="text-[16px] leading-snug">{f.text}</li>
                  ))}
                </ul>
                <Citations facts={it.citations ?? []} />
              </div>
            ) : (
              <div className="rise-in relative mr-4 overflow-hidden rounded-2xl rounded-bl-md border-2 border-warn bg-warn-soft px-4 py-3 pl-5">
                <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-warn" />
                <p className="flex items-start gap-2 text-[18px] font-extrabold leading-snug">
                  <Icon name="info" size={22} className="mt-0.5 shrink-0" />
                  {it.status === "error" ? t("ask.error") : basic ? t("ask.basicNoInfo", { airport: airportLabel }) : t("ask.noInfo")}
                </p>
                <p className="mt-1 text-[15px]">{t("ask.noInfoHint")}</p>
                <button
                  type="button"
                  onClick={() => onAskStaff(it.q)}
                  className="btn-primary mt-3 w-full !text-[17px]"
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
                className="mr-4 flex min-h-11 items-center gap-2 rounded-xl border-2 border-ink bg-card px-3 text-left text-[15px] font-bold"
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
        className="paper sticky bottom-24 flex gap-2 border-2 border-ink p-2"
      >
        <label htmlFor="ask-input" className="sr-only">
          {t("ask.placeholder")}
        </label>
        <input
          id="ask-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("ask.placeholder")}
          className="min-h-12 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-[17px] outline-none"
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-ink px-4 text-[17px] font-extrabold text-card disabled:opacity-50" disabled={!q.trim()}>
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
    <div className="mt-3 border-t-2 border-dashed border-line pt-2.5">
      <p className="kicker">{t("ask.sources")}</p>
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
                <p lang={f.lang} className="mt-1 rounded-lg bg-card-2 p-2 text-[14px] italic">{f.original}</p>
              </details>
            ))}
        </div>
      ) : null}
    </div>
  );
}
