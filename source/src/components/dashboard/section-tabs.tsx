"use client";

import { useLayoutEffect, useRef, type ComponentType } from "react";
import { cn } from "@/lib/format";

/*
 * The home page's section switcher as one connected neumorphic-inner capsule.
 * A single glass pill slides from tab to tab when the selection changes — it
 * never just appears. All tabs use the same ink-black text colour (no weight
 * or opacity change between states); the sliding pill is the only indicator.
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
  iconOnly = false,
}: {
  sections: readonly Section[];
  active: string;
  onSelect: (key: string) => void;
  className?: string;
  /** Icons only, on every screen size; the label stays for screen readers. */
  iconOnly?: boolean;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  // Measure the selected tab and slide the glass pill under it.
  useLayoutEffect(() => {
    const bar = barRef.current;
    const pill = pillRef.current;
    if (!bar || !pill) return;
    const place = () => {
      const tab = bar.querySelector<HTMLElement>(`[data-section="${active}"]`);
      if (!tab) return;
      pill.style.width = `${tab.offsetWidth}px`;
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      if (!pill.dataset.ready) requestAnimationFrame(() => (pill.dataset.ready = "1"));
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
        "relative inline-flex items-center rounded-full p-1 md:p-1.5",
        "bg-[var(--color-app)]",
        "border border-black/[0.05]",
        "shadow-[inset_4px_4px_10px_rgb(0_0_0/0.10),inset_-4px_-4px_10px_rgb(255_255_255/0.95)]",
        className,
      )}
    >
      {/* Sliding glass pill — moves under the selected tab, never just appears. */}
      <span
        ref={pillRef}
        aria-hidden
        className={cn(
          "absolute top-1 bottom-1 left-0 rounded-full liquid-glass z-10 md:top-1.5 md:bottom-1.5",
          "shadow-[0_2px_6px_rgb(0_0_0/0.08)]",
          "transition-[transform,width] duration-300 ease-out",
        )}
      />
      {sections.map((s) => {
        const selected = s.key === active;
        const cls = cn(
          "relative z-20 inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-2.5 text-[14px] leading-5 tracking-[-0.02em] sm:px-4 sm:text-[15px] whitespace-nowrap md:h-12 md:gap-2.5 md:px-5 md:text-[18px] md:leading-6",
          "font-semibold text-black",
        );
        const content = (
          <>
            {/* Icons from sm up; on phones the bar is text only so it fits between the logo and the profile picture. */}
            {s.Icon ? <s.Icon className={cn("size-6 shrink-0 md:size-7", !iconOnly && "max-sm:hidden")} aria-hidden /> : null}
            {iconOnly ? <span className="sr-only">{s.label}</span> : s.label}
          </>
        );
        return s.soon ? (
          <span key={s.key} data-section={s.key} aria-disabled className={cn(cls, "cursor-default text-black/40 max-sm:hidden")}>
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
            className={cn(cls, "cursor-pointer")}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
