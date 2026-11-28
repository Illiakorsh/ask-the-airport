"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Split-flap text. When `value` changes from one real value to another (a new time or gate), each
 * changed character flips through a few characters once and settles: under half a second in total.
 * First appearance never animates. Under prefers-reduced-motion the new value simply replaces the old.
 */
const DIGITS = "0123456789";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const STEP_MS = 55;

export function Flap({ value, className }: { value: string; className?: string }) {
  const [shown, setShown] = useState(value);
  const [busy, setBusy] = useState<boolean[]>([]);
  const prev = useRef(value);

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    if (from === value) return;
    const timers: number[] = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !from || !value) {
      timers.push(window.setTimeout(() => setShown(value), 0));
      return () => timers.forEach(clearTimeout);
    }
    const len = Math.max(from.length, value.length);
    for (let i = 0; i < len; i++) {
      if (from[i] === value[i]) continue;
      const target = value[i] ?? " ";
      const pool = /\d/.test(target) ? DIGITS : /[A-Z]/i.test(target) ? LETTERS : target;
      const flips = 3 + Math.min(i, 4);
      for (let k = 0; k <= flips; k++) {
        timers.push(
          window.setTimeout(() => {
            setShown((s) => {
              const arr = s.padEnd(len, " ").split("");
              arr[i] = k === flips ? target : pool[Math.floor(Math.random() * pool.length)];
              return arr.join("").trimEnd() || " ";
            });
            setBusy((b) => {
              const n = [...b];
              n[i] = k !== flips;
              return n;
            });
          }, k * STEP_MS),
        );
      }
    }
    return () => timers.forEach(clearTimeout);
  }, [value]);

  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>
        {shown.split("").map((ch, i) => (
          <span key={i} className={`flap-cell ${busy[i] ? "flapping" : ""}`}>
            {ch === " " ? " " : ch}
          </span>
        ))}
      </span>
    </span>
  );
}
