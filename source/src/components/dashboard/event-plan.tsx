import { Car } from "lucide-react";
import Image from "next/image";
import { VerifiedSeal } from "@/components/icons";
import { costLabel, stopImageStyle, venueStops, type CustomEvent } from "@/lib/data/events";
import { findKinsperson } from "@/lib/data/mock";
import { cn, firstName } from "@/lib/format";
import { BackLink, ButtonLink, Card, Help, Thumb } from "./ui";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** A custom event: the plan as a timeline of public stops and the rides between them. */
export function EventPlan({ event }: { event: CustomEvent }) {
  const host = findKinsperson(event.hostSlug);
  const venues = venueStops(event);

  return (
    <>
      <BackLink href="/dashboard">Back to experiences</BackLink>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold tracking-[0.02em] text-muted uppercase">
          Custom event · {venues.length} stops
        </p>
        <h1 className="ios-large-title">{event.title}</h1>
        <p className="text-[16px] leading-6 text-body">
          {event.when} · {event.span}
        </p>
      </div>

      <Card as="section" aria-label="Plan" className="flex flex-col gap-4 p-4 sm:p-[22px]">
        <h2 className="text-[20px] leading-6 font-semibold">Plan</h2>
        <ol className="flex flex-col">
          {event.stops.map((stop, i) => {
            const isVenue = stop.kind === "venue";
            const venueNumber = event.stops.slice(0, i).filter((s) => s.kind === "venue").length;
            const last = i === event.stops.length - 1;
            return (
              <li key={i} className="relative flex gap-3.5 pb-6 last:pb-0 sm:gap-5">
                {/* Timeline rail. */}
                <div className="flex w-10 shrink-0 flex-col items-center">
                  <span
                    aria-hidden
                    className={cn(
                      "grid shrink-0 place-items-center border-2 border-accent text-accent",
                      isVenue ? "size-9 rounded-full bg-white text-[15px] font-medium" : "size-5 rounded-[6px] bg-accent",
                    )}
                  >
                    {isVenue ? LETTERS[venueNumber] : <span className="size-2 rounded-[2px] bg-white" />}
                  </span>
                  {last ? null : <span aria-hidden className="mt-1 w-0 flex-1 border-l-2 border-dashed border-accent/70" />}
                </div>

                <div className="flex min-w-0 flex-1 gap-3.5">
                  {isVenue ? (
                    <div className="relative size-[88px] shrink-0 overflow-hidden rounded-[10px] bg-portrait">
                      <Image src={stop.image} alt={stop.name} fill sizes="88px" className="object-cover" style={stopImageStyle(stop)} />
                    </div>
                  ) : (
                    <div aria-hidden className="grid size-[88px] shrink-0 place-items-center rounded-full bg-[#dcdcdf] text-ink">
                      <Car className="size-9" strokeWidth={1.5} />
                    </div>
                  )}
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="text-[18px] leading-6 font-semibold text-accent">
                      {i === 0 ? "Starts" : "Next"} {stop.at}
                    </p>
                    <p className="text-[18px] leading-6 font-semibold">{stop.name}</p>
                    <p className="text-[15px] leading-[21px] text-body">{isVenue ? stop.address : stop.note}</p>
                    <p className="text-[15px] leading-[21px] text-body">{costLabel(stop.cost)} per person</p>
                    {isVenue ? (
                      <p className="text-[12px] leading-4 text-muted">Public place</p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="flex items-start gap-3.5 sm:gap-5">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center">
            <span className="grid size-5 place-items-center rounded-full bg-accent">
              <span className="size-2 rounded-full bg-white" />
            </span>
          </span>
          <div className="flex-1 rounded-[14px] bg-[#e7e4f1] px-4 py-3">
            <p className="text-[18px] leading-6 font-semibold text-accent">Estimated total cost: ${event.estimate}</p>
            <p className="text-[14px] leading-5 text-body">Per person, rides included. You only pay for what you order.</p>
          </div>
        </div>
      </Card>

      {host ? (
        <Card className="flex flex-col gap-3.5">
          <p className="flex items-center gap-3">
            <Thumb person={host} size={44} round />
            <span className="flex items-center gap-1.5 text-[16px] font-semibold">
              Hosted by {firstName(host.name)}
              {host.verified ? <VerifiedSeal className="size-[18px]" /> : null}
            </span>
          </p>
          <ButtonLink href={`/dashboard/kinspeople/${host.slug}`} variant="filled" size="lg">
            Request this event
          </ButtonLink>
          <Help className="text-center">
            Every stop is a public place and every chat stays in the app. You are not charged yet.
          </Help>
        </Card>
      ) : null}
    </>
  );
}

