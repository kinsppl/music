import { BadgeCheck, Coffee, Dices, Flag, Footprints, Handshake, Landmark, Languages, KeyRound, MapPinned, MessageCircle } from "lucide-react";
import { ChevronDown, Search, Sparkles } from "@/components/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActivityCard } from "./activity-card";
import { Tag, Thumb } from "@/components/dashboard/ui";
import { WaitlistForm } from "@/components/waitlist/waitlist-form";
import type { Area } from "@/lib/areas";
import { TOPICS } from "@/lib/topics";
import { findKinsperson, findPlace } from "@/lib/data/mock";
import { cn, firstName, formatDuration } from "@/lib/format";
import { priceFor } from "@/lib/booking";
import type { Activity } from "@/lib/types";
import { BrowseLink, Section, SectionHeading } from "./primitives";

/*
 * Marketing building blocks. Lead with what you'll do and where, with the
 * local host as part of the plan. Copy rules (search intent H1s, no dashes in
 * sentences, positive framing) live in docs/marketing-copy-guide.md.
 */

/* -------------------------------------------------------------------------- */
/*  Product preview — real app components, so the page shows the platform.    */
/* -------------------------------------------------------------------------- */

export function ProductPreview({ activities }: { activities: Activity[] }) {
  // Two cards: the dashboard-style card needs about 260px to fit its price and people row.
  const [a, b] = activities;
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      {/* Soft brand glow behind the cards. */}
      <div
        aria-hidden
        className="absolute -inset-x-8 -top-6 bottom-10 -z-10 rounded-[48px] bg-[radial-gradient(60%_60%_at_50%_40%,rgb(86_73_151/0.18),transparent_70%)]"
      />
      {/* Phones: one card. sm and up: two, the second raised a little. */}
      <div className="mx-auto grid max-w-[270px] grid-cols-1 items-start gap-3 sm:max-w-[540px] sm:grid-cols-2 sm:gap-4">
        {a ? <ActivityCard activity={a} className="max-sm:hidden" /> : null}
        {b ? (
          <div className="sm:-translate-y-6">
            <ActivityCard activity={b} />
          </div>
        ) : null}
      </div>
      {b ? (
        <div className="relative z-30 mx-auto -mt-2 w-[92%] sm:w-[86%]">
          <BookingPreview activity={b} />
        </div>
      ) : null}
    </div>
  );
}

/** What a confirmed activity booking looks like in the app (static preview). */
export function BookingPreview({ activity }: { activity: Activity }) {
  const kin = findKinsperson(activity.kinspersonSlug);
  const place = findPlace(activity.placeId);
  if (!kin) return null;
  return (
    <Link
      href="/dashboard"
      className="card pressable flex flex-col gap-3 p-4 hover:shadow-card-hover md:p-5"
      aria-label={`Example booking: ${activity.title}`}
    >
      <div className="flex items-center gap-3">
        <Thumb person={kin} size={44} round />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            <span className="truncate">{activity.title}</span>
            <Tag tone="ok">Confirmed</Tag>
          </p>
          <p className="truncate text-[13px] text-muted">
            Sat 2:00 pm · {formatDuration(activity.minutes)} · {place?.name ?? "Public place"} · hosted by {firstName(kin.name)}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line-soft pt-3">
        <span className="flex items-center gap-1.5 text-[13px] text-muted">
          <KeyRound className="size-4 text-accent" strokeWidth={2.2} aria-hidden />
          Swap PINs at the place to start
        </span>
        <span className="rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent">
          ${priceFor(kin, activity.minutes).toFixed(0)} on hold
        </span>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Activities grid                              */
/* -------------------------------------------------------------------------- */

export function ActivitiesSection({
  id,
  eyebrow,
  title,
  lead,
  activities,
  tone = "white",
}: {
  id?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  activities: Activity[];
  tone?: "app" | "white";
}) {
  return (
    <Section id={id} tone={tone}>
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading eyebrow={eyebrow} title={title} lead={lead} />
        <BrowseLink className="self-start md:self-auto">Browse all kinspeople</BrowseLink>
      </div>
      {/* Phones: a sideways row of 260px cards, like the app (two side by side would be too narrow). sm and up: a grid. */}
      <div className="no-scrollbar -mx-4 mt-10 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 md:gap-4 lg:grid-cols-4">
        {activities.map((a) => (
          <ActivityCard key={a.id} activity={a} className="w-[260px] shrink-0 snap-start sm:w-auto" />
        ))}
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                How it works                                */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    Icon: Search,
    title: "Pick something to do",
    body: "Coffee and chat, a walk, language exchange, board games or a museum. Each activity shows the place, how long it takes and the price, and you can look around without an account.",
  },
  {
    Icon: Handshake,
    title: "Request a time",
    body: "Choose a day and a time that suits you. You and the host both agree to the same simple house rules, and your card is only held until you've met.",
  },
  {
    Icon: KeyRound,
    title: "Meet up and enjoy it",
    body: "Meet at the place and swap PINs to start. When you're done and you've both left feedback, the payment goes through.",
  },
];

export function HowItWorks({ preview, tone = "app" }: { preview?: Activity; tone?: "app" | "white" }) {
  return (
    <Section id="how-it-works" tone={tone}>
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div>
          <SectionHeading
            eyebrow="How it works"
            title="From “nobody's free” to plans in minutes"
            lead="Pick a place you like, choose a time and meet a friendly local there."
          />
          <ol className="mt-10 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {STEPS.map(({ Icon, title, body }, i) => (
              <li key={title} className="surface-card flex gap-4 p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <Icon className="size-5" strokeWidth={2.2} aria-hidden />
                </span>
                <div>
                  <p className="text-pill font-semibold text-accent">Step {i + 1}</p>
                  <h3 className="mt-0.5 text-[17px] leading-6 font-semibold text-black">{title}</h3>
                  <p className="mt-1 text-[15px] leading-6 text-ink/70">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        {preview ? (
          <div className="hidden lg:block">
            <p className="mb-3 text-center text-pill font-medium text-ink/55">What a confirmed activity looks like</p>
            <BookingPreview activity={preview} />
          </div>
        ) : null}
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*                         What you can book (topics)                         */
/* -------------------------------------------------------------------------- */

const TOPIC_ICONS = {
  "coffee-and-chat": Coffee,
  walks: Footprints,
  "language-exchange": Languages,
  "board-games": Dices,
  museums: Landmark,
} as const;

export function WhatYouCanBook({ tone = "white" }: { tone?: "app" | "white" }) {
  return (
    <Section tone={tone}>
      <SectionHeading
        eyebrow="What you can book"
        title="Things to do with someone in Toronto"
        lead="Five easy ways to spend an afternoon with someone new, at busy places across the GTA."
      />
      <ul className="mt-10 grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
        {TOPICS.map((t) => {
          const Icon = TOPIC_ICONS[t.slug];
          return (
            <li key={t.slug}>
              <Link
                href={`/activities/${t.slug}`}
                className="pressable flex h-full flex-col rounded-2xl border border-black/[0.06] bg-app/60 p-5 hover:bg-app"
              >
                <Icon className="size-6 text-accent" strokeWidth={2} aria-hidden />
                <h3 className="mt-4 text-[17px] leading-6 font-semibold text-black">{t.name}</h3>
                <p className="mt-1 text-[15px] leading-6 text-ink/70">{t.card}</p>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-col rounded-2xl border border-dashed border-black/15 p-5">
          <MapPinned className="size-6 text-accent" strokeWidth={2} aria-hidden />
          <h3 className="mt-4 text-[17px] leading-6 font-semibold text-black">New activities, checked first</h3>
          <p className="mt-1 text-[15px] leading-6 text-ink/70">
            Hosts can add their own. Each one is linked to a public place on Google Maps and checked before it goes live.
          </p>
        </li>
      </ul>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Safety                                   */
/* -------------------------------------------------------------------------- */

const SAFETY = [
  {
    Icon: Handshake,
    title: "Same house rules for everyone",
    body: "Guests and hosts agree to the same simple rules with every booking, so everyone knows what to expect.",
  },
  {
    Icon: MapPinned,
    title: "Public places, checked",
    body: "Every activity is linked to a public place on Google Maps, and our team checks anything unclear before it goes live.",
  },
  {
    Icon: BadgeCheck,
    title: "Phone verified hosts",
    body: "Hosts verify a Toronto or GTA mobile number. Virtual numbers aren't accepted.",
  },
  {
    Icon: MessageCircle,
    title: "Chats stay in the app",
    body: "Phone numbers, emails and links are blocked, and you can send up to 3 messages until a host replies.",
  },
  {
    Icon: KeyRound,
    title: "Swap PINs, pay after feedback",
    body: "Time starts only when you both enter each other's PIN at the place. Your card is held until you both leave feedback.",
  },
  {
    Icon: Flag,
    title: "Report or block anytime",
    body: "Either person can leave at any time, and report or block from any profile or chat.",
  },
];

export function Safety({ id = "safety" }: { id?: string }) {
  return (
    <Section id={id} tone="dark">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <SectionHeading
          dark
          eyebrow="Trust & safety"
          title="Safe by design"
          lead="Simple rules that make meeting someone new feel easy, for guests and hosts alike."
        />
        <Link href="/safety" className="text-[15px] font-semibold text-[#b9aef0] hover:underline">
          Read the safety rules
        </Link>
      </div>
      <ul className="mt-10 grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
        {SAFETY.map(({ Icon, title, body }) => (
          <li key={title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
            <Icon className="size-6 text-[#b9aef0]" strokeWidth={2} aria-hidden />
            <h3 className="mt-4 text-[17px] leading-6 font-semibold text-white">{title}</h3>
            <p className="mt-1 text-[15px] leading-6 text-white/65">{body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 Host teaser                                */
/* -------------------------------------------------------------------------- */

export function HostTeaser({ tone = "app" }: { tone?: "app" | "white" }) {
  return (
    <Section tone={tone}>
      <div className="surface-card grid items-center gap-6 p-6 md:grid-cols-[1fr_auto] md:p-8">
        <div>
          <p className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.08em] text-accent uppercase">
            <Sparkles className="size-4" strokeWidth={2.4} aria-hidden />
            Become a host
          </p>
          <h2 className="mt-2 text-[26px] leading-8 font-bold tracking-[-0.02em] text-black">
            Get paid to hang out at places you love
          </h2>
          <p className="mt-2 max-w-2xl text-[16px] leading-6 text-ink/70">
            Set your hourly rate, add activities at places you love, and meet people who want to practise a
            language, explore a museum or just talk over coffee. All you need is a Toronto or GTA mobile number.
          </p>
        </div>
        <Link href="/become-a-host" className="ios-btn ios-tinted h-[50px] px-6 text-[17px]">
          How hosting works
        </Link>
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  GTA areas                                 */
/* -------------------------------------------------------------------------- */

export function AreaGrid({ areas, counts, className }: { areas: Area[]; counts: Record<string, number>; className?: string }) {
  return (
    <ul className={cn("grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3", className)}>
      {areas.map((area) => {
        const count = counts[area.slug] ?? 0;
        return (
          <li key={area.slug}>
            <Link
              href={`/rent-a-friend/${area.slug}`}
              className="surface-card pressable flex h-full flex-col p-5 hover:shadow-[0_14px_32px_rgb(0_0_0/0.08)]"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="text-[17px] leading-6 font-semibold text-black">{area.name}</span>
                {count ? (
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-pill font-medium text-accent">
                    {count} {count === 1 ? "activity" : "activities"}
                  </span>
                ) : (
                  <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-pill font-medium text-ink/60">
                    Opening soon
                  </span>
                )}
              </span>
              <span className="mt-0.5 text-pill font-medium text-ink/50">{area.region}</span>
              <span className="mt-3 text-[15px] leading-6 text-ink/70">{area.tagline}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Activities per area (by the host's area), for AreaGrid. */
export function activityCounts(activities: Activity[]) {
  const counts: Record<string, number> = {};
  for (const a of activities) {
    const area = findKinsperson(a.kinspersonSlug)?.areaSlug;
    if (area) counts[area] = (counts[area] ?? 0) + 1;
  }
  return counts;
}

/* -------------------------------------------------------------------------- */
/*                                     FAQ                                    */
/* -------------------------------------------------------------------------- */

export interface Faq {
  question: string;
  answer: string;
}

/** FAQPage structured data — pair with <FaqSection> showing the same items. */
export function faqJsonLd(faqs: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

export function FaqSection({ faqs, title = "Questions, answered", tone = "app" }: { faqs: Faq[]; title?: string; tone?: "app" | "white" }) {
  return (
    <Section id="faq" tone={tone}>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <SectionHeading eyebrow="FAQ" title={title} />
        <div className="surface-card divide-y divide-black/[0.06] px-5">
          {faqs.map((faq) => (
            <details key={faq.question} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] leading-6 font-semibold text-black [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown
                  className="size-5 shrink-0 text-ink/45 transition-transform duration-200 group-open:rotate-180"
                  strokeWidth={2.4}
                  aria-hidden
                />
              </summary>
              <p className="pb-5 text-[15px] leading-6 text-ink/75">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}

/** Answers reused across pages, so every page tells the same story. */
export const SHARED_FAQS = {
  notDating: {
    question: "Is Kinspeople a dating app?",
    answer:
      "No. Kinspeople is for friendly, platonic plans: you meet a local at a public place for something you both enjoy.",
  },
  private: {
    question: "Where do we meet?",
    answer:
      "At one public place, like a café, library, museum or park. Every booking has a single meeting place, which you see on a map when you request a time. There are no multi-stop plans or rides between places.",
  },
  browse: {
    question: "Can I look around before signing up?",
    answer:
      "Yes. You can browse every activity, host and starting price without an account. You sign in when you're ready to request a time.",
  },
  booking: {
    question: "How does booking work?",
    answer:
      "Pick an activity, then choose a day up to 7 days ahead, a start time and a length from 1 to 4 hours. You and the host both agree to the house rules, and the host has 24 hours to accept. On the day, you meet at the public place in your booking and swap PINs to start.",
  },
  charged: {
    question: "When am I charged?",
    answer:
      "Only after you meet. Your card is held when you send a request, and you see the exact total before you send it. If the host declines or doesn't reply within 24 hours, the hold is released. The payment goes through once your time together ends and you both leave feedback.",
  },
  cancel: {
    question: "Can I cancel a booking?",
    answer:
      "Yes. You can cancel a request or a booking from Bookings in the app. The full cancellation and refund policy will be published before booking opens.",
  },
} satisfies Record<string, Faq>;

/* -------------------------------------------------------------------------- */
/*                                Early access                                */
/* -------------------------------------------------------------------------- */

export function EarlyAccess({
  source,
  defaultArea,
  defaultRole,
  title = "Be first in when we open",
  lead = "We're opening in the Greater Toronto Area first. Join early access to find people to hang out with, or to host activities yourself.",
}: {
  source: string;
  defaultArea?: string;
  defaultRole?: "member" | "kinsperson";
  title?: string;
  lead?: string;
}) {
  return (
    <section id="early-access" className="scroll-mt-20 px-4 py-16 sm:px-6 md:py-24 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 overflow-hidden rounded-[32px] bg-[#1c1a2b] px-6 py-12 text-white sm:px-10 md:py-16 lg:grid-cols-2 lg:items-center lg:px-14">
        <SectionHeading dark eyebrow="Early access" title={title} lead={lead} />
        <WaitlistForm source={source} defaultArea={defaultArea} defaultRole={defaultRole} tone="dark" />
      </div>
    </section>
  );
}
