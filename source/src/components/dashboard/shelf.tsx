import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { cn } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";
import { SaveToggle } from "./save-button";

/**
 * A browsing row: bold heading with a round arrow, then cards scrolling
 * sideways. The arrow narrows the page to that row's category.
 */
export function Shelf({
  title,
  onSeeAll,
  children,
}: {
  title: string;
  onSeeAll?: () => void;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3.5">
      <h2 className="flex items-center gap-3 text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8">
        {title}
        {onSeeAll ? (
          <button
            type="button"
            aria-label={`Show only ${title}`}
            onClick={onSeeAll}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-black/[0.06] text-black active:scale-95 md:size-9"
          >
            <ArrowRight className="size-6" aria-hidden />
          </button>
        ) : null}
      </h2>
      <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">{children}</div>
    </section>
  );
}

/** Image on top, details underneath (Airbnb-style). Optional pill badge and save heart over the image. */
export function Tile({
  href,
  image,
  badge,
  saveKin,
  title,
  lines,
  className,
}: {
  href: string;
  image: string;
  badge?: string;
  saveKin?: Pick<Kinsperson, "slug" | "name">;
  title: string;
  lines: ReactNode[];
  className?: string;
}) {
  return (
    <article className={cn("relative w-[232px] shrink-0 snap-start sm:w-[270px]", className)}>
      <div className="relative aspect-square overflow-hidden rounded-[24px] bg-portrait">
        <Image src={image} alt="" fill unoptimized sizes="270px" className="object-cover" />
        {badge ? (
          <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1.5 text-[13px] leading-4 font-semibold text-black shadow-[0_1px_4px_rgb(0_0_0/0.12)] backdrop-blur-md">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-0.5 px-1 pt-3">
        <h3 className="truncate text-[16px] leading-[22px] font-semibold">
          <Link href={href} className="after:absolute after:inset-0 after:rounded-[24px] focus-visible:outline-none">
            {title}
          </Link>
        </h3>
        {lines.map((line, i) => (
          <p key={i} className="truncate text-[15px] leading-5 text-muted">
            {line}
          </p>
        ))}
      </div>
      {/* Above the stretched link so it stays clickable. */}
      {saveKin ? <SaveToggle kin={saveKin} className="absolute top-3 right-3 z-10" /> : null}
    </article>
  );
}
