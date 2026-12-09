import Link from "next/link";
import { VerifiedSeal } from "@/components/icons";
import { cn } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";
import { SaveToggle } from "./save-button";
import { Portrait } from "./ui";

/** One short sentence per person for the card. Anyone not listed falls back to the start of their headline. */
const CARD_LINE: Record<string, string> = {
  "maya-patel": "Loves museums and library cafes",
  "priya-nair": "Teaches board games and Tamil",
  "leah-brooks": "Walks Leslieville and speaks French",
  "omar-haddad": "A patient conversation partner",
  "chloe-martin": "Loves lakeshore walks and galleries",
  "daniel-osei": "Up for strategy games and coffee",
  "sam-rivera": "Into museums, markets and Spanish",
};

/**
 * Kinspeople tab: a big portrait card. The photo fills the card and a shadow
 * at the bottom carries everything in front of it — headline, where they are,
 * and languages.
 */
export function PersonCard({ kin, priority, className }: { kin: Kinsperson; priority?: boolean; className?: string }) {
  return (
    <article
      className={cn(
        "@container relative aspect-[2/3] overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)] transition-shadow hover:shadow-card-hover",
        className,
      )}
    >
      <div className="absolute inset-0">
        <Portrait
          person={kin}
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
          initialsClassName="text-5xl"
        />
      </div>

      {/* Shadow so everything in front stays readable on any photo. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-b from-transparent via-black/35 to-black/80" />

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-3 text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.45)] @min-[200px]:gap-1.5 @min-[200px]:p-4">
        <h3 className="flex items-center gap-1.5 text-[17px] leading-[22px] font-bold tracking-[-0.01em] @min-[200px]:text-[20px] @min-[200px]:leading-[26px]">
          <Link href={`/dashboard/kinspeople/${kin.slug}`} className="truncate after:absolute after:inset-0 focus-visible:outline-none">
            {kin.name}
          </Link>
          {kin.verified ? <VerifiedSeal className="size-[18px] shrink-0 @min-[200px]:size-5" /> : null}
        </h3>
        <p className="-mt-1 truncate text-[13px] leading-[18px] text-white/90">{CARD_LINE[kin.slug] ?? kin.headline.split(" · ")[0]}</p>
        {/* One line of clear-glass pills that hug their text. It scrolls sideways when they don't fit. */}
        <ul className="no-scrollbar relative z-10 mt-1.5 flex gap-1.5 overflow-x-auto overscroll-x-contain [text-shadow:none]" aria-label={`About ${kin.name}`}>
          <li className="shrink-0 liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! rounded-full px-3.5 py-1.5 text-[13px] leading-[18px] font-medium whitespace-nowrap @min-[200px]:text-[14px]">{kin.pronouns.charAt(0).toUpperCase() + kin.pronouns.slice(1)}</li>
          <li className="shrink-0 liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! rounded-full px-3.5 py-1.5 text-[13px] leading-[18px] font-medium whitespace-nowrap @min-[200px]:text-[14px]">{kin.areaLong}</li>
          {kin.languages.map((language) => (
            <li key={language} className="shrink-0 liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! rounded-full px-3.5 py-1.5 text-[13px] leading-[18px] font-medium whitespace-nowrap @min-[200px]:text-[14px]">
              {language}
            </li>
          ))}
        </ul>
      </div>

      {/* Above the stretched link so it stays clickable. */}
      <SaveToggle kin={kin} className="absolute top-3 right-3 z-10 @min-[200px]:top-3.5 @min-[200px]:right-3.5" />
    </article>
  );
}
