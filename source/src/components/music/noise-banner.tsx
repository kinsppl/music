"use client";

import { flushSync } from "react-dom";
import { useTabs } from "@/components/music/tabs-context";

/**
 * The banner at the very top of the page. Its pill button opens the tab named
 * by `opens`, then glides down to the element with the id `scrollTo`.
 */
export function NoiseBanner({ text, button, opens, scrollTo }: { text: string; button: string; opens: string; scrollTo?: string }) {
  const { setActive } = useTabs();
  return (
    <div className="flex items-center justify-between gap-3 rounded-[16px] bg-accent-soft py-2 pr-2 pl-3.5">
      <p className="min-w-0 text-[15px] leading-5 font-semibold text-ink">{text}</p>
      <button
        type="button"
        onClick={() => {
          // Show the tab first (so the element is on the page), then glide to the card.
          flushSync(() => setActive(opens));
          if (!scrollTo) return;
          const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          document.getElementById(scrollTo)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        }}
        className="filter-pill lit-pill h-8 shrink-0 cursor-pointer px-3 text-[13px] leading-4 whitespace-nowrap"
      >
        {button}
      </button>
    </div>
  );
}
