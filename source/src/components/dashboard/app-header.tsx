"use client";

import { ExperiencesIcon, KinspeopleIcon, KinspeopleIllustration, KinspeopleWordmark, SpacesIcon } from "@/components/icons";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/format";
import { SectionTabs } from "./section-tabs";
import { ProfileMenu } from "./shell";

/*
 * The app's top bar on every dashboard page: the "k" home button, the glass
 * section tabs and the profile circle. The tabs only show on Home, where they
 * switch the page's section; other pages keep the home button and profile circle.
 * Rendered once in app/(app)/dashboard/layout.tsx.
 */

export type HomeTab = "all" | "activities" | "people";

export const SECTIONS = [
  { key: "all", label: "All", Icon: null, soon: false },
  { key: "activities", label: "Experiences", Icon: ExperiencesIcon, soon: false },
  { key: "people", label: "Kinspeople", Icon: KinspeopleIllustration, soon: false },
  { key: "spaces", label: "Spaces", Icon: SpacesIcon, soon: true },
] as const;

/* ------------------------- Home's selected section ------------------------ */
// A tiny shared store, so the header and the Home page agree on the tab.
// It starts from ?tab= in the address (e.g. /dashboard?tab=people), else "all".

const listeners = new Set<() => void>();
let current: HomeTab | null = null;

function isHomeTab(v: string | null): v is HomeTab {
  return v === "all" || v === "activities" || v === "people";
}

function read(): HomeTab {
  if (current === null) {
    const fromUrl = new URLSearchParams(window.location.search).get("tab");
    current = isHomeTab(fromUrl) ? fromUrl : "all";
  }
  return current;
}

export function setHomeTab(tab: HomeTab) {
  current = tab;
  for (const l of listeners) l();
}

/** Home's selected section; "all" on the server and during hydration. */
export function useHomeTab(): HomeTab {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => "all",
  );
}

/* --------------------------------- Header -------------------------------- */

const GLASS =
  "liquid-glass shadow-[0_4px_14px_-4px_rgb(0_0_0/0.2),0_1px_4px_rgb(0_0_0/0.06),inset_0_1px_1px_rgb(255_255_255/0.95),inset_0_-1px_1px_rgb(255_255_255/0.45),inset_0_0_0_0.5px_rgb(0_0_0/0.05)]";

/** Header row layout, shared with the loading placeholder so nothing jumps. */
const ROW = "mx-auto flex w-full max-w-[1400px] items-center gap-2 px-4 pt-4 pb-3 sm:gap-3 md:px-6 md:pt-7";

export function AppHeader({ className }: { className?: string }) {
  const pathname = usePathname();
  const tab = useHomeTab();
  // The section tabs only belong on Home (/dashboard); other pages keep just the home button and profile circle.
  const onHome = pathname === "/dashboard";

  return (
    // Pinned on every page, so the home button and profile circle never move.
    // It's 77px tall on phones and 101px from md up; Messages pins its own headers just below it. On Home, phones get a second row for the section bar.
    <header className={cn(ROW, "sticky top-0 z-30", onHome && "max-sm:flex-wrap max-sm:justify-between max-sm:pb-0", className)}>
      <Link
        href="/dashboard"
        aria-label="Kinspeople home"
        onClick={() => setHomeTab("all")}
        // Liquid glass, the same height as the glass tab bar next to it (48px on phones, 60px from md up).
        className={cn(
          GLASS,
          "grid size-12 shrink-0 place-items-center rounded-full text-black/80 transition-transform hover:text-black active:scale-95 max-sm:hidden md:size-[60px]",
        )}
      >
        <KinspeopleIcon className="size-[22px] translate-x-px md:size-[26px]" />
      </Link>
      {/* Phones: the full "kinspeople" wordmark in a glass pill (48px tall, like the other buttons) instead of the k circle. */}
      <Link href="/dashboard" aria-label="Kinspeople home" onClick={() => setHomeTab("all")} className={cn(GLASS, "flex h-12 shrink-0 items-center rounded-full px-5 transition-transform active:scale-95 sm:hidden")}>
        <KinspeopleWordmark className="h-6 w-auto" />
      </Link>
      {onHome ? (
        <nav
          aria-label="Sections"
          // Padding gives the white pill's shadow room (a scrolling box clips anything outside it);
          // the matching negative margins keep the layout exactly as it was.
          className="no-scrollbar pointer-events-none -mx-3 -my-4 flex min-w-0 flex-1 overflow-x-auto px-3 py-4 max-sm:order-1 max-sm:flex-none max-sm:basis-[calc(100%+1.5rem)]"
        >
          <SectionTabs
            sections={SECTIONS}
            active={tab}
            onSelect={(key) => isHomeTab(key) && setHomeTab(key)}
            // On phones the logo and profile button share the top row and this bar sits on its own row below, aligned left, with its icons turned on.
            className="pointer-events-auto mx-auto max-sm:mx-0 max-sm:w-full max-sm:no-scrollbar max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:justify-between max-sm:[&>*]:h-[38px] max-sm:[&>*]:px-2.5 max-sm:[&>*]:gap-1 max-sm:[&>*]:text-[12.5px] max-sm:[&_img]:size-[18px] max-sm:[&_img]:block! max-sm:[&_[aria-disabled]]:inline-flex!"
          />
        </nav>
      ) : (
        // Same height as the tab bar (49px phones, 61px from md up), so the bar never changes size.
        <div aria-hidden className="h-[49px] min-w-0 flex-1 md:h-[61px]" />
      )}
      <ProfileMenu trigger="pill" size={44} align="right" />
    </header>
  );
}

/** Same size as the header, shown while it loads, so the page never jumps. */
export function AppHeaderPlaceholder({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn(ROW, className)}>
      <span className={cn(GLASS, "size-12 shrink-0 rounded-full md:size-[60px]")} />
      <span className="mx-auto h-12 w-[234px] rounded-full md:h-[61px] md:w-[460px]" />
      <span className={cn(GLASS, "size-12 shrink-0 rounded-full md:size-[60px]")} />
    </div>
  );
}
