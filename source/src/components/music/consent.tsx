"use client";

// Privacy and Terms acceptance for guests who scan a QR code. On a first visit a window covers the
// page; "Accept and continue" records the yes and unlocks everything (the queue only loads after it).
// The record lives in this browser only (localStorage on this site), so it carries across every
// QR code and location on the same phone, and asks again if it is cleared, withdrawn, or a policy
// version below changes. No account, tracking or device ID is used for it.

import Image from "next/image";
import Link from "next/link";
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
    <BottomSheetTile triggerRef={opener} label="Free $0.00 live song requests" className="hidden" sheet={<ConsentSheetBody next={next} />}>
      <span />
    </BottomSheetTile>
  );
}

function ConsentSheetBody({ next }: { next: Next }) {
  const root = useRef<HTMLDivElement>(null);
  const cta = next === "play" ? "Agree and play" : "Agree and request a song";
  const link = "underline underline-offset-2";
  return (
    <div ref={root} className="flex flex-col items-center gap-3 text-center">
      {/* Picture, title, one short line, the animated button, then the policy links. Every line fits on one line. */}
      <Image src="/music/bunny-dj-accept.webp" alt="" width={480} height={480} priority className="-mt-2 h-auto w-[130px]" />
      <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] whitespace-nowrap text-ink">Free $0.00 live song requests</h2>
      <p className="-mt-1 text-[15px] leading-[22px] whitespace-nowrap text-body">Pick any song and hear it played here.</p>
      <RingButton
        label={cta}
        onClick={() => {
          acceptConsent();
          root.current?.closest("dialog")?.close();
          // Then do what they came for.
          setTimeout(() => window.dispatchEvent(new Event(next === "play" ? "kinsmusic:play" : "kinsmusic:open-search")), 350);
        }}
        className="mt-1 h-[53px]! w-full cursor-pointer text-[16px] font-semibold text-ink"
      >
        {cta}
      </RingButton>
      <p className="text-[13px] leading-[18px] whitespace-nowrap text-muted">
        <Link href="/privacy" className={link}>Privacy Policy</Link> · <Link href="/terms" className={link}>Terms</Link> ·{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={link}>YouTube Terms</a>
      </p>
    </div>
  );
}

/** The banner above the playlist before the guest agrees: what is hidden, why, and a button that
 * opens the Privacy and Terms sheet (it does not agree by itself). */
export function ConsentBanner() {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-tint py-2 pr-2 pl-3">
      <p className="truncate text-[14px] leading-5 font-semibold text-ink">Song names are hidden</p>
      <button type="button" onClick={() => askForConsent()} className="b primary compact shrink-0 cursor-pointer whitespace-nowrap">
        Review and agree
      </button>
    </div>
  );
}
