import "server-only";

import type { Activity, Kinsperson, Place } from "@/lib/types";
import { activities, activitiesFor, findActivity, findKinsperson, kinspeople, places } from "./mock";

/**
 * Data access layer for Server Components.
 *
 * Connecting Supabase later means replacing these bodies with queries — the
 * pages don't change. Public reads (kinspeople, places) can use `'use cache'`
 * + `cacheLife()` so they stay in the prerendered shell.
 *
 * Member-specific state (saved, messages, bookings) lives in the browser for
 * the demo — see src/lib/demo-store.ts.
 */

export async function listKinspeople(): Promise<Kinsperson[]> {
  return kinspeople;
}

export async function getKinsperson(slug: string): Promise<Kinsperson | null> {
  return findKinsperson(slug) ?? null;
}

export async function listActivities(): Promise<Activity[]> {
  return activities;
}

export async function getActivity(id: string): Promise<Activity | null> {
  return findActivity(id) ?? null;
}

export async function listActivitiesFor(slug: string): Promise<Activity[]> {
  return activitiesFor(slug);
}

export async function listPlaces(): Promise<Place[]> {
  return places;
}
