"use client";

// The one scroll button for every long vertical scroll: a liquid glass circle with a double chevron
// down. Each tap moves to the next section; near the end it turns into a single chevron up that goes
// back to the top. scope "page" scrolls the window; scope "parent" scrolls the nearest scroll area
// around the button (for example a bottom sheet).

import { useCallback, useEffect, useRef, useState } from "react";
// Lucide's standard double chevron (two chevrons drawn 7 units apart in one 24-unit icon), with
// its matching single chevron up, so both share one stroke style.
import { ChevronUp, ChevronsDown } from "lucide-react";
import { cn } from "@/lib/format";

const NEAR_END = 120;

export function ScrollChevron({ scope, className }: { scope: "page" | "parent"; className?: string }) {
  const self = useRef<HTMLButtonElement>(null);
  const [atEnd, setAtEnd] = useState(false);

  const area = useCallback((): HTMLElement | null => {
    if (scope === "page") return document.scrollingElement as HTMLElement;
    let el = self.current?.parentElement ?? null;
    while (el && !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    return el;
  }, [scope]);

  useEffect(() => {
    // Scroll events don't bubble, so capture them on the document: this also catches a sheet's
    // scroll area that did not exist yet when the button first rendered.
    const check = () => {
      const el = area();
      if (el) setAtEnd(el.scrollHeight > el.clientHeight && el.scrollTop + el.clientHeight >= el.scrollHeight - NEAR_END);
    };
    check();
    document.addEventListener("scroll", check, { capture: true, passive: true });
    window.addEventListener("resize", check);
    return () => {
      document.removeEventListener("scroll", check, { capture: true });
      window.removeEventListener("resize", check);
    };
  }, [area]);

  const go = () => {
    const el = area();
    if (!el) return;
    if (atEnd) return el.scrollTo({ top: 0, behavior: "smooth" });
    // The next section: the first section, header or footer whose top is below the current view top.
    const top = scope === "page" ? 0 : el.getBoundingClientRect().top;
    const offset = scope === "page" ? 16 : 56; // room for the sticky top of a sheet
    const next = [...el.querySelectorAll<HTMLElement>("section, header, footer, [data-scroll-section]")]
      .filter((s) => s.offsetParent !== null && !s.contains(self.current))
      .map((s) => s.getBoundingClientRect().top - top - offset)
      .filter((d) => d > 24)
      .sort((a, b) => a - b)[0];
    el.scrollTo({ top: el.scrollTop + (next ?? el.clientHeight * 0.8), behavior: "smooth" });
  };

  return (
    <button
      ref={self}
      type="button"
      onClick={go}
      aria-label={atEnd ? "Back to the top" : "Scroll to the next section"}
      className={cn("liquid-glass grid size-11 cursor-pointer place-items-center rounded-full text-ink active:scale-95", className)}
    >
      {atEnd ? (
        <ChevronUp className="size-6" strokeWidth={2.25} aria-hidden />
      ) : (
        <ChevronsDown className="size-6" strokeWidth={2.25} aria-hidden />
      )}
    </button>
  );
}
