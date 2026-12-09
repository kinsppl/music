import type { ReactNode } from "react";
import { cn } from "@/lib/format";

/*
 * Animated "fluid" border around a pill button. Styles in globals.css
 * (.fluid-border). Render <LiquidFilterDefs /> once per page (the marketing
 * layout does) for the rippling glow.
 */

function Streaks() {
  return (
    <>
      <span className="fluid-border__streak fluid-border__streak--d" />
      <span className="fluid-border__streak fluid-border__streak--a" />
      <span className="fluid-border__streak fluid-border__streak--b" />
      <span className="fluid-border__streak fluid-border__streak--c" />
    </>
  );
}

export function FluidBorder({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("fluid-border", className)}>
      <span aria-hidden className="fluid-border__glow">
        <Streaks />
      </span>
      <span aria-hidden className="fluid-border__ring">
        <Streaks />
      </span>
      {children}
    </span>
  );
}

/** Animated turbulence that makes the outer glow ripple like liquid. */
export function LiquidFilterDefs() {
  return (
    <svg aria-hidden width="0" height="0" focusable="false" style={{ position: "absolute" }}>
      <filter id="kp-liquid" x="-20%" y="-60%" width="140%" height="220%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves="2" seed="7" result="noise">
          <animate
            attributeName="baseFrequency"
            dur="9s"
            values="0.012 0.05;0.022 0.08;0.012 0.05"
            repeatCount="indefinite"
          />
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="16" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
