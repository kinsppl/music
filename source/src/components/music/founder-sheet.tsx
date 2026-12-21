"use client";

// The "Support us" sheet. Built only from the page's own pieces: the H2 heading, the photo card
// shell, the Card with blue tiles (as in "Why partner with me"), and the PILL buttons (as in
// "Let's connect"). A sticky animated ring button opens the donation sheet on top.

import { BriefcaseBusiness, Mail } from "lucide-react"; // no design-system icons for these yet
import Image from "next/image";
import { InstagramIcon } from "@/components/icons";
import { ScrollChevron } from "@/components/music/scroll-chevron";
import { Card } from "@/components/dashboard/ui";
import { useSheetBack } from "@/components/music/bottom-sheet";
import { DonateSheetContent } from "@/components/music/donate-sheet";
import { RingButton } from "@/components/music/ring-button";
import { useCallback, useEffect, useRef, useState } from "react";

// The same classes as page.tsx.
const H2 = "text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8";
const PHOTO_CARD = "@container relative overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)]";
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
  // Two steps in one sheet: about the founder, then the donation step. "Buy me a coffee" slides the
  // same sheet sideways to the next step (no second sheet); the Back chevron at the top slides back.
  const [step, setStep] = useState<"about" | "donate">("about");
  const back = useCallback(() => setStep("about"), []);
  useSheetBack(step === "donate" ? back : null);
  const view = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = view.current;
    if (!el) return;
    el.closest("dialog")?.scrollTo({ top: 0 });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = step === "donate" ? "40%" : "-40%";
    el.animate([{ transform: `translateX(${from})`, opacity: 0 }, { transform: "translateX(0)", opacity: 1 }], { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [step]);
  return (
    <div ref={view}>
      {step === "donate" ? <DonateSheetContent /> : <AboutStep onDonate={() => setStep("donate")} />}
    </div>
  );
}

function AboutStep({ onDonate }: { onDonate: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3.5" aria-label="About the founder">
        {/* A short wide banner that shows the face, so the text starts higher. */}
        <div className={`${PHOTO_CARD} aspect-[2/1]`}>
          <Image src="/music/founder-jaywhy.webp" alt="Jaywhy in a blue cloak, smiling" fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover object-[50%_32%]" />
        </div>
        <Card>
          <h2 className={H2}>Hi, I&rsquo;m Jaywhy, let&rsquo;s connect</h2>
          <p className="mt-3 text-[15px] leading-[22px] text-body">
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

      <section className="mb-10 flex flex-col gap-3.5" aria-label="Contact links">
                <div className="flex flex-col gap-3">
          {LINKS.map(({ label, href, Icon }) => (
            <a key={label} href={href} className={PILL} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              <Icon className="size-5" aria-hidden />
              <span>{label}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Stays at the bottom of the sheet while it scrolls: goes to the donation step. */}
      <div className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-app via-app to-transparent px-4 pt-6 pb-[max(12px,env(safe-area-inset-bottom))]">
        <ScrollChevron scope="parent" className="absolute -top-10 right-4" />
        {/* The animated ring button (the same as "Get started"): slides to the donation step. */}
        <RingButton label="Buy me a coffee" onClick={onDonate} className="h-[53px]! w-full cursor-pointer text-[16px] font-semibold text-ink">
          Buy me a coffee
        </RingButton>
      </div>
    </div>
  );
}
