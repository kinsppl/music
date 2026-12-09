import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/format";

/**
 * "Meet in public" as a portrait card that sits in the grid with the others:
 * same size, white border and rounded corners, with the message in front of a
 * soft glow instead of a photo.
 */
export function MeetInPublicCard({ className }: { className?: string }) {
  return (
    <article
      className={cn(
        "@container relative aspect-[2/3] overflow-hidden rounded-[26px] border-[3px] border-white bg-[#2a2358] shadow-[0_2px_12px_rgb(0_0_0/0.1)]",
        className,
      )}
    >
      {/* Soft purple glow, in the same family as the other cards. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(120% 70% at 50% 28%, rgb(139 118 224 / 0.75), transparent 62%), radial-gradient(90% 60% at 85% 100%, rgb(255 153 120 / 0.55), transparent 70%), linear-gradient(180deg, #2a2358 0%, #4a3b99 55%, #2a2358 100%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-b from-transparent to-black/55" />

      <div className="absolute inset-x-0 top-0 flex justify-center pt-[16%]">
        <span className="grid size-[88px] place-items-center rounded-full border border-white/30 bg-white/15 text-white shadow-[0_6px_24px_rgb(0_0_0/0.25)] backdrop-blur-md @min-[200px]:size-[104px]">
          <ShieldCheck className="size-[44px] @min-[200px]:size-[52px]" strokeWidth={1.6} aria-hidden />
        </span>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-3 text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.5)] @min-[200px]:gap-2 @min-[200px]:p-4">
        <h3 className="text-[16px] leading-[21px] font-bold tracking-[-0.01em] @min-[200px]:text-[18px] @min-[200px]:leading-[23px]">
          Meet in public
        </h3>
        <p className="text-[12px] leading-4 text-white/90 @min-[200px]:text-[14px] @min-[200px]:leading-5">
          Every kinship happens in a public place and every chat stays in the app.
        </p>
      </div>
    </article>
  );
}
