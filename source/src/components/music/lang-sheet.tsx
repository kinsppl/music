"use client";

// The globe button beside the QR button: opens a sheet to pick English, 한국어 or فارسی. Persian turns the page right to left.
import { Check, Globe } from "lucide-react"; // no design-system globe icon yet
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { GLASS } from "@/components/music/glass";
import { cn } from "@/lib/format";
import { LANGS, setLang, T, tr, useLang } from "@/lib/i18n";

export function LangButton() {
  const lang = useLang();
  return (
    <BottomSheetTile
      label={tr("top.lang")}
      className={cn(GLASS, "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full sm:size-12 md:size-[60px]")}
      sheet={
        <div className="flex flex-col gap-3">
          <p className="text-[20px] leading-[26px] font-semibold"><T k="top.lang" /></p>
          <div role="radiogroup" aria-label={tr("top.lang")} className="flex flex-col gap-2">
            {/* Each language is written in its own language, so a guest finds theirs without reading English. */}
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={lang === l.id}
                lang={l.id}
                dir={l.dir}
                onClick={(e) => {
                  setLang(l.id);
                  e.currentTarget.closest("dialog")?.close();
                }}
                className="card flex h-[52px] cursor-pointer items-center justify-between px-4 text-[17px] leading-6 font-semibold text-ink active:opacity-60"
              >
                {l.name}
                {lang === l.id && <Check className="size-5 text-accent" strokeWidth={2.5} aria-hidden />}
              </button>
            ))}
          </div>
          {/* Stays at the bottom of the sheet: closes it, the same as the X at the top. */}
          <div className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-app via-app to-transparent px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className="b primary big w-full cursor-pointer gap-3">
              <T k="common.close" />
            </button>
          </div>
        </div>
      }
    >
      <Globe className="size-[22px] md:size-[26px]" aria-hidden />
    </BottomSheetTile>
  );
}
