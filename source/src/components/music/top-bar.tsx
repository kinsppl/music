"use client";

import { T, tr, useLang } from "@/lib/i18n";
import { BookOpen, Check, Ellipsis, ListMusic, LogOut, UserRound } from "lucide-react"; // no design-system icons for these yet
import { guestId, liveConfigured, musicApi, useGuestAccount } from "@/components/music/live-api";
import { ChevronLeft, HeartOutline } from "@/components/icons";
import { cn } from "@/lib/format";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { QrButton } from "@/components/music/qr-sheet";
import { LangButton } from "@/components/music/lang-sheet";
import { RingButton } from "@/components/music/ring-button";
import { useTabs } from "@/components/music/tabs-context";
import { GLASS } from "@/components/music/glass";

/*
 * The top bar from kinsppl.com: a round raised back button to kinsppl.com with the Kinsmusic
 * logo beside it, the section tabs in the middle, and the profile circle on the right (Kinsmusic has
 * no Store button). Kinsmusic is a Kinsppl product, so it wears the same bar.
 */

const SITE = "https://kinsppl.com/";


/** The music tabs, as rows in the profile menu. */
const MENU = [
  { key: "request", label: "tab.live", Icon: ListMusic },
  { key: "resources", label: "tab.resources", Icon: BookOpen },
  { key: "more", label: "tab.more", Icon: Ellipsis },
] as const;

/**
 * The profile circle opens a menu, the same white card as the Kinspeople profile menu: one row per
 * tab, a line, then Get started (the animated ring button) for guests, or Sign out once signed in.
 */
function Account() {
  useLang();
  const { token, signIn, signOut } = useGuestAccount();
  const { active, setActive } = useTabs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const signedIn = liveConfigured && Boolean(token);
  // Signed in: what is left today, read when the menu opens.
  const [left, setLeft] = useState<{ voice: number; move: number } | null>(null);
  useEffect(() => {
    if (!open || !signedIn) return;
    musicApi("/api/extras/allowance", { guest_id: guestId() }, token as string)
      .then((d) => setLeft({ voice: Number(d.voice_left) || 0, move: Number(d.move_up_left) || 0 }))
      .catch(() => setLeft(null));
  }, [open, signedIn, token]);
  const row = "flex h-11 shrink-0 cursor-pointer items-center gap-3 rounded-full px-3.5 text-start text-[17px] leading-[22px] tracking-[-0.02em] text-ink hover:bg-black/[0.04] active:opacity-60";
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label={tr("top.menu")} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={cn(GLASS, "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full sm:size-12 md:size-[60px]")}>
        <UserRound className="size-[22px] md:size-[26px]" aria-hidden />
      </button>
      {open && (
        <nav aria-label={tr("top.menu")} className="absolute top-[calc(100%+10px)] end-0 z-50 flex max-h-[calc(100dvh-84px)] w-[260px] flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-[24px] bg-white p-2 shadow-[0_8px_30px_rgb(0_0_0/0.18)]">
          {/* Sideways phones hide the tab rows: the same tabs are on screen in the bottom bar. The menu sits above that bar (layer 45 vs 40) and scrolls if it is ever too tall. */}
          {MENU.map(({ key, label, Icon }) => {
            const on = active === key;
            return (
              <button
                key={key}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => {
                  setActive(key);
                  setOpen(false);
                }}
                className={cn("flex h-11 shrink-0 cursor-pointer items-center gap-3 rounded-full px-3.5 text-start text-[17px] leading-[22px] tracking-[-0.02em] active:opacity-60 land:hidden", on ? "bg-black/[0.06] font-semibold text-accent" : "text-ink hover:bg-black/[0.04]")}
              >
                <Icon className="size-[22px]" strokeWidth={on ? 2.1 : 1.8} aria-hidden />
                {tr(label)}
              </button>
            );
          })}
          <div aria-hidden className="mx-3 my-1 h-px shrink-0 bg-black/10 land:hidden" />
          {/* The about-and-donation sheet (the one the heart button used to open). */}
          <button type="button" onClick={() => { setOpen(false); window.dispatchEvent(new Event("kinsmusic:open-founder")); }} className={row}>
            <HeartOutline className="size-[22px]" aria-hidden />
            <T k="top.supportUs" />
          </button>
          <div aria-hidden className="mx-3 my-1 h-px bg-black/10" />
          {signedIn ? (
            <p className="px-3.5 pt-1 pb-1 text-[13px] leading-[18px] text-muted">
              {left ? tr("top.today", { voice: left.voice, move: left.move }) : tr("top.checking")}
            </p>
          ) : (
            // Why sign up: the condition first, then the perks (NN/g: explain the benefits of registration).
            <div className="flex shrink-0 flex-col gap-1 px-3.5 pt-1 pb-2">
              <p className="text-[13px] leading-[18px] text-muted"><T k="top.signupHead" /></p>
              {(["top.noAds", "top.oneVoice", "top.oneMove"] as const).map((perk) => (
                <p key={perk} className="flex items-center gap-2 text-[15px] leading-5 text-ink">
                  <Check className="size-4 shrink-0 text-accent" strokeWidth={2.5} aria-hidden />
                  {tr(perk)}
                </p>
              ))}
            </div>
          )}
          {signedIn ? (
            <button type="button" onClick={() => { setOpen(false); signOut(); }} className="flex h-11 cursor-pointer items-center gap-3 rounded-full px-3.5 text-[15px] font-medium text-muted hover:bg-black/[0.04] hover:text-ink">
              <LogOut className="size-[22px]" aria-hidden />
              <T k="top.signOut" />
            </button>
          ) : (
            <RingButton onClick={() => { setOpen(false); if (liveConfigured) signIn(); }} className="h-[48px]! w-full shrink-0 cursor-pointer text-[16px] font-semibold text-ink">
              <T k="top.getStarted" />
            </RingButton>
          )}
        </nav>
      )}
    </div>
  );
}

export function TopBar({ tabs }: { tabs?: ReactNode }) {
  useLang();
  return (
    <header className="sticky top-0 z-[45] mx-auto flex w-full max-w-[1080px] items-center gap-2 pt-4 pb-1 max-sm:flex-wrap max-sm:justify-between max-sm:pb-0 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-3 md:pt-7 md:pb-0.5">
      {/* Left: a round raised (neumorphic) back button to kinsppl.com, then the Kinsmusic logo, which goes to the top of this page. */}
      <div className="flex h-12 shrink-0 items-center gap-2.5 sm:justify-self-start sm:gap-3 md:h-[60px]">
        {/* 44px: the smallest comfortable tap size, and in scale with the logo beside it. */}
        <a href={SITE} aria-label={tr("top.back")} className={cn(GLASS, "grid size-11 shrink-0 place-items-center rounded-full md:size-12")}>
          <ChevronLeft className="size-6 rtl:-scale-x-100" />
        </a>
        <Link href="/" aria-label={tr("top.home")} className="shrink-0 rounded-md">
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
      <div className="flex items-center justify-end gap-1.5 sm:gap-2">
        {/* The QR code of this site, beside the profile circle, in the same glass circle. */}
        <LangButton />
        <QrButton />
        <Account />
      </div>
    </header>
  );
}
