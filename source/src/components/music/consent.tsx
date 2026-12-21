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
export function askForConsent() {
  window.dispatchEvent(new Event(OPEN));
}
const OPEN = "kinsmusic:open-consent";

/** The Privacy and Terms sheet: a regular bottom sheet that slides up on a first visit. It can be
 * closed with the X or by dragging it down; the page then stays visible, with the YouTube parts
 * locked (blurred placeholders), and any of them opens this sheet again. */
export function ConsentGate() {
  const agreed = useConsent();
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (agreed === false) opener.current?.click();
  }, [agreed]);
  useEffect(() => {
    const open = () => {
      if (!hasConsent()) opener.current?.click();
    };
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);
  return (
    <BottomSheetTile triggerRef={opener} label="Before the music starts" className="hidden" sheet={<ConsentSheetBody />}>
      <span />
    </BottomSheetTile>
  );
}

function ConsentSheetBody() {
  return (
    <div className="flex flex-col gap-4">
      <Image src="/music/bunny-dj-accept.webp" alt="" width={480} height={480} priority className="mx-auto -mt-2 h-auto w-[180px]" />
      <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">Before the music starts</h2>
      <p className="text-[15px] leading-[22px] text-body">
        Kinsmusic uses YouTube to find and play songs. To see the live playlist, play music and request songs, please accept:
      </p>
      {/* Plain rows with a chevron. Privacy and Terms open their pages; YouTube's opens its own site. */}
      <div className="card flex flex-col divide-y divide-black/5 px-4 py-1">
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
      <button
        type="button"
        onClick={(e) => {
          acceptConsent();
          e.currentTarget.closest("dialog")?.close();
        }}
        className="b primary big w-full cursor-pointer gap-3"
      >
        Accept and continue
      </button>
      <p className="text-center text-[13px] leading-[18px] text-muted">Your choice is saved on this phone. To withdraw later, see Privacy choices on the Privacy page.</p>
    </div>
  );
}

/** What the playlist shows before the guest accepts: grey placeholder songs, blurred (nothing from
 * YouTube is loaded), with a small card to accept. */
export function LockedPlaylist() {
  return (
    <section aria-label="Live playlist, locked" className="relative">
      <div aria-hidden className="flex flex-col gap-3 blur-[6px] select-none">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card flex items-start gap-3 p-3">
            <div className="aspect-video w-[120px] shrink-0 rounded-lg bg-accent-soft" />
            <div className="flex flex-1 flex-col gap-2 pt-1">
              <div className="h-3.5 w-4/5 rounded bg-black/15" />
              <div className="h-3 w-1/2 rounded bg-black/10" />
              <div className="h-4 w-16 rounded-full bg-accent-soft" />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-3 top-10 flex flex-col items-center gap-3 rounded-[22px] bg-white/90 p-5 text-center shadow-[0_8px_24px_rgb(0_13_51/0.15)] backdrop-blur-md">
        <p className="text-[17px] leading-6 font-semibold text-ink">Accept to see the live playlist</p>
        <p className="text-[14px] leading-5 text-muted">The songs come from YouTube, so we need your OK first.</p>
        <button type="button" onClick={askForConsent} className="b primary big w-full cursor-pointer gap-3">
          Accept
        </button>
      </div>
    </section>
  );
}
