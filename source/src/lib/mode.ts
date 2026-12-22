"use client";

// Which queue the player shows: "live" follows the show's shared queue; "mine" is the person's own queue (needs sign-up).
import { useSyncExternalStore } from "react";

export type Mode = "live" | "mine";
const KEY = "kinsmusic_mode";
const listeners = new Set<() => void>();
let current: Mode | null = null;
let ready = false;

function read(): Mode {
  if (current) return current;
  try {
    current = localStorage.getItem(KEY) === "mine" ? "mine" : "live";
  } catch {
    current = "live";
  }
  return current;
}

export function setMode(m: Mode) {
  current = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {}
  listeners.forEach((l) => l());
}

/** The first render is always "live", the same as the page built on the server, so React can attach to it; the saved mode follows right after. */
export function useMode(): Mode {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      if (!ready) {
        ready = true;
        queueMicrotask(() => listeners.forEach((x) => x()));
      }
      return () => listeners.delete(l);
    },
    () => (ready ? read() : "live"),
    () => "live",
  );
}
