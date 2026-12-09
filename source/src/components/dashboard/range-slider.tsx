"use client";

import { cn } from "@/lib/format";

/**
 * Two-handle range slider (iOS style): gray track, tinted selected range,
 * white round thumbs. Built from two native range inputs, so keyboard and
 * screen-reader support come for free.
 */
export function RangeSlider({
  min,
  max,
  value,
  onChange,
  step = 1,
  labels,
  formatValue = String,
  className,
}: {
  min: number;
  max: number;
  value: readonly [number, number];
  onChange: (value: [number, number]) => void;
  step?: number;
  /** Accessible names for the two handles. */
  labels: readonly [string, string];
  formatValue?: (n: number) => string;
  className?: string;
}) {
  const [lo, hi] = value;
  const pct = (n: number) => ((n - min) / (max - min)) * 100;

  return (
    <div className={cn("range-dual relative h-8", className)}>
      {/* Track and the selected range. */}
      <div aria-hidden className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-ios-fill" />
      <div
        aria-hidden
        className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-accent"
        style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={lo}
        aria-label={labels[0]}
        aria-valuetext={formatValue(lo)}
        onChange={(e) => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        // Keep the low thumb reachable when both thumbs meet at the top end.
        style={{ zIndex: lo > max - (max - min) / 10 ? 3 : 2 }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={hi}
        aria-label={labels[1]}
        aria-valuetext={formatValue(hi)}
        onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
      />
    </div>
  );
}
