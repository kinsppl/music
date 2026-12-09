import { addDays, formatHour, formatTime, parseISODate } from "@/lib/format";
import type { Booking, BookingStatus, DayWindow, Kinsperson } from "@/lib/types";

/*
 * Phase 1 booking rules, straight from the design:
 * - book up to 7 days ahead (today included);
 * - any start time inside the kinsperson's hours, 5-minute steps;
 * - 1 to 4 hours, in 15-minute steps, ending within their hours;
 * - the kinsperson has 24 hours to accept;
 * - the card is held, and released to the kinsperson only after the time
 *   ends and both leave feedback.
 */

export const BOOK_AHEAD_DAYS = 7;
export const MIN_MINUTES = 60;
export const MAX_MINUTES = 240;
export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Messages a member can send before the kinsperson replies (pre-booking). */
export const MESSAGE_LIMIT = 3;

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function dayName(iso: string): string {
  return DAY_NAMES[parseISODate(iso).getDay()]!;
}

export function windowFor(kin: Kinsperson, iso: string): DayWindow {
  return kin.availability[parseISODate(iso).getDay()] ?? null;
}

/** Dates that can be booked: today … today + 7, on days they work. */
export function bookableDates(kin: Kinsperson, today: string): string[] {
  const dates: string[] = [];
  for (let i = 0; i <= BOOK_AHEAD_DAYS; i++) {
    const iso = addDays(today, i);
    if (windowFor(kin, iso)) dates.push(iso);
  }
  return dates;
}

export function priceFor(kin: Kinsperson, minutes: number): number {
  return Math.round(kin.price * minutes) / 60;
}

/** Why a time can't be booked, or null when it's fine. */
export function timeProblem(kin: Kinsperson, iso: string, start: number, minutes: number, now?: number): string | null {
  const window = windowFor(kin, iso);
  const name = kin.name.split(" ")[0];
  if (!window) return `${name} is not available on ${dayName(iso)}s.`;
  const [from, to] = window;
  if (minutes < MIN_MINUTES || minutes > MAX_MINUTES) return "Pick a length from 1 to 4 hours.";
  if (start < from * 60 || start + minutes > to * 60) {
    return `${name} is available ${formatTime(from * 60)} to ${formatTime(to * 60)} on ${dayName(iso)}s. Pick a time inside those hours.`;
  }
  if (now !== undefined) {
    const startsAt = parseISODate(iso).getTime() + start * 60_000;
    if (startsAt < now + 60 * 60_000) return "Pick a start time at least an hour from now.";
  }
  return null;
}

/** "Weekdays 5 pm to 9 pm", "Saturday 10 am to 6 pm", "Sunday Unavailable" */
export function availabilityLines(kin: Kinsperson): Array<[label: string, value: string]> {
  const label = (w: DayWindow) => (w ? `${formatHour(w[0])} to ${formatHour(w[1])}` : "Unavailable");
  const weekdays = kin.availability.slice(1, 6);
  const same = weekdays.every((w) => label(w) === label(weekdays[0]!));
  const lines: Array<[string, string]> = same
    ? [["Weekdays", label(weekdays[0]!)]]
    : weekdays.map((w, i) => [DAY_NAMES[i + 1]!, label(w)]);
  lines.push(["Saturday", label(kin.availability[6])], ["Sunday", label(kin.availability[0])]);
  return lines;
}

/** Is the kinsperson working at some point today, from now on? */
export function availableToday(kin: Kinsperson, now: Date): boolean {
  const window = kin.availability[now.getDay()];
  if (!window) return false;
  return now.getHours() + 1 < window[1];
}

/** Epoch ms when the booking is scheduled to start. */
export function scheduledStart(booking: Booking): number {
  return parseISODate(booking.date).getTime() + booking.start * 60_000;
}

/**
 * Status after applying the clock: unanswered requests expire after 24 h and
 * live kinships end when their time runs out.
 */
export function effectiveStatus(booking: Booking, now: number): BookingStatus {
  if (booking.status === "requested" && now - new Date(booking.createdAt).getTime() > REPLY_WINDOW_MS) return "expired";
  if (booking.status === "live" && booking.startedAt) {
    if (now >= new Date(booking.startedAt).getTime() + booking.minutes * 60_000) return "ended";
  }
  return booking.status;
}

export type BookingGroup = "upcoming" | "past" | "cancelled";

export function groupFor(status: BookingStatus): BookingGroup {
  if (status === "completed") return "past";
  if (status === "declined" || status === "expired" || status === "cancelled") return "cancelled";
  return "upcoming";
}

/** Where "View booking" goes for each status. */
export function bookingHref(booking: Booking, status: BookingStatus): string {
  const base = `/dashboard/bookings/${booking.id}`;
  switch (status) {
    case "requested":
      return `${base}/sent`;
    case "live":
      return booking.change?.status === "pending" ? `${base}/change/waiting` : `${base}/live`;
    case "ended":
      return `${base}/end`;
    default:
      return base;
  }
}

/* --------------------------- Contact-info blocking -------------------------- */

const PHONE = /(?:\+?\d[\s().-]*){7,}/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|ca|net|org|io|me|app|link|ly)\b/i;

/** What kind of contact detail a message contains, if any. */
export function contactInfoIn(text: string): "phone number" | "email address" | "link" | null {
  if (EMAIL.test(text)) return "email address";
  if (LINK.test(text)) return "link";
  if (PHONE.test(text)) return "phone number";
  return null;
}

/** Inline warning for free-text fields (booking note, feedback). */
export function contactWarning(text: string): string | null {
  const kind = contactInfoIn(text);
  return kind ? `Remove the ${kind}. Phone numbers, emails and links are not allowed.` : null;
}
