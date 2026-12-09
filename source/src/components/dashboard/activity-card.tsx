"use client";

import { Coffee, Dices, Footprints, Landmark, Languages, type LucideIcon } from "lucide-react";
import { Pause, Play } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { VerifiedSeal } from "@/components/icons";
import { priceFor } from "@/lib/booking";
import { findKinsperson, findPlace } from "@/lib/data/mock";
import { cn, firstName, formatDuration } from "@/lib/format";
import type { Activity, ActivityCategory } from "@/lib/types";
import { Avatar, Clover } from "./venue-card";

/*
 * Activity-first browsing: people book an activity (the service), and the
 * Kinsperson is who hosts it. The card leads with what you'll do; the host
 * is a small line underneath, never the headline.
 */

// No design-system equivalents for these category glyphs yet, so lucide.
export const CATEGORY_STYLE: Record<ActivityCategory, { Icon: LucideIcon; tint: string; ink: string }> = {
  "Coffee and chat": { Icon: Coffee, tint: "from-[#f7eadc] to-[#ead2b8]", ink: "text-[#8a5a2b]" },
  Walks: { Icon: Footprints, tint: "from-[#e1f1e4] to-[#c3e2cb]", ink: "text-[#2f6b43]" },
  "Language practice": { Icon: Languages, tint: "from-[#ebe7f8] to-[#d3cbf3]", ink: "text-accent" },
  "Board games": { Icon: Dices, tint: "from-[#fbe6e3] to-[#f2c6c0]", ink: "text-[#9a3b31]" },
  Museums: { Icon: Landmark, tint: "from-[#e3ecf7] to-[#c6d6ee]", ink: "text-[#2f5688]" },
};

/** One picture per category, for screens that show a category without a specific activity. */
export const CATEGORY_IMAGE: Record<ActivityCategory, string> = {
  "Coffee and chat": "/music/artwork/cat-04.jpg",
  Walks: "/music/artwork/cat-13.jpg",
  "Language practice": "/music/artwork/cat-07.jpg",
  "Board games": "/music/artwork/cat-01.jpg",
  Museums: "/music/artwork/cat-10.jpg",
};

/**
 * Pictures for the activity cards, one each so the rows look varied. The still
 * shows by default; the animated version plays on hover with a mouse, and on
 * touch screens it plays by itself (with a pause button). Activities not listed
 * here fall back to their category illustration.
 */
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

/** True on devices without hover (touch screens); false on the server. */
function useNoHover() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(hover: hover)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => !window.matchMedia("(hover: hover)").matches,
    () => false,
  );
}

export function CategoryTile({ category, className, iconClassName }: { category: ActivityCategory; className?: string; iconClassName?: string }) {
  const { Icon, tint, ink } = CATEGORY_STYLE[category];
  return (
    <div aria-hidden className={cn("grid place-items-center bg-gradient-to-br", tint, className)}>
      <Icon className={cn("size-10", ink, iconClassName)} strokeWidth={1.6} />
    </div>
  );
}

/**
 * An activity card, laid out like the Experiences cards (venue-card.tsx):
 * the category and title at the top, then the starting price and the people
 * row (the host, plus "Add People") over the picture at the bottom.
 */
export function ActivityCard({
  activity,
  onAddPeople,
  hidePrice,
  className,
}: {
  activity: Activity;
  /** Leave out "Starting price" (the profile shows no prices). */
  hidePrice?: boolean;
  /** What "Add People" does. Without it, the tile links to the home page. */
  onAddPeople?: () => void;
  className?: string;
}) {
  const [hovering, setHovering] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gifLoaded, setGifLoaded] = useState(false);
  const touch = useNoHover();
  const art = ART[activity.id];
  const playing = Boolean(art) && (touch ? !paused : hovering);
  const kin = findKinsperson(activity.kinspersonSlug);
  const place = findPlace(activity.placeId);
  if (!kin) return null;
  // Tapping an activity starts Samira's booking flow (B1 Request details) with it chosen.
  const href = `/dashboard/kinspeople/${kin.slug}/request?activity=${activity.id}`;

  return (
    <article
      onPointerEnter={() => setHovering(true)}
      onPointerLeave={() => {
        setHovering(false);
        setGifLoaded(false);
      }}
      className={cn(
        "@container relative aspect-[2/3] overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)] transition-shadow hover:shadow-card-hover",
        className,
      )}
    >
      {/* Illustration for the activity (not the host); swap for a real photo when one exists. */}
      {art ? (
        <>
          <Image src={`/artwork/cat-${art}.jpg`} alt="" fill sizes="(max-width: 640px) 50vw, 280px" className="object-cover" />
          {playing ? (
            <Image
              src={`/artwork/cat-${art}.webp`}
              alt=""
              fill
              unoptimized
              sizes="(max-width: 640px) 50vw, 280px"
              onLoad={() => setGifLoaded(true)}
              className={cn("object-cover transition-opacity duration-300", gifLoaded ? "opacity-100" : "opacity-0")}
            />
          ) : null}
        </>
      ) : (
        <Image src={CATEGORY_IMAGE[activity.category]} alt="" fill unoptimized sizes="(max-width: 640px) 50vw, 280px" className="object-cover" />
      )}

      {/* The whole card is the link, so the pointer and clicks work anywhere on it. */}
      <Link href={href} aria-hidden tabIndex={-1} className="absolute inset-0 z-[5]" />

      {touch && art ? (
        <button
          type="button"
          aria-label={paused ? "Play animation" : "Pause animation"}
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
          className="absolute top-3 right-3 z-20 grid size-9 place-items-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md active:scale-90"
        >
          {paused ? <Play className="size-4 fill-current" aria-hidden /> : <Pause className="size-4 fill-current" aria-hidden />}
        </button>
      ) : null}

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
        {hidePrice ? null : (
          <p className="flex flex-col">
            <span className="text-[12px] leading-4 font-medium text-white/85 @min-[200px]:text-[13px]">Starting price</span>
            <span className="text-[32px] leading-9 font-bold tracking-[-0.02em] @min-[200px]:text-[40px] @min-[200px]:leading-[44px]">
              ${priceFor(kin, activity.minutes).toFixed(0)}
            </span>
          </p>
        )}

        <ul aria-label="People on this activity" className="relative z-10 flex items-start gap-4">
          <li className="flex flex-col items-center gap-1.5">
            <Avatar person={{ name: firstName(kin.name), photo: kin.photo, shape: "square", verified: kin.verified }} />
            <span className="flex items-center gap-0.5 text-[13px] leading-[18px] font-medium whitespace-nowrap">
              <span>{firstName(kin.name)}</span>
              {kin.verified ? <VerifiedSeal className="size-5 shrink-0" /> : null}
            </span>
          </li>
          <li className="flex flex-col items-center gap-1.5">
            {onAddPeople ? (
              <button
                type="button"
                aria-label="Add People"
                onClick={onAddPeople}
                className="pointer-events-auto grid size-16 cursor-pointer place-items-center active:scale-95"
              >
                <Clover />
              </button>
            ) : (
              <Link href="/dashboard" aria-label="Add People" className="pointer-events-auto grid size-16 place-items-center active:scale-95">
                <Clover />
              </Link>
            )}
            <span className="text-[13px] leading-[18px] font-medium whitespace-nowrap">Add People</span>
          </li>
        </ul>
      </div>
    </article>
  );
}
