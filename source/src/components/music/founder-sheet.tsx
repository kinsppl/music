"use client";

// The "Support us" sheet. Built only from the page's own pieces: the H2 heading, the photo card
// shell, the Card with blue tiles (as in "Why partner with me"), and the PILL buttons (as in
// "Let's connect"). A sticky filled pill opens the donation sheet on top.

import { BriefcaseBusiness, Coffee, Mail } from "lucide-react"; // no design-system icons for these yet
import Image from "next/image";
import { InstagramIcon } from "@/components/icons";
import { Card } from "@/components/dashboard/ui";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { DonateSheetContent } from "@/components/music/donate-sheet";
import { ShareButton } from "@/components/preview/share-button";

// The same classes as page.tsx.
const H2 = "text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8";
const PHOTO_CARD = "@container relative overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)]";
const PILL = "b secondary big w-full cursor-pointer gap-3";
const PILL_FILLED = "b primary big w-full cursor-pointer gap-3";

const LINKS = [
  { label: "jaywhyk@gmail", href: "mailto:jaywhyk@gmail.com", Icon: Mail },
  { label: "/in/jaywhykim", href: "https://www.linkedin.com/in/jaywhykim/", Icon: BriefcaseBusiness },
  { label: "@jaywhykim", href: "https://www.instagram.com/jaywhykim/", Icon: InstagramIcon },
];

const FUTURES = [
  { heading: "Utopia: Kinsppl", body: "Like Uber or Airbnb, but for experiences. Find one or create one, with a verified host, a Kinsperson, by your side." },
  { heading: "Dystopia: the end times", body: "Designing for the end times. Right now I'm building a wearable shelter." },
];

export function FounderSheetContent() {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3.5" aria-labelledby="founder">
        <h2 id="founder" className={H2}>
          Hi, I&rsquo;m Jaywhy
        </h2>
        <div className={`${PHOTO_CARD} aspect-square`}>
          <Image src="/music/music/founder-jaywhy.webp" alt="Jaywhy in a blue cloak, smiling" fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover" />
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

      <section className="flex flex-col gap-3.5" aria-labelledby="founder-contact">
        <h2 id="founder-contact" className={H2}>
          Let&apos;s connect
        </h2>
        <div className="flex flex-col gap-3">
          <ShareButton title="Jaywhy Kim, Angel Designer" url="https://music.kinsppl.com/" className={PILL} />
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
        <BottomSheetTile label="Buy me a coffee. Opens the donation sheet" className={PILL_FILLED} sheet={<DonateSheetContent />}>
          <Coffee className="size-5" aria-hidden />
          <span>Buy me a coffee</span>
        </BottomSheetTile>
      </div>
    </div>
  );
}
