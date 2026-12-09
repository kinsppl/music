/**
 * Domain types for Kinspeople (Phase 1: browse, message, book).
 *
 * These mirror the tables we expect in Supabase later (kinspeople, reviews,
 * places, threads/messages, bookings). Keep them serialisable — they cross
 * from Server to Client Components as props and live in localStorage in the
 * demo.
 */

export type Pronouns = "he/him" | "she/her" | "they/them";

export type ActivityCategory = "Coffee and chat" | "Walks" | "Language practice" | "Board games" | "Museums";

/** Two-stop gradient for placeholder portraits until real photos exist. */
export type Palette = readonly [from: string, to: string];

/** Opening hours as 24h whole hours; `null` = unavailable that day. */
export type DayWindow = readonly [startHour: number, endHour: number] | null;

/** Index 0 = Sunday … 6 = Saturday (Date#getDay). */
export type WeeklyAvailability = readonly [DayWindow, DayWindow, DayWindow, DayWindow, DayWindow, DayWindow, DayWindow];

export interface Review {
  id: string;
  author: string;
  city: string;
  /** 1–5. */
  rating: number;
  /** Relative label from the design ("2 days ago"); a timestamp once real. */
  when: string;
  text: string;
}

export interface Kinsperson {
  id: string;
  slug: string;
  name: string;
  pronouns: Pronouns;
  /** Age in years (18+). */
  age: number;
  /** One-line, LinkedIn-style summary shown in the People list. */
  headline: string;
  /** Neighbourhood shown on cards, e.g. "The Annex". */
  area: string;
  /** Longer place label on the profile, e.g. "Downtown Toronto". */
  areaLong: string;
  /** GTA launch area (src/lib/areas.ts) this kinsperson belongs to. */
  areaSlug: string;
  /** Whole Canadian dollars per hour. */
  price: number;
  rating: number;
  reviewCount: number;
  kinshipCount: number;
  languages: string[];
  about: string;
  goodFor: ActivityCategory[];
  availability: WeeklyAvailability;
  replyTime: string;
  verified: boolean;
  reviews: Review[];
  /** Public photo URL (e.g. /kinspeople/maya-patel.jpg). Initials until set. */
  photo?: string;
  palette: Palette;
}

/**
 * What people book: an activity a Kinsperson hosts, priced at their hourly
 * rate for its length. People buy the activity, not the person.
 */
export interface Activity {
  id: string;
  kinspersonSlug: string;
  title: string;
  category: ActivityCategory;
  summary: string;
  /** Suggested length in minutes (60–240, 15-minute steps). */
  minutes: number;
  /** Suggested approved meeting place. */
  placeId: string;
}

export interface Place {
  id: string;
  name: string;
  address: string;
  kind: string;
  hours: string;
  /** Position on the mock map, 0–100. */
  x: number;
  y: number;
}

export interface CurrentUser {
  id: string;
  name: string;
  city: string;
  email: string;
  card: { brand: string; last4: string; expires: string };
}

/* --------------------------------- Messages -------------------------------- */

export interface Message {
  id: string;
  from: "me" | "them";
  text: string;
  /** ISO timestamp. */
  at: string;
}

export interface Thread {
  slug: string;
  messages: Message[];
  unread: boolean;
}

/* --------------------------------- Bookings -------------------------------- */

export type BookingStatus =
  | "requested" // waiting for the kinsperson (24 h)
  | "confirmed"
  | "declined"
  | "expired"
  | "cancelled"
  | "live" // started with matching PINs
  | "ended" // time is up, waiting for feedback
  | "completed"; // both feedbacks in, payment released

export interface TimeChange {
  /** Proposed new total length in minutes. */
  minutes: number;
  status: "pending" | "declined";
  requestedAt: string;
}

export interface Booking {
  id: string;
  slug: string;
  activityId?: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Minutes after midnight. */
  start: number;
  /** Length in minutes (60–240, 15-minute steps). */
  minutes: number;
  placeId: string;
  note: string;
  status: BookingStatus;
  createdAt: string;
  /** The member's PIN, shown to the kinsperson when they meet. */
  pin: string;
  /** The kinsperson's PIN (only used to simulate them in the demo). */
  theirPin: string;
  startedAt?: string;
  change?: TimeChange;
  myFeedback?: { rating: number; text: string };
  theirFeedback?: boolean;
  cancelReason?: string;
  /** Guest accepted the guest agreement when sending (src/lib/agreements.ts). */
  guestAgreement?: AgreementRecord;
  /** Host re-accepted the host agreement when accepting the request. */
  hostAgreement?: AgreementRecord;
}

/** The booking form between "Details" and "Review and pay". */
export interface BookingDraft {
  slug: string;
  /** The activity being booked, when the request started from one. */
  activityId?: string;
  date: string;
  start: number;
  minutes: number;
  placeId: string;
  note: string;
}

/* ------------------------------ Host onboarding ----------------------------- */
// See docs/host-onboarding.md for the rules these model.

/** Someone accepted an agreement (src/lib/agreements.ts) at a version. */
export interface AgreementRecord {
  version: string;
  at: string;
}

/** A member who switched on hosting: verified GTA mobile + host agreement. */
export interface HostProfile {
  /** E.164, e.g. +14165550123. */
  phone: string;
  phoneVerifiedAt: string;
  headline: string;
  languages: string[];
  agreement: AgreementRecord;
}

/** What we could read from a Google Maps link (src/lib/place-review.ts). */
export interface MapsPlace {
  /** place = a named place; pin = bare coordinates; search = a text search; short = maps.app.goo.gl link. */
  kind: "place" | "pin" | "search" | "short";
  name?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
}

export type ReviewOutcome = "approved" | "escalated" | "rejected";

/** One step in an activity's review: the automatic check, then (if escalated) an admin. */
export interface ReviewDecision {
  by: "ai" | "admin";
  outcome: ReviewOutcome;
  reasons: string[];
  note?: string;
  at: string;
}

export type HostActivityStatus = "live" | "in_review" | "not_approved";

/** An activity a host submitted. Goes live only after the automatic check or an admin approves it. */
export interface HostActivity {
  id: string;
  hostName: string;
  title: string;
  category: ActivityCategory;
  summary: string;
  minutes: number;
  mapsUrl: string;
  place: MapsPlace;
  status: HostActivityStatus;
  history: ReviewDecision[];
  createdAt: string;
  /** The host confirmed this activity is platonic and happens only at this public place. */
  hostConfirmedAt: string;
}
