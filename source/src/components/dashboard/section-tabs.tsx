"use client";

import { useLayoutEffect, useRef, type ComponentType } from "react";
import { cn } from "@/lib/format";

/*
 * The home page's section switcher as one connected Liquid Glass capsule,
 * like an iOS 26 segmented control: the tabs sit on a single frosted bar and
 * a white thumb slides under the selected one. Sections marked `soon` show
 * but can't be picked.
 */

export interface Section {
  key: string;
  label: string;
  Icon: ComponentType<{ className?: string }> | null;
  soon: boolean;
}

export function SectionTabs({
  sections,
  active,
  onSelect,
  className,
}: {
  sections: readonly Section[];
  active: string;
  onSelect: (key: string) => void;
  className?: string;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  // Move the thumb under the selected tab, and keep it there when the bar resizes.
  // Writes to the DOM directly, so there's no extra render.
  useLayoutEffect(() => {
    const bar = barRef.current;
    const thumb = thumbRef.current;
    if (!bar || !thumb) return;
    const place = () => {
      const tab = bar.querySelector<HTMLElement>(`[data-section="${active}"]`);
      if (!tab) return;
      thumb.style.width = `${tab.offsetWidth}px`;
      thumb.style.transform = `translateX(${tab.offsetLeft}px)`;
      // First placement happens without the slide, so it doesn't fly in from the left.
      if (!thumb.dataset.ready) requestAnimationFrame(() => (thumb.dataset.ready = "1"));
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [active]);

  return (
    <div
      ref={barRef}
      className={cn(
        "liquid-glass relative flex items-center rounded-full p-1 md:p-1.5",
        // A shorter drop shadow than the default glass, so the scrolling row around it doesn't clip it.
        "shadow-[0_4px_14px_-4px_rgb(0_0_0/0.2),0_1px_4px_rgb(0_0_0/0.06),inset_0_1px_1px_rgb(255_255_255/0.95),inset_0_-1px_1px_rgb(255_255_255/0.45),inset_0_0_0_0.5px_rgb(0_0_0/0.05)]",
        className,
      )}
    >
      <span
        ref={thumbRef}
        aria-hidden
        className={cn(
          "absolute top-1 bottom-1 left-0 rounded-full border border-black/[0.06] bg-white md:top-1.5 md:bottom-1.5",
          "shadow-[0_3px_12px_rgb(0_0_0/0.14),0_1px_2px_rgb(0_0_0/0.06),inset_0_1px_0_rgb(255_255_255)]",
          "data-[ready]:transition-[transform,width] data-[ready]:duration-[380ms] data-[ready]:ease-[cubic-bezier(0.3,1.25,0.5,1)] motion-reduce:!transition-none",
        )}
      />
      {sections.map((s) => {
        const selected = s.key === active;
        const cls = cn(
          "relative z-10 inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-2.5 text-[14px] leading-5 tracking-[-0.02em] sm:px-4 sm:text-[15px] whitespace-nowrap transition-[color,transform] duration-200 md:h-12 md:gap-2.5 md:px-5 md:text-[18px] md:leading-6",
          selected ? "font-semibold text-black" : "font-medium text-black/65",
        );
        const content = (
          <>
            {/* Icons from sm up; on phones the bar is text only so it fits between the logo and the profile picture. */}
            {s.Icon ? <s.Icon className="size-6 shrink-0 max-sm:hidden md:size-7" /> : null}
            {s.label}
          </>
        );
        return s.soon ? (
          <span key={s.key} data-section={s.key} aria-disabled className={cn(cls, "cursor-default opacity-45 max-sm:hidden")}>
            {content}
            <span className="sr-only">(coming soon)</span>
          </span>
        ) : (
          <button
            key={s.key}
            type="button"
            data-section={s.key}
            aria-pressed={selected}
            onClick={() => onSelect(s.key)}
            className={cn(cls, "cursor-pointer active:scale-95", !selected && "hover:text-black")}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
