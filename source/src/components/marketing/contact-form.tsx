"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
import { ChevronDown } from "@/components/icons";
import Link from "next/link";
import { useActionState, useId } from "react";
import { sendContactMessage, type ContactState } from "@/lib/contact";
import { CONTACT_TOPICS } from "@/lib/contact-topics";
import { cn } from "@/lib/format";

const INITIAL: ContactState = { status: "idle" };

const FIELD =
  "w-full rounded-[16px] border border-black/[0.1] bg-white px-4 text-[16px] text-black outline-none placeholder:text-ink/40 focus:border-accent/60 md:text-[15px]";

/** The /contact form. Messages go to CONTACT_WEBHOOK_URL (src/lib/contact.ts). */
export function ContactForm() {
  const [state, action, pending] = useActionState(sendContactMessage, INITIAL);
  const id = useId();

  if (state.status === "success") {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl bg-accent-soft p-5 text-ink">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={2.2} aria-hidden />
        <div>
          <p className="text-[16px] leading-6 font-semibold">Thanks, we got your message.</p>
          <p className="mt-1 text-[15px] leading-6 text-ink/70">We&apos;ll reply to your email as soon as we can.</p>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      {/* Honeypot for bots. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-name`} className="text-[14px] font-semibold text-black">
            Name <span className="font-normal text-ink/55">(optional)</span>
          </label>
          <input id={`${id}-name`} name="name" autoComplete="name" className={cn(FIELD, "h-12")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-email`} className="text-[14px] font-semibold text-black">
            Email
          </label>
          <input id={`${id}-email`} name="email" type="email" required autoComplete="email" className={cn(FIELD, "h-12")} />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-topic`} className="text-[14px] font-semibold text-black">
          Topic
        </label>
        <div className="relative">
          <select id={`${id}-topic`} name="topic" defaultValue={CONTACT_TOPICS[0]} className={cn(FIELD, "h-12 appearance-none pr-10")}>
            {CONTACT_TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/50" aria-hidden />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-message`} className="text-[14px] font-semibold text-black">
          Message
        </label>
        <textarea id={`${id}-message`} name="message" required rows={6} maxLength={4000} className={cn(FIELD, "resize-y py-3")} />
      </div>

      <button type="submit" disabled={pending} className="ios-btn ios-filled h-[50px] self-start px-6 text-[17px]">
        {pending ? <LoaderCircle className="size-4 animate-spin" strokeWidth={2.6} aria-hidden /> : null}
        Send message
      </button>

      {state.status === "error" ? (
        <p role="alert" className="text-[14px] font-medium text-destructive">
          {state.message}
        </p>
      ) : null}

      <p className="text-[13px] leading-5 text-ink/55">
        We use your details only to reply to you. See our{" "}
        <Link href="/privacy" className="font-medium text-accent hover:underline">
          Privacy policy
        </Link>
        .
      </p>
    </form>
  );
}
