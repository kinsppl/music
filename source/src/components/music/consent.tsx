"use client";

import { T, TR, tr, useLang } from "@/lib/i18n";
// Privacy and Terms acceptance for guests who scan a QR code. On a first visit a window covers the
// page; "Accept and continue" records the yes and unlocks everything (the queue only loads after it).
// The record lives in this browser only (localStorage on this site), so it carries across every
// QR code and location on the same phone, and asks again if it is cleared, withdrawn, or a policy
// version below changes. No account, tracking or device ID is used for it. Guests are asked again on
// every visit: until they agree on this visit, the songs stay blurred, however they close the sheet.
// People who signed up on this phone are asked only once.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BottomSheetTile, SheetTitle } from "@/components/music/bottom-sheet";
import { RingButton } from "@/components/music/ring-button";
import { setVisitsOff, startVisits, visitsOff } from "@/lib/visits";

/** Change a version (to the new effective date) when a policy changes in a way that needs a new yes. */
export const PRIVACY_VERSION = "2026-12-29";
export const TERMS_VERSION = "2026-12-21";
const KEY = "kinsmusic_consent";
const EVENT = "kinsmusic:consent";

type ConsentRecord = { accepted: true; acceptedAt: string; privacyVersion: string; termsVersion: string; youtubeTerms: true };

function hasRecord(): boolean {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || "null") as ConsentRecord | null;
    return Boolean(r?.accepted && r.youtubeTerms && r.privacyVersion === PRIVACY_VERSION && r.termsVersion === TERMS_VERSION);
  } catch {
    return false;
  }
}

/** True when this phone has a valid yes and, for guests, the yes was also given on this visit. */
export function hasConsent(): boolean {
  return hasRecord() && agreedThisVisit();
}

/** Records the yes. The first yes keeps its date; on later visits only this visit is marked as agreed. */
export function acceptConsent() {
  markVisit();
  if (hasRecord()) {
    window.dispatchEvent(new Event(EVENT));
    return;
  }
  const record: ConsentRecord = { accepted: true, acceptedAt: new Date().toISOString(), privacyVersion: PRIVACY_VERSION, termsVersion: TERMS_VERSION, youtubeTerms: true };
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function withdrawConsent() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem("visit_music");
    sessionStorage.removeItem(VISIT);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** Guests agree again on every visit (a new opening of the page). People who have signed up on this phone don't, also
 * not while they are coming back from the sign-in link. A "visit" is this browser tab: a reload in the same tab is not a new one. */
const VISIT = "kinsmusic_agreed_visit";
const SIGNED_UP = "kinsmusic_signed_up";
function agreedThisVisit(): boolean {
  try {
    if (localStorage.getItem(SIGNED_UP) || location.hash.includes("access_token=")) return true;
    return Boolean(sessionStorage.getItem(VISIT));
  } catch {
    return true;
  }
}
function markVisit() {
  try {
    sessionStorage.setItem(VISIT, "1");
  } catch {}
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
export function ConsentLine({ className }: { className?: string }) {useLang();
  return (
    <p className={className}>
      <TR
        k="consent.agreeTo"
        parts={{
          privacy: (
            <Link href="/privacy" target="_blank" className={LINK}>
              <T k="consent.privacy" />
            </Link>
          ),
          terms: (
            <Link href="/terms" target="_blank" className={LINK}>
              <T k="consent.terms" />
            </Link>
          ),
          youtube: (
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={LINK}>
              <T k="consent.youtube" />
            </a>
          ),
        }}
      />
    </p>
  );
}

/** For the privacy page: shows whether this browser has agreed, and lets the guest withdraw. */
export function PrivacyChoices() {useLang();
  const [off, setOff] = useState(false);
  useEffect(() => setOff(visitsOff()), []);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] leading-[22px] text-body"><T k="consent.withdraw" /></p>
      <a href="mailto:jaywhyk@gmail.com?subject=Kinsmusic%20privacy%20request" className="filter-pill lit-pill h-12 px-6 text-[16px] font-semibold w-full cursor-pointer gap-3">
        <T k="consent.ask" />
      </a>
      <button type="button" onClick={() => { setVisitsOff(!off); setOff(!off); }} className="filter-pill lit-pill h-12 px-6 text-[16px] font-semibold w-full cursor-pointer gap-3">
        {off ? "Count my visits" : "Stop counting my visits"}
      </button>
      <p role="status" className="text-[14px] leading-5 text-muted">{off ? "Your visits are not counted in this browser." : ""}</p>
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

/** The Privacy and Terms sheet: a regular bottom sheet that slides up on every guest visit. It can be
 * closed with the X or by dragging it down; the page then stays visible, with the YouTube parts
 * locked (blurred placeholders), and any of them opens this sheet again. */
export function ConsentGate() {
  useLang();
  const agreed = useConsent();
  const opener = useRef<HTMLButtonElement>(null);
  const show = () => {
    opener.current?.click();
  };
  useEffect(() => {
    if (agreed === false) show();
    if (agreed) startVisits();
  }, [agreed]);
  useEffect(() => {
    const onAsk = () => {
      if (hasConsent()) return;
      show();
    };
    window.addEventListener(OPEN, onAsk);
    return () => window.removeEventListener(OPEN, onAsk);
  }, []);
  return (
    <BottomSheetTile triggerRef={opener} label={tr("consent.freeLabel")} className="hidden" navy sheet={<ConsentSheetBody />}>
      <span />
    </BottomSheetTile>
  );
}

function ConsentSheetBody() {
  useLang();
  const root = useRef<HTMLDivElement>(null);
  const link = "text-white underline underline-offset-2";
  return (
    <div ref={root} className="flex flex-col items-center gap-3 text-center">
      {/* Airbnb's proven consent pattern: the button "Agree and continue", and directly below it, in smaller
          type, a sentence that names the button and links the documents (as on Airbnb's sign-up screen). */}
      {/* The moving DJ bunny (the same one as on the page), with its background cut out. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- animated bunny */}
      <img src="/music/dj-bunny-cut.webp" alt="" className="-mt-1 h-auto w-[150px]" />
      <SheetTitle className="whitespace-nowrap text-white"><T k="consent.freeLabel" /></SheetTitle>
      <RingButton
        label={tr("consent.agree")}
        onClick={() => {
          acceptConsent();
          root.current?.closest("dialog")?.close();
        }}
        className="h-[53px]! w-full cursor-pointer text-[16px] font-semibold text-ink"
      >
        <T k="consent.agree" />
      </RingButton>
      <p className="text-[13px] leading-[18px] text-white/70">
        <TR k="consent.bySelecting" parts={{ terms: <><br /><Link href="/terms" className={link}><T k="consent.terms" /></Link></>, privacy: <Link href="/privacy" className={link}><T k="consent.privacy" /></Link> }} />
      </p>
    </div>
  );
}
