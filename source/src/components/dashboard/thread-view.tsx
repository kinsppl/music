"use client";

import { ArrowUp, CircleAlert, ShieldCheck } from "lucide-react";
import { ArrowLeft } from "@/components/icons";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { MESSAGE_LIMIT, contactInfoIn, effectiveStatus } from "@/lib/booking";
import { markThreadRead, sendMessage, simulateReply, useDemo, useNow } from "@/lib/demo-store";
import { cn, firstName, formatDay, formatTime, toISODate } from "@/lib/format";
import type { Kinsperson, Message } from "@/lib/types";
import { BlockedNotice } from "./blocked-notice";
import { ReportButton } from "./report-dialog";
import { DemoControls } from "./shell";
import { VerifiedSeal } from "@/components/icons";
import { Skeleton, Tag, Thumb } from "./ui";

/** Unanswered messages since the kinsperson last replied. */
function unanswered(messages: Message[]) {
  let count = 0;
  for (let i = messages.length - 1; i >= 0 && messages[i]!.from === "me"; i--) count++;
  return count;
}

function clock(iso: string) {
  const d = new Date(iso);
  return formatTime(d.getHours() * 60 + d.getMinutes());
}

/** M3 / M4 / M5 — a conversation, with the pre-booking safety rules. */
export function ThreadView({ kin }: { kin: Kinsperson }) {
  const demo = useDemo();
  const now = useNow();
  const name = firstName(kin.name);
  const [draft, setDraft] = useState("");
  const [blockedKind, setBlockedKind] = useState<ReturnType<typeof contactInfoIn>>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const messages = demo?.threads[kin.slug]?.messages ?? [];
  const isBlocked = demo?.blocked.includes(kin.slug) ?? false;
  // Once a booking is confirmed, chat opens up without the limit.
  const chatOpen = Boolean(
    demo && now && demo.bookings.some((b) => b.slug === kin.slug && ["confirmed", "live", "ended"].includes(effectiveStatus(b, now))),
  );
  const used = unanswered(messages);
  const left = Math.max(0, MESSAGE_LIMIT - used);
  const limitReached = !chatOpen && left === 0;
  const waiting = messages.at(-1)?.from === "me";

  useEffect(() => {
    if (demo) markThreadRead(kin.slug);
  }, [demo, kin.slug, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  function onSend(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || limitReached || isBlocked) return;
    const kind = contactInfoIn(text);
    if (kind) {
      setBlockedKind(kind);
      return;
    }
    sendMessage(kin.slug, text);
    setDraft("");
  }

  if (!demo) return <Skeleton className="m-4 h-[480px] flex-1 lg:m-7" />;

  return (
    <section aria-label={`Conversation with ${kin.name}`} className="flex min-h-[calc(100dvh-110px)] md:min-h-[calc(100dvh-134px)] min-w-0 flex-1 flex-col">
      <header className="scroll-edge-top sticky top-[77px] z-20 md:top-[101px] flex items-center gap-3 px-4 pt-3 pb-5 md:gap-3.5 md:px-7 md:pt-5">
        <Link href="/dashboard/messages" aria-label="Back to messages" className="liquid-glass grid size-11 shrink-0 place-items-center rounded-full active:scale-95 lg:hidden">
          <ArrowLeft className="size-5" strokeWidth={2} />
        </Link>
        <Thumb person={kin} size={44} round />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2 text-[16px] font-semibold md:text-[17px]">
            <span className="truncate">{kin.name}</span>
            {kin.verified ? <VerifiedSeal className="size-5 shrink-0" /> : null}
          </div>
          <Link href={`/dashboard/kinspeople/${kin.slug}`} className="text-[13px] font-medium text-accent hover:underline">
            View profile · ${kin.price} / hour
          </Link>
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <Link
            href={`/dashboard/kinspeople/${kin.slug}/request`}
            className="ios-btn ios-filled h-[34px] px-3.5 text-[14px] md:h-11 md:px-5 md:text-[15px]"
          >
            <span className="max-sm:hidden">Request a kinship</span>
            <span className="sm:hidden">Request</span>
          </Link>
          <ReportButton kin={kin} size="md" className="max-md:hidden" />
        </div>
      </header>

      <div className="mx-4 mt-4 flex flex-col gap-3 md:mx-7">
        <BlockedNotice kin={kin} />
        <div className="flex items-start gap-3 rounded-2xl bg-accent-tint px-4 py-3 text-[13px] leading-[18px] text-body">
          <ShieldCheck className="mt-px size-4 shrink-0 text-accent" strokeWidth={2.2} aria-hidden />
          <p>
            <strong className="font-semibold">Keep chats here and meet only in public places.</strong>{" "}
            {chatOpen
              ? "Your booking is confirmed, so chat is open. Use it to say hello or agree on a landmark."
              : `Before booking you can send up to ${MESSAGE_LIMIT} messages until ${name} replies. Phone numbers, emails and links are blocked.`}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-4 py-5 md:px-7" aria-live="polite">
        {messages.map((m, i) => {
          const day = toISODate(new Date(m.at));
          const newDay = i === 0 || toISODate(new Date(messages[i - 1]!.at)) !== day;
          const today = now ? toISODate(new Date(now)) : "";
          return (
            <Fragment key={m.id}>
              {newDay ? (
                <p className="self-center rounded-xl bg-chip px-3 py-1.5 text-center text-[12px] text-muted">
                  {day === today ? "Today" : formatDay(day)}
                </p>
              ) : null}
              <p
                className={cn(
                  "max-w-[80%] rounded-[18px] px-[15px] py-[11px] text-[14px] leading-5 md:max-w-[68%]",
                  m.from === "me" ? "self-end rounded-br-md bg-accent-soft" : "self-start rounded-bl-md bg-white shadow-card",
                )}
              >
                {m.text}
              </p>
              <p className={cn("-mt-1 mx-1 text-[11px] text-muted", m.from === "me" ? "self-end" : "self-start")}>
                {clock(m.at)}
                {m.from === "me" ? " · Sent" : ""}
              </p>
            </Fragment>
          );
        })}
        {waiting && !chatOpen ? (
          <p className="self-center pt-2 text-center text-[12px] text-muted">
            Waiting for {name} to reply. Most Kinspeople reply within a few hours.
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={onSend}
        className="sticky bottom-0 flex flex-col gap-2.5 bg-gradient-to-t from-app via-app/90 to-app/0 px-4 pt-6 pb-[max(12px,var(--safe-bottom))] md:px-7 md:pb-6"
      >
        {!chatOpen ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Tag tone={limitReached ? "wait" : "accent"}>
              {limitReached
                ? `0 of ${MESSAGE_LIMIT} messages left. Waiting for ${name} to reply`
                : `${left} of ${MESSAGE_LIMIT} messages left until ${name} replies`}
            </Tag>
            <span className="text-[12px] text-muted">The limit lifts as soon as {name} replies.</span>
          </div>
        ) : null}

        {blockedKind ? (
          <div role="alert" className="flex items-start gap-2.5 rounded-2xl bg-bad-soft px-3.5 py-2.5 text-[13px] font-medium text-bad">
            <CircleAlert className="mt-px size-4 shrink-0" strokeWidth={2.2} aria-hidden />
            <span>
              Message not sent. It looks like it has a {blockedKind}. Phone numbers, emails and links are not allowed. Keep
              chatting here to stay protected.
            </span>
          </div>
        ) : null}

        <div className="flex items-end gap-3">
          <label htmlFor="message" className="sr-only">
            Write a message
          </label>
          <textarea
            id="message"
            rows={2}
            value={draft}
            disabled={limitReached || isBlocked}
            onChange={(e) => {
              setDraft(e.target.value);
              if (blockedKind && !contactInfoIn(e.target.value)) setBlockedKind(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={
              isBlocked
                ? `You blocked ${name}.`
                : limitReached
                  ? `You have used ${MESSAGE_LIMIT} messages. You can write again after ${name} replies.`
                  : `Write a message to ${name}`
            }
            className={cn(
              "liquid-glass min-h-[48px] flex-1 resize-none rounded-[24px] px-[18px] py-3 text-[17px] leading-[22px] tracking-[-0.02em] outline-none md:text-[15px]",
              blockedKind && "!border-bad ring-2 ring-bad/30",
              (limitReached || isBlocked) && "bg-chip",
            )}
          />
          <button
            type="submit"
            disabled={!draft.trim() || limitReached || isBlocked || Boolean(blockedKind)}
            aria-label="Send"
            className="ios-btn ios-filled mb-2 size-9 shrink-0 p-0"
          >
            <ArrowUp className="size-5" strokeWidth={2.6} aria-hidden />
          </button>
        </div>
      </form>

      <DemoControls
        placement="top"
        title="Messages"
        hint={`Stand in for ${name}. Try sending a phone number to see it blocked.`}
        actions={isBlocked ? [] : [{ label: `${name} replies`, onClick: () => simulateReply(kin.slug, true) }]}
      />
    </section>
  );
}
