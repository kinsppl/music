"use client";

// The "Support us" sheet. Built only from the page's own pieces: the H2 heading, the photo card
// shell, the Card with blue tiles (as in "Why partner with me"), and the PILL buttons (as in
// "Let's connect"). A sticky animated ring button opens the donation sheet on top.

import { BriefcaseBusiness, Mail } from "lucide-react"; // no design-system icons for these yet
import Image from "next/image";
import { ChevronDown, ChevronUp, InstagramIcon } from "@/components/icons";
import { Card } from "@/components/dashboard/ui";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { DonateSheetContent } from "@/components/music/donate-sheet";
import { RingButton } from "@/components/music/ring-button";
import { useEffect, useRef, useState } from "react";

// The same classes as page.tsx.
const H2 = "text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8";
const PHOTO_CARD = "@container relative overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)]";
/** The round button from the top bar's profile circle. */
const ROUND = "bg-[var(--color-app)] border border-black/[0.04] shadow-[4px_4px_8px_rgb(0_0_0/0.10),-4px_-4px_8px_rgb(255_255_255/0.90)]";
const PILL = "b secondary big w-full cursor-pointer gap-3";

const LINKS = [
  { label: "jaywhyk@gmail", href: "mailto:jaywhyk@gmail.com", Icon: Mail },
  { label: "/in/jaywhykim", href: "https://www.linkedin.com/in/jaywhykim/", Icon: BriefcaseBusiness },
  { label: "@jaywhykim", href: "https://www.instagram.com/jaywhykim/", Icon: InstagramIcon },
];

// Both tiles: a one-line heading and a body of about the same length, so they end on the same line.
const FUTURES = [
  { heading: "Utopia", body: "Kinsppl: like Airbnb, but for experiences with a verified host." },
  { heading: "Dystopia", body: "Designing for the end times, starting with a wearable shelter." },
];

export function FounderSheetContent() {
  const opener = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // Near the end of the sheet the chevron turns into an up arrow that goes back to the top.
  const [atEnd, setAtEnd] = useState(false);
  const scroller = () => {
    let el = root.current?.parentElement ?? null;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    return el;
  };
  useEffect(() => {
    // Listen on the whole page (scroll events don't bubble, so capture them), since the sheet's
    // scroll area may not exist yet when this first runs.
    const check = () => {
      const el = scroller();
      if (el) setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 80);
    };
    document.addEventListener("scroll", check, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", check, { capture: true });
  }, []);
  const jump = () => {
    const el = scroller();
    if (!el) return;
    el.scrollTo({ top: atEnd ? 0 : Math.min(el.scrollTop + el.clientHeight * 0.8, el.scrollHeight), behavior: "smooth" });
  };
  return (
    <div ref={root} className="flex flex-col gap-6">
      <section className="flex flex-col gap-3.5" aria-label="About the founder">
        {/* A short wide banner that shows the face, so the text starts higher. */}
        <div className={`${PHOTO_CARD} aspect-[2/1]`}>
          <Image src="/music/music/founder-jaywhy.webp" alt="Jaywhy in a blue cloak, smiling" fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover object-[50%_32%]" />
        </div>
        <Card>
          <p className="text-[15px] leading-[22px] text-body">
            I&rsquo;m a 도깨비 (Dokkaebi), a curious, mischievous spirit from Korean mythology who sees possibilities beyond the world as we know it.
          </p>
          <p className="mt-3 text-[15px] leading-[22px] text-body">
            My company, <strong className="text-ink">Jaywhynot Inc.</strong>, designs products for two futures:
          </p>
          <div className="mt-5 grid grid-cols-2 gap-1 overflow-hidden rounded-[14px]">
            {FUTURES.map((tile) => (
              <div key={tile.heading} className="bg-accent-tint p-4">
                <h3 className="text-[16px] leading-[22px] font-semibold text-accent">{tile.heading}</h3>
                <p className="mt-1.5 text-[15px] leading-[22px] text-body">{tile.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[15px] leading-[22px] text-body">
            This music page is free, and it always will be. If it made your day a little brighter, you can buy me a coffee.
          </p>
        </Card>
      </section>

      <section className="mb-10 flex flex-col gap-3.5" aria-labelledby="founder-contact">
        <h2 id="founder-contact" className={H2}>
          Hi, I&rsquo;m Jaywhy, let&apos;s connect
        </h2>
        <div className="flex flex-col gap-3">
          {LINKS.map(({ label, href, Icon }) => (
            <a key={label} href={href} className={PILL} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              <Icon className="size-5" aria-hidden />
              <span>{label}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Stays at the bottom of the sheet while it scrolls: opens the donation sheet on top. */}
      <div className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-app via-app to-transparent px-4 pt-6 pb-[max(12px,env(safe-area-inset-bottom))]">
        {/* Floating chevron: scrolls down, then back to the top once near the end. */}
        <button
          type="button"
          onClick={jump}
          aria-label={atEnd ? "Back to the top" : "Scroll down"}
          className={`${ROUND} absolute -top-8 right-4 grid size-11 cursor-pointer place-items-center rounded-full text-ink active:scale-95`}
        >
          {atEnd ? <ChevronUp className="size-6" aria-hidden /> : <ChevronDown className="size-6" aria-hidden />}
        </button>
        {/* The animated ring button (the same as "Get started"), opening a hidden donation sheet. */}
        <RingButton label="Buy me a coffee. Opens the donation sheet" onClick={() => opener.current?.click()} className="h-[53px]! w-full cursor-pointer text-[16px] font-semibold text-ink">
          Buy me a coffee
        </RingButton>
        <BottomSheetTile triggerRef={opener} label="Buy me a coffee" className="hidden" sheet={<DonateSheetContent />}>
          <span />
        </BottomSheetTile>
      </div>
    </div>
  );
}
