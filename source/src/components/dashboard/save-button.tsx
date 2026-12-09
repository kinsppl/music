"use client";

import { Bookmark } from "lucide-react";
import { Heart, HeartOutline } from "@/components/icons";
import { toggleSaved, useDemo } from "@/lib/demo-store";
import { cn, firstName } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";

/** Heart toggle floating over a portrait: dark glass circle, white heart. */
export function SaveToggle({ kin, className }: { kin: Pick<Kinsperson, "slug" | "name">; className?: string }) {
  const demo = useDemo();
  const saved = demo?.saved.includes(kin.slug) ?? false;
  const Icon = saved ? Heart : HeartOutline;

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${kin.name} from saved` : `Save ${kin.name}`}
      onClick={() => toggleSaved(kin.slug)}
      className={cn(
        "grid size-10 place-items-center rounded-full border border-white/25 bg-black/45 text-white shadow-[0_2px_10px_rgb(0_0_0/0.25)] backdrop-blur-md transition-transform active:scale-90 sm:size-11",
        className,
      )}
    >
      <Icon className="size-7" aria-hidden />
    </button>
  );
}

/** Full "Save" button for the profile's action column. */
export function SaveButton({ kin, className }: { kin: Pick<Kinsperson, "slug" | "name">; className?: string }) {
  const demo = useDemo();
  const saved = demo?.saved.includes(kin.slug) ?? false;

  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => toggleSaved(kin.slug)}
      className={cn("ios-btn ios-gray h-11 px-5 text-[15px]", className)}
    >
      <Bookmark className={cn("size-[18px]", saved && "fill-current")} strokeWidth={2} aria-hidden />
      {saved ? `Saved` : `Save ${firstName(kin.name)}`}
    </button>
  );
}
