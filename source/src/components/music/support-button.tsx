"use client";

import { HeartOutline } from "@/components/icons";

/** The More tab's Support us button: opens the about-and-donation sheet (the one the heart button used to open). */
export function SupportButton() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event("kinsmusic:open-founder"))} className="b secondary mt-4 w-full cursor-pointer gap-2">
      <HeartOutline className="size-5" aria-hidden />
      Support us
    </button>
  );
}
