"use client";

// The "Support us" sheet: who built this page, the two futures Jaywhynot Inc. designs for, the
// contact links, and a floating "Buy me a coffee" button that opens the donation sheet on top.

import { BriefcaseBusiness, Coffee, Mail } from "lucide-react"; // no design-system icons for these yet
import Image from "next/image";
import { InstagramIcon } from "@/components/icons";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { DonateSheetContent } from "@/components/music/donate-sheet";

const LINKS = [
  { label: "jaywhyk@gmail.com", href: "mailto:jaywhyk@gmail.com", Icon: Mail },
  { label: "/in/jaywhykim", href: "https://www.linkedin.com/in/jaywhykim/", Icon: BriefcaseBusiness },
  { label: "@jaywhykim", href: "https://www.instagram.com/jaywhykim/", Icon: InstagramIcon },
];

export function FounderSheetContent() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/music/music/founder-jaywhy.webp" alt="Jaywhy in a blue cloak, smiling" width={640} height={640} sizes="120px" className="size-[120px] rounded-full object-cover shadow-[0_8px_24px_rgb(0_13_51/0.25)] ring-4 ring-white" />
        <div>
          <p className="text-[22px] leading-7 font-semibold text-ink">Hi, I&rsquo;m Jaywhy</p>
          <p className="text-[14px] leading-5 text-muted">Founder of Jaywhynot Inc.</p>
        </div>
      </div>
      <p className="m-0 text-[15px] leading-[22px] text-body">
        I&rsquo;m a 도깨비 (Dokkaebi), a curious, mischievous spirit from Korean mythology who sees possibilities beyond the world as we know it.
      </p>
      <div className="flex flex-col gap-2">
        <p className="m-0 text-[15px] leading-[22px] text-body">
          My company, <strong className="font-semibold text-ink">Jaywhynot Inc.</strong>, designs products for two futures:
        </p>
        <div className="kp-card flex flex-col gap-1 p-3!">
          <p className="m-0 text-[13px] leading-4 font-semibold tracking-[0.06em] text-accent uppercase">Utopia · Kinsppl</p>
          <p className="m-0 text-[14px] leading-5 text-body">Like Uber or Airbnb, but for experiences. Find one or create one, with a verified host, a Kinsperson, by your side.</p>
        </div>
        <div className="kp-card flex flex-col gap-1 p-3!">
          <p className="m-0 text-[13px] leading-4 font-semibold tracking-[0.06em] text-ink uppercase">Dystopia · The end times</p>
          <p className="m-0 text-[14px] leading-5 text-body">Designing for the end times. Right now I&rsquo;m building a wearable shelter.</p>
        </div>
      </div>
      <p className="m-0 text-[15px] leading-[22px] text-body">This music page is free, and it always will be. If it made your day a little brighter, you can buy me a coffee ☕</p>
      <div className="flex flex-col gap-2">
        <p className="kp-label">Let&rsquo;s connect</p>
        {LINKS.map(({ label, href, Icon }) => (
          <a key={href} href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer" className="kp-card flex items-center gap-3 p-3! text-[15px] leading-5 font-medium text-ink">
            <Icon className="size-5 shrink-0 text-accent" aria-hidden />
            {label}
          </a>
        ))}
      </div>
      {/* Floats at the bottom of the sheet: opens the donation sheet on top of this one. */}
      <div className="sticky bottom-0 z-10 -mx-4 bg-app/95 px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] backdrop-blur-md">
        <BottomSheetTile label="Buy me a coffee. Opens the donation sheet" className="b primary big w-full cursor-pointer gap-2 shadow-[0_8px_24px_rgb(0_13_51/0.3)]" sheet={<DonateSheetContent />}>
          <Coffee className="size-5" aria-hidden />
          Buy me a coffee
        </BottomSheetTile>
      </div>
    </div>
  );
}
