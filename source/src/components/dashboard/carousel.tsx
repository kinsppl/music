"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "@/components/icons";

/** Width of one card inside the carousel. Give this to every child so they line up and snap. */
export const CAROUSEL_ITEM =
  "w-[210px] shrink-0 snap-start sm:w-[250px] md:w-[264px]";

const ARROW =
  "lit-pill grid size-10 place-items-center rounded-full active:scale-95 disabled:pointer-events-none disabled:opacity-40";

/**
 * A titled horizontal carousel. The title sits on the left; on large screens a
 * left and a right circle button sit together at the right end of that line.
 * The row of cards swipes or scrolls sideways and snaps card by card, and on
 * large screens it runs out to both screen edges, so a cut-off card shows there
 * is more to scroll to.
 */
export function Carousel({
  label,
  header,
  children,
}: {
  label: string;
  header: ReactNode;
  children: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ atStart: true, atEnd: false });

  const measure = () => {
    const el = track.current;
    if (!el) return;
    setEdge({
      atStart: el.scrollLeft <= 4,
      atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  };

  // Re-measure when the row or its cards change size (this also runs once on mount).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  const scrollBy = (direction: 1 | -1) => {
    const el = track.current;
    if (el)
      el.scrollBy({
        left: direction * el.clientWidth * 0.85,
        behavior: "smooth",
      });
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">{header}</div>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button
            type="button"
            aria-label={`Previous ${label}`}
            disabled={edge.atStart}
            onClick={() => scrollBy(-1)}
            className={ARROW}
          >
            <ChevronLeft className="size-7" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={`Next ${label}`}
            disabled={edge.atEnd}
            onClick={() => scrollBy(1)}
            className={ARROW}
          >
            <ChevronRight className="size-7" aria-hidden />
          </button>
        </div>
      </div>
      <div
        ref={track}
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={measure}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto scroll-smooth px-4 pb-1 outline-none focus-visible:ring-2 focus-visible:ring-accent [--edge:calc((100vw_-_min(100vw,1400px))/2_+_24px)] md:-mx-[var(--edge)] md:scroll-px-[var(--edge)] md:gap-5 md:px-[var(--edge)]"
      >
        {children}
      </div>
    </div>
  );
}
