"use client";

import { useSyncExternalStore } from "react";
import { addDays, firstName, toISODate } from "@/lib/format";
import { findKinsperson } from "@/lib/data/mock";
import { AGREEMENT_VERSION } from "@/lib/agreements";
import { reviewActivity, type ActivityInput, type ReviewCheck } from "@/lib/place-review";
import type { Booking, BookingDraft, HostActivity, HostProfile, Message, Thread } from "@/lib/types";

/*
 * Member state for the Phase 1 preview — saved kinspeople, message threads
 * and bookings — kept in this browser (localStorage) so the whole flow is
 * clickable without a backend. Each table maps to a Supabase table later;
 * swap these actions for Server Actions when it's connected.
 *
 * Reads return `null` on the server and during hydration, so screens render a
 * skeleton first and never mismatch.
 */

export interface DemoState {
  version: 1;
  saved: string[];
  threads: Record<string, Thread>;
  bookings: Booking[];
  draft: BookingDraft | null;
  blocked: string[];
  /** Set once the member switches on hosting (docs/host-onboarding.md). */
  host?: HostProfile | null;
  /** Activities submitted by hosts — this member's and, for the admin queue demo, others'. */
  hostActivities?: HostActivity[];
}

const KEY = "kinspeople-demo-v1";

const listeners = new Set<() => void>();
let state: DemoState | null = null;

function iso(ms: number) {
  return new Date(ms).toISOString();
}

function randomPin() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/** Other hosts' submissions, so the admin queue has something in it. */
function seedHostActivities(now: number): HostActivity[] {
  const make = (id: string, hostName: string, hoursAgo: number, input: ActivityInput): HostActivity => {
    const at = new Date(now - hoursAgo * 3_600_000);
    const { place, decision } = reviewActivity(input, at);
    return {
      id,
      hostName,
      ...input,
      place: place ?? { kind: "search" },
      status: decision.outcome === "approved" ? "live" : "in_review",
      history: [decision],
      createdAt: at.toISOString(),
      hostConfirmedAt: at.toISOString(),
    };
  };
  return [
    make("ha-rooftop", "Jordan K.", 3, {
      title: "Rooftop chat with city views",
      category: "Coffee and chat",
      summary: "Easy conversation on a rooftop patio with a view of the skyline.",
      minutes: 90,
      mapsUrl: "https://www.google.com/maps/place/The+Broadview+Hotel/@43.6588,-79.3497,17z",
    }),
    make("ha-walk", "Alex R.", 6, {
      title: "Quiet neighbourhood walk",
      category: "Walks",
      summary: "A slow walk around the side streets, chatting about anything.",
      minutes: 60,
      mapsUrl: "https://www.google.com/maps?q=43.6629,-79.4157",
    }),
    make("ha-ago", "Nina S.", 26, {
      title: "Sketching at the AGO",
      category: "Museums",
      summary: "Bring a sketchbook or just watch. We draw a few pieces and talk about them.",
      minutes: 120,
      mapsUrl: "https://www.google.com/maps/place/Art+Gallery+of+Ontario/@43.6536,-79.3925,17z",
    }),
  ];
}

function seed(now: number): DemoState {
  const today = toISODate(new Date(now));
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return Math.min(d.getTime(), now - 60_000);
  };
  const msg = (id: string, from: Message["from"], text: string, ms: number): Message => ({ id, from, text, at: iso(ms) });

  return {
    version: 1,
    saved: ["maya-patel", "omar-haddad", "priya-nair"],
    blocked: [],
    host: null,
    hostActivities: seedHostActivities(now),
    draft: null,
    threads: {
      "maya-patel": {
        slug: "maya-patel",
        unread: true,
        messages: [
          msg("m2", "me", "Hi Maya! Would you be up for the library cafe this week?", at(1, 11, 20)),
          msg("m3", "them", "Saturday at 2 pm works for me.", at(1, 15, 5)),
        ],
      },
      "omar-haddad": {
        slug: "omar-haddad",
        unread: true,
        messages: [
          msg("m4", "me", "Hi Omar, could we practise English conversation over coffee?", at(4, 18, 10)),
          msg("m5", "them", "Happy to meet at the library cafe.", at(4, 19, 2)),
        ],
      },
    },
    bookings: [
      {
        id: "b-maya",
        slug: "maya-patel",
        date: addDays(today, 7),
        start: 14 * 60,
        minutes: 60,
        placeId: "reference-library",
        note: "Looking forward to a quiet chat.",
        status: "confirmed",
        createdAt: iso(now - 2 * 86_400_000),
        pin: randomPin(),
        theirPin: randomPin(),
      },
      {
        id: "b-omar",
        slug: "omar-haddad",
        date: addDays(today, 2),
        start: 13 * 60,
        minutes: 60,
        placeId: "mel-lastman",
        note: "",
        status: "expired",
        createdAt: iso(now - 30 * 3_600_000),
        pin: randomPin(),
        theirPin: randomPin(),
      },
      {
        id: "b-leah",
        slug: "leah-brooks",
        date: addDays(today, -10),
        start: 10 * 60,
        minutes: 90,
        placeId: "trinity-bellwoods",
        note: "A slow walk and French practice.",
        status: "completed",
        createdAt: iso(now - 13 * 86_400_000),
        pin: randomPin(),
        theirPin: randomPin(),
        startedAt: iso(now - 10 * 86_400_000),
        myFeedback: { rating: 5, text: "Lovely morning walk." },
        theirFeedback: true,
      },
    ],
  };
}

/** Drops anyone who is no longer a Kinsperson (e.g. a removed profile) from saved demo data. */
function withoutRemovedPeople(s: DemoState): DemoState {
  const known = (slug: string) => Boolean(findKinsperson(slug));
  return {
    ...s,
    saved: s.saved.filter(known),
    blocked: s.blocked.filter(known),
    threads: Object.fromEntries(Object.entries(s.threads).filter(([slug]) => known(slug))),
    bookings: s.bookings.filter((b) => known(b.slug)),
    draft: s.draft && known(s.draft.slug) ? s.draft : null,
  };
}

function load(): DemoState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed?.version === 1) {
        // Saved before host onboarding existed: add its fields.
        return withoutRemovedPeople({ host: null, hostActivities: seedHostActivities(Date.now()), ...parsed });
      }
    }
  } catch {
    // Private mode / blocked storage: fall through to a fresh seed.
  }
  return seed(Date.now());
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked — the demo still works for this tab.
  }
}

function getSnapshot(): DemoState {
  if (!state) state = load();
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    state = load();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function update(recipe: (draft: DemoState) => DemoState) {
  state = recipe(getSnapshot());
  persist();
  for (const listener of listeners) listener();
}

/** The demo state, or `null` on the server / before hydration. */
export function useDemo(): DemoState | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

/* ---------------------------------- Clock --------------------------------- */

const clockListeners = new Set<() => void>();
let nowValue = 0;
let timer: number | undefined;

function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  if (timer === undefined) {
    timer = window.setInterval(() => {
      nowValue = Date.now();
      for (const l of clockListeners) l();
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (!clockListeners.size && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

/** Current time, ticking every second; `null` on the server. */
export function useNow(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => nowValue || (nowValue = Date.now()),
    () => null,
  );
}

/* --------------------------------- Actions -------------------------------- */

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function toggleSaved(slug: string) {
  update((s) => ({
    ...s,
    saved: s.saved.includes(slug) ? s.saved.filter((x) => x !== slug) : [...s.saved, slug],
  }));
}

export function markThreadRead(slug: string) {
  const thread = getSnapshot().threads[slug];
  if (!thread?.unread) return;
  update((s) => ({ ...s, threads: { ...s.threads, [slug]: { ...thread, unread: false } } }));
}

function appendMessage(slug: string, from: Message["from"], text: string, unread: boolean) {
  update((s) => {
    const thread = s.threads[slug] ?? { slug, messages: [], unread: false };
    const message: Message = { id: uid("m"), from, text, at: new Date().toISOString() };
    return { ...s, threads: { ...s.threads, [slug]: { ...thread, unread, messages: [...thread.messages, message] } } };
  });
}

export function sendMessage(slug: string, text: string) {
  appendMessage(slug, "me", text.trim(), false);
}

const CANNED_REPLIES = [
  "Hi! Thanks for reaching out. That sounds lovely. Happy to meet somewhere busy and easy to find.",
  "That works for me. Feel free to send a request for the time you have in mind.",
  "Sounds great! See you there.",
];

/** Demo: the kinsperson replies (lifts the 3-message limit). */
export function simulateReply(slug: string, viewing: boolean) {
  const theirs = getSnapshot().threads[slug]?.messages.filter((m) => m.from === "them").length ?? 0;
  appendMessage(slug, "them", CANNED_REPLIES[theirs % CANNED_REPLIES.length]!, !viewing);
}

export function blockKinsperson(slug: string) {
  update((s) => ({ ...s, blocked: s.blocked.includes(slug) ? s.blocked : [...s.blocked, slug] }));
}

export function unblockKinsperson(slug: string) {
  update((s) => ({ ...s, blocked: s.blocked.filter((x) => x !== slug) }));
}

export function setDraft(draft: BookingDraft) {
  update((s) => ({ ...s, draft }));
}

/** Sends the request in the draft; returns the new booking's id. */
export function createBooking(draft: BookingDraft): string {
  const id = uid("b");
  const booking: Booking = {
    ...draft,
    id,
    status: "requested",
    createdAt: new Date().toISOString(),
    pin: randomPin(),
    theirPin: randomPin(),
    guestAgreement: { version: AGREEMENT_VERSION, at: new Date().toISOString() },
  };
  update((s) => ({ ...s, draft: null, bookings: [booking, ...s.bookings] }));
  return id;
}

export function updateBooking(id: string, patch: Partial<Booking>) {
  update((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
}

/** Demo: the kinsperson accepts (chat opens with a system-style hello). */
export function simulateAccept(id: string) {
  const booking = getSnapshot().bookings.find((b) => b.id === id);
  if (!booking) return;
  updateBooking(id, { status: "confirmed", hostAgreement: { version: AGREEMENT_VERSION, at: new Date().toISOString() } });
  const kin = findKinsperson(booking.slug);
  appendMessage(
    booking.slug,
    "them",
    `Hi${kin ? `, ${firstName(kin.name)} here` : ""}! I accepted your request. See you at the meeting place. I'll be near the main entrance.`,
    true,
  );
}

/* ------------------------------ Host onboarding ----------------------------- */

/** Switches on hosting after the phone is verified and the host agreement accepted. */
export function becomeHost(profile: Omit<HostProfile, "agreement" | "phoneVerifiedAt">) {
  const at = new Date().toISOString();
  update((s) => ({ ...s, host: { ...profile, phoneVerifiedAt: at, agreement: { version: AGREEMENT_VERSION, at } } }));
}

/** Runs the automatic check; live if it passes, otherwise into the admin queue. */
export function submitHostActivity(input: ActivityInput, hostName: string): { id: string; checks: ReviewCheck[]; live: boolean } {
  const { place, checks, decision } = reviewActivity(input);
  const id = uid("ha");
  const activity: HostActivity = {
    id,
    hostName,
    ...input,
    place: place ?? { kind: "search" },
    status: decision.outcome === "approved" ? "live" : "in_review",
    history: [decision],
    createdAt: decision.at,
    hostConfirmedAt: decision.at,
  };
  update((s) => ({ ...s, hostActivities: [activity, ...(s.hostActivities ?? [])] }));
  return { id, checks, live: activity.status === "live" };
}

/** An admin approves or rejects an escalated activity (or takes down an approved one). */
export function adminDecide(id: string, outcome: "approved" | "rejected", note: string) {
  update((s) => ({
    ...s,
    hostActivities: (s.hostActivities ?? []).map((a) =>
      a.id === id
        ? {
            ...a,
            status: outcome === "approved" ? "live" : "not_approved",
            history: [...a.history, { by: "admin", outcome, reasons: [], note: note.trim() || undefined, at: new Date().toISOString() }],
          }
        : a,
    ),
  }));
}

export function resetDemo() {
  state = seed(Date.now());
  persist();
  for (const listener of listeners) listener();
}
