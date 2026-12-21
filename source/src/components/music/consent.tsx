"use client";

// Privacy and Terms acceptance for guests who scan a QR code. Guests can look at everything; the
// first thing they do (request a song, or press Play) is the acceptance, with this line on screen.
// The record lives in this browser only (localStorage on this site), so it carries across every
// QR code and location on the same phone, and asks again if it is cleared, withdrawn, or a policy
// version below changes. No account, tracking or device ID is used for it.

import Link from "next/link";
import { useEffect, useState } from "react";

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
  const agreed = useConsent();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] leading-[22px] text-body">
        {agreed === null ? "\u00a0" : agreed ? "This browser has agreed to the current Privacy Policy and Terms of Service." : "This browser has not agreed to the current Privacy Policy and Terms of Service."}
      </p>
      {agreed && (
        <button type="button" onClick={withdrawConsent} className="b secondary big w-full cursor-pointer gap-3">
          Withdraw my agreement
        </button>
      )}
      <a href="mailto:jaywhyk@gmail.com?subject=Kinsmusic%20privacy%20request" className="b secondary big w-full cursor-pointer gap-3">
        Ask to see or delete my information
      </a>
    </div>
  );
}
