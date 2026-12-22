"use client";
/**
 * Languages: English (the default), Korean and Persian. Persian turns the whole page right to left.
 * The choice is kept on this phone. `tr` reads the current language; every component that shows
 * translated text calls `useLang()` (or renders <T>) so it redraws when the language changes.
 */
import { Fragment, useEffect, useSyncExternalStore } from "react";
import type React from "react";
import { EN, type MessageId } from "./messages-en";
import OTHER from "./messages.json";

export type Lang = "en" | "ko" | "fa";
export const LANGS: { id: Lang; name: string; dir: "ltr" | "rtl" }[] = [
  { id: "en", name: "English", dir: "ltr" },
  { id: "ko", name: "한국어", dir: "ltr" },
  { id: "fa", name: "فارسی", dir: "rtl" },
];
const KEY = "kinsmusic_lang";
const listeners = new Set<() => void>();
let current: Lang = "en";
// The page is first drawn in English (that is what the server made). Right after it starts, it switches to the saved language.
let ready = false;
const shown = (): Lang => (ready ? current : "en");
if (typeof window !== "undefined") {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "ko" || saved === "fa") current = saved;
  } catch {}
}
function apply() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = current === "en" ? "en-CA" : current;
  document.documentElement.dir = current === "fa" ? "rtl" : "ltr";
}
if (typeof window !== "undefined") apply();

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {}
  apply();
  for (const fn of listeners) fn();
}
export function getLang(): Lang {
  return shown();
}
/** Redraws the calling component when the language changes, and returns it. */
export function useLang(): Lang {
  useEffect(() => {
    if (ready) return;
    ready = true;
    apply();
    for (const fn of listeners) fn();
  }, []);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    shown,
    () => "en",
  );
}
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** Persian digits for numbers in Persian text. */
export function digits(value: string | number): string {
  const s = String(value);
  return shown() === "fa" ? s.replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]) : s;
}
/** The text for `id` in the current language, with {name} parts filled in. */
export function tr(id: MessageId, vars?: Record<string, string | number>): string {
  const lang = shown();
  const table = lang === "en" ? EN : (OTHER as Record<string, Record<string, string>>)[lang];
  let text: string = (table && table[id]) || EN[id] || id;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(typeof v === "number" ? digits(v) : v);
  return text;
}
/** Translated text that can sit inside any component, server ones included. */
export function T({ k, vars }: { k: MessageId; vars?: Record<string, string | number> }) {
  useLang();
  return <>{tr(k, vars)}</>;
}

/** Translated text with pieces (links, bold words) put in where {name} stands. */
export function TR({ k, parts }: { k: MessageId; parts: Record<string, React.ReactNode> }) {
  useLang();
  const text = tr(k);
  const out: React.ReactNode[] = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push(text.slice(last, m.index));
    out.push(<Fragment key={m.index}>{parts[m[1]] ?? m[0]}</Fragment>);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

/** "Word: what it means", with the word in bold. */
export function Term({ k }: { k: MessageId }) {
  useLang();
  const text = tr(k);
  const i = text.indexOf(":");
  return i < 0 ? <>{text}</> : <><strong className="text-ink">{text.slice(0, i + 1)}</strong>{text.slice(i + 1)}</>;
}
