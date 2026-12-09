"use client";

import { CreditCard, Lock } from "lucide-react";
import { Plus } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { priceFor, timeProblem } from "@/lib/booking";
import { findActivity, findPlace } from "@/lib/data/mock";
import { createBooking, useDemo, useNow } from "@/lib/demo-store";
import { firstName, formatDay, formatDuration, formatRange, money } from "@/lib/format";
import type { CurrentUser, Kinsperson } from "@/lib/types";
import { GUEST_AGREEMENT } from "@/lib/agreements";
import { AgreementRules } from "./agreement-rules";
import { Steps } from "./booking-parts";
import { BackLink, ButtonLink, Card, Divider, Help, Line, PageTitle, Skeleton, Thumb } from "./ui";

/** B3 — Review and pay. */
export function ReviewPay({ kin, user }: { kin: Kinsperson; user: CurrentUser }) {
  const demo = useDemo();
  const now = useNow();
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const name = firstName(kin.name);
  const pronoun = kin.pronouns === "he/him" ? "he" : kin.pronouns === "she/her" ? "she" : "they";
  const back = `/dashboard/kinspeople/${kin.slug}/request`;

  if (!demo || !now) return <Skeleton className="h-[720px]" />;

  const draft = demo.draft?.slug === kin.slug ? demo.draft : null;
  const place = draft ? findPlace(draft.placeId) : undefined;
  const problem = draft ? timeProblem(kin, draft.date, draft.start, draft.minutes, now) : null;

  if (!draft || !place || problem) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <PageTitle>Let&apos;s pick your time again</PageTitle>
        <Help>{problem ?? "Your request details aren't here anymore. Start from the details step."}</Help>
        <ButtonLink href={back} variant="filled">
          Back to details
        </ButtonLink>
      </Card>
    );
  }

  const total = priceFor(kin, draft.minutes);

  function send() {
    if (!draft || !agreed || sending) return;
    setSending(true);
    const id = createBooking(draft);
    router.push(`/dashboard/bookings/${id}/sent`);
  }

  return (
    <>
      <BackLink href={back}>Back to details</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>Review and pay</PageTitle>
        <Steps current={2} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
        <div className="flex min-w-0 flex-col gap-5">
          <Card as="section" aria-labelledby="your-request" className="flex flex-col gap-3.5">
            <h2 id="your-request" className="text-[18px] font-semibold">
              Your request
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
            {draft.activityId && findActivity(draft.activityId) ? (
              <Line label="Activity">{findActivity(draft.activityId)!.title}</Line>
            ) : null}
            <Line label="When">
              {formatDay(draft.date)} · {formatRange(draft.start, draft.minutes)} ({formatDuration(draft.minutes)})
            </Line>
            <Line label="Where">
              {place.name}, {place.address}
            </Line>
            {draft.note ? <Line label="Note">{draft.note}</Line> : null}
          </Card>

          <Card as="section" aria-labelledby="payment" className="flex flex-col gap-3.5">
            <h2 id="payment" className="text-[18px] font-semibold">
              Payment method
            </h2>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-accent bg-accent-soft px-4 py-3">
              <input type="radio" name="card" defaultChecked className="size-4 accent-[#5b4ba6]" />
              <CreditCard className="size-5 text-accent" strokeWidth={2} aria-hidden />
              <span className="flex flex-col">
                <span className="text-[14px] font-semibold">
                  {user.card.brand} ending {user.card.last4}
                </span>
                <span className="text-[13px] text-muted">Expires {user.card.expires}</span>
              </span>
            </label>
            <button type="button" disabled className="ios-btn ios-plain h-11 self-start px-0 text-[15px]">
              <Plus className="size-4" strokeWidth={2.4} aria-hidden />
              Add a new card
            </button>
            <p className="flex items-start gap-2.5 text-[13px] leading-[18px] text-body">
              <Lock className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={2.2} aria-hidden />
              Payments are processed securely by Stripe. We place a hold on your card now. The money stays on hold, even
              after {name} accepts, until your time together ends and you both leave feedback.
            </p>
          </Card>

          <Card as="section" aria-labelledby="cancellation" className="flex flex-col gap-3">
            <h2 id="cancellation" className="text-[18px] font-semibold">
              Cancellation
            </h2>
            <p className="rounded-xl bg-wait-soft px-3 py-2 text-[13px] text-wait">
              Cancellation and refund policy to be confirmed.
            </p>
          </Card>

          <Card as="section" aria-labelledby="agreement" className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1">
              <h2 id="agreement" className="text-[18px] font-semibold">
                {GUEST_AGREEMENT.title}
              </h2>
              <p className="text-[13px] leading-[18px] text-muted">
                {name} agreed to the same rules when {pronoun} started hosting, and agrees again when accepting.
              </p>
            </div>
            <AgreementRules rules={GUEST_AGREEMENT.rules} />
            <label className="flex items-start gap-3 text-[14px] leading-5">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-[#5b4ba6]"
              />
              I agree to the guest agreement and the terms, and I will meet only at {place.name}.
            </label>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-6">
          <Card className="flex flex-col gap-3.5">
            <h2 className="text-[18px] font-semibold">Price</h2>
            <Line label={<span className="text-ink">{`${money(kin.price)} x ${formatDuration(draft.minutes)}`}</span>}>{money(total)}</Line>
            <Divider />
            <Line label="Total (CAD)" strong>
              {money(total)}
            </Line>
            <Help>
              {name} has 24 hours to accept. If {pronoun} declines or does not reply, the hold is released and you pay
              nothing.
            </Help>
            <button type="button" disabled={!agreed || sending} onClick={send} className="ios-btn ios-filled h-[50px] text-[17px]">
              Send request
            </button>
            <Help className="text-center">{agreed ? "You are not charged yet." : "Agree to the guest agreement to send your request."}</Help>
          </Card>
        </aside>
      </div>
    </>
  );
}
