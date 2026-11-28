"use client";
import { useRef, useState } from "react";
import type { FlightStatus } from "@/lib/types";
import type { BoardEntry } from "@/lib/board";
import { parseBoard, type BoardRead, type BoardStatus } from "@/lib/board-parse";
import type { OcrJob, OcrStage } from "@/lib/board-ocr";
import { formatClock } from "@/lib/time";
import { useI18n } from "@/i18n";
import { TimeInput } from "./TimeInput";
import { Icon } from "./Icon";

type Mode =
  | { kind: "idle" }
  | { kind: "scanning"; stage: OcrStage; pct: number }
  | { kind: "form"; source: "photo" | "typed"; line: string | null; notFound: boolean; failed: boolean };

const STATUSES: BoardStatus[] = ["on_time", "delayed", "boarding", "cancelled"];

/**
 * "I can see my gate" and "Scan the departure screen": the passenger reports what the terminal screen
 * says, typed or read from a photo on the device (nothing uploaded), and always confirms it.
 */
export function BoardCheck({
  flightNumber,
  status,
  timeZone,
  entry,
  setEntry,
}: {
  flightNumber: string;
  status: FlightStatus | null;
  timeZone: string;
  entry: BoardEntry | null;
  setEntry: (e: BoardEntry | null) => void;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const [gate, setGate] = useState("");
  const [st, setSt] = useState<BoardStatus>("on_time");
  const [time, setTime] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const job = useRef<OcrJob | null>(null);

  function openForm(source: "photo" | "typed", read: BoardRead | null, extra: { notFound?: boolean; failed?: boolean } = {}) {
    // Prefill from the photo, else from what we already show.
    const cur = status && status.source.kind !== "board" ? status : null;
    setGate(read?.gate ?? entry?.gate ?? cur?.gate ?? "");
    const s = read?.status ?? entry?.status ?? (cur && cur.status !== "unknown" && cur.status !== "departed" ? cur.status : "on_time");
    setSt(s);
    setTime(read?.time ?? entry?.time ?? (cur?.estimatedDeparture ? formatClock(cur.estimatedDeparture, timeZone) : ""));
    setMode({ kind: "form", source, line: read?.line ?? null, notFound: !!extra.notFound, failed: !!extra.failed });
  }

  async function scan(file: File) {
    setMode({ kind: "scanning", stage: "engine", pct: 0 });
    try {
      const { readBoardPhoto } = await import("@/lib/board-ocr");
      const j = readBoardPhoto(
        file,
        (stage, pct) => setMode((m) => (m.kind === "scanning" ? { kind: "scanning", stage, pct } : m)),
        (text) => parseBoard(text, flightNumber) !== null,
      );
      job.current = j;
      const texts = await j.promise;
      const read = texts.map((x) => parseBoard(x, flightNumber)).find(Boolean) ?? null;
      // Not found: say so and fall back to typing it in.
      openForm(read ? "photo" : "typed", read, { notFound: !read });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      console.warn("[board] ocr failed", e instanceof Error ? e.message : e);
      openForm("typed", null, { failed: true });
    } finally {
      job.current = null;
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function cancel() {
    job.current?.cancel();
    job.current = null;
    setMode({ kind: "idle" });
  }

  function save(source: "photo" | "typed") {
    setEntry({ gate: gate.trim() || null, status: st, time: st === "delayed" && time ? time : null, source, at: new Date().toISOString() });
    setMode({ kind: "idle" });
  }

  return (
    <section className="paper p-4" aria-labelledby="board-h" data-board-check>
      <h2 id="board-h" className="display flex items-center gap-2 text-[21px] leading-tight font-extrabold">
        <Icon name="gate" size={22} className="shrink-0" />
        {t("board.title")}
      </h2>
      {entry && mode.kind === "idle" ? (
        <div className="mt-2 rounded-xl bg-card-2 p-3 text-[15px]" data-board-entry={entry.source}>
          <p className="font-bold">
            {t(entry.source === "photo" ? "board.usingPhoto" : "board.usingTyped", { time: formatClock(entry.at, timeZone) })}
          </p>
          <p className="mt-1 text-muted">{t("board.note")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => openForm(entry.source, null)} className="btn-secondary !min-h-10 px-3 !text-[15px]">
              {t("board.edit")}
            </button>
            <button type="button" onClick={() => setEntry(null)} className="min-h-10 px-2 text-[15px] font-bold text-link underline underline-offset-2">
              {t("board.clear")}
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1 text-[15px] leading-snug text-muted">{t("board.lead")}</p>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        id="board-photo"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) scan(f);
        }}
      />

      {mode.kind === "idle" ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => openForm("typed", null)} className="btn-secondary min-w-0 !min-h-14 px-2 !text-[15px] leading-tight" data-board-manual>
            <Icon name="keyboard" size={20} className="shrink-0" />
            <span className="min-w-0 break-words">{t("board.see")}</span>
          </button>
          <label htmlFor="board-photo" className="btn-primary min-w-0 cursor-pointer !min-h-14 px-2 !text-[15px] leading-tight" data-board-scan>
            <Icon name="camera" size={20} className="shrink-0" />
            <span className="min-w-0 break-words">{t("board.scan")}</span>
          </label>
        </div>
      ) : null}

      {mode.kind === "scanning" ? (
        <div className="mt-3 space-y-2" role="status" aria-live="polite">
          <p className="text-[15px] font-bold">{mode.stage === "engine" ? t("board.loadingEngine") : t("board.reading", { pct: mode.pct })}</p>
          <span className="relative block h-2 overflow-hidden rounded-full bg-card-2" aria-hidden>
            {mode.stage === "reading" ? (
              <span className="absolute inset-y-0 left-0 rounded-full bg-sign transition-[width]" style={{ width: `${mode.pct}%` }} />
            ) : (
              <span className="reading-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-sign" />
            )}
          </span>
          <button type="button" onClick={cancel} className="btn-secondary w-full !min-h-11 !text-[15px]">
            {t("board.cancel")}
          </button>
        </div>
      ) : null}

      {mode.kind === "form" ? (
        <form
          className="rise-in mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save(mode.source);
          }}
        >
          {mode.notFound ? (
            <p className="rounded-xl border-l-4 border-warn bg-warn-soft p-3 text-[15px] font-semibold" role="alert" data-board-notfound>
              {t("board.notFound", { flight: flightNumber })}
            </p>
          ) : mode.failed ? (
            <p className="rounded-xl border-l-4 border-warn bg-warn-soft p-3 text-[15px] font-semibold" role="alert">
              {t("board.failed")}
            </p>
          ) : mode.source === "photo" ? (
            <div className="rounded-xl border-l-4 border-ink bg-card-2 p-3 text-[15px]" data-board-found>
              <p className="font-bold">
                <span className="tag mr-1 align-middle !min-h-6 !py-0.5">
                  <Icon name="camera" size={13} />
                  {t("board.fromPhoto")}
                </span>{" "}
                {t("board.found", { flight: flightNumber })}
              </p>
              {mode.line ? (
                <p className="mt-2 overflow-x-auto rounded-md bg-ink px-2 py-1.5 font-mono text-[13px] whitespace-pre text-card" aria-label={t("board.matched")}>
                  {mode.line}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="grid grid-cols-[1fr_1.4fr] gap-3">
            <label className="kicker block !text-[13px] !text-ink">
              {t("status.gate")}
              <input
                className="field display-num mt-1.5 !text-[24px] uppercase"
                value={gate}
                onChange={(e) => setGate(e.target.value.slice(0, 6))}
                autoCapitalize="characters"
                autoComplete="off"
                placeholder="B12"
                data-board-gate
              />
            </label>
            <label className="kicker block !text-[13px] !text-ink">
              {t("board.status")}
              <select className="field mt-1.5 !text-[16px]" value={st} onChange={(e) => setSt(e.target.value as BoardStatus)} data-board-status>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`status.${s}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {st === "delayed" ? (
            <label className="kicker block !text-[13px] !text-ink">
              {t("board.newTime")}
              <TimeInput className="field mt-1.5" value={time} onChange={setTime} invalidLabel={t("common.timeInvalid")} data-board-time />
            </label>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setMode({ kind: "idle" })} className="btn-secondary !min-h-12 !text-[16px]">
              {t("board.cancel")}
            </button>
            <button type="submit" className="btn-primary !min-h-12 !text-[16px]">
              {t("board.confirm")}
            </button>
          </div>
          {mode.source === "photo" || mode.notFound || mode.failed ? (
            <label htmlFor="board-photo" className="block cursor-pointer text-center text-[15px] font-bold text-link underline underline-offset-2">
              {t("board.retake")}
            </label>
          ) : null}
        </form>
      ) : null}

      <p className="mt-3 flex items-start gap-1.5 text-[13px] text-muted">
        <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
        {t("board.privacy")}
      </p>
    </section>
  );
}
