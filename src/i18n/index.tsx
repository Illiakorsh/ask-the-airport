"use client";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import en from "./en.json";
import sk from "./sk.json";
import uk from "./uk.json";
import de from "./de.json";
import fr from "./fr.json";
import es from "./es.json";
import zh from "./zh.json";
import it from "./it.json";
import pl from "./pl.json";
import pt from "./pt.json";
import cs from "./cs.json";
import hu from "./hu.json";
import tr from "./tr.json";
import type { Locale } from "@/lib/types";

type Dict = { [k: string]: string | Dict };
const DICTS: Record<Locale, Dict> = { en, sk, uk, de, fr, es, zh, it, pl, pt, cs, hu, tr } as Record<Locale, Dict>;

export const LOCALES: { code: Locale; label: string; speechTag: string }[] = [
  { code: "en", label: "English", speechTag: "en-GB" },
  { code: "sk", label: "Slovenčina", speechTag: "sk-SK" },
  { code: "uk", label: "Українська", speechTag: "uk-UA" },
  { code: "de", label: "Deutsch", speechTag: "de-AT" },
  { code: "fr", label: "Français", speechTag: "fr-FR" },
  { code: "es", label: "Español", speechTag: "es-ES" },
  { code: "zh", label: "中文", speechTag: "zh-CN" },
  { code: "it", label: "Italiano", speechTag: "it-IT" },
  { code: "pl", label: "Polski", speechTag: "pl-PL" },
  { code: "pt", label: "Português", speechTag: "pt-PT" },
  { code: "cs", label: "Čeština", speechTag: "cs-CZ" },
  { code: "hu", label: "Magyar", speechTag: "hu-HU" },
  { code: "tr", label: "Türkçe", speechTag: "tr-TR" },
];

function lookup(d: Dict, key: string): string | undefined {
  let cur: string | Dict | undefined = d;
  for (const part of key.split(".")) {
    if (!cur || typeof cur === "string") return undefined;
    cur = cur[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

export type T = (key: string, vars?: Record<string, string | number>) => string;

const Ctx = createContext<{ locale: Locale; t: T }>({ locale: "en", t: (k) => k });

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = useCallback<T>(
    (key, vars) => {
      let s = lookup(DICTS[locale], key) ?? lookup(DICTS.en, key) ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [locale],
  );
  const value = useMemo(() => ({ locale, t }), [locale, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  return useContext(Ctx);
}

/** A string in a specific locale (e.g. a ready-made phrase in the airport's language). */
export function tIn(locale: Locale, key: string): string {
  return lookup(DICTS[locale], key) ?? lookup(DICTS.en, key) ?? key;
}

/** True if a key exists (in any locale), for optional variant strings. */
export function hasKey(key: string) {
  return lookup(DICTS.en, key) !== undefined;
}
