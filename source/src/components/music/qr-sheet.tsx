"use client";

import { T, tr, useLang } from "@/lib/i18n";
// The QR button beside the profile circle: opens a sheet with the site's QR code, so a friend can scan it.
import { QrCode } from "lucide-react"; // no design-system icon for a QR code yet
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { TOP_CIRCLE } from "@/components/music/glass";
import { useState } from "react";
import { cn } from "@/lib/format";

/** https://music.kinsppl.com as a QR code (25x25 squares), drawn here so it stays sharp at any size. */
const QR_SIZE = 25;
const QR_PATH = "M0 0h7v1h-7zM8 0h4v1h-4zM14 0h1v1h-1zM16 0h1v1h-1zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM13 1h2v1h-2zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h4v1h-4zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h4v1h-4zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM11 4h2v1h-2zM15 4h2v1h-2zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h2v1h-2zM13 5h1v1h-1zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h7v1h-7zM8 7h3v1h-3zM12 7h1v1h-1zM14 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM9 8h1v1h-1zM11 8h2v1h-2zM14 8h3v1h-3zM18 8h1v1h-1zM21 8h1v1h-1zM23 8h2v1h-2zM1 9h1v1h-1zM3 9h2v1h-2zM9 9h1v1h-1zM11 9h1v1h-1zM14 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM23 9h1v1h-1zM0 10h2v1h-2zM4 10h3v1h-3zM14 10h1v1h-1zM16 10h1v1h-1zM19 10h2v1h-2zM0 11h1v1h-1zM2 11h1v1h-1zM5 11h1v1h-1zM9 11h2v1h-2zM12 11h2v1h-2zM15 11h3v1h-3zM20 11h3v1h-3zM0 12h1v1h-1zM3 12h2v1h-2zM6 12h2v1h-2zM9 12h1v1h-1zM12 12h3v1h-3zM17 12h2v1h-2zM20 12h1v1h-1zM22 12h3v1h-3zM1 13h3v1h-3zM7 13h3v1h-3zM11 13h1v1h-1zM13 13h4v1h-4zM18 13h3v1h-3zM24 13h1v1h-1zM1 14h2v1h-2zM4 14h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM13 14h2v1h-2zM16 14h1v1h-1zM20 14h1v1h-1zM22 14h2v1h-2zM0 15h1v1h-1zM2 15h2v1h-2zM5 15h1v1h-1zM8 15h1v1h-1zM10 15h1v1h-1zM12 15h1v1h-1zM16 15h2v1h-2zM19 15h2v1h-2zM24 15h1v1h-1zM3 16h1v1h-1zM5 16h2v1h-2zM11 16h1v1h-1zM13 16h12v1h-12zM8 17h2v1h-2zM16 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM24 17h1v1h-1zM0 18h7v1h-7zM8 18h1v1h-1zM10 18h1v1h-1zM13 18h2v1h-2zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM22 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h5v1h-5zM14 19h1v1h-1zM16 19h1v1h-1zM20 19h1v1h-1zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h1v1h-1zM11 20h1v1h-1zM14 20h1v1h-1zM16 20h6v1h-6zM24 20h1v1h-1zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM8 21h1v1h-1zM10 21h2v1h-2zM16 21h3v1h-3zM20 21h5v1h-5zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM8 22h7v1h-7zM17 22h2v1h-2zM20 22h1v1h-1zM22 22h2v1h-2zM0 23h1v1h-1zM6 23h1v1h-1zM11 23h4v1h-4zM18 23h1v1h-1zM20 23h1v1h-1zM22 23h1v1h-1zM0 24h7v1h-7zM8 24h2v1h-2zM11 24h4v1h-4zM17 24h8v1h-8z";

/** Revival Party: the same link as the QR code Jaywhy gave (https://revival-in-toronto.vercel.app/), 29x29 squares. */
const REVIVAL_SIZE = 29;
const REVIVAL_PATH = "M0 0h7v1h-7zM8 0h2v1h-2zM14 0h1v1h-1zM16 0h5v1h-5zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h2v1h-2zM14 1h1v1h-1zM18 1h1v1h-1zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h1v1h-1zM12 2h2v1h-2zM16 2h1v1h-1zM18 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM11 3h3v1h-3zM15 3h3v1h-3zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h7v1h-7zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM11 5h1v1h-1zM14 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h4v1h-4zM17 7h1v1h-1zM19 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM13 8h1v1h-1zM16 8h3v1h-3zM22 8h1v1h-1zM25 8h1v1h-1zM27 8h2v1h-2zM0 9h1v1h-1zM3 9h3v1h-3zM7 9h1v1h-1zM9 9h3v1h-3zM13 9h1v1h-1zM16 9h1v1h-1zM19 9h2v1h-2zM22 9h3v1h-3zM28 9h1v1h-1zM2 10h1v1h-1zM6 10h2v1h-2zM10 10h2v1h-2zM13 10h1v1h-1zM17 10h2v1h-2zM20 10h2v1h-2zM26 10h2v1h-2zM0 11h1v1h-1zM2 11h1v1h-1zM8 11h4v1h-4zM15 11h1v1h-1zM19 11h2v1h-2zM24 11h1v1h-1zM28 11h1v1h-1zM0 12h2v1h-2zM4 12h3v1h-3zM10 12h1v1h-1zM14 12h1v1h-1zM17 12h1v1h-1zM20 12h1v1h-1zM25 12h2v1h-2zM0 13h2v1h-2zM3 13h3v1h-3zM7 13h1v1h-1zM9 13h3v1h-3zM14 13h2v1h-2zM19 13h1v1h-1zM22 13h1v1h-1zM26 13h3v1h-3zM1 14h1v1h-1zM3 14h4v1h-4zM9 14h3v1h-3zM13 14h1v1h-1zM16 14h5v1h-5zM22 14h1v1h-1zM24 14h1v1h-1zM26 14h3v1h-3zM0 15h1v1h-1zM4 15h1v1h-1zM9 15h3v1h-3zM14 15h3v1h-3zM20 15h1v1h-1zM23 15h2v1h-2zM27 15h1v1h-1zM2 16h1v1h-1zM4 16h3v1h-3zM9 16h1v1h-1zM12 16h1v1h-1zM14 16h2v1h-2zM19 16h3v1h-3zM24 16h2v1h-2zM27 16h1v1h-1zM2 17h1v1h-1zM4 17h1v1h-1zM9 17h4v1h-4zM14 17h2v1h-2zM17 17h1v1h-1zM23 17h1v1h-1zM25 17h3v1h-3zM0 18h1v1h-1zM3 18h1v1h-1zM6 18h1v1h-1zM10 18h1v1h-1zM12 18h6v1h-6zM22 18h3v1h-3zM26 18h1v1h-1zM9 19h6v1h-6zM16 19h2v1h-2zM19 19h1v1h-1zM26 19h1v1h-1zM1 20h1v1h-1zM3 20h5v1h-5zM10 20h2v1h-2zM13 20h2v1h-2zM16 20h3v1h-3zM20 20h7v1h-7zM8 21h1v1h-1zM16 21h1v1h-1zM20 21h1v1h-1zM24 21h5v1h-5zM0 22h7v1h-7zM8 22h1v1h-1zM10 22h1v1h-1zM12 22h1v1h-1zM14 22h1v1h-1zM16 22h1v1h-1zM18 22h3v1h-3zM22 22h1v1h-1zM24 22h2v1h-2zM27 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h1v1h-1zM13 23h4v1h-4zM20 23h1v1h-1zM24 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM9 24h1v1h-1zM15 24h1v1h-1zM17 24h1v1h-1zM20 24h5v1h-5zM26 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM8 25h1v1h-1zM11 25h2v1h-2zM15 25h3v1h-3zM19 25h2v1h-2zM23 25h3v1h-3zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM8 26h5v1h-5zM14 26h1v1h-1zM16 26h1v1h-1zM18 26h3v1h-3zM23 26h1v1h-1zM26 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM10 27h3v1h-3zM14 27h1v1h-1zM20 27h1v1h-1zM22 27h1v1h-1zM25 27h1v1h-1zM27 27h1v1h-1zM0 28h7v1h-7zM8 28h3v1h-3zM12 28h3v1h-3zM16 28h1v1h-1zM18 28h4v1h-4zM23 28h1v1h-1zM25 28h1v1h-1zM27 28h1v1h-1z";

/**
 * The posters in the sheet, in order. Both use the same layout, so the code stays in the same spot as you swipe:
 * the logo ends at 44.5% of the height, the tagline sits under it, then the code (42% of the width, as big as the
 * space allows), its address, and Close. The pictures are the art with the old logo, tagline and code taken out;
 * everything on top is drawn by the page, so it stays sharp. Positions are fractions of the poster's height.
 */
const LAYOUT = { logoBottom: 0.445, tagline: 0.455, code: 0.497, codeWidth: 0.42, url: 0.742 };
const POSTERS = [
  {
    label: "music.kinsppl.com",
    img: "/preview/posters/kinsppl.webp",
    // Zoomed a touch from the top, so the picnic sits just under the address.
    imgClass: "origin-top scale-[1.05] object-top",
    logo: "/preview/posters/kinsppl-logo.webp",
    logoName: "kinsppl",
    logoWidth: 0.56,
    logoRatio: 3.913,
    tagline: "Experience Everything",
    taglineClass: "font-normal text-[#0d1f4d] text-[5.4cqw]",
    size: QR_SIZE,
    path: QR_PATH,
    fg: "#0d1f4d",
    urlClass: "text-[#0d1f4d] [text-shadow:0_0_8px_#fff,0_0_3px_#fff]",
    dark: false,
  },
  {
    label: "revivalparty.io",
    img: "/preview/posters/revival.webp",
    // Moved up 13%, so the dove ends where the logo starts (the bottom is black, like the art).
    imgClass: "object-top -translate-y-[13%]",
    logo: "/preview/posters/revival-logo.webp",
    logoName: "Revival",
    logoWidth: 0.6,
    logoRatio: 3.06,
    tagline: "A Night of Prayer, Worship & Live Art",
    taglineClass: "font-semibold tracking-[-0.01em] text-white text-[4.5cqw] [text-shadow:0_1px_6px_#000]",
    size: REVIVAL_SIZE,
    path: REVIVAL_PATH,
    fg: "#ececec",
    urlClass: "text-white [text-shadow:0_1px_6px_#000]",
    dark: true,
  },
] as const;
/** Width over height of the posters (the art is 9:16). */
const RATIO = 0.5625;

/** One poster. The code is drawn straight on the picture: navy on the Kinsppl sky, light grey on the Revival black. */
function Poster({ p }: { p: (typeof POSTERS)[number] }) {
  const logoHeight = (p.logoWidth / p.logoRatio) * RATIO;
  return (
    <div className="relative w-full shrink-0 snap-center overflow-hidden [container-type:inline-size]" style={{ aspectRatio: String(RATIO) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static poster art */}
      <img src={p.img} alt="" className={cn("absolute inset-0 size-full object-cover", p.imgClass)} />
      {/* eslint-disable-next-line @next/next/no-img-element -- the official logo */}
      <img src={p.logo} alt={p.logoName} className="absolute left-1/2 -translate-x-1/2" style={{ width: `${p.logoWidth * 100}%`, top: `${(LAYOUT.logoBottom - logoHeight) * 100}%` }} />
      <p className={cn("absolute inset-x-0 text-center leading-[1.2]", p.taglineClass)} style={{ top: `${LAYOUT.tagline * 100}%` }}>
        {p.tagline}
      </p>
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: `${LAYOUT.code * 100}%`, width: `${LAYOUT.codeWidth * 100}%` }}>
        {/* A soft haze behind the code (light on Kinsppl, dark on Revival), so the trees or the clouds under it don't confuse a camera. */}
        <span aria-hidden className={cn("absolute -inset-[7%] rounded-[12%] blur-[12px]", p.dark ? "bg-black/80" : "bg-white/60")} />
        <svg viewBox={`0 0 ${p.size} ${p.size}`} shapeRendering="crispEdges" role="img" aria-label={tr("qr.codeFor", { site: p.label })} className="relative block aspect-square w-full">
          <path d={p.path} fill={p.fg} />
        </svg>
      </div>
      <p className={cn("absolute inset-x-0 text-center text-[4.8cqw] leading-[1.3] font-semibold", p.urlClass)} style={{ top: `${LAYOUT.url * 100}%` }}>
        {p.label}
      </p>
    </div>
  );
}

export function QrButton() {
  useLang();
  return (
    <BottomSheetTile bare label={tr("top.qr")} className={TOP_CIRCLE} sheet={<Codes />}>
      <QrCode className="size-[22px] md:size-[26px]" aria-hidden />
    </BottomSheetTile>
  );
}

/**
 * The posters side by side in a row that swipes sideways, one at a time. Thin bars at the top (like stories) show which
 * one is on screen. The frame keeps the posters' shape and fits the screen height, so the code is never cut off.
 */
function Codes() {useLang();
  const [at, setAt] = useState(0);
  const dark = POSTERS[at].dark;
  return (
    <div className="relative mx-auto w-[min(100%,calc(92dvh*0.5625))] supports-[width:round(down,1px,1px)]:w-[round(down,min(100%,calc(92dvh*0.5625)),1px)]">
      <div
        onScroll={(e) => setAt(Math.round(Math.abs(e.currentTarget.scrollLeft) / Math.max(1, e.currentTarget.clientWidth)))}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {POSTERS.map((p) => (
          <Poster key={p.label} p={p} />
        ))}
      </div>
      {/* A soft shade behind the bars and the X, so they read on the sky and on black. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/30 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute start-4 end-16 top-[18px] z-30 flex gap-1.5">
        {POSTERS.map((p, i) => (
          <span key={p.label} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i === at ? "bg-white" : "bg-white/45")} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{tr("qr.codeFor", { site: POSTERS[at].label })}</p>
      <div className="absolute inset-x-4 bottom-[max(16px,env(safe-area-inset-bottom))] z-30">
        <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={cn("b primary big w-full cursor-pointer gap-3", dark && "ring-1 ring-white/55")}>
          <T k="common.close" />
        </button>
      </div>
    </div>
  );
}
