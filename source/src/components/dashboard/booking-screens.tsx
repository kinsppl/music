"use client";

import { CalendarCheck, Check, CircleCheckBig, Clock, MessageCircle, PartyPopper, Send, ShieldCheck, ShieldAlert } from "lucide-react";
import { Info, TriangleAlert, X } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  MAX_MINUTES,
  MIN_MINUTES,
  REPLY_WINDOW_MS,
  bookingHref,
  contactWarning,
  effectiveStatus,
  priceFor,
  windowFor,
} from "@/lib/booking";
import { currentUser, findActivity, findKinsperson, findPlace } from "@/lib/data/mock";
import { simulateAccept, updateBooking, useDemo, useNow } from "@/lib/demo-store";
import { cn, firstName, formatClock, formatDay, formatDuration, formatRange, formatTime, formatTimeLeft, money } from "@/lib/format";
import type { Booking, BookingStatus, Kinsperson, Place } from "@/lib/types";
import { Steps, Wheel, WheelFrame } from "./booking-parts";
import { StatusTag } from "./booking-status";
import { BookingSummary } from "./booking-summary";
import { ReportButton } from "./report-dialog";
import { DemoControls } from "./shell";
import { BackLink, Button, ButtonLink, Card, Divider, Help, Line, Note, PageTitle, Skeleton, Tag, Thumb, TwoColumn } from "./ui";

export type BookingView = "details" | "sent" | "accepted" | "cancel" | "start" | "live" | "change" | "change-waiting" | "end";

interface Ctx {
  booking: Booking;
  status: BookingStatus;
  kin: Kinsperson;
  place: Place;
  now: number;
  name: string;
  /** Subject pronoun: he / she / they. */
  they: string;
  total: number;
}

/** Loads the booking from the demo store and renders the requested screen. */
export function BookingScreen({ id, view }: { id: string; view: BookingView }) {
  const demo = useDemo();
  const now = useNow();
  if (!demo || !now) return <Skeleton className="h-[640px]" />;

  const booking = demo.bookings.find((b) => b.id === id);
  const kin = booking ? findKinsperson(booking.slug) : undefined;
  const place = booking ? findPlace(booking.placeId) : undefined;
  if (!booking || !kin || !place) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <PageTitle>Booking not found</PageTitle>
        <Help>It may have been removed when the demo was reset.</Help>
        <ButtonLink href="/dashboard/bookings" variant="filled">
          Back to bookings
        </ButtonLink>
      </Card>
    );
  }

  const ctx: Ctx = {
    booking,
    status: effectiveStatus(booking, now),
    kin,
    place,
    now,
    name: firstName(kin.name),
    they: kin.pronouns === "he/him" ? "he" : kin.pronouns === "she/her" ? "she" : "they",
    total: priceFor(kin, booking.minutes),
  };

  switch (view) {
    case "sent":
      return <Sent {...ctx} />;
    case "accepted":
      return <Accepted {...ctx} />;
    case "cancel":
      return <Cancel {...ctx} />;
    case "start":
      return <Start {...ctx} />;
    case "live":
      return <Live {...ctx} />;
    case "change":
      return <Change {...ctx} />;
    case "change-waiting":
      return <ChangeWaiting {...ctx} />;
    case "end":
      return <End {...ctx} />;
    default:
      return <Details {...ctx} />;
  }
}

/* --------------------------------- Helpers -------------------------------- */

function when(b: Booking) {
  return `${formatDay(b.date)} · ${formatRange(b.start, b.minutes)}`;
}

function WhenStacked({ b }: { b: Booking }) {
  return (
    <>
      {formatDay(b.date)}
      <br />
      {formatRange(b.start, b.minutes)}
    </>
  );
}

/** Sends people to the right screen when the booking has moved on. */
function Moved({ ctx, children }: { ctx: Ctx; children?: ReactNode }) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <PageTitle>Booking with {ctx.kin.name}</PageTitle>
        <StatusTag status={ctx.status} />
      </div>
      <Help>{children ?? "This booking has moved on to a different step."}</Help>
      <ButtonLink href={bookingHref(ctx.booking, ctx.status)} variant="filled">
        Go to the booking
      </ButtonLink>
    </Card>
  );
}

function CentredCard({ icon, tone = "ok", title, children }: { icon: ReactNode; tone?: "ok" | "accent"; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <span className={cn("grid size-14 place-items-center rounded-full [&_svg]:size-7", tone === "ok" ? "bg-ok-soft text-ok" : "bg-accent-soft text-accent")}>
        {icon}
      </span>
      <h1 className="ios-large-title">{title}</h1>
      <div className="max-w-[60ch] text-[15px] leading-6 text-body">{children}</div>
    </div>
  );
}

function PaymentOnHold({ total }: { total: number }) {
  return <>{money(total)} on hold</>;
}

/* ------------------------------ B4 Request sent ----------------------------- */

function Sent(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, place, now, name, they } = ctx;
  if (status !== "requested") {
    return (
      <Moved ctx={ctx}>
        {status === "confirmed" ? `${name} accepted your request.` : `This request is ${status === "declined" ? "declined" : status}.`}
      </Moved>
    );
  }
  const left = new Date(booking.createdAt).getTime() + REPLY_WINDOW_MS - now;

  return (
    <>
      <div className="flex justify-end">
        <Steps current={3} />
      </div>
      <TwoColumn
        side={
          <BookingSummary
            kin={kin}
            lines={[
              ["When", when(booking)],
              ["Where", place.name],
              ["Status", <span key="s" className="text-wait">Waiting for reply · {formatTimeLeft(left)} left</span>],
            ]}
          />
        }
      >
        <Card className="flex flex-col gap-6 md:p-8">
          <CentredCard icon={<Send />} title="Request sent">
            {name} has 24 hours to reply. We will tell you as soon as {they} {they === "they" ? "do" : "does"}. Your card is on
            hold and not charged yet.
          </CentredCard>
          <ol className="flex flex-col gap-3">
            {[
              { text: "You sent the request", done: true },
              { text: `${name} accepts or declines`, done: false },
              {
                text: `If ${they} ${they === "they" ? "accept" : "accepts"}, the hold stays on your card until your time ends, and chat stays open`,
                done: false,
              },
            ].map((step, i) => (
              <li key={step.text} className="flex items-start gap-3 text-[14px] leading-5">
                <span
                  className={cn(
                    "grid size-[26px] shrink-0 place-items-center rounded-full text-[13px] font-semibold",
                    step.done ? "bg-ok-soft text-ok" : "bg-chip text-muted",
                  )}
                >
                  {step.done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="pt-[3px]">{step.text}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href={`/dashboard/bookings/${booking.id}`} variant="filled" size="lg">View booking</ButtonLink>
            <ButtonLink href={`/dashboard/messages/${kin.slug}`} variant="tinted" size="lg">Message {name}</ButtonLink>
          </div>
        </Card>
      </TwoColumn>

      <DemoControls
        title="Request"
        hint={`Stand in for ${name}.`}
        actions={[
          {
            label: `${name} accepts`,
            onClick: () => {
              simulateAccept(booking.id);
              router.push(`/dashboard/bookings/${booking.id}/accepted`);
            },
          },
          {
            label: `${name} declines`,
            onClick: () => {
              updateBooking(booking.id, { status: "declined" });
              router.push("/dashboard/bookings?tab=cancelled");
            },
          },
          {
            label: "No reply within 24 hours",
            onClick: () => {
              updateBooking(booking.id, { createdAt: new Date(Date.now() - REPLY_WINDOW_MS - 60_000).toISOString() });
              router.push("/dashboard/bookings?tab=cancelled");
            },
          },
        ]}
      />
    </>
  );
}

/* ----------------------------- B5 Request accepted ---------------------------- */

function Accepted(ctx: Ctx) {
  const { booking, status, kin, place, name, total } = ctx;
  if (status !== "confirmed") return <Moved ctx={ctx} />;

  return (
    <TwoColumn
      side={
        <BookingSummary
          kin={kin}
          lines={[
            ["When", when(booking)],
            ["Where", `${place.name}, ${place.address}`],
            ["Status", <StatusTag key="s" status="confirmed" />],
          ]}
        />
      }
    >
      <Card className="flex flex-col gap-6 md:p-8">
        <CentredCard icon={<PartyPopper />} title={`${name} accepted!`}>
          Your kinship is confirmed. The {money(total)} CAD stays on hold on your card. It is paid to {name} only after your
          time together ends and you both leave feedback.
        </CentredCard>
        <Note icon={<MessageCircle />}>
          <strong className="font-semibold">Chat is now open.</strong> Use it to say hello or agree on a landmark. Keep chats in
          the app and meet only at the public place above. When you meet, you and {name} swap PINs in the app to start your
          time.
        </Note>
        <div className="flex flex-wrap gap-2.5">
          <ButtonLink href={`/dashboard/bookings/${booking.id}`} variant="filled" size="lg">View booking</ButtonLink>
          <ButtonLink href={`/dashboard/messages/${kin.slug}`} variant="tinted" size="lg">Message {name}</ButtonLink>
        </div>
      </Card>
    </TwoColumn>
  );
}

/* ----------------------------- B8 Booking details ----------------------------- */

function Details(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, place, name, total } = ctx;

  useEffect(() => {
    if (status === "live" || status === "ended") router.replace(bookingHref(booking, status));
  }, [status, booking, router]);

  const held = status === "requested" || status === "confirmed";

  return (
    <>
      <BackLink href="/dashboard/bookings">Back to bookings</BackLink>
      <PageTitle tag={<StatusTag status={status} />}>Booking details</PageTitle>
      <TwoColumn
        side={
          <>
            <Card className="flex flex-col gap-2.5">
              {status === "confirmed" ? (
                <ButtonLink href={`/dashboard/bookings/${booking.id}/start`} variant="filled" size="lg">Start kinship with PIN</ButtonLink>
              ) : null}
              {status === "requested" || status === "confirmed" ? (
                <>
                  <ButtonLink href={`/dashboard/messages/${kin.slug}`} variant="tinted" size="lg">Message {name}</ButtonLink>
                  <ButtonLink href={`/dashboard/bookings/${booking.id}/cancel`} danger>
                    {status === "requested" ? "Cancel request" : "Cancel booking"}
                  </ButtonLink>
                </>
              ) : (
                <>
                  <ButtonLink href={`/dashboard/kinspeople/${kin.slug}/request`} variant="filled" size="lg">
                    {status === "completed" ? "Book again" : "Pick another time"}
                  </ButtonLink>
                  <ButtonLink href={`/dashboard/kinspeople/${kin.slug}`} variant="tinted">View {name}&apos;s profile</ButtonLink>
                </>
              )}
              <ReportButton kin={kin} variant="concern" size="md" />
            </Card>
            <Note icon={<ShieldCheck />}>Meet only at the public place above. If anything feels wrong, leave and report it.</Note>
          </>
        }
      >
        <Card as="section" aria-labelledby="your-kinship" className="flex flex-col gap-3.5">
          <h2 id="your-kinship" className="text-[18px] font-semibold">
            Your kinship
          </h2>
          <div className="flex items-center gap-3.5">
            <Thumb person={kin} size={64} />
            <div>
              <p className="text-[16px] font-semibold">{kin.name}</p>
              <p className="text-[13px] text-muted">
                {kin.pronouns} · {kin.areaLong} · ${kin.price} / hour
              </p>
            </div>
          </div>
          <Divider />
          {booking.activityId && findActivity(booking.activityId) ? (
            <Line label="Activity">{findActivity(booking.activityId)!.title}</Line>
          ) : null}
          <Line label="When">
            {when(booking)} ({formatDuration(booking.minutes)})
          </Line>
          <Line label="Where">
            {place.name}, {place.address}
          </Line>
          <Line label="Meeting place">
            <Tag tone="ok">
              <Check className="size-[11px]" strokeWidth={3.2} aria-hidden />
              Public place
            </Tag>
          </Line>
          {booking.note ? <Line label="Your note">{booking.note}</Line> : null}
          {status === "requested" ? (
            <p className="rounded-xl bg-wait-soft px-3 py-2 text-[13px] text-wait">
              Waiting for {name} to reply · expires in{" "}
              {formatTimeLeft(new Date(booking.createdAt).getTime() + REPLY_WINDOW_MS - ctx.now)}.
            </p>
          ) : null}
        </Card>

        <Card as="section" aria-labelledby="payment" className="flex flex-col gap-3.5">
          <h2 id="payment" className="text-[18px] font-semibold">
            Payment
          </h2>
          <Line label={<span className="text-ink">{`${money(kin.price)} x ${formatDuration(booking.minutes)}`}</span>}>{money(total)}</Line>
          <Divider />
          {held ? (
            <>
              <Line label={`Held on ${currentUser.card.brand} ending ${currentUser.card.last4}`} strong>
                {money(total)} CAD
              </Line>
              <Help>
                The money stays on hold on your card. It is released to {name} only after your time together ends and you
                both leave feedback.
              </Help>
            </>
          ) : status === "completed" ? (
            <>
              <Line label={`Paid with ${currentUser.card.brand} ending ${currentUser.card.last4}`} strong>
                {money(total)} CAD
              </Line>
              <Help>Payment released to {name}. A receipt was sent to {currentUser.email}.</Help>
            </>
          ) : (
            <Help>The hold on your card was released. You were not charged.</Help>
          )}
        </Card>

        {status === "completed" && booking.myFeedback ? (
          <Card as="section" className="flex flex-col gap-2">
            <h2 className="text-[18px] font-semibold">Your feedback</h2>
            <p className="text-[14px] text-accent">{"♥".repeat(booking.myFeedback.rating)}</p>
            {booking.myFeedback.text ? <p className="text-[14px] text-body">{booking.myFeedback.text}</p> : null}
          </Card>
        ) : null}
      </TwoColumn>
    </>
  );
}

/* ----------------------------- B9 Cancel booking ----------------------------- */

const REASONS = ["My plans changed", "I found another time", "I feel unsure about this booking", "Something else"];

function Cancel(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, place } = ctx;
  const [reason, setReason] = useState("");
  if (status !== "requested" && status !== "confirmed") return <Moved ctx={ctx}>This booking can&apos;t be cancelled anymore.</Moved>;

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <Card className="flex flex-col gap-5 md:p-8">
        <h1 className="text-[28px] leading-[34px] font-bold">Cancel this booking?</h1>
        <div className="flex items-center gap-3.5">
          <Thumb person={kin} size={64} />
          <div>
            <p className="text-[16px] font-semibold">{kin.name}</p>
            <p className="text-[13px] text-muted">
              {when(booking)} · {place.name}
            </p>
          </div>
        </div>
        <p className="rounded-xl bg-wait-soft px-3 py-2 text-[13px] text-wait">Refund amount and cancellation policy to be confirmed.</p>
        <fieldset>
          <legend className="mb-2 px-4 text-[13px] text-muted uppercase">Why are you cancelling? (optional)</legend>
          <div className="divide-y divide-black/[0.08] overflow-hidden rounded-xl bg-white">
            {REASONS.map((r) => (
              <label
                key={r}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-[16px] active:bg-black/[0.04] has-[:focus-visible]:bg-accent-tint"
              >
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
                {r}
                {reason === r ? <Check className="size-5 text-accent" strokeWidth={2.6} aria-hidden /> : null}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2.5">
          <ButtonLink href={`/dashboard/bookings/${booking.id}`} size="lg" className="flex-1">
            Keep booking
          </ButtonLink>
          <Button
            variant="filled"
            size="lg"
            danger
            className="flex-1"
            onClick={() => {
              updateBooking(booking.id, { status: "cancelled", cancelReason: reason || undefined });
              router.push("/dashboard/bookings?tab=cancelled");
            }}
          >
            Cancel booking
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ----------------------------- B10 Start with PIN ----------------------------- */

function Start(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, place, name, they, total } = ctx;
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [theyEntered, setTheyEntered] = useState(false);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  if (status !== "confirmed") return <Moved ctx={ctx} />;

  const entered = digits.join("");
  const complete = entered.length === 4;
  const matches = entered === booking.theirPin;

  function setDigit(i: number, value: string) {
    const v = value.replace(/\D/g, "").slice(-1);
    setDigits((d) => d.map((x, j) => (j === i ? v : x)));
    if (v && i < 3) inputs.current[i + 1]?.focus();
  }

  return (
    <>
      <BackLink href={`/dashboard/bookings/${booking.id}`}>Back to booking</BackLink>
      <PageTitle tag={<Tag tone={matches && theyEntered ? "ok" : "wait"}>{matches && theyEntered ? "Both PINs match" : "Waiting for both PINs"}</Tag>}>
        Start your kinship
      </PageTitle>
      <TwoColumn
        side={
          <>
            <BookingSummary
              kin={kin}
              stackedMeta
              lines={[
                ["When", <WhenStacked key="w" b={booking} />],
                ["Where", place.name],
                ["Payment", <PaymentOnHold key="p" total={total} />],
              ]}
            />
            <Card className="flex items-start gap-3 text-[13px] leading-[18px] text-body">
              <ShieldAlert className="mt-px size-4 shrink-0 text-accent" strokeWidth={2.2} aria-hidden />
              <p>
                <strong className="font-semibold">No PIN, no start.</strong> Without both PINs the time cannot start and no payment
                is released. This also confirms you met the right person.
              </p>
            </Card>
            <ReportButton kin={kin} variant="concern" />
          </>
        }
      >
        <Card as="section" aria-labelledby="pin-1" className="flex flex-col gap-3.5">
          <h2 id="pin-1" className="text-[18px] font-semibold">
            1. Show {name} your PIN
          </h2>
          <div role="img" aria-label={`Your PIN is ${booking.pin.split("").join(" ")}`} className="flex gap-3">
            {booking.pin.split("").map((d, i) => (
              <span key={i} className="grid h-[72px] w-16 place-items-center rounded-2xl border border-line bg-white text-[32px] font-semibold">
                {d}
              </span>
            ))}
          </div>
          <Help>
            {theyEntered ? (
              <span className="font-medium text-ok">
                <Check className="mr-1 inline size-4" strokeWidth={2.6} aria-hidden />
                {name} entered your PIN.
              </span>
            ) : (
              "Show this on your screen when you meet. Do not send it in chat."
            )}
          </Help>
        </Card>

        <Card as="section" aria-labelledby="pin-2" className="flex flex-col gap-3.5">
          <h2 id="pin-2" className="text-[18px] font-semibold">
            2. Enter {name}&apos;s PIN
          </h2>
          <div role="group" aria-label={`${name}'s PIN`} className="flex gap-3">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                value={d}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={1}
                aria-label={`${name}'s PIN digit ${i + 1}`}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !d && i > 0) inputs.current[i - 1]?.focus();
                }}
                className={cn(
                  "h-[72px] w-16 rounded-2xl border bg-white text-center text-[32px] font-semibold outline-none focus:border-accent",
                  complete && !matches ? "border-bad" : complete && matches ? "border-ok" : "border-line",
                )}
              />
            ))}
          </div>
          <Help>
            {complete && !matches ? (
              <span className="font-medium text-bad">That PIN doesn&apos;t match. Check it with {name} again.</span>
            ) : complete && matches ? (
              <span className="font-medium text-ok">PIN matches.</span>
            ) : (
              `Ask ${name} to show you ${they === "they" ? "their" : they === "he" ? "his" : "her"} 4-digit PIN.`
            )}
          </Help>
        </Card>

        <Card className="flex flex-col gap-3">
          <Button
            variant="filled"
            size="lg"
            disabled={!(matches && theyEntered)}
            onClick={() => {
              updateBooking(booking.id, { status: "live", startedAt: new Date().toISOString() });
              router.push(`/dashboard/bookings/${booking.id}/live`);
            }}
          >
            <Clock className="size-[18px]" strokeWidth={2} aria-hidden />
            Start time
          </Button>
          <Help className="text-center">Your time together begins only when both of you have entered each other&apos;s PIN.</Help>
        </Card>
      </TwoColumn>

      <DemoControls
        title="PIN check-in"
        hint={`${name}'s PIN is ${booking.theirPin}.`}
        actions={[
          ...(matches ? [] : [{ label: `Type ${name}'s PIN for me`, onClick: () => setDigits(booking.theirPin.split("")) }]),
          ...(theyEntered ? [] : [{ label: `${name} enters your PIN`, onClick: () => setTheyEntered(true) }]),
        ]}
      />
    </>
  );
}

/* ------------------------------ B12 In progress ------------------------------ */

function Live(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, place, now, name, total } = ctx;

  useEffect(() => {
    if (status === "ended") router.replace(`/dashboard/bookings/${booking.id}/end`);
  }, [status, booking.id, router]);

  if (status !== "live" && status !== "ended") return <Moved ctx={ctx} />;
  const started = new Date(booking.startedAt!);
  const startedMin = started.getHours() * 60 + started.getMinutes();
  const left = started.getTime() + booking.minutes * 60_000 - now;
  const declined = booking.change?.status === "declined";

  return (
    <>
      <BackLink href={`/dashboard/bookings/${booking.id}`}>Back to booking</BackLink>
      <PageTitle tag={<Tag tone="ok">Time running</Tag>}>Your kinship is in progress</PageTitle>
      <TwoColumn
        side={
          <>
            <BookingSummary
              kin={kin}
              stackedMeta
              lines={[
                ["When", <WhenStacked key="w" b={booking} />],
                ["Where", place.name],
                ["Payment", <PaymentOnHold key="p" total={total} />],
              ]}
            />
            <Note icon={<ShieldCheck />}>Stay in the public place. If anything feels wrong, leave and report it.</Note>
            <ReportButton kin={kin} variant="concern" />
          </>
        }
      >
        {declined ? (
          <p role="status" className="flex items-center gap-2 rounded-2xl bg-wait-soft px-4 py-3 text-[14px] text-wait">
            <Info className="size-4 shrink-0" strokeWidth={2.2} aria-hidden />
            {name} declined your time change. Nothing changed and you pay nothing extra.
            <button type="button" className="ml-auto" aria-label="Dismiss" onClick={() => updateBooking(booking.id, { change: undefined })}>
              <X className="size-4" strokeWidth={2.4} />
            </button>
          </p>
        ) : null}
        <Card as="section" aria-label="Time left" className="flex flex-col items-center gap-2 py-10 text-center">
          <p className="text-[14px] text-muted">Time left</p>
          <p className="text-[56px] leading-none font-light tabular-nums md:text-[72px]" aria-live="off">
            {formatClock(left)}
          </p>
          <p className="mt-2 text-[14px] text-muted">
            Started with PINs at {formatTime(startedMin)} · Ends {formatTime(startedMin + booking.minutes)}
          </p>
        </Card>
        <Card className="flex flex-col items-start gap-3">
          <h2 className="text-[18px] font-semibold">Want more or less time?</h2>
          <Help>Either of you can ask to lengthen or shorten your time. The change only happens when the other person accepts.</Help>
          <ButtonLink href={`/dashboard/bookings/${booking.id}/change`} variant="tinted">Change time</ButtonLink>
        </Card>
      </TwoColumn>

      <DemoControls
        title="In progress"
        actions={[
          {
            label: "Skip to the end of the time",
            onClick: () => {
              updateBooking(booking.id, {
                status: "ended",
                startedAt: new Date(Date.now() - booking.minutes * 60_000).toISOString(),
              });
              router.push(`/dashboard/bookings/${booking.id}/end`);
            },
          },
        ]}
      />
    </>
  );
}

/* ------------------------------ B13 Change time ------------------------------ */

function Change(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, name, total } = ctx;
  const window = windowFor(kin, booking.date);
  const maxTotal = Math.min(MAX_MINUTES, window ? window[1] * 60 - booking.start : MAX_MINUTES);
  const [minutes, setMinutes] = useState(() => Math.min(maxTotal, booking.minutes + 30));

  if (status !== "live") return <Moved ctx={ctx} />;
  if (booking.change?.status === "pending") return <Moved ctx={ctx}>You already asked {name} for a different time.</Moved>;

  const clamp = (m: number) => Math.min(maxTotal, Math.max(MIN_MINUTES, m));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const diff = minutes - booking.minutes;
  const newTotal = priceFor(kin, minutes);
  const delta = newTotal - total;

  return (
    <>
      <BackLink href={`/dashboard/bookings/${booking.id}/live`}>Back to your kinship</BackLink>
      <PageTitle tag={<Tag tone="ok">Time still running</Tag>}>Change your time</PageTitle>
      <TwoColumn
        side={
          <BookingSummary
            kin={kin}
            stackedMeta
            lines={[
              ["Now", formatRange(booking.start, booking.minutes)],
              ["New end time", formatTime(booking.start + minutes)],
            ]}
          >
            <Divider />
            <p className="text-[14px] font-semibold">If {name} accepts</p>
            <Line label={`Now: ${formatDuration(booking.minutes)}`}>{money(total)}</Line>
            <Line label={`New: ${formatDuration(minutes)}`}>{money(newTotal)}</Line>
            <Line label={delta >= 0 ? "Added to the hold" : "Taken off the hold"} strong>
              {delta >= 0 ? "+" : "−"}
              {money(Math.abs(delta))}
            </Line>
            <Help>Shortening lowers the hold in the same way. Payment is still released only after your time ends and you both leave feedback.</Help>
          </BookingSummary>
        }
      >
        <Card className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[18px] font-semibold">New total time</h2>
            <div className="flex gap-2" role="group" aria-label="Direction">
              <button type="button" aria-pressed={diff < 0} onClick={() => setMinutes(clamp(booking.minutes - 30))} className="ios-chip h-9 px-4 text-[14px]">
                Shorten
              </button>
              <button type="button" aria-pressed={diff > 0} onClick={() => setMinutes(clamp(booking.minutes + 30))} className="ios-chip h-9 px-4 text-[14px]">
                Extend
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-start gap-6">
            <WheelFrame label="New total time">
              <Wheel label="Hours" options={[1, 2, 3, 4].map((x) => ({ value: x, label: String(x) }))} value={h} suffix="hr" width={70} onChange={(x) => setMinutes(clamp(x * 60 + (x === 4 ? 0 : m)))} />
              <Wheel label="Minutes" options={[0, 15, 30, 45].map((x) => ({ value: x, label: String(x).padStart(2, "0") }))} value={m} suffix="min" width={78} onChange={(x) => setMinutes(clamp(h * 60 + x))} />
            </WheelFrame>
            <div className="flex flex-col gap-2.5">
              <p className="text-[14px] font-semibold">Quick picks</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ["-30 min", -30],
                  ["+30 min", 30],
                  ["+1 hr", 60],
                ].map(([label, d]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setMinutes(clamp(booking.minutes + Number(d)))}
                    aria-pressed={minutes === clamp(booking.minutes + Number(d))}
                    className="ios-chip h-9 px-4 text-[14px]"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Help className="max-w-[260px]">
                {window ? `${name} is available until ${formatTime(window[1] * 60)}. ` : ""}The shortest time is 1 hour in total, in
                15-minute steps.
              </Help>
            </div>
          </div>
          <Button
            variant="filled"
            size="lg"
            disabled={diff === 0}
            onClick={() => {
              updateBooking(booking.id, { change: { minutes, status: "pending", requestedAt: new Date().toISOString() } });
              router.push(`/dashboard/bookings/${booking.id}/change/waiting`);
            }}
          >
            Send request to {name}
          </Button>
          <Help className="text-center">Your time keeps running. The change happens only if {name} accepts.</Help>
        </Card>
      </TwoColumn>
    </>
  );
}

/* ---------------------------- B14 Waiting for them ---------------------------- */

function ChangeWaiting(ctx: Ctx) {
  const router = useRouter();
  const { booking, status, kin, name, they, total } = ctx;
  const change = booking.change;
  if (status !== "live" || change?.status !== "pending") return <Moved ctx={ctx} />;

  const diff = change.minutes - booking.minutes;
  const delta = priceFor(kin, change.minutes) - total;
  const oldEnd = formatTime(booking.start + booking.minutes);
  const newEnd = formatTime(booking.start + change.minutes);

  return (
    <>
      <BackLink href={`/dashboard/bookings/${booking.id}/live`}>Back to your kinship</BackLink>
      <PageTitle tag={<Tag tone="wait">Change requested</Tag>}>Waiting for {name}</PageTitle>
      <TwoColumn
        side={
          <>
            <BookingSummary
              kin={kin}
              stackedMeta
              lines={[
                ["Time now", formatRange(booking.start, booking.minutes)],
                ["Payment", <PaymentOnHold key="p" total={total} />],
              ]}
            />
            <Note icon={<Info />}>
              It works both ways. If {name} asks for a different time, you can accept or decline in the same way.
            </Note>
          </>
        }
      >
        <Card as="section" className="flex flex-col gap-3.5">
          <h2 className="text-[18px] font-semibold">Your request</h2>
          <Line label="Change">
            {diff > 0 ? "Extend" : "Shorten"} by {formatDuration(Math.abs(diff))}
          </Line>
          <Line label="New end time">
            {newEnd} (was {oldEnd})
          </Line>
          <Line label={delta >= 0 ? "Added to the hold" : "Taken off the hold"}>
            {delta >= 0 ? "+" : "−"}
            {money(Math.abs(delta))}
          </Line>
          <Help>
            {name} has until {oldEnd} to answer. Your original time keeps running meanwhile.
          </Help>
          <Button
            danger
            className="self-start"
            onClick={() => {
              updateBooking(booking.id, { change: undefined });
              router.push(`/dashboard/bookings/${booking.id}/live`);
            }}
          >
            Cancel request
          </Button>
        </Card>
        <Card as="section" className="flex flex-col gap-3">
          <h2 className="text-[18px] font-semibold">What happens next</h2>
          <p className="flex items-start gap-2.5 text-[14px] leading-5">
            <CircleCheckBig className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={2.2} aria-hidden />
            If {name} accepts: your time ends at {newEnd} and the hold goes {delta >= 0 ? "up" : "down"} by {money(Math.abs(delta))}.
          </p>
          <p className="flex items-start gap-2.5 text-[14px] leading-5">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-wait" strokeWidth={2.2} aria-hidden />
            If {they} {they === "they" ? "decline or do" : "declines or does"} not answer: nothing changes and you pay nothing extra.
          </p>
        </Card>
      </TwoColumn>

      <DemoControls
        title="Time change"
        hint={`Stand in for ${name}.`}
        actions={[
          {
            label: `${name} accepts`,
            onClick: () => {
              updateBooking(booking.id, { minutes: change.minutes, change: undefined });
              router.push(`/dashboard/bookings/${booking.id}/live`);
            },
          },
          {
            label: `${name} declines`,
            onClick: () => {
              updateBooking(booking.id, { change: { ...change, status: "declined" } });
              router.push(`/dashboard/bookings/${booking.id}/live`);
            },
          },
        ]}
      />
    </>
  );
}

/* ------------------------- B11 Time ended, feedback ------------------------- */

function End(ctx: Ctx) {
  const { booking, status, kin, place, name, total } = ctx;
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");

  // Persist the clock's verdict so lists and details agree.
  useEffect(() => {
    if (booking.status === "live" && status === "ended") updateBooking(booking.id, { status: "ended" });
  }, [booking.status, booking.id, status]);

  if (status !== "ended" && status !== "completed") return <Moved ctx={ctx} />;

  const mine = booking.myFeedback;
  const theirs = Boolean(booking.theirFeedback);
  const completed = status === "completed";
  const warning = contactWarning(text);

  function finish(patch: Partial<Booking>) {
    const next = { ...booking, ...patch };
    updateBooking(booking.id, { ...patch, status: next.myFeedback && next.theirFeedback ? "completed" : "ended" });
  }

  return (
    <>
      <BackLink href={`/dashboard/bookings/${booking.id}`}>Back to booking</BackLink>
      <PageTitle tag={<Tag tone={completed ? "ok" : "wait"}>{completed ? "Payment released" : "Feedback needed"}</Tag>}>
        Your time together has ended
      </PageTitle>
      <TwoColumn
        side={
          <>
            <BookingSummary
              kin={kin}
              stackedMeta
              lines={[
                ["When", <WhenStacked key="w" b={booking} />],
                ["Where", place.name],
                ["Payment", completed ? `${money(total)} paid` : <PaymentOnHold key="p" total={total} />],
              ]}
            />
            <Card as="section" className="flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold">Before the money moves</h2>
              <Line label="Your feedback">
                <Tag tone={mine ? "ok" : "wait"}>{mine ? "Done" : "Pending"}</Tag>
              </Line>
              <Line label={`${name}'s feedback`}>
                <Tag tone={theirs ? "ok" : "wait"}>{theirs ? "Done" : "Pending"}</Tag>
              </Line>
              <Line label={`${money(total)} payment`}>
                <Tag tone={completed ? "ok" : "wait"}>{completed ? "Released" : "On hold"}</Tag>
              </Line>
              <Help>
                {completed
                  ? `The payment was released to ${name}. A receipt was sent to ${currentUser.email}.`
                  : `When both feedbacks are in, the payment is released to ${name} and you get a receipt.`}
              </Help>
            </Card>
            {!completed ? (
              <>
                <Note icon={<TriangleAlert />}>Something went wrong? Report it instead and the payment stays on hold while we look into it.</Note>
                <ReportButton kin={kin} variant="concern" />
              </>
            ) : null}
          </>
        }
      >
        <Card as="section" aria-label="Time" className="flex items-center gap-[18px]">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">
            <CalendarCheck className="size-6" strokeWidth={2} aria-hidden />
          </span>
          <div>
            <p className="text-[30px] leading-9 font-light tabular-nums">{formatClock(booking.minutes * 60_000)}</p>
            <Help>{formatRange(booking.start, booking.minutes)} · started with matching PINs</Help>
          </div>
        </Card>

        {mine ? (
          <Card as="section" className="flex flex-col gap-2">
            <h2 className="text-[18px] font-semibold">Thanks for your feedback</h2>
            <p className="text-[18px] text-heart" aria-label={`${mine.rating} out of 5`}>
              {"♥".repeat(mine.rating)}
              <span className="text-chip">{"♥".repeat(5 - mine.rating)}</span>
            </p>
            {mine.text ? <p className="text-[14px] text-body">{mine.text}</p> : null}
            {completed ? (
              <ButtonLink href="/dashboard/bookings?tab=past" variant="tinted" className="mt-2 self-start">
                See past bookings
              </ButtonLink>
            ) : (
              <Help>Waiting for {name}&apos;s feedback before the payment is released.</Help>
            )}
          </Card>
        ) : (
          <Card as="section" aria-labelledby="how-was" className="flex flex-col gap-3.5">
            <h2 id="how-was" className="text-[18px] font-semibold">
              How was your time with {name}?
            </h2>
            <div role="group" aria-label="Rating" className="flex gap-2.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} out of 5`}
                  aria-pressed={n <= rating}
                  onClick={() => setRating(n)}
                  className={cn(
                    "ios-btn size-[52px] p-0 md:size-[60px]",
                    n <= rating ? "bg-accent-soft text-heart" : "bg-ios-fill text-ios-gray",
                  )}
                >
                  <span className="text-[24px] leading-none">♥</span>
                </button>
              ))}
            </div>
            <label htmlFor="feedback" className="mt-1.5 text-[14px] font-semibold">
              Feedback (optional)
            </label>
            <textarea
              id="feedback"
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tell us how it went. Do not share phone numbers or links."
              className={cn("resize-none rounded-[20px] border bg-white px-4 py-3 text-[16px] outline-none md:text-[14px]", warning ? "border-bad" : "border-line focus:border-accent/50")}
            />
            {warning ? <p role="alert" className="text-[13px] font-medium text-bad">{warning}</p> : null}
            <Button variant="filled" size="lg" disabled={!rating || Boolean(warning)} onClick={() => finish({ myFeedback: { rating, text: text.trim() } })}>
              Submit feedback
            </Button>
            <Help className="text-center">Your payment is released after you and {name} have both left feedback.</Help>
          </Card>
        )}
      </TwoColumn>

      <DemoControls
        title="Feedback"
        hint={`Stand in for ${name}.`}
        actions={theirs ? [] : [{ label: `${name} leaves feedback`, onClick: () => finish({ theirFeedback: true }) }]}
      />
    </>
  );
}
