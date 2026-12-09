"use client";

import { Pause, Play } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { VerifiedSeal } from "@/components/icons";
import { stopImageStyle, type CustomEvent, type EventPerson, type EventStop } from "@/lib/data/events";
import { priceFor } from "@/lib/booking";
import { findKinsperson } from "@/lib/data/mock";
import { cn } from "@/lib/format";


const HOVER_QUERY = "(hover: hover)";

/** True on devices without hover (touch screens); false on the server. */
function useNoHover() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(HOVER_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => !window.matchMedia(HOVER_QUERY).matches,
    () => false,
  );
}
/**
 * An experience card for one stop of a custom event. The venue photo fills the
 * top with the name, address and cost in front of a shadow; the people row
 * floats over the bottom of the photo (no panel), with an "Add People" tile.
 */
export function VenueCard({
  event,
  stop,
  priority,
  still,
  gif,
  onAddPeople,
  className,
}: {
  event: CustomEvent;
  stop: Extract<EventStop, { kind: "venue" }>;
  priority?: boolean;
  /** The still picture shown by default. */
  still?: string;
  /** Animated version (animated WebP): plays on hover with a mouse, automatically on touch screens (with a pause button). */
  gif?: string;
  onAddPeople?: () => void;
  className?: string;
}) {
  const [hovering, setHovering] = useState(false);
  const [paused, setPaused] = useState(false);
  // The animation fades in over the still once it has loaded, so there's never a blank flash.
  const [gifLoaded, setGifLoaded] = useState(false);
  // Tapping an experience starts Samira's booking flow (B1 Request details) with its host.
  // Only Kinspeople cards open a profile.
  const href = `/dashboard/kinspeople/${event.hostSlug}/request`;
  // No trip totals: the price is what the request (B1) starts at, the host's rate for the 1-hour minimum.
  const host = findKinsperson(event.hostSlug);
  const startingPrice = host ? priceFor(host, 60) : undefined;

  // Phones and tablets have no hover, so there the animation just plays.
  const touch = useNoHover();

  // Every card animates: its GIF if it has one, otherwise a slow drift and zoom of the still.
  const playing = touch ? !paused : hovering;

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
      {/* The still is always there. Cards without an animation zoom in right away, then drift. */}
      <div
        className={cn(
          "absolute inset-0 transition-transform duration-700 ease-out motion-reduce:transition-none",
          playing && !gif && "scale-110 motion-reduce:scale-100",
        )}
      >
        <Image
          src={still ?? stop.image}
          alt=""
          fill
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
          className={cn("object-cover", playing && !gif && "kp-drift")}
          style={still ? undefined : stopImageStyle(stop)}
        />
      </div>
      {playing && gif ? (
        <Image
          src={gif}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 640px) 50vw, 280px"
          onLoad={() => setGifLoaded(true)}
          className={cn("object-cover transition-opacity duration-300", gifLoaded ? "opacity-100" : "opacity-0")}
        />
      ) : null}

      {/* The whole card is the link, so the pointer and clicks work anywhere on it. */}
      <Link href={href} aria-hidden tabIndex={-1} className="absolute inset-0 z-[5]" />


      {touch ? (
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
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] bg-gradient-to-b from-transparent via-black/35 to-black/80" />


      {/* Title at the top left, big, over a soft fade so it reads on any picture. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[34%] bg-gradient-to-t from-transparent to-black/40" />
      <h3 className="pointer-events-none absolute top-3 left-3 z-[6] max-w-[calc(100%-4.5rem)] text-[22px] leading-[26px] font-bold tracking-[-0.02em] text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.5)] @min-[200px]:top-4 @min-[200px]:left-4 @min-[200px]:text-[28px] @min-[200px]:leading-[32px]">
        <Link href={href} className="pointer-events-auto rounded-sm focus-visible:outline-2 focus-visible:outline-white">
          {event.title}
        </Link>
      </h3>

      {/* Text lets clicks through to the card link; only the buttons catch them. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] flex flex-col gap-3 p-3 text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.5)] @min-[200px]:p-4">
        <div className="flex flex-col gap-0.5 @min-[200px]:gap-1">
          {/* The price comes first: what it is in small type, then the amount, big. */}
          <p className="flex flex-col">
            <span className="text-[12px] leading-4 font-medium text-white/85 @min-[200px]:text-[13px]">Starting price</span>
            <span className="text-[32px] leading-9 font-bold tracking-[-0.02em] @min-[200px]:text-[40px] @min-[200px]:leading-[44px]">
              ${startingPrice?.toFixed(0)}
              <span className="ml-1.5 text-[16px] leading-none font-semibold tracking-normal @min-[200px]:text-[18px]">CAD</span>
            </span>
          </p>
        </div>

        {/* No panel behind them: the people float over the photo. */}
        <ul aria-label="People on this plan" className="relative z-10 flex items-start gap-4">
          {event.people.map((p) => (
            <li key={p.name} className="flex flex-col items-center gap-1.5">
              <Avatar person={p} />
              <span className="flex items-center gap-0.5 text-[13px] leading-[18px] font-medium whitespace-nowrap text-white">
                <span>{p.name}</span>
                {p.verified ? <VerifiedSeal className="size-5 shrink-0" /> : null}
              </span>
            </li>
          ))}
          <li className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              aria-label="Add People"
              onClick={onAddPeople}
              className="pointer-events-auto grid size-16 cursor-pointer place-items-center active:scale-95"
            >
              <Clover />
            </button>
            <span className="text-[13px] leading-[18px] font-medium whitespace-nowrap text-white">
              Add People
            </span>
          </li>
        </ul>
      </div>
    </article>
  );
}

/** Round or rounded-square photo with a white ring; gray circle with an initial when there's no photo. */
export function Avatar({ person }: { person: EventPerson }) {
  const shape = person.shape === "square" ? "rounded-[18%]" : "rounded-full";
  return (
    <span
      className={cn(
        "relative block size-16 shrink-0 overflow-hidden ring-2 ring-white",
        shape,
        person.photo ? "bg-portrait" : "grid place-items-center bg-[#939393] text-[18px] font-medium text-white @min-[200px]:text-[26px]",
      )}
    >
      {person.photo ? (
        <Image src={person.photo} alt="" fill sizes="64px" className="object-cover" style={{ objectPosition: "50% 22%" }} />
      ) : (
        <span aria-hidden>{person.name.charAt(0)}</span>
      )}
    </span>
  );
}

/** The four-lobed "Add People" blob with a plus in the middle. */
export function Clover() {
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
