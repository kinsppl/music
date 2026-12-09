"use client";

import Image from "next/image";
import { useRef } from "react";
import { ArrowUpFilled } from "@/components/icons";

/**
 * The inside of the sheet shown before a song moves up or a voice message is
 * added: one square ad banner ("Become a Kinsperson"), then the button that
 * does the thing. `onUnlock` runs when the button is tapped. `unlocks` and
 * `cta` say what is being unlocked, so the same sheet is used for moving a song
 * up, for adding a voice message and for asking for a song again too soon.
 */
export function PrioritySheetContent({
  onUnlock,
  unlocks = "song request priority",
  cta = "Move my song up",
  intro,
}: {
  onUnlock: () => void;
  unlocks?: string;
  cta?: string;
  /** An extra line under the title, to say why the banner is being shown. */
  intro?: string;
}) {
  const ctaButton = useRef<HTMLButtonElement>(null);

  function move() {
    onUnlock();
    ctaButton.current?.closest("dialog")?.close();
  }

  return (
    <div className="flex flex-col gap-4 pt-1">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-ink">View 1 banner to unlock {unlocks}</h2>
        {intro && <p className="mt-1.5 text-[15px] leading-[22px] text-muted">{intro}</p>}
      </div>
      {/* The banner: a square, the dark Kinspeople look with the silver k. Tapping it opens kinsppl.ca in a new tab. */}
      <a
        href="https://www.kinsppl.ca"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Become a Kinsperson. Opens kinsppl.ca"
        className="@container relative mx-auto flex aspect-square w-full max-w-[320px] cursor-pointer flex-col items-center justify-between overflow-hidden rounded-[26px] bg-gradient-to-b from-[#0c0c0c] via-[#222] to-[#1c1c1c] p-[8cqw] text-white shadow-[0_2px_12px_rgb(0_0_0/0.15)] active:scale-[0.99]"
      >
        <span className="self-start rounded-full bg-white px-2.5 py-1 text-[12px] leading-4 font-semibold tracking-[0.04em] text-[#1c1c1c] uppercase">Kinspeople</span>
        <Image src="/music/preview/kinspeople-k.png" alt="" width={720} height={680} sizes="160px" className="h-auto w-[44%]" />
        <span className="text-center text-[max(24px,9cqw)] leading-[1.1] font-semibold tracking-[-0.02em]">Become a Kinsperson</span>
      </a>
      <button ref={ctaButton} type="button" onClick={move} className="ios-btn ios-filled h-14 w-full cursor-pointer gap-2 px-6 text-[17px] leading-[22px] font-medium">
        <ArrowUpFilled className="size-5" />
        {cta}
      </button>
    </div>
  );
}
