"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { AirportProfile } from "@/lib/airports";
import { useI18n, tIn } from "@/i18n";
import { Icon } from "./Icon";

/* Minimal Web Speech API typings (not in TS's DOM lib for all browsers). */
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const PHRASES = ["help", "cancelled", "wheelchair", "gate", "bag"] as const;

/** Letters staff may need that are awkward on a foreign keyboard. */
const SPECIAL_CHARS: Record<string, string[]> = {
  sk: ["á", "ä", "č", "ď", "é", "í", "ĺ", "ľ", "ň", "ó", "ô", "ŕ", "š", "ť", "ú", "ý", "ž"],
  de: ["ä", "ö", "ü", "ß"],
};

/**
 * Best installed voice for a language: exact locale match first, then a name that suggests
 * a high-quality voice, and local-service voices ahead of network ones as the last tie-breaker.
 */
function pickVoice(voices: SpeechSynthesisVoice[], speechTag: string): SpeechSynthesisVoice | null {
  const lang = speechTag.toLowerCase();
  const base = lang.split("-")[0];
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");
  const candidates = voices.filter((v) => norm(v) === lang || norm(v).split("-")[0] === base);
  if (!candidates.length) return null;
  const score = (v: SpeechSynthesisVoice) =>
    (norm(v) === lang ? 100 : 0) + (/google|natural|enhanced|premium/i.test(v.name) ? 20 : 0) + (v.localService ? 1 : 0);
  return [...candidates].sort((a, b) => score(b) - score(a))[0];
}

export function Staff({ airport, initialText }: { airport: AirportProfile; initialText: string }) {
  const { t, locale } = useI18n();
  const target = airport.localLanguage;
  const [text, setText] = useState(initialText);
  const [sentence, setSentence] = useState<{ text: string; meaning: string } | null>(null);
  const [busy, setBusy] = useState<"to" | "from" | null>(null);
  const [error, setError] = useState(false);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const [canListen, setCanListen] = useState(false);
  const [listening, setListening] = useState(false);
  const [reply, setReply] = useState("");
  const [replyMeaning, setReplyMeaning] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);

  // Detect support once on the client; hide controls instead of failing.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection after mount
    setCanListen(getRecognition() !== null);
  }, []);

  // Voices load asynchronously: choose once they are available and again when the list changes.
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const choose = () => setVoice(pickVoice(speechSynthesis.getVoices(), target.speechTag));
    choose();
    speechSynthesis.addEventListener("voiceschanged", choose);
    return () => speechSynthesis.removeEventListener("voiceschanged", choose);
  }, [target.speechTag]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follow a new question passed from Ask
    setText(initialText);
  }, [initialText]);

  /** Streams the translation; calls onText with the full text so far. Resolves with the final text. */
  async function translate(mode: "to_staff" | "from_staff", input: string, onText: (sofar: string) => void, question = "") {
    const t0 = performance.now();
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        text: input,
        question,
        from: mode === "to_staff" ? locale : target.code,
        to: mode === "to_staff" ? target.code : locale,
      }),
    });
    if (!res.ok || !res.body) throw new Error();
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let sofar = "";
    let firstAt: number | null = null;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (firstAt === null) firstAt = performance.now();
      sofar += dec.decode(value, { stream: true });
      onText(sofar);
    }
    console.info(`[translate] ${mode} first text ${Math.round((firstAt ?? performance.now()) - t0)} ms, done ${Math.round(performance.now() - t0)} ms`);
    if (!sofar.trim()) throw new Error();
    return sofar.trim();
  }

  async function makeSentence() {
    if (!text.trim()) return;
    setBusy("to");
    setError(false);
    try {
      setSentence({ text: "", meaning: text });
      const final = await translate("to_staff", text, (sofar) => setSentence({ text: sofar, meaning: text }));
      setSentence({ text: final, meaning: text });
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  function speak(s: string) {
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(s);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function listen() {
    const Ctor = getRecognition();
    if (!Ctor) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Ctor();
    rec.lang = target.speechTag;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setReply(s);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setReplyMeaning(null);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  }

  // Cursor position to restore after React re-renders the controlled textarea.
  const pendingCursor = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = replyRef.current;
    if (el && pendingCursor.current !== null) {
      el.focus();
      el.setSelectionRange(pendingCursor.current, pendingCursor.current);
      pendingCursor.current = null;
    }
  }, [reply]);

  function insertChar(ch: string) {
    const el = replyRef.current;
    const start = el?.selectionStart ?? reply.length;
    const end = el?.selectionEnd ?? reply.length;
    pendingCursor.current = start + ch.length;
    setReply(reply.slice(0, start) + ch + reply.slice(end));
    setReplyMeaning(null);
  }

  async function translateReply() {
    if (!reply.trim()) return;
    setBusy("from");
    setError(false);
    setReplyMeaning(""); // show the result box with a loading state immediately
    try {
      const question = sentence?.meaning || text;
      const final = await translate("from_staff", reply, (sofar) => setReplyMeaning(sofar), question);
      setReplyMeaning(final);
    } catch {
      setReplyMeaning(null);
      setError(true);
    } finally {
      setBusy(null);
    }
  }


  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight">{t("staff.title")}</h1>
        <p className="mt-1 text-[17px] text-muted">{t("staff.lead", { lang: t(`lang.${target.code}`) })}</p>
      </div>

      <div className="space-y-3 rounded-2xl border border-line bg-card p-4">
        <label htmlFor="staff-q" className="block text-[15px] font-bold">
          {t("staff.yourQuestion")}
        </label>
        <textarea
          id="staff-q"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("staff.placeholder")}
          rows={3}
          className="block w-full rounded-xl border-2 border-line bg-surface p-3 text-[18px] outline-none focus:border-link"
        />
        <button
          type="button"
          onClick={makeSentence}
          disabled={!text.trim() || busy !== null}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-sign px-4 text-[18px] font-extrabold text-sign-ink disabled:opacity-60"
        >
          <Icon name="people" size={22} />
          {busy === "to" ? t("staff.working") : t("staff.make", { lang: t(`lang.${target.code}`) })}
        </button>
        {error ? (
          <p role="alert" className="rounded-lg bg-bad-soft p-3 text-[15px] font-semibold text-bad">
            {t("staff.error")}
          </p>
        ) : null}
      </div>

      {sentence ? (
        <div className="rounded-2xl bg-[#0e1116] p-5 text-white">
          <p className="text-[12px] font-extrabold uppercase tracking-widest text-sign">{t("staff.showThis")}</p>
          <p lang={target.code} className="mt-2 min-h-9 text-[30px] font-extrabold leading-tight">
            {sentence.text || <span className="text-[18px] font-semibold text-white/60">{t("staff.working")}</span>}
          </p>
          <p className="mt-3 border-t border-white/15 pt-2 text-[15px] text-white/70">{sentence.meaning}</p>
          {voice && sentence.text && busy !== "to" ? (
            <button
              type="button"
              onClick={() => speak(sentence.text)}
              className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-[17px] font-extrabold text-black"
            >
              <Icon name="speaker" size={22} />
              {t("staff.speak")}
            </button>
          ) : (
            <p className="mt-3 text-[14px] text-white/70">{t("staff.noVoice")}</p>
          )}
        </div>
      ) : null}

      <div className="space-y-3 rounded-2xl border border-line bg-card p-4">
        {canListen ? (
          <button
            type="button"
            onClick={listen}
            className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-xl px-4 text-[18px] font-extrabold ${
              listening ? "bg-[#dc2626] text-white" : "border-2 border-ink"
            }`}
          >
            <Icon name="mic" size={22} />
            {listening ? `${t("staff.listening")} · ${t("staff.stop")}` : t("staff.listen")}
          </button>
        ) : (
          <p className="text-[14px] text-muted">{t("staff.noMic")}</p>
        )}
        <label htmlFor="staff-reply" className="block text-[15px] font-bold">
          {canListen ? t("staff.typeReply") : t("staff.theySaid")}
        </label>
        {SPECIAL_CHARS[target.code] ? (
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1" role="toolbar" aria-label={t("staff.specialChars")}>
            {SPECIAL_CHARS[target.code].map((ch) => (
              <button
                key={ch}
                type="button"
                // Keep the textarea's cursor and keyboard: don't steal focus on press.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insertChar(ch)}
                lang={target.code}
                className="min-h-11 min-w-11 shrink-0 rounded-lg border-2 border-line bg-surface text-[20px] font-bold"
              >
                {ch}
              </button>
            ))}
          </div>
        ) : null}
        <textarea
          ref={replyRef}
          id="staff-reply"
          lang={target.code}
          spellCheck
          autoCapitalize="sentences"
          autoCorrect="on"
          value={reply}
          onChange={(e) => {
            setReply(e.target.value);
            setReplyMeaning(null);
          }}
          placeholder={tIn(target.code, "staffSide.typeHere")}
          rows={3}
          className="block w-full rounded-xl border-2 border-line bg-surface p-3 text-[18px] outline-none focus:border-link"
        />
        <button
          type="button"
          onClick={translateReply}
          disabled={!reply.trim() || busy !== null || listening}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[17px] font-extrabold text-surface disabled:opacity-50"
        >
          <Icon name="globe" size={20} />
          {busy === "from" ? t("staff.working") : t("staff.translate")}
        </button>
        {replyMeaning !== null ? <ReplyMeaning text={replyMeaning} loading={busy === "from"} /> : null}
      </div>

      <div>
        <p className="text-[14px] font-bold uppercase tracking-wider text-muted">{t("staff.phrases")}</p>
        <ul className="mt-2 space-y-2">
          {PHRASES.map((k) => (
            <li key={k}>
              <button
                type="button"
                onClick={() => setSentence({ text: tIn(target.code, `staff.readyMade.${k}`), meaning: t(`staff.readyMade.${k}`) })}
                className="w-full rounded-xl border-2 border-line bg-card px-4 py-3 text-left"
              >
                <span lang={target.code} className="block text-[18px] font-extrabold">
                  {tIn(target.code, `staff.readyMade.${k}`)}
                </span>
                <span className="block text-[14px] text-muted">{t(`staff.readyMade.${k}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Renders the streamed meaning: **exact details** highlighted, [UNCLEAR] shown as an honest warning. */
function ReplyMeaning({ text, loading }: { text: string; loading: boolean }) {
  const { t } = useI18n();
  const unclear = /^\s*\[UNCLEAR\]/i.test(text);
  const body = text.replace(/^\s*\[UNCLEAR\]\s*/i, "");
  const parts = body.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <div
      className={`rounded-xl border-2 p-4 ${unclear ? "border-[#f59e0b] bg-warn-soft" : "border-ok bg-ok-soft"}`}
      aria-live="polite"
      aria-busy={loading}
    >
      <p className={`text-[12px] font-extrabold uppercase tracking-widest ${unclear ? "text-warn" : "text-ok"}`}>
        {unclear ? t("staff.unclear") : t("staff.meaning")}
      </p>
      {body ? (
        <p className="mt-1 text-[22px] font-extrabold leading-snug">
          {parts.map((p, i) =>
            p.startsWith("**") && p.endsWith("**") ? (
              <mark key={i} className="rounded bg-sign px-1 text-sign-ink">
                {p.slice(2, -2)}
              </mark>
            ) : (
              <span key={i}>{p.replace(/\*\*/g, "")}</span>
            ),
          )}
        </p>
      ) : (
        <p className="mt-1 text-[18px] font-semibold text-muted">{t("staff.working")}</p>
      )}
      {unclear && !loading ? <p className="mt-2 text-[16px] font-semibold">{t("staff.unclearHint")}</p> : null}
    </div>
  );
}
