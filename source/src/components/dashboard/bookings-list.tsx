"use client";

import { useSearchParams } from "next/navigation";
import { bookingHref, effectiveStatus, groupFor, priceFor, REPLY_WINDOW_MS, scheduledStart, type BookingGroup } from "@/lib/booking";
import { findActivity, findKinsperson, findPlace } from "@/lib/data/mock";
import { useDemo, useNow } from "@/lib/demo-store";
import { firstName, formatClock, formatDay, formatRange, formatTimeLeft, money } from "@/lib/format";
import type { Booking, BookingStatus, Kinsperson } from "@/lib/types";
import { StatusTag } from "./booking-status";
import { ButtonLink, Card, Help, Segmented, Skeleton, Thumb } from "./ui";

const TABS: Array<{ id: BookingGroup; label: string; short: string }> = [
  { id: "upcoming", label: "Upcoming", short: "Upcoming" },
  { id: "past", label: "Past", short: "Past" },
  { id: "cancelled", label: "Cancelled and declined", short: "Cancelled" },
];

/** B7 / B6 — Bookings, split into Upcoming, Past and Cancelled and declined. */
export function BookingsList() {
  const demo = useDemo();
  const now = useNow();
  const params = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "upcoming") as BookingGroup;

  const rows =
    demo && now
      ? demo.bookings
          .map((b) => ({ booking: b, status: effectiveStatus(b, now) }))
          .filter((r) => findKinsperson(r.booking.slug))
      : [];
  const count = (g: BookingGroup) => rows.filter((r) => groupFor(r.status) === g).length;
  const visible = rows
    .filter((r) => groupFor(r.status) === tab)
    .toSorted((a, b) =>
      tab === "upcoming"
        ? scheduledStart(a.booking) - scheduledStart(b.booking)
        : scheduledStart(b.booking) - scheduledStart(a.booking),
    );

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-3.5">
        <h1 className="ios-large-title">Bookings</h1>
        <ButtonLink href="/dashboard" variant="tinted" size="sm" className="ml-auto">
          Find a Kinsperson
        </ButtonLink>
      </div>

      <Segmented
        label="Bookings"
        className="md:max-w-[520px]"
        items={TABS.map((t) => ({
          key: t.id,
          href: t.id === "upcoming" ? "/dashboard/bookings" : `/dashboard/bookings?tab=${t.id}`,
          selected: t.id === tab,
          label: (
            <>
              <span className="max-sm:hidden">{t.label}</span>
              <span className="sm:hidden">{t.short}</span>
              {t.id === "upcoming" && count(t.id) ? <span className="text-ios-gray">{count(t.id)}</span> : null}
            </>
          ),
        }))}
      />

      <div className="flex flex-col gap-3.5">
        {!demo || !now ? (
          [0, 1].map((i) => <Skeleton key={i} className="h-[124px]" />)
        ) : visible.length ? (
          visible.map(({ booking, status }) => (
            <BookingRow key={booking.id} booking={booking} status={status} kin={findKinsperson(booking.slug)!} now={now} />
          ))
        ) : (
          <Card className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-[15px] font-semibold">
              {tab === "upcoming" ? "No upcoming bookings" : tab === "past" ? "No past kinships yet" : "Nothing here"}
            </p>
            <ButtonLink href="/dashboard" variant="filled">
              Find a Kinsperson
            </ButtonLink>
          </Card>
        )}
      </div>

      <Help>
        Requests that Kinspeople decline or do not answer within 24 hours move to Cancelled and declined, and your card
        hold is released.
      </Help>
    </>
  );
}

function detail(booking: Booking, status: BookingStatus, kin: Kinsperson, now: number): { text: string; tone?: "wait" } | null {
  const name = firstName(kin.name);
  switch (status) {
    case "requested":
      return {
        text: `Expires in ${formatTimeLeft(new Date(booking.createdAt).getTime() + REPLY_WINDOW_MS - now)}. Your card is on hold.`,
        tone: "wait",
      };
    case "live":
      return {
        text: `In progress · ${formatClock(new Date(booking.startedAt!).getTime() + booking.minutes * 60_000 - now)} left`,
        tone: "wait",
      };
    case "ended":
      return { text: "Leave feedback to release the payment.", tone: "wait" };
    case "completed":
      return { text: `Paid to ${name}. You left ${booking.myFeedback?.rating ?? 5} of 5.` };
    case "declined":
      return { text: `${name} is not available at that time. Your card hold was released and you were not charged.` };
    case "expired":
      return { text: `${name} did not reply within 24 hours. Your card hold was released and you were not charged.` };
    case "cancelled":
      return { text: "You cancelled this booking. Your card hold was released." };
    default:
      return null;
  }
}

function BookingRow({ booking, status, kin, now }: { booking: Booking; status: BookingStatus; kin: Kinsperson; now: number }) {
  const place = findPlace(booking.placeId);
  const info = detail(booking, status, kin, now);
  const group = groupFor(status);

  return (
    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-[18px] md:p-[22px]">
      <div className="flex min-w-0 flex-1 gap-3.5 sm:gap-[18px]">
        <Thumb person={kin} size={72} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[16px] font-semibold">
              {booking.activityId && findActivity(booking.activityId)
                ? `${findActivity(booking.activityId)!.title} · ${kin.name.split(" ")[0]}`
                : kin.name}
            </span>
            <StatusTag status={status} />
          </div>
          <p className="text-[14px] font-medium">
            {formatDay(booking.date)} · {formatRange(booking.start, booking.minutes)} · {money(priceFor(kin, booking.minutes))}
          </p>
          {place ? <Help>{place.name}</Help> : null}
          {info ? <Help className={info.tone === "wait" ? "text-wait" : undefined}>{info.text}</Help> : null}
        </div>
      </div>
      <div className="flex shrink-0 gap-2 sm:w-[190px] sm:flex-col">
        {group === "cancelled" ? (
          <>
            <ButtonLink href={`/dashboard/kinspeople/${kin.slug}/request`} variant="tinted" block>
              Pick another time
            </ButtonLink>
            <ButtonLink href="/dashboard" block>
              <span className="sm:hidden">Browse</span>
              <span className="max-sm:hidden">Browse other Kinspeople</span>
            </ButtonLink>
          </>
        ) : (
          <>
            <ButtonLink href={bookingHref(booking, status)} variant="tinted" block>
              View booking
            </ButtonLink>
            {group === "past" ? (
              <ButtonLink href={`/dashboard/kinspeople/${kin.slug}/request`} block>
                Book again
              </ButtonLink>
            ) : (
              <ButtonLink href={`/dashboard/messages/${kin.slug}`} block>
                Message
              </ButtonLink>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
