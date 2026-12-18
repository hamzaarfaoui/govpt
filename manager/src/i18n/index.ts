import { useEffect, useState } from "react";
import en from "./en";
import fr from "./fr";

export type Locale = "fr" | "en";

const MESSAGES: Record<Locale, Record<string, unknown>> = {
  fr,
  en,
};

const STORAGE_KEY = "govpt_manager_locale";

function getInitialLocale(): Locale {
  if (typeof window === "undefined") return "fr";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === "en" || saved === "fr" ? saved : "fr";
}

let currentLocale: Locale = getInitialLocale();
const listeners = new Set<(locale: Locale) => void>();

function resolveKey(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== "object" || !(part in cur)) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

export function t(key: string): string {
  return (
    resolveKey(MESSAGES[currentLocale], key) ??
    resolveKey(MESSAGES.fr, key) ??
    resolveKey(MESSAGES.en, key) ??
    key
  );
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(nextLocale: Locale): void {
  if (nextLocale === currentLocale) return;
  currentLocale = nextLocale;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, nextLocale);
  }
  listeners.forEach((fn) => fn(nextLocale));
}

export function useI18n() {
  const [locale, setLocalState] = useState<Locale>(currentLocale);

  useEffect(() => {
    const handler = (next: Locale) => setLocalState(next);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  return {
    locale,
    setLocale,
    t,
  };
}