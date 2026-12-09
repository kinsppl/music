import Image from "next/image";
import Link from "next/link";
import { Sparkles, VerifiedSeal } from "@/components/icons";
import { estimatedCost, venueStops, type CustomEvent } from "@/lib/data/events";
import { findKinsperson } from "@/lib/data/mock";
import { cn, firstName } from "@/lib/format";
import { Thumb } from "./ui";

/**
 * A custom event on the home page, kept to what decides a tap: the name, when,
 * the route in one line, the rough cost and who hosts it. Addresses, per-stop
 * prices and the rides live on the event page.
 */
export function EventCard({ event, className }: { event: CustomEvent; className?: string }) {
  const host = findKinsperson(event.hostSlug);
  const venues = venueStops(event);
  const [, max] = estimatedCost(event);
  const rides = event.stops.some((s) => s.kind === "ride");

  return (
    <article
      className={cn(
        "@container relative aspect-[2/3] overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)] transition-shadow hover:shadow-card-hover",
        className,
      )}
    >
      <Image src={venues[0]?.image ?? "/music/artwork/night-out.svg"} alt="" fill sizes="(max-width: 640px) 50vw, 280px" className="object-cover" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-b from-transparent via-black/35 to-black/80" />

      <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/45 px-2.5 py-1 text-[11px] leading-4 font-semibold tracking-[0.02em] text-white uppercase backdrop-blur-md @min-[200px]:top-3.5 @min-[200px]:left-3.5 @min-[200px]:text-[12px]">
        <Sparkles className="size-4" aria-hidden />
        Custom · {venues.length} stops
      </span>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-3 text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.45)] @min-[200px]:gap-2 @min-[200px]:p-4">
        <h3 className="text-[16px] leading-[21px] font-bold tracking-[-0.01em] @min-[200px]:text-[18px] @min-[200px]:leading-[23px]">
          <Link href={`/dashboard/events/${event.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {event.title}
          </Link>
        </h3>
        <p className="text-[12px] leading-4 font-semibold text-white @min-[200px]:text-[13px] @min-[200px]:leading-[18px]">
          {event.when} · {event.span}
        </p>
        <p className="line-clamp-2 text-[12px] leading-4 text-white/85 @min-[200px]:text-[13px] @min-[200px]:leading-[18px]">
          {venues.map((v) => v.name).join(" → ")}
        </p>
        <div className="mt-0.5 flex items-center justify-between gap-2 border-t border-white/25 pt-2">
          {host ? (
            <span className="flex min-w-0 items-center gap-2">
              <Thumb person={host} size={28} round className="ring-2 ring-white/70" />
              <span className="truncate text-[13px] font-medium">with {firstName(host.name)}</span>
              {host.verified ? <VerifiedSeal className="size-4 shrink-0 @max-[220px]:hidden" /> : null}
            </span>
          ) : null}
          <span className="shrink-0 text-right text-[13px] leading-4">
            <span className="font-semibold">Up to ${max}</span>
            {rides ? <span className="block text-[11px] text-white/80">rides included</span> : null}
          </span>
        </div>
      </div>
    </article>
  );
}
