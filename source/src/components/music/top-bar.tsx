"use client";

import { UserRound } from "lucide-react"; // no design-system icon for a person yet
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { liveConfigured, useGuestAccount } from "@/components/music/live-api";
import { ChevronLeft } from "@/components/icons";
import { cn } from "@/lib/format";
import Link from "next/link";
import type { ReactNode } from "react";

/*
 * The top bar from kinsppl.com: a round raised back button to kinsppl.com with the Kinsmusic
 * logo beside it, the section tabs in the middle, and the profile circle on the right (Kinsmusic has
 * no Store button). Kinsmusic is a Kinsppl product, so it wears the same bar.
 */

const SITE = "https://kinsppl.com/";

/** The round button in the page colour, with a soft dark shadow only (no white glow over content behind it) (the K and Store buttons on kinsppl.com); used for the profile circle. */
/** The floating top-bar buttons: the same liquid glass as the scroll chevron. */
const GLASS = "liquid-glass";
const LOGO = "bg-[var(--color-app)] border border-black/[0.04] shadow-[0_4px_10px_rgb(0_0_0/0.10),0_1px_2px_rgb(0_0_0/0.06)]";

/** The quiet profile circle: for guests it opens Google sign-up; once signed in it opens their account. */
function Account() {
  const { token, signIn, signOut } = useGuestAccount();
  // Guests see the same quiet profile circle; tapping it opens the sign-up.
  if (!liveConfigured || !token)
    return (
      <button type="button" onClick={liveConfigured ? signIn : undefined} aria-label="Sign in" className={cn(GLASS, "grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-black/80 hover:text-black md:size-[60px]")}>
        <UserRound className="size-[22px] md:size-[26px]" aria-hidden />
      </button>
    );
  return (
    <BottomSheetTile
      label="Your account"
      className={cn(GLASS, "grid size-12 shrink-0 cursor-pointer place-items-center rounded-full text-black/80 hover:text-black md:size-[60px]")}
      sheet={
        <div className="flex flex-col items-center gap-4 pt-2 text-center">
          <span className={cn(LOGO, "grid size-16 place-items-center rounded-full text-black/80")}>
            <UserRound className="size-8" aria-hidden />
          </span>
          <div>
            <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">You&rsquo;re signed in</h2>
            <p className="mt-1 text-[15px] leading-[22px] text-body">No ads, and 1 free voice message and 1 free move up every day.</p>
          </div>
          <button type="button" onClick={signOut} className="b secondary big w-full">
            Sign out
          </button>
        </div>
      }
    >
      <UserRound className="size-[22px] md:size-[26px]" aria-hidden />
    </BottomSheetTile>
  );
}

export function TopBar({ tabs }: { tabs?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 mx-auto flex w-full max-w-[1080px] items-center gap-2 pt-4 pb-1 max-sm:flex-wrap max-sm:justify-between max-sm:pb-0 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-3 md:pt-7 md:pb-0.5">
      {/* Left: a round raised (neumorphic) back button to kinsppl.com, then the Kinsmusic logo, which goes to the top of this page. */}
      <div className="flex h-12 shrink-0 items-center gap-3 sm:justify-self-start md:h-[60px]">
        {/* 44px: the smallest comfortable tap size, and in scale with the logo beside it. */}
        <a href={SITE} aria-label="Back to Kinsppl" className={cn(GLASS, "grid size-11 shrink-0 place-items-center rounded-full text-black/80 hover:text-black md:size-12")}>
          <ChevronLeft className="size-6" />
        </a>
        <Link href="/" aria-label="Kinsmusic home" className="shrink-0 rounded-md">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static logo */}
          <img src="/preview/brand/kinsmusic-wordmark-2.png" alt="Kinsmusic" width={115} height={18} className="h-[18px] w-auto max-[349px]:h-[15px] md:h-[21px]" />
        </Link>
      </div>
      {/* Padding gives the tab bar's shadow room inside the scrolling row; the negative margins keep the layout in place. */}
      {tabs ? (
        <nav aria-label="Sections" className="no-scrollbar pointer-events-none -mx-3 -my-4 flex min-w-0 flex-1 overflow-x-auto px-3 py-4 max-sm:order-1 max-sm:flex-none max-sm:basis-[calc(100%+1.5rem)]">
          {tabs}
        </nav>
      ) : (
        <div aria-hidden className="hidden sm:block" />
      )}
      <div className="flex items-center justify-end gap-2">
        <Account />
      </div>
    </header>
  );
}
