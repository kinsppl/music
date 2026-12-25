"use client";
import { T, TR, tr, useLang } from "@/lib/i18n";

import { HeroControl, MineLink, UpdateLocation, useHostPin } from "@/components/music/admin-menu";
import { MapPin, Navigation } from "lucide-react"; // no design-system pin or arrow icon yet
import { BottomSheetTile, SheetClose, SheetFooter, SheetTitle } from "@/components/music/bottom-sheet";
import { useMode } from "@/lib/mode";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQueue } from "@/components/music/live-api";
import {
  LiveStatus, ModeToggle,
  RadioButton,
  RadioProvider,
  RadioScreen,
  useRadio,
} from "@/components/music/radio";
import { cn } from "@/lib/format";
import { MarqueeTitle } from "@/components/music/player";
import { MyScreen } from "@/components/music/my-queue";

/*
 * The navy hero banner, one tile. The place name with the Live button under it (tap Live to listen).
 * Before Play, the bunny stands at the bottom of the player space. While playing, the banner is as it
 * was, with the bunny at its original size on the right, and the video fills the player space. The
 * bunny and the video are always fully visible: nothing sits on top of either (YouTube's rule).
 */
export function HeroBanner({
  className,
  venue,
  address,
  children,
}: {
  className?: string;
  venue: string;
  address: string;
  /** Shown only on the preview build (no server). */
  children: ReactNode;
}) {useLang();
  return (
    <RadioProvider>
      <Card className={className} venue={venue} address={address}>
        {children}
      </Card>
    </RadioProvider>
  );
}

const NAVY = "bg-[linear-gradient(180deg,#000d33_0%,#000d33_30%,#06081a_100%)]";
/** Cuts everything in the card (the moving bunny and the video) to the card's own curve. It sits inside the card, so the card's shadow is not cut. */
const CUT = "overflow-hidden rounded-[26px] [clip-path:inset(0_round_26px)]";
const BUNNY_FADE =
  "[mask-image:linear-gradient(to_right,transparent,black_18%),linear-gradient(to_bottom,transparent,black_14%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

/** Fades the bunny's own navy into the card on its left, right and top, so no box shows. */
const BUNNY_SOFT =
  "[mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent),linear-gradient(to_bottom,transparent,black_18%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

function Bunny({ className }: { className?: string }) {useLang();
  return (
    <Image
      src="/preview/dj-bunny.webp"
      alt="A white bunny with Kinsppl headphones, DJing"
      width={313}
      height={294}
      unoptimized
      priority
      className={cn("pointer-events-none", className)}
    />
  );
}

function Card({
  className,
  venue,
  address,
  children,
}: {
  className?: string;
  venue: string;
  address: string;
  children: ReactNode;
}) {useLang();
  const mode = useMode();
  const { available } = useRadio();
  const { queue } = useLiveQueue();
  const admin = Boolean(useHostPin());
  // The real place, shared from the host's phone in host mode; the venue set up for the room until then.
  const live = queue?.session;
  const place = live?.place || live?.venue || venue;
  const spot = live?.place && typeof live.place_lat === "number" && typeof live.place_lng === "number" ? `${live.place_lat},${live.place_lng}` : null;
  // Preview build (no server): the banner as it was, with the song and the sound wave.
  if (!available)
    return (
      <div className={cn(className, "flex items-stretch overflow-hidden", NAVY)}>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-4 ps-4 text-white">
          {children}
        </div>
        <Bunny
          className={cn(
            "ms-2 w-[44%] max-w-[200px] shrink-0 self-end",
            BUNNY_FADE,
          )}
        />
      </div>
    );
  // The place name opens a map sheet (the page stays open); Directions in the sheet hands off to the Maps app.
  // How fresh the shared place is, on its own line under the name. Guests and the host see it the same way.
  // While the host has Live paused, guests on Live see why it is quiet and what they can do; when it is live again, the place's own line is back.
  const age = mode === "mine" ? null : admin ? <UpdateLocation /> : queue?.playback?.paused_at ? <PausedNote /> : <PlaceAge at={live?.place ? live.place_updated_at : null} />;
  const name = (tone: string) => (
    <BottomSheetTile
      label={tr("map.label", { place })}
      className="block w-full min-w-0 cursor-pointer text-start text-[17px] leading-[22px] font-semibold"
      sheet={<MapSheet place={place} address={spot ? null : address} query={spot || address} />}
    >
      {/* One line: a long name slides sideways, like the song titles. */}
      <MarqueeTitle className={cn("w-full", tone)}>{place}</MarqueeTitle>
    </BottomSheetTile>
  );
  const pill = <ModeToggle live={Boolean(queue)} paused={Boolean(queue?.playback?.paused_at)} admin={admin} />;
  const circle = () => <HeroControl mine={mode === "mine"} />;
  // Smaller bunny so the card is shorter. The video below keeps its 200px minimum (YouTube's rule).
  const bunny = <Bunny className={cn("w-[30%] max-w-[124px] shrink-0 self-end", BUNNY_FADE)} />;
  const hint = <p className="self-center text-[14px] leading-5 font-semibold text-white/55">{queue?.playback?.paused_at ? tr("hero.paused") : tr("hero.starting")}</p>;

  // Design 1: classic navy banner, as it was. Bunny top right, circle and text on the left, player below.
  return (
    <div className={className}>
      <div className={cn("relative flex flex-col", CUT, NAVY)}>
        <div className="flex items-stretch">
          <div className="flex min-w-0 flex-1 items-center gap-3 py-3 ps-4 text-white">
            {circle()}
            <div className="flex min-w-0 flex-1 flex-col items-stretch gap-2">
              {pill}
              {mode === "mine" ? (
                // One line, the same sliding title as the place name.
                <div data-mine-title className="w-full min-w-0 text-[17px] leading-[22px] font-semibold">
                  <MarqueeTitle className="w-full">{tr("mine.title")}</MarqueeTitle>
                </div>
              ) : (
                <>
                  {name("")}
                  {age}
                </>
              )}
            </div>
          </div>
          {bunny}
        </div>
        <RadioScreen placeholder={hint} />
        <MyScreen />
      </div>
    </div>
  );
}

/** Under the place name while Live is paused: one still line, the same type and height as the place's own line, so the tile never moves. */
function PausedNote() {
  useLang();
  return (
    <p data-paused-note role="status" className="m-0 -mt-1 text-[12px] leading-4 font-medium text-white/65">
      <span className="block"><TR k="hero.pausedNote" parts={{ mine: <MineLink /> }} /></span>
    </p>
  );
}

/** "2 min ago" after the place, with a pin. Hidden when the place was not shared, or is older than 12 hours. */
function PlaceAge({ at }: { at: string | null | undefined }) {useLang();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  if (!at) return null;
  const mins = Math.max(0, Math.round((now - Date.parse(at)) / 60_000));
  if (!Number.isFinite(mins) || mins > 12 * 60) return null;
  const text = mins < 1 ? tr("place.now") : mins < 60 ? tr("place.mins", { n: mins }) : tr("place.hours", { n: Math.round(mins / 60) });
  // An inline block, so it never breaks in the middle and the name's underline does not run under it. It sits on the
  // name's baseline; when the last line is too full, the whole piece moves down to its own line.
  return (
    <span className="-mt-1 inline-flex items-center gap-1 text-[12px] leading-4 font-medium whitespace-nowrap text-white/65">
      <MapPin aria-hidden className="size-3.5" />
      {text}
    </span>
  );
}

/**
 * The map sheet: the place, its address, a Google map with a pin, then Directions (the only step that leaves the page)
 * and the black Close, the same pair as Get started and Close in the profile sheet.
 * The map loads only when the sheet opens, so the page stays fast and Google gets nothing until someone asks.
 */
function MapSheet({ place, address, query }: { place: string; address: string | null; query: string }) {useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The sheet is a <dialog>: load the map the first time it opens.
    const d = box.current?.closest("dialog");
    if (!d) return;
    const check = () => d.open && setOpen(true);
    const watch = new MutationObserver(check);
    watch.observe(d, { attributes: true, attributeFilter: ["open"] });
    check();
    return () => watch.disconnect();
  }, []);
  const apple = typeof navigator !== "undefined" && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  const directions = apple ? `https://maps.apple.com/?daddr=${encodeURIComponent(query)}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
  return (
    <div ref={box} className="flex flex-col gap-4">
      <div>
        <SheetTitle>{place}</SheetTitle>
        {address && <p className="mt-1 text-[14px] leading-5 text-muted"><bdi dir="ltr">{address}</bdi></p>}
      </div>
      <div className="relative h-[240px] overflow-hidden rounded-[20px] bg-black/5">
        {open && (
          <iframe
            title={tr("map.title", { place })}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 size-full border-0"
          />
        )}
      </div>
      <SheetFooter>
        <a href={directions} target="_blank" rel="noopener noreferrer" className="filter-pill lit-pill h-12 px-6 text-[16px] font-semibold w-full gap-2">
          <Navigation aria-hidden className="size-5" />
          <T k="map.directions" />
        </a>
        <SheetClose />
      </SheetFooter>
    </div>
  );
}
