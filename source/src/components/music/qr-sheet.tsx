"use client";

import { T, tr, useLang } from "@/lib/i18n";
// The QR button beside the profile circle: opens a sheet with the site's QR code, so a friend can scan it.
import { QrCode } from "lucide-react"; // no design-system icon for a QR code yet
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { GLASS } from "@/components/music/glass";
import { cn } from "@/lib/format";

/** https://music.kinsppl.com as a QR code (25x25 squares), drawn here so it stays sharp at any size. */
const QR_SIZE = 25;
const QR_PATH = "M0 0h7v1h-7zM8 0h4v1h-4zM14 0h1v1h-1zM16 0h1v1h-1zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM13 1h2v1h-2zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h4v1h-4zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h4v1h-4zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM11 4h2v1h-2zM15 4h2v1h-2zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h2v1h-2zM13 5h1v1h-1zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h7v1h-7zM8 7h3v1h-3zM12 7h1v1h-1zM14 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM9 8h1v1h-1zM11 8h2v1h-2zM14 8h3v1h-3zM18 8h1v1h-1zM21 8h1v1h-1zM23 8h2v1h-2zM1 9h1v1h-1zM3 9h2v1h-2zM9 9h1v1h-1zM11 9h1v1h-1zM14 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM23 9h1v1h-1zM0 10h2v1h-2zM4 10h3v1h-3zM14 10h1v1h-1zM16 10h1v1h-1zM19 10h2v1h-2zM0 11h1v1h-1zM2 11h1v1h-1zM5 11h1v1h-1zM9 11h2v1h-2zM12 11h2v1h-2zM15 11h3v1h-3zM20 11h3v1h-3zM0 12h1v1h-1zM3 12h2v1h-2zM6 12h2v1h-2zM9 12h1v1h-1zM12 12h3v1h-3zM17 12h2v1h-2zM20 12h1v1h-1zM22 12h3v1h-3zM1 13h3v1h-3zM7 13h3v1h-3zM11 13h1v1h-1zM13 13h4v1h-4zM18 13h3v1h-3zM24 13h1v1h-1zM1 14h2v1h-2zM4 14h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM13 14h2v1h-2zM16 14h1v1h-1zM20 14h1v1h-1zM22 14h2v1h-2zM0 15h1v1h-1zM2 15h2v1h-2zM5 15h1v1h-1zM8 15h1v1h-1zM10 15h1v1h-1zM12 15h1v1h-1zM16 15h2v1h-2zM19 15h2v1h-2zM24 15h1v1h-1zM3 16h1v1h-1zM5 16h2v1h-2zM11 16h1v1h-1zM13 16h12v1h-12zM8 17h2v1h-2zM16 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM24 17h1v1h-1zM0 18h7v1h-7zM8 18h1v1h-1zM10 18h1v1h-1zM13 18h2v1h-2zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM22 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h5v1h-5zM14 19h1v1h-1zM16 19h1v1h-1zM20 19h1v1h-1zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h1v1h-1zM11 20h1v1h-1zM14 20h1v1h-1zM16 20h6v1h-6zM24 20h1v1h-1zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM8 21h1v1h-1zM10 21h2v1h-2zM16 21h3v1h-3zM20 21h5v1h-5zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM8 22h7v1h-7zM17 22h2v1h-2zM20 22h1v1h-1zM22 22h2v1h-2zM0 23h1v1h-1zM6 23h1v1h-1zM11 23h4v1h-4zM18 23h1v1h-1zM20 23h1v1h-1zM22 23h1v1h-1zM0 24h7v1h-7zM8 24h2v1h-2zM11 24h4v1h-4zM17 24h8v1h-8z";

export function QrButton() {
  useLang();
  return (
    <BottomSheetTile
      label={tr("top.qr")}
      className={cn(GLASS, "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full sm:size-12 md:size-[60px]")}
      sheet={
        <div className="flex flex-col items-center gap-3 land:flex-row land:justify-center land:gap-8">
          {/* Pure black on white, with a white quiet zone around it, so every camera reads it. */}
          <div className="w-full max-w-[300px] shrink-0 rounded-[24px] bg-white p-5 land:w-[min(300px,calc(100dvh-140px))] land:p-4">
            <svg viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`} shapeRendering="crispEdges" role="img" aria-label={tr("qr.code")} className="block aspect-square w-full">
              <path d={QR_PATH} fill="#000" />
            </svg>
          </div>
          {/* The address, for anyone who can't scan: they can read it out or type it. */}
          {/* Sideways: the address and Close sit beside the code, so the whole code stays visible. */}
          <div className="contents land:flex land:w-[260px] land:flex-col land:items-center land:gap-4">
          <p className="text-[17px] leading-6 font-semibold text-ink">music.kinsppl.com</p>
          {/* Stays at the bottom of the sheet: closes it, the same as the X at the top. */}
          <div className="sticky bottom-0 z-10 -mx-4 w-[calc(100%+2rem)] bg-gradient-to-t from-app via-app to-transparent px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] land:static land:mx-0 land:w-full land:bg-none land:p-0">
            <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className="b primary big w-full cursor-pointer gap-3">
              <T k="common.close" />
            </button>
          </div>
          </div>
        </div>
      }
    >
      <QrCode className="size-[22px] md:size-[26px]" aria-hidden />
    </BottomSheetTile>
  );
}
