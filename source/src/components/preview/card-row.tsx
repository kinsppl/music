"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "@/components/icons";

const ARROW =
  "lit-pill grid size-10 place-items-center rounded-full active:scale-95 disabled:pointer-events-none disabled:opacity-40";

/**
 * A titled row of cards that swipes sideways and snaps card by card. From
 * tablets up, a left and a right circle (the same lit pills as the Home
 * carousels) sit at the end of the title line.
 */
export function CardRow({ title, id, label, children }: { title: string; id: string; label: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ atStart: true, atEnd: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () =>
      setEdge({
        atStart: el.scrollLeft <= 4,
        atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  const scrollBy = (direction: 1 | -1) => track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.85, behavior: "smooth" });

  return (
    <section className="flex flex-col gap-3.5" aria-labelledby={id}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8">
          {title}
        </h2>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button type="button" aria-label={`Previous ${label}`} disabled={edge.atStart} onClick={() => scrollBy(-1)} className={ARROW}>
            <ChevronLeft className="size-7" aria-hidden />
          </button>
          <button type="button" aria-label={`Next ${label}`} disabled={edge.atEnd} onClick={() => scrollBy(1)} className={ARROW}>
            <ChevronRight className="size-7" aria-hidden />
          </button>
        </div>
      </div>
      {/* Bleeds to the screen edges on phones so a cut-off card shows there is more. */}
      <div
        ref={track}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto scroll-smooth px-4 pb-1 outline-none focus-visible:ring-2 focus-visible:ring-accent md:mx-0 md:scroll-px-0 md:px-0"
      >
        {children}
      </div>
    </section>
  );
}
