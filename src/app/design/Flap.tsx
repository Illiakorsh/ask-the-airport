"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Split-flap text: when `value` changes, each changed character flips through a few random
 * characters before settling, like a departure board. No animation under prefers-reduced-motion.
 */
const CHARSET = "0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export function Flap({ value, cell, flipping }: { value: string; cell: string; flipping?: string }) {
  const [shown, setShown] = useState(value);
  const [busy, setBusy] = useState<boolean[]>([]);
  const prev = useRef(value);
  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === value) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setShown(value), 0);
      return () => clearTimeout(t);
    }
    const len = Math.max(from.length, value.length);
    const timers: number[] = [];
    for (let i = 0; i < len; i++) {
      if (from[i] === value[i]) continue;
      const flips = 4 + i * 2;
      for (let k = 0; k <= flips; k++) {
        timers.push(
          window.setTimeout(() => {
            setShown((s) => {
              const arr = s.padEnd(len, " ").split("");
              arr[i] = k === flips ? (value[i] ?? " ") : CHARSET[Math.floor(Math.random() * (value[i] === ":" ? 1 : CHARSET.length))];
              return arr.join("");
            });
            setBusy((b) => {
              const n = [...b];
              n[i] = k !== flips;
              return n;
            });
          }, k * 70),
        );
      }
    }
    return () => timers.forEach(clearTimeout);
  }, [value]);
  return (
    <span aria-label={value} role="text">
      {shown.split("").map((ch, i) => (
        <span key={i} aria-hidden className={`${cell} ${busy[i] && flipping ? flipping : ""}`}>
          {ch === " " ? "\u00a0" : ch}
        </span>
      ))}
    </span>
  );
}

/** Flips from `from` to `to` shortly after mount and whenever `replay` changes. */
export function useStatusChange<T>(from: T, to: T, replay: number, delay = 1400) {
  const [v, setV] = useState(from);
  useEffect(() => {
    const reset = window.setTimeout(() => setV(from), 0);
    const t = window.setTimeout(() => setV(to), delay);
    return () => {
      clearTimeout(reset);
      clearTimeout(t);
    };
  }, [replay, from, to, delay]);
  return v;
}
