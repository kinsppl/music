"use client";

// Privacy and Terms acceptance for guests who scan a QR code. On a first visit a window covers the
// page; "Accept and continue" records the yes and unlocks everything (the queue only loads after it).
// The record lives in this browser only (localStorage on this site), so it carries across every
// QR code and location on the same phone, and asks again if it is cleared, withdrawn, or a policy
// version below changes. No account, tracking or device ID is used for it.

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "@/components/icons";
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
      <p className="text-[15px] leading-[22px] text-body">Use the switch at the bottom of this page to turn your agreement on or off. Turning it off locks the music page until you agree again.</p>
      <a href="mailto:jaywhyk@gmail.com?subject=Kinsmusic%20privacy%20request" className="b secondary big w-full cursor-pointer gap-3">
        Ask to see or delete my information
      </a>
    </div>
  );
}

/** The window that covers the page on a first visit. It can't be closed without accepting: guests
 * who don't agree can simply leave. The policy links open in a new tab, so this stays in place. */
export function ConsentGate() {
  const agreed = useConsent();
  useEffect(() => {
    if (agreed !== false) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [agreed]);
  if (agreed !== false) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 backdrop-blur-sm md:items-center" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="w-full max-w-[560px] rounded-t-[28px] bg-app px-4 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] shadow-[0_-8px_40px_rgb(0_0_0/0.25)] md:rounded-[28px] md:p-6">
        <div className="flex flex-col gap-4">
          <Image src="/music/music/bunny-dj-accept.webp" alt="" width={480} height={480} priority className="mx-auto -mt-2 h-auto w-[180px]" />
          <h2 id="consent-title" className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">Before the music starts</h2>
          <p className="text-[15px] leading-[22px] text-body">
            Kinsmusic uses YouTube to find and play songs. To see the live playlist, play music and request songs, please accept:
          </p>
          {/* Plain rows with a chevron. Privacy and Terms open their pages here (the switch lives there); YouTube's opens its own site. */}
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
          <button type="button" autoFocus onClick={acceptConsent} className="b primary big w-full cursor-pointer gap-3">
            Accept and continue
          </button>
          <p className="text-center text-[13px] leading-[18px] text-muted">Your choice is saved on this phone. You can turn it off anytime on the Privacy or Terms page.</p>
        </div>
      </div>
    </div>
  );
}

/** The floating bar on the Privacy and Terms pages: one switch for the Privacy Policy, Terms of
 * Service and YouTube Terms together. On saves the yes and goes to the music; off withdraws it,
 * which locks the music page again (the accept window comes back there). */
export function ConsentSwitchBar() {
  const agreed = useConsent();
  const router = useRouter();
  const on = agreed === true;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/60 bg-[rgb(242_242_247/0.72)] pt-3 pb-[max(14px,env(safe-area-inset-bottom))] shadow-[0_-4px_24px_rgb(0_13_51/0.08)] backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[640px] items-center justify-between gap-4 px-4">
        <span id="consent-switch" className="text-[15px] leading-5 font-medium text-ink">
          I agree to the Privacy Policy, Terms of Service and YouTube Terms
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="consent-switch"
          disabled={agreed === null}
          onClick={() => {
            if (on) return withdrawConsent();
            acceptConsent();
            router.push("/");
          }}
          className={`relative h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full transition-colors duration-200 ${on ? "bg-accent" : "bg-black/15"}`}
        >
          <span aria-hidden className={`absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_1px_1px_rgb(0_0_0/0.16)] transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
        </button>
      </div>
    </div>
  );
}
