"use client";

import { flushSync } from "react-dom";
import { useTabs } from "@/components/music/tabs-context";
import { OPEN_NOISE_REPORT } from "@/components/music/noise-report";

/**
 * The banner at the very top of the page. Its link opens the tab named by
 * `opens`, glides down to the element with the id `scrollTo`, then opens the
 * noise report sheet.
 */
export function NoiseBanner({ text, link, opens, scrollTo }: { text: string; link: string; opens: string; scrollTo?: string }) {
  const { setActive } = useTabs();
  return (
    <div className="bg-accent-soft px-4 py-2.5 md:px-6">
    <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-3 md:max-w-[1080px]">
      <p className="min-w-0 text-[14px] leading-5 font-semibold text-ink">{text}</p>
      <button
        type="button"
        onClick={() => {
          // Show the tab first (so the element is on the page), then glide to the card.
          flushSync(() => setActive(opens));
          if (!scrollTo) return;
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          document.getElementById(scrollTo)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
          // Open the report once the glide has landed on the noise limit card.
          setTimeout(() => window.dispatchEvent(new Event(OPEN_NOISE_REPORT)), reduced ? 0 : 450);
        }}
        className="shrink-0 cursor-pointer text-[14px] leading-5 font-semibold whitespace-nowrap text-accent underline decoration-accent/40 underline-offset-[3px] hover:decoration-accent"
      >
        {link}
      </button>
    </div>
    </div>
  );
}
