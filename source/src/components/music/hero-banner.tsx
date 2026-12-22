"use client";
import { tr , useLang } from "@/lib/i18n";

import { HeroControl, useHostPin } from "@/components/music/admin-menu";
import { MapPin } from "lucide-react"; // no design-system pin icon yet
import { useMode } from "@/lib/mode";
import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { useLiveQueue } from "@/components/music/live-api";
import {
  LiveStatus, ModeToggle,
  RadioButton,
  RadioProvider,
  RadioScreen,
  useRadio,
} from "@/components/music/radio";
import { cn } from "@/lib/format";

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
const BUNNY_FADE =
  "[mask-image:linear-gradient(to_right,transparent,black_18%),linear-gradient(to_bottom,transparent,black_14%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

/** Fades the bunny's own navy into the card on its left, right and top, so no box shows. */
const BUNNY_SOFT =
  "[mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent),linear-gradient(to_bottom,transparent,black_18%)] [mask-composite:intersect] [-webkit-mask-composite:source-in]";

function Bunny({ className }: { className?: string }) {useLang();
  return (
    <Image
      src="/preview/dj-bunny.webp"
      alt="A white bunny with Kinspeople headphones, DJing"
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
  // The real place, shared from the host's phone in host mode; the venue set up for the room until then.
  const live = queue?.session;
  const place = live?.place || live?.venue || venue;
  const spot = live?.place && typeof live.place_lat === "number" && typeof live.place_lng === "number" ? `${live.place_lat},${live.place_lng}` : null;
  const hostPin = useHostPin();
  // Preview build (no server): the banner as it was, with the song and the sound wave.
  if (!available)
    return (
      <div className={cn(className, "flex items-stretch", NAVY)}>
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
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot || address)}`;
  const name = (tone: string) => (
    <a href={mapHref} target="_blank" rel="noopener noreferrer" aria-label={`${place}${spot ? "" : `, ${address}`}. Opens in maps`} className={cn("text-[17px] leading-[22px] font-semibold underline underline-offset-[3px] [overflow-wrap:anywhere]", tone)}>
      {place}
    </a>
  );
  const pill = <ModeToggle live={Boolean(queue)} paused={Boolean(queue?.playback?.paused_at)} />;
  const circle = () => <HeroControl mine={mode === "mine"} />;
  // Smaller bunny so the card is shorter. The video below keeps its 200px minimum (YouTube's rule).
  const bunny = <Bunny className={cn("w-[30%] max-w-[124px] shrink-0 self-end", BUNNY_FADE)} />;
  const hint = <p className="self-center text-[14px] leading-5 font-semibold text-white/55">{queue?.playback?.paused_at ? tr("hero.paused") : tr("hero.starting")}</p>;

  // Design 1: classic navy banner, as it was. Bunny top right, circle and text on the left, player below.
  return (
    <div className={cn(className, "relative flex flex-col", NAVY)}>
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-3 py-3 ps-4 text-white">
          {circle()}
          <div className="flex min-w-0 flex-col items-start gap-2">
            {pill}
            {name("decoration-white/30")}
            {/* Guests: how fresh the shared place is. The host sees only the name. */}
            {!hostPin && mode !== "mine" && <PlaceAge at={live?.place ? live.place_updated_at : null} />}
          </div>
        </div>
        {bunny}
      </div>
      <RadioScreen placeholder={hint} />
    </div>
  );
}

/** "2 min ago" under the place, with a pin. Hidden when the place was not shared, or is older than 12 hours. */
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
  return (
    <p className="-mt-1 flex items-center gap-1 text-[12px] leading-4 font-medium text-white/65">
      <MapPin aria-hidden className="size-3.5" />
      {text}
    </p>
  );
}
