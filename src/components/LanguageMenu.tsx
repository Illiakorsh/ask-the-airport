"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "@/lib/types";
import { LOCALES } from "@/i18n";
import { Icon } from "./Icon";

/**
 * Language switcher: our own popover instead of a native select, so it follows the app's theme.
 * ARIA listbox pattern: the button opens it (aria-haspopup="listbox"); focus moves to the listbox,
 * which tracks the active option with aria-activedescendant; Up/Down/Home/End move, Enter/Space
 * choose, Escape or Tab closes, and focus returns to the button.
 */
export function LanguageMenu({ locale, setLocale, label }: { locale: Locale; setLocale: (l: Locale) => void; label: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const current = LOCALES.findIndex((l) => l.code === locale);

  const show = () => {
    setActive(Math.max(0, current));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus();
  };
  const choose = (i: number) => {
    setLocale(LOCALES[i].code);
    close();
  };

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onKey(e: React.KeyboardEvent) {
    const n = LOCALES.length;
    if (e.key === "ArrowDown") setActive((a) => (a + 1) % n);
    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + n) % n);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Enter" || e.key === " ") choose(active);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") return close(false);
    else return;
    e.preventDefault();
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${LOCALES[current]?.label ?? locale}`}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
        className="flex min-h-10 items-center gap-1.5 rounded-full border-2 border-line bg-card/70 px-3 text-[15px] font-extrabold"
        data-lang-button
      >
        <Icon name="globe" size={18} />
        <span aria-hidden>{locale.toUpperCase()}</span>
        <Icon name="chevron" size={14} className={`transition-transform ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>
      {open ? (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onKey}
          className="paper rise-in absolute top-[calc(100%+8px)] right-0 z-50 w-56 overflow-hidden border-2 border-ink p-1.5 outline-none"
          data-lang-menu
        >
          {LOCALES.map((l, i) => {
            const selected = l.code === locale;
            return (
              <li
                key={l.code}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={selected}
                lang={l.code}
                onClick={() => choose(i)}
                onPointerMove={() => setActive(i)}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-[16px] font-bold ${i === active ? "bg-ink text-card" : "text-ink"}`}
              >
                <span className={`display-num w-8 shrink-0 text-[15px] ${i === active ? "" : "text-muted"}`}>{l.code.toUpperCase()}</span>
                <span className="flex-1">{l.label}</span>
                {selected ? <Icon name="tick" size={18} strokeWidth={3} className="shrink-0" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
