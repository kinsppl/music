"use client";

import { T, tr, useLang } from "@/lib/i18n";
import { BookOpen, Check, Coins, Ellipsis, LogOut, MessageCircle, Palette, ShoppingBag, UserRound, Users } from "lucide-react"; // no design-system icons for these yet
import { guestId, liveConfigured, musicApi, useGuestAccount } from "@/components/music/live-api";
import { ChevronLeft, HeartOutline } from "@/components/icons";
import { cn } from "@/lib/format";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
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


/** The other Kinsppl sites, first in the profile sheet. Brand names stay the same in every language. */
const SITES = [
  { name: "Kinsppl", href: "https://kinsppl.com/", bg: "bg-[#185FA5]", Icon: Users },
  { name: "Kinshop", href: "https://shop.kinsppl.com/", bg: "bg-[#C2386B]", Icon: ShoppingBag },
  { name: "Kinsocial", href: "https://social.kinsppl.com/", bg: "bg-[#0F6E56]", Icon: MessageCircle },
  { name: "Kinsdesign", href: "https://design.kinsppl.com/", bg: "bg-[#534AB7]", Icon: Palette },
  { name: "Kinscoin", href: "https://coin.kinsppl.com/", bg: "bg-[#A35A08]", Icon: Coins },
] as const;

/** The music tabs, as rows in the profile sheet. */
const MENU = [
  { key: "resources", label: "tab.resources", Icon: BookOpen },
  { key: "more", label: "tab.more", Icon: Ellipsis },
] as const;

/**
 * The profile circle opens a bottom sheet, like every other menu on the page: Support us and the
 * tabs first, then a swipeable row of Kinsppl website tiles, then Get started (the animated ring button) for guests, or
 * Sign out once signed in, and the black Close last.
 */
function Account() {
  useLang();
  const { token, signIn, signOut } = useGuestAccount();
  const { active, setActive } = useTabs();
  const signedIn = liveConfigured && Boolean(token);
  // Signed in: what is left today, read each time the sheet opens.
  const [left, setLeft] = useState<{ voice: number; move: number } | null>(null);
  const onOpen = () => {
    if (!signedIn) return;
    musicApi("/api/extras/allowance", { guest_id: guestId() }, token as string)
      .then((d) => setLeft({ voice: Number(d.voice_left) || 0, move: Number(d.move_up_left) || 0 }))
      .catch(() => setLeft(null));
  };
  const close = (el: HTMLElement) => el.closest("dialog")?.close();
  const row = "flex h-[52px] w-full cursor-pointer items-center gap-3 rounded-full px-1 text-start text-[17px] leading-6 font-semibold text-ink active:opacity-60";
  return (
    <BottomSheetTile
      label={tr("top.menu")}
      onOpen={onOpen}
      className={cn(GLASS, "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full sm:size-12 md:size-[60px]")}
      sheet={
        <div className="flex flex-col gap-3">
          <p className="text-[20px] leading-[26px] font-semibold"><T k="top.menu" /></p>
          {/* This site first: Support us opens the about-and-donation sheet; the tabs switch the page. Plain rows, no tile: they are the main actions. */}
          <div className="flex flex-col gap-1">
            <button type="button" onClick={(e) => { close(e.currentTarget); window.dispatchEvent(new Event("kinsmusic:open-founder")); }} className={row}>
              <HeartOutline className="size-[22px]" aria-hidden />
              <T k="top.supportUs" />
            </button>
            {MENU.map(({ key, label, Icon }) => {
              const on = active === key;
              return (
                <button key={key} type="button" aria-current={on ? "page" : undefined} onClick={(e) => { setActive(key); close(e.currentTarget); }} className={cn(row, on && "text-accent")}>
                  <Icon className="size-[22px]" strokeWidth={on ? 2.1 : 1.8} aria-hidden />
                  {tr(label)}
                </button>
              );
            })}
          </div>
          {/* The other Kinsppl websites: one solid-colour tile each, in a row that swipes sideways. About 2.5 tiles show, so the cut one hints at more.
              The row runs edge to edge of the sheet; scroll-padding and the two spacers keep a 16px margin at rest, after each snap and at the end. */}
          <nav aria-label="Kinsppl" className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto py-1 before:w-1.5 before:shrink-0 before:content-[''] after:w-1.5 after:shrink-0 after:content-['']">
            {SITES.map(({ name, href, bg, Icon }) => (
              <a key={name} href={href} className={cn("flex h-32 w-[118px] shrink-0 snap-start flex-col justify-between rounded-[20px] p-3 text-white active:opacity-80", bg)}>
                <span className="grid size-10 place-items-center rounded-full bg-white/20">
                  <Icon className="size-[22px]" strokeWidth={1.9} aria-hidden />
                </span>
                <span className="text-[16px] leading-5 font-semibold">{name}</span>
              </a>
            ))}
          </nav>
          {signedIn ? (
            <>
              <p className="px-1 text-[13px] leading-[18px] text-muted">
                {left ? tr("top.today", { voice: left.voice, move: left.move }) : tr("top.checking")}
              </p>
              <button type="button" onClick={(e) => { close(e.currentTarget); signOut(); }} className="card flex h-[52px] cursor-pointer items-center gap-3 px-4 text-[17px] font-semibold text-muted active:opacity-60">
                <LogOut className="size-[22px]" aria-hidden />
                <T k="top.signOut" />
              </button>
            </>
          ) : (
            // Why sign up: the condition first, then the perks (NN/g: explain the benefits of registration).
            <div className="flex flex-col gap-2">
              <p className="px-1 text-[13px] leading-[18px] text-muted"><T k="top.signupHead" /></p>
              {(["top.noAds", "top.oneVoice", "top.oneMove"] as const).map((perk) => (
                <p key={perk} className="flex items-center gap-2 px-1 text-[15px] leading-5 text-ink">
                  <Check className="size-4 shrink-0 text-accent" strokeWidth={2.5} aria-hidden />
                  {tr(perk)}
                </p>
              ))}
            </div>
          )}
          {/* Stays at the bottom of the sheet: Get started (guests) and Close, 12px apart, the same gap as the rest of the sheet. Close shuts it, like the X at the top. */}
          <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 bg-gradient-to-t from-app via-app to-transparent px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {!signedIn && (
                <RingButton onClick={() => { document.querySelector<HTMLDialogElement>("dialog[open]")?.close(); if (liveConfigured) signIn(); }} className="h-[54px]! w-full shrink-0 cursor-pointer text-[17px] font-semibold text-ink">
                  <T k="top.getStarted" />
                </RingButton>
            )}
            <button type="button" onClick={(e) => close(e.currentTarget)} className="b primary big w-full cursor-pointer gap-3">
              <T k="common.close" />
            </button>
          </div>
        </div>
      }
    >
      <UserRound className="size-[22px] md:size-[26px]" aria-hidden />
    </BottomSheetTile>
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
