"use client";
import { useEffect, useId, useState } from "react";

export const isClock = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Digits typed so far -> "H", "HH", "HH:M", "HH:MM" (colon inserted automatically). */
function shape(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}

/** On leaving the field, complete short forms: "9" -> 09:00, "14" -> 14:00, "930" -> 09:30. */
function complete(s: string): string {
  const d = s.replace(/\D/g, "");
  if (d.length === 1 || d.length === 2) return `${d.padStart(2, "0")}:00`;
  if (d.length === 3) return `0${d[0]}:${d.slice(1)}`;
  return s;
}

/**
 * 24-hour HH:MM field instead of a native time input, so no device ever shows AM/PM.
 * Numeric keypad, colon added while typing, 00:00 to 23:59 enforced (the form will not submit otherwise).
 * `onChange` receives the text as typed; check it with isClock() before using it.
 */
export function TimeInput({
  value,
  onChange,
  invalidLabel,
  className = "",
  required,
  ...rest
}: {
  value: string;
  onChange: (v: string) => void;
  invalidLabel: string;
  className?: string;
  required?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type">) {
  const [touched, setTouched] = useState(false);
  const bad = value !== "" && !isClock(value);
  const showBad = touched && bad;
  const id = useId();
  useEffect(() => {
    if (value === "") setTouched(false);
  }, [value]);
  return (
    <>
      <input
        {...rest}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="next"
        placeholder="HH:MM"
        maxLength={5}
        pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
        required={required}
        title={invalidLabel}
        value={value}
        aria-invalid={showBad || undefined}
        aria-describedby={showBad ? id : undefined}
        onChange={(e) => onChange(shape(e.target.value))}
        onBlur={(e) => {
          setTouched(true);
          const c = complete(e.target.value);
          if (c !== e.target.value) onChange(c);
          rest.onBlur?.(e);
        }}
        className={`${className} tabular ${showBad ? "!border-bad" : ""}`}
      />
      {showBad ? (
        <span id={id} role="alert" className="mt-1 block text-[13px] font-bold tracking-normal normal-case text-bad">
          {invalidLabel}
        </span>
      ) : null}
    </>
  );
}
