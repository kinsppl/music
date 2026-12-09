"use client";

import { useSyncExternalStore } from "react";
import { SIGNED_IN_FLAG } from "@/lib/auth";

const noop = () => () => {};

/**
 * Whether this browser has a session (from the readable flag cookie), or
 * `null` on the server and during hydration. UI only — access is enforced by
 * src/proxy.ts on the server.
 */
export function useSignedIn(): boolean | null {
  return useSyncExternalStore(
    noop,
    () => document.cookie.split("; ").some((c) => c === `${SIGNED_IN_FLAG}=1`),
    () => null,
  );
}
