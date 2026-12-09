import Link from "next/link";
import { VerifiedSeal } from "@/components/icons";
import { cn } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";
import { SaveToggle } from "./save-button";
import { Portrait } from "./ui";

/** "he/him" → "He/Him". */
const title = (pronouns: string) => pronouns.split("/").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join("/");

/** Grid card (Home, Saved, marketing): full-bleed portrait, name + seal and rate over a bottom fade. */
export function KinspersonCard({
  kin,
  priority,
  href = `/dashboard/kinspeople/${kin.slug}`,
  className,
}: {
  kin: Kinsperson;
  priority?: boolean;
  href?: string;
  className?: string;
}) {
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

      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-b from-transparent to-black/65" />

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-0.5 px-3 pb-3.5 text-center text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.45)] @min-[200px]:pb-5">
        <h3 className="flex max-w-full items-center justify-center gap-1.5 text-[17px] leading-6 font-bold @min-[200px]:text-[22px] @min-[200px]:leading-7">
          <Link href={href} className="truncate after:absolute after:inset-0 focus-visible:outline-none">
            {kin.name}
          </Link>
          {kin.verified ? <VerifiedSeal className="size-[18px] shrink-0 @min-[200px]:size-6" /> : null}
        </h3>
        <p className="max-w-full truncate text-[13px] leading-[18px] font-medium @min-[200px]:text-[17px] @min-[200px]:leading-6">
          {`${title(kin.pronouns)} $${kin.price}/hr CAD`}
        </p>
      </div>

      {/* Above the stretched link so it stays clickable. */}
      <SaveToggle kin={kin} className="absolute top-3 right-3 z-10 @min-[200px]:top-3.5 @min-[200px]:right-3.5" />
    </article>
  );
}
