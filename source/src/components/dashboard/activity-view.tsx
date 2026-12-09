import { Check, Clock, Languages, MapPin } from "lucide-react";
import { priceFor } from "@/lib/booking";
import { activitiesFor, findKinsperson, findPlace } from "@/lib/data/mock";
import { firstName, formatDuration, money } from "@/lib/format";
import type { Activity } from "@/lib/types";
import { ActivityCard, CategoryTile } from "./activity-card";
import { PersonCard } from "./person-card";
import { BackLink, ButtonLink, Card, Help, Tag, TwoColumn } from "./ui";

/** An activity: what you'll do, how long, where and what it costs — then who hosts it. */
export function ActivityView({ activity }: { activity: Activity }) {
  const kin = findKinsperson(activity.kinspersonSlug)!;
  const place = findPlace(activity.placeId);
  const name = firstName(kin.name);
  const total = priceFor(kin, activity.minutes);
  const more = activitiesFor(kin.slug).filter((a) => a.id !== activity.id);
  const requestHref = `/dashboard/kinspeople/${kin.slug}/request?activity=${activity.id}`;

  return (
    <>
      <BackLink href="/dashboard">Back to activities</BackLink>

      <TwoColumn
        side={
          <>
            <Card className="flex flex-col gap-3.5">
              <p className="flex items-baseline gap-1.5">
                <span className="text-[30px] leading-9 font-light">{money(total).replace(".00", "")}</span>
                <span className="text-[14px] text-muted">for {formatDuration(activity.minutes)}</span>
              </p>
              <ButtonLink href={requestHref} variant="filled" size="lg">
                Request this activity
              </ButtonLink>
              <Help className="text-center">You are not charged yet. You can change the day, time and place next.</Help>
            </Card>
            <div className="flex flex-col gap-2">
              <p className="px-1 text-[13px] font-semibold text-muted uppercase">Hosted by</p>
              <PersonCard kin={kin} />
              <ButtonLink href={`/dashboard/messages/${kin.slug}`} variant="tinted">
                Message {name}
              </ButtonLink>
            </div>
          </>
        }
      >
        <CategoryTile category={activity.category} className="h-44 rounded-[26px] md:h-56" iconClassName="size-16" />
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-semibold tracking-[0.02em] text-muted uppercase">{activity.category}</p>
          <h1 className="ios-large-title">{activity.title}</h1>
          <p className="max-w-[62ch] text-[16px] leading-6 text-body">{activity.summary}</p>
        </div>

        <Card as="section" aria-label="Details" className="flex flex-col gap-3.5">
          <p className="flex items-center gap-3 text-[15px]">
            <Clock className="size-5 shrink-0 text-accent" strokeWidth={2} aria-hidden />
            {formatDuration(activity.minutes)} · {money(kin.price).replace(".00", "")} an hour
          </p>
          {place ? (
            <p className="flex items-start gap-3 text-[15px]">
              <MapPin className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={2} aria-hidden />
              <span className="flex flex-col gap-1">
                <span>
                  Meet at {place.name}, {place.address}
                </span>
                <Tag tone="ok" className="self-start">
                  <Check className="size-[11px]" strokeWidth={3.2} aria-hidden />
                  Approved public place
                </Tag>
              </span>
            </p>
          ) : null}
          <p className="flex items-center gap-3 text-[15px]">
            <Languages className="size-5 shrink-0 text-accent" strokeWidth={2} aria-hidden />
            In {kin.languages.join(", ")}
          </p>
        </Card>

        {more.length ? (
          <section aria-labelledby="more" className="flex flex-col gap-3">
            <h2 id="more" className="text-[18px] font-semibold">
              More with {name}
            </h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {more.map((a) => (
                <ActivityCard key={a.id} activity={a} />
              ))}
            </div>
          </section>
        ) : null}
      </TwoColumn>
    </>
  );
}
