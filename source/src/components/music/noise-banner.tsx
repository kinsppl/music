"use client";

import type { MessageId } from "@/lib/messages-en";
import { tr, useLang } from "@/lib/i18n";
import { X } from "lucide-react"; // no design-system icon for a close cross yet
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useTabs } from "@/components/music/tabs-context";
import { OPEN_NOISE_REPORT } from "@/components/music/noise-report";

/**
 * The banner at the very top of the page. Its link opens the tab named by
 * `opens`, glides down to the element with the id `scrollTo`, then opens the
 * noise report sheet.
 */
const SEEN = "kinsmusic_noise_banner_seen";

/** Shown on the first visit only, and the X hides it right away. The report stays in the More tab. */
export function NoiseBanner({ text, link, opens, scrollTo, className }: { text: string; link: string; opens: string; scrollTo?: string; className?: string }) {
  useLang();
  const { setActive } = useTabs();
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(SEEN)) {
        setShow(true);
        localStorage.setItem(SEEN, "1");
      }
    } catch {
      setShow(true);
    }
  }, []);
  if (!show) return null;
  return (
    <div className={className}>
    <div className="bg-accent-soft py-2.5 pr-2 pl-4 md:px-6">
    <div className="mx-auto flex w-full max-w-[430px] items-center gap-3 md:max-w-[1080px]">
      <p className="min-w-0 flex-1 text-[14px] leading-5 font-semibold text-ink">{tr(text as MessageId)}</p>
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
        {tr(link as MessageId)}
      </button>
      <button type="button" onClick={() => setShow(false)} aria-label={tr("common.close")} className="-ml-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink/70 hover:text-ink">
        <X className="size-[18px]" aria-hidden />
      </button>
    </div>
    </div>
    </div>
  );
}
