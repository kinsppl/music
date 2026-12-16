"use client";

import { useEffect, useSyncExternalStore } from "react";
import { musicApi, refreshQueue, sessionSlug, useGuestAccount } from "@/components/music/live-api";
import { cn } from "@/lib/format";

/*
 * Host mode. A signed-in host gets more control: skip the song playing, jump to any point in it
 * (every phone follows) and remove songs from the queue. A host can switch to Guest mode to see
 * and use the page the way guests do. Everyone else only ever sees Guest mode.
 */
const MODE = "kinsmusic_mode";
let isHost = false;
let mode: "host" | "guest" = "host";
let token = "";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
try {
  if (typeof localStorage !== "undefined" && localStorage.getItem(MODE) === "guest") mode = "guest";
} catch {}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const snapshot = () => (isHost ? mode : "none") as "host" | "guest" | "none";

/** "host" when the host is in Host mode, "guest" when a host switched to Guest mode, "none" for everyone else. */
export function useHostMode() {
  return useSyncExternalStore(subscribe, snapshot, () => "none" as const);
}
/** For code outside React (the music player): is Host mode on right now? */
export const hostModeOn = () => isHost && mode === "host";

export function setHostMode(next: "host" | "guest") {
  mode = next;
  try {
    localStorage.setItem(MODE, next);
  } catch {}
  emit();
}

/** Sends one host action to the server: skip, seek (jump to a second) or remove. */
export async function hostAction(action: "skip" | "seek" | "remove", extra: Record<string, unknown> = {}) {
  if (!hostModeOn() || !token) return false;
  try {
    const d = await musicApi("/api/host/rooms/" + encodeURIComponent(sessionSlug()) + "/control", { action, ...extra }, token);
    refreshQueue();
    return d?.ok === true;
  } catch {
    return false;
  }
}

/** Checks once per sign-in whether this person is a host. */
function useHostCheck() {
  const account = useGuestAccount();
  useEffect(() => {
    token = account.token;
    if (!account.token) {
      if (isHost) {
        isHost = false;
        emit();
      }
      return;
    }
    musicApi("/api/host/me", {}, account.token)
      .then((d) => {
        isHost = d?.host === true;
        emit();
      })
      .catch(() => {});
  }, [account.token]);
}

/** The strip at the top of the page, only for hosts: shows the mode and switches between them. */
export function HostModeBar() {
  useHostCheck();
  const current = useHostMode();
  if (current === "none") return null;
  const host = current === "host";
  return (
    <div className="-mx-4 mt-2 bg-[#000d33] px-4 py-2 text-white md:-mx-6 md:px-6">
      <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-3 md:max-w-[1080px]">
        <p className="min-w-0 text-[13px] leading-[18px]">
          <span className="font-semibold">{host ? "Host mode" : "Guest mode"}</span>
          <span className="text-white/70">{host ? " · you can skip, jump and remove songs" : " · you see what guests see"}</span>
        </p>
        <div role="radiogroup" aria-label="Mode" className="flex shrink-0 rounded-full bg-white/15 p-0.5">
          {(["host", "guest"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={current === m}
              onClick={() => setHostMode(m)}
              className={cn("cursor-pointer rounded-full px-3 py-1 text-[13px] leading-4 font-semibold capitalize", current === m ? "bg-white text-[#000d33]" : "text-white/80")}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
