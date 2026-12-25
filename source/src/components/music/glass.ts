/**
 * The Kinsmusic liquid glass: the dark glass of the "Watch on YouTube" and "Live" pills.
 * A 30% black tint, a thin white edge, a soft inner light and white text. For controls on top of photos and video.
 */
export const GLASS =
  "liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! text-white";

/**
 * The light liquid glass: the logo pill and every round button in the top row, on every Kins site.
 * See-through white with navy icons (see .kp-glass-light in globals.css). The dark GLASS is for controls on top of photos and video.
 */
export const LIGHT_GLASS = "kp-glass-light";
/** The top row's clear glass: the secondary button's edge and shine (the lit pill), but see-through. See .kp-glass-clear in globals.css. */
export const CLEAR_GLASS = "kp-glass-clear";
/** A round button in the top row. */
export const TOP_CIRCLE = `${CLEAR_GLASS} kp-glass-round grid size-11 shrink-0 place-items-center rounded-full active:opacity-70 md:size-12`;
