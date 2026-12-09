import { CalendarCheck, Check, MessageCircle } from "lucide-react";
import Link from "next/link";
import { availabilityLines } from "@/lib/booking";
import { activitiesFor } from "@/lib/data/mock";
import { firstName } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";
import { ActivityCard } from "./activity-card";
import { BlockedNotice } from "./blocked-notice";
import { ReportButton } from "./report-dialog";
import { SaveButton } from "./save-button";
import { BackLink, ButtonLink, buttonClass, Card, Help, Portrait, RatingHeart, Tag } from "./ui";

/** P1 — Kinsperson profile. */
export function ProfileView({ kin }: { kin: Kinsperson }) {
  const name = firstName(kin.name);
  const offers = activitiesFor(kin.slug);
  const requestHref = offers.length ? "#activities" : `/dashboard/kinspeople/${kin.slug}/request`;
  const stats = [
    { label: "Rating", value: kin.rating.toFixed(1), heart: true },
    { label: "Reviews", value: String(kin.reviewCount) },
    { label: "Activities", value: String(offers.length) },
    { label: "Kinships", value: String(kin.kinshipCount) },
  ];

  return (
    <>
      <BackLink href="/dashboard">Back to Kinspeople</BackLink>
      <BlockedNotice kin={kin} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid gap-5 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-portrait">
              <Portrait person={kin} priority sizes="(max-width: 768px) 100vw, 340px" initialsClassName="text-7xl" />
            </div>
            <div className="flex flex-col gap-3.5 md:pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="ios-large-title">{kin.name}</h1>
                {kin.verified ? (
                  <Tag>
                    <Check className="size-[11px]" strokeWidth={3.2} aria-hidden />
                    Phone verified
                  </Tag>
                ) : null}
              </div>
              <p className="text-[14px] leading-5 text-muted">
                {kin.age} · {kin.pronouns} · {kin.areaLong} · Speaks {kin.languages.join(", ")}
              </p>
              <dl className="mt-1.5 grid max-w-[360px] grid-cols-2 gap-2.5 md:grid-cols-1">
                {stats.map((s) => (
                  <div key={s.label} className="card flex items-center justify-between gap-4 px-[18px] py-3">
                    <dt className="text-[14px] text-muted">{s.label}</dt>
                    <dd className="flex items-center gap-2.5 text-[24px] leading-8 font-light md:text-[28px]">
                      {s.heart ? <RatingHeart className="size-5" /> : null}
                      {s.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-1 text-[14px] text-muted">{kin.replyTime}</p>
            </div>
          </div>

          {offers.length ? (
            <section id="activities" aria-labelledby="activities-title" className="flex scroll-mt-24 flex-col gap-3">
              <h2 id="activities-title" className="text-[18px] font-semibold">
                Activities with {name}
              </h2>
              <div className="grid grid-cols-2 gap-3 md:gap-4">
                {offers.map((a) => (
                  <ActivityCard key={a.id} activity={a} hidePrice />
                ))}
              </div>
            </section>
          ) : null}

          <Card as="section" aria-labelledby="about">
            <h2 id="about" className="mb-3 text-[18px] font-semibold">
              About {name}
            </h2>
            <p className="mb-3.5 max-w-[62ch] text-[14px] leading-[22px] text-body">{kin.about}</p>
            <p className="mb-2 text-[14px] font-semibold">Good for</p>
            <ul className="flex flex-wrap gap-2">
              {kin.goodFor.map((a) => (
                <li key={a} className="flex h-8 items-center rounded-full bg-ios-fill px-3.5 text-[14px] font-medium">
                  {a}
                </li>
              ))}
            </ul>
          </Card>

          <Card as="section" aria-labelledby="reviews">
            <div className="mb-3.5 flex items-baseline justify-between gap-3">
              <h2 id="reviews" className="text-[18px] font-semibold">
                Reviews
              </h2>
              <span className="text-[14px] font-medium text-accent">{kin.reviewCount} in total</span>
            </div>
            <ul className="grid gap-3.5 md:grid-cols-2">
              {kin.reviews.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 rounded-2xl bg-white p-4">
                  <div className="flex justify-between gap-3 text-[14px] font-semibold">
                    <span>{r.author}</span>
                    <span className="text-[12px] font-normal text-muted">{r.when}</span>
                  </div>
                  <p className="text-[12px] text-muted">
                    {r.city} · {r.rating.toFixed(1)} rating
                  </p>
                  <p className="text-[13px] leading-[19px] text-body">{r.text}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <Card className="flex flex-col gap-3.5 max-lg:hidden">
            {/* No prices on the profile: they show when you request a time. */}
            <Tag tone="ok" className="self-start">Available this week</Tag>
            <RequestButton href={requestHref} hasActivities={offers.length > 0} />
            <Help className="text-center">
              Pick one of {name}&apos;s activities to request a time. You are not charged yet.
            </Help>
          </Card>

          <Card className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <MessageCircle className="size-[18px] text-accent" strokeWidth={2} aria-hidden />
              Have a question first?
            </p>
            <ButtonLink href={`/dashboard/messages/${kin.slug}`} variant="tinted">
              Message {name}
            </ButtonLink>
            <ul className="flex flex-col gap-2 text-[13px] leading-[18px] text-body">
              {[
                `You can send up to 3 messages until ${name} replies.`,
                "Phone numbers, emails and links are blocked.",
                "Keep chats here and meet only in public places.",
              ].map((rule) => (
                <li key={rule} className="flex gap-2">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-accent" strokeWidth={2.6} aria-hidden />
                  {rule}
                </li>
              ))}
            </ul>
          </Card>

          <div className="flex gap-2.5">
            <SaveButton kin={kin} className="flex-1" />
            <ReportButton kin={kin} className="flex-1" />
          </div>

          <Card className="flex flex-col gap-2.5">
            <p className="text-[15px] font-semibold">Typical availability</p>
            {availabilityLines(kin).map(([label, value]) => (
              <div key={label} className="flex justify-between text-[13px]">
                <span>{label}</span>
                <span className="text-muted">{value}</span>
              </div>
            ))}
          </Card>
        </aside>
      </div>

      {/* Phones: sticky request bar above the tab bar (MProfile). */}
      <div className="liquid-glass fixed inset-x-4 bottom-[calc(max(12px,var(--safe-bottom))+72px)] z-30 mx-auto max-w-[420px] rounded-[30px] py-2 pr-2 pl-5 lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[16px] font-semibold tracking-[-0.02em]">Available</p>
            <p className="truncate text-[12px] text-muted">
              Not charged yet
            </p>
          </div>
          <RequestButton href={requestHref} compact hasActivities={offers.length > 0} />
        </div>
      </div>
      <div aria-hidden className="h-24 lg:hidden" />
    </>
  );
}

function RequestButton({ href, compact, hasActivities }: { href: string; compact?: boolean; hasActivities: boolean }) {
  const cls = buttonClass({ variant: "filled", size: compact ? "md" : "lg" }, compact ? "h-12 px-5 text-[16px]" : undefined);
  return (
    <Link href={href} className={cls}>
      <CalendarCheck className="size-[18px]" strokeWidth={2} aria-hidden />
      {hasActivities ? "Choose an activity" : "Request a kinship"}
    </Link>
  );
}
