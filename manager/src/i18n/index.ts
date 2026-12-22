import { useEffect, useState } from "react";
import en from "./en";
import fr from "./fr";

export type Locale = "en" | "fr";
export type TranslationParams = Record<string, string | number>;

const MESSAGES: Record<Locale, Record<string, unknown>> = {
  en,
  fr,
};

const STORAGE_KEY = "govpt_manager_locale";
const DEFAULT_LOCALE: Locale = "en";

function getInitialLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === "en" || saved === "fr" ? saved : DEFAULT_LOCALE;
}

let currentLocale: Locale = getInitialLocale();
const listeners = new Set<(locale: Locale) => void>();

function syncDocumentLang(locale: Locale): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

syncDocumentLang(currentLocale);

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

export function t(key: string, params?: TranslationParams): string {
  let value =
    resolveKey(MESSAGES[currentLocale], key) ??
    resolveKey(MESSAGES[DEFAULT_LOCALE], key) ??
    resolveKey(MESSAGES.fr, key) ??
    key;

  if (params) {
    for (const [k, v] of Object.entries(params)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }

  return value;
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(nextLocale: Locale): void {
  if (nextLocale === currentLocale) return;
  currentLocale = nextLocale;
  syncDocumentLang(nextLocale);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, nextLocale);
  }
  listeners.forEach((fn) => fn(nextLocale));
}

export function toggleLocale(): void {
  setLocale(currentLocale === "en" ? "fr" : "en");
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
    toggleLocale,
    t,
  };
}