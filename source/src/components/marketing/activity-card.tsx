import Image from "next/image";
import Link from "next/link";
import { VerifiedSeal } from "@/components/icons";
import { priceFor } from "@/lib/booking";
import { findKinsperson, findPlace } from "@/lib/data/mock";
import { cn, firstName, formatDuration } from "@/lib/format";
import { CardFrame } from "./card-frame";
import type { Activity, ActivityCategory, Kinsperson } from "@/lib/types";

/*
 * Activity card for the marketing pages, in the same design as the app's
 * dashboard cards: the activity's artwork with its category, title, length
 * and place on top, then the starting price, the host and "Add People" at
 * the bottom.
 *
 * This is the marketing site's own copy (see "Who works where" in
 * docs/merge-rules.md), so a later change to the dashboard card
 * (components/dashboard/activity-card.tsx) doesn't change the cover pages.
 * The artwork is the marketing site's own copy too (public/marketing/artwork/):
 * the same pictures as the app's Home cards, one per activity.
 */

/** Picture for each activity (cat-XX.jpg still, cat-XX.webp animation), matching the app's Home. */
const ART: Record<string, string> = {
  "library-cafe-chat": "04",
  "mississauga-coffee-chat": "05",
  "trinity-bellwoods-morning-walk": "13",
  "high-park-walk": "14",
  "harbourfront-waterfront-walk": "15",
  "rom-afternoon": "10",
  "queen-west-gallery-hop": "11",
  "museum-day": "12",
  "board-game-cafe-evening": "01",
  "north-york-game-night": "02",
  "strategy-games-and-coffee": "03",
  "tamil-malayalam-practice": "07",
  "french-over-brunch": "06",
  "english-conversation-practice": "08",
  "spanish-over-coffee": "09",
};

/** For an activity without its own picture: one picture per category. */
const CATEGORY_ART: Record<ActivityCategory, string> = {
  "Coffee and chat": "04",
  Walks: "13",
  "Language practice": "07",
  "Board games": "01",
  Museums: "10",
};

export function ActivityCard({ activity, className }: { activity: Activity; className?: string }) {
  const kin = findKinsperson(activity.kinspersonSlug);
  const place = findPlace(activity.placeId);
  if (!kin) return null;
  // Same as the app: tapping an activity opens the request step with it chosen (sign in first if needed).
  const href = `/dashboard/kinspeople/${kin.slug}/request?activity=${activity.id}`;
  const art = ART[activity.id] ?? CATEGORY_ART[activity.category];

  return (
    <CardFrame
      still={`/marketing/artwork/cat-${art}.jpg`}
      animated={`/marketing/artwork/cat-${art}.webp`}
      className={cn(
        "@container relative aspect-[2/3] overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)] transition-shadow hover:shadow-card-hover",
        className,
      )}
    >

      {/* The whole card is the link, so the pointer and clicks work anywhere on it. */}
      <Link href={href} aria-hidden tabIndex={-1} className="absolute inset-0 z-[5]" />

      {/* Soft fades so the text reads on any picture. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[40%] bg-gradient-to-t from-transparent to-black/45" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-transparent via-black/35 to-black/80" />

      {/* Top: category, title, length and place. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[6] flex flex-col items-start gap-2 p-3 text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.5)] @min-[200px]:p-4">
        <span className="rounded-full border border-white/25 bg-black/45 px-2.5 py-1 text-[11px] leading-4 font-semibold tracking-[0.02em] uppercase backdrop-blur-md [text-shadow:none] @min-[200px]:text-[12px]">
          {activity.category}
        </span>
        <h3 className="text-[18px] leading-[22px] font-bold tracking-[-0.02em] @min-[200px]:text-[22px] @min-[200px]:leading-[26px]">
          <Link href={href} className="pointer-events-auto rounded-sm focus-visible:outline-2 focus-visible:outline-white">
            {activity.title}
          </Link>
        </h3>
        <p className="text-[12px] leading-4 text-white/85 @min-[200px]:text-[13px] @min-[200px]:leading-[18px]">
          {formatDuration(activity.minutes)}
          {place ? ` · ${place.name}` : ""}
        </p>
      </div>

      {/* Bottom: the price, then the people. Text lets clicks through; only "Add People" catches them. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] flex flex-col gap-3 p-3 text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.5)] @min-[200px]:p-4">
        <p className="flex flex-col">
          <span className="text-[12px] leading-4 font-medium text-white/85 @min-[200px]:text-[13px]">Starting price</span>
          <span className="text-[32px] leading-9 font-bold tracking-[-0.02em] @min-[200px]:text-[40px] @min-[200px]:leading-[44px]">
            ${priceFor(kin, activity.minutes).toFixed(0)}
          </span>
        </p>

        <ul aria-label="People on this activity" className="relative z-10 flex items-start gap-4">
          <li className="flex flex-col items-center gap-1.5">
            <HostPhoto kin={kin} />
            <span className="flex items-center gap-0.5 text-[13px] leading-[18px] font-medium whitespace-nowrap">
              <span>{firstName(kin.name)}</span>
              {kin.verified ? <VerifiedSeal className="size-5 shrink-0" /> : null}
            </span>
          </li>
          <li className="flex flex-col items-center gap-1.5">
            <Link href="/dashboard?tab=people" aria-label="Add People" className="pointer-events-auto grid size-16 place-items-center active:scale-95">
              <AddPeopleBlob />
            </Link>
            <span className="text-[13px] leading-[18px] font-medium whitespace-nowrap">Add People</span>
          </li>
        </ul>
      </div>
    </CardFrame>
  );
}

/** Rounded-square host photo with a white ring; a gray tile with an initial when there's no photo. */
function HostPhoto({ kin }: { kin: Kinsperson }) {
  return (
    <span
      className={cn(
        "relative block size-16 shrink-0 overflow-hidden rounded-[18%] ring-2 ring-white",
        kin.photo ? "bg-portrait" : "grid place-items-center bg-[#939393] text-[18px] font-medium text-white @min-[200px]:text-[26px]",
      )}
    >
      {kin.photo ? (
        <Image src={kin.photo} alt="" fill sizes="64px" className="object-cover" style={{ objectPosition: "50% 22%" }} />
      ) : (
        <span aria-hidden>{kin.name.charAt(0)}</span>
      )}
    </span>
  );
}

/** The four-lobed "Add People" blob with a plus in the middle. */
function AddPeopleBlob() {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
      <g fill="#d9d9d9">
        <circle cx="31" cy="31" r="31" />
        <circle cx="69" cy="31" r="31" />
        <circle cx="31" cy="69" r="31" />
        <circle cx="69" cy="69" r="31" />
        <rect x="20" y="20" width="60" height="60" />
      </g>
      <path d="M50 33v34M33 50h34" stroke="#1d1b20" strokeWidth="5.5" strokeLinecap="butt" />
    </svg>
  );
}
