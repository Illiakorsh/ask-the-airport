"use client";
import { useEffect, useRef, useState } from "react";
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

export function Staff({ airport, initialText }: { airport: AirportProfile; initialText: string }) {
  const { t, locale } = useI18n();
  const target = airport.localLanguage;
  const [text, setText] = useState(initialText);
  const [sentence, setSentence] = useState<{ text: string; meaning: string } | null>(null);
  const [busy, setBusy] = useState<"to" | "from" | null>(null);
  const [error, setError] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [listening, setListening] = useState(false);
  const [reply, setReply] = useState("");
  const [replyMeaning, setReplyMeaning] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);

  // Detect support once on the client; hide controls instead of failing.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- feature detection after mount */
    setCanSpeak(typeof window !== "undefined" && "speechSynthesis" in window);
    setCanListen(getRecognition() !== null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follow a new question passed from Ask
    setText(initialText);
  }, [initialText]);

  async function translate(mode: "to_staff" | "from_staff", input: string) {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, text: input, to: mode === "to_staff" ? target.code : locale }),
    });
    const d = await res.json();
    if (!res.ok || !d.text) throw new Error();
    return d.text as string;
  }

  async function makeSentence() {
    if (!text.trim()) return;
    setBusy("to");
    setError(false);
    try {
      setSentence({ text: await translate("to_staff", text), meaning: text });
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  function speak(s: string) {
    if (!canSpeak) return;
    const u = new SpeechSynthesisUtterance(s);
    u.lang = target.speechTag;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(target.code));
    if (voice) u.voice = voice;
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

  async function translateReply() {
    if (!reply.trim()) return;
    setBusy("from");
    setError(false);
    try {
      setReplyMeaning(await translate("from_staff", reply));
    } catch {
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
          <p lang={target.code} className="mt-2 text-[30px] font-extrabold leading-tight">
            {sentence.text}
          </p>
          <p className="mt-3 border-t border-white/15 pt-2 text-[15px] text-white/70">{sentence.meaning}</p>
          {canSpeak ? (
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
        <textarea
          id="staff-reply"
          lang={target.code}
          value={reply}
          onChange={(e) => {
            setReply(e.target.value);
            setReplyMeaning(null);
          }}
          placeholder={t("staff.replyPlaceholder", { lang: t(`lang.${target.code}`) })}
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
        {replyMeaning ? (
          <div className="rounded-xl border-2 border-ok bg-ok-soft p-4" aria-live="polite">
            <p className="text-[12px] font-extrabold uppercase tracking-widest text-ok">{t("staff.meaning")}</p>
            <p className="mt-1 text-[22px] font-extrabold leading-snug">{replyMeaning}</p>
          </div>
        ) : null}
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
