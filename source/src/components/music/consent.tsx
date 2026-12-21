"use client";

// Privacy and Terms acceptance for guests who scan a QR code. On a first visit a window covers the
// page; "Accept and continue" records the yes and unlocks everything (the queue only loads after it).
// The record lives in this browser only (localStorage on this site), so it carries across every
// QR code and location on the same phone, and asks again if it is cleared, withdrawn, or a policy
// version below changes. No account, tracking or device ID is used for it.

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { RingButton } from "@/components/music/ring-button";

/** Change a version (to the new effective date) when a policy changes in a way that needs a new yes. */
export const PRIVACY_VERSION = "2026-12-21";
export const TERMS_VERSION = "2026-12-21";
const KEY = "kinsmusic_consent";
const EVENT = "kinsmusic:consent";

type ConsentRecord = { accepted: true; acceptedAt: string; privacyVersion: string; termsVersion: string; youtubeTerms: true };

export function hasConsent(): boolean {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || "null") as ConsentRecord | null;
    return Boolean(r?.accepted && r.youtubeTerms && r.privacyVersion === PRIVACY_VERSION && r.termsVersion === TERMS_VERSION);
  } catch {
    return false;
  }
}

/** Records the yes once. Calling it again while a valid record exists changes nothing. */
export function acceptConsent() {
  if (hasConsent()) return;
  const record: ConsentRecord = { accepted: true, acceptedAt: new Date().toISOString(), privacyVersion: PRIVACY_VERSION, termsVersion: TERMS_VERSION, youtubeTerms: true };
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function withdrawConsent() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** null until the page has loaded in the browser (so the server page and the phone agree). */
export function useConsent(): boolean | null {
  const [agreed, setAgreed] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setAgreed(hasConsent());
    read();
    window.addEventListener(EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return agreed;
}

const ROW = "flex items-center justify-between gap-3 py-3 text-[15px] leading-[22px] font-medium text-ink";
const LINK = "underline underline-offset-2 font-medium text-ink";

/** The one-line notice above the request button. The policy links open in a new tab, so the page and its music keep going. */
export function ConsentLine({ className }: { className?: string }) {
  return (
    <p className={className}>
      By continuing, you agree to our{" "}
      <Link href="/privacy" target="_blank" className={LINK}>
        Privacy Policy
      </Link>
      ,{" "}
      <Link href="/terms" target="_blank" className={LINK}>
        Terms of Service
      </Link>{" "}
      and{" "}
      <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={LINK}>
        YouTube Terms of Service
      </a>
      .
    </p>
  );
}

/** For the privacy page: shows whether this browser has agreed, and lets the guest withdraw. */
export function PrivacyChoices() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] leading-[22px] text-body">To withdraw your agreement, stop using Kinsmusic and email us to delete your information. Without agreeing, you can&rsquo;t use the music features.</p>
      <a href="mailto:jaywhyk@gmail.com?subject=Kinsmusic%20privacy%20request" className="b secondary big w-full cursor-pointer gap-3">
        Ask to see or delete my information
      </a>
    </div>
  );
}

/** Opens the Privacy and Terms sheet from anywhere (Play, the request button, the locked playlist). */
export function askForConsent(next: Next = "search") {
  window.dispatchEvent(new CustomEvent(OPEN, { detail: next }));
}
/** What happens right after agreeing: open the song search, or start the music (from Play). */
type Next = "search" | "play";
const OPEN = "kinsmusic:open-consent";

/** The Privacy and Terms sheet: a regular bottom sheet that slides up on a first visit. It can be
 * closed with the X or by dragging it down; the page then stays visible, with the YouTube parts
 * locked (blurred placeholders), and any of them opens this sheet again. */
export function ConsentGate() {
  const agreed = useConsent();
  const opener = useRef<HTMLButtonElement>(null);
  const [next, setNext] = useState<Next>("search");
  const show = () => {
    opener.current?.click();
    // Opened by the page, not by a tap: drop the focus so no focus box shows around the X.
    requestAnimationFrame(() => (document.activeElement as HTMLElement | null)?.blur());
  };
  useEffect(() => {
    if (agreed === false) show();
  }, [agreed]);
  useEffect(() => {
    const onAsk = (e: Event) => {
      if (hasConsent()) return;
      setNext(((e as CustomEvent).detail as Next) || "search");
      show();
    };
    window.addEventListener(OPEN, onAsk);
    return () => window.removeEventListener(OPEN, onAsk);
  }, []);
  return (
    <BottomSheetTile triggerRef={opener} label="Request a song, live. Free" className="hidden" sheet={<ConsentSheetBody next={next} />}>
      <span />
    </BottomSheetTile>
  );
}

function ConsentSheetBody({ next }: { next: Next }) {
  const root = useRef<HTMLDivElement>(null);
  const cta = next === "play" ? "Agree and play" : "Agree and request a song";
  return (
    <div ref={root} className="flex flex-col gap-4">
      {/* 1 picture, 2 price, 3 title, 4 one short line, 5 the main button, then the policies below it. */}
      <Image src="/music/bunny-dj-accept.webp" alt="" width={480} height={480} priority className="mx-auto -mt-2 h-auto w-[170px]" />
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[12px] leading-4 font-semibold tracking-[0.04em] text-[#1d6b34] uppercase">Free · $0.00</span>
        <h2 className="text-[24px] leading-[30px] font-semibold tracking-[-0.02em] text-ink">Request a song, live</h2>
        <p className="text-[15px] leading-[22px] text-body">Pick any song and hear it play right here. Agree to the terms below to start.</p>
      </div>
      <RingButton
        label={cta}
        onClick={() => {
          acceptConsent();
          root.current?.closest("dialog")?.close();
          // Then do what they came for.
          setTimeout(() => window.dispatchEvent(new Event(next === "play" ? "kinsmusic:play" : "kinsmusic:open-search")), 350);
        }}
        className="h-[53px]! w-full cursor-pointer text-[16px] font-semibold text-ink"
      >
        {cta}
      </RingButton>
      <div className="card mt-2 flex flex-col divide-y divide-black/5 px-4 py-1">
        <Link href="/privacy" className={ROW}>
          Privacy Policy
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
        <Link href="/terms" className={ROW}>
          Terms of Service
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={ROW}>
          YouTube Terms of Service
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </a>
      </div>
      <p className="text-center text-[13px] leading-[18px] text-muted">
        You can change this anytime in{" "}
        <Link href="/privacy#choices" className="whitespace-nowrap underline underline-offset-2">Privacy choices</Link>.
      </p>
    </div>
  );
}

/** The banner above the playlist before the guest agrees: what is hidden, why, and a button that
 * opens the Privacy and Terms sheet (it does not agree by itself). */
export function ConsentBanner() {
  return (
    <div className="flex flex-col items-start gap-2.5 rounded-xl bg-accent-tint px-3 py-3">
      <div>
        <p className="text-[14px] leading-5 font-semibold text-ink">Song names are hidden for now</p>
        <p className="text-[13px] leading-[18px] text-body">
          They come from YouTube, so please agree to our{" "}
          <Link href="/privacy" className={LINK}>Privacy Policy</Link> and <Link href="/terms" className={LINK}>Terms</Link> first.
        </p>
      </div>
      <button type="button" onClick={() => askForConsent()} className="b primary compact cursor-pointer">
        Review and agree
      </button>
    </div>
  );
}
