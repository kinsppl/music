"use client";

import { T, tr, useLang } from "@/lib/i18n";
// The QR button beside the profile circle: opens a sheet with the site's QR code, so a friend can scan it.
import { QrCode } from "lucide-react"; // no design-system icon for a QR code yet
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { GLASS, TOP_CIRCLE } from "@/components/music/glass";
import { useState } from "react";
import { cn } from "@/lib/format";

/** https://music.kinsppl.com as a QR code (25x25 squares), drawn here so it stays sharp at any size. */
const QR_SIZE = 25;
const QR_PATH = "M0 0h7v1h-7zM8 0h4v1h-4zM14 0h1v1h-1zM16 0h1v1h-1zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM13 1h2v1h-2zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h4v1h-4zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h4v1h-4zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM11 4h2v1h-2zM15 4h2v1h-2zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h2v1h-2zM13 5h1v1h-1zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h7v1h-7zM8 7h3v1h-3zM12 7h1v1h-1zM14 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM9 8h1v1h-1zM11 8h2v1h-2zM14 8h3v1h-3zM18 8h1v1h-1zM21 8h1v1h-1zM23 8h2v1h-2zM1 9h1v1h-1zM3 9h2v1h-2zM9 9h1v1h-1zM11 9h1v1h-1zM14 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM23 9h1v1h-1zM0 10h2v1h-2zM4 10h3v1h-3zM14 10h1v1h-1zM16 10h1v1h-1zM19 10h2v1h-2zM0 11h1v1h-1zM2 11h1v1h-1zM5 11h1v1h-1zM9 11h2v1h-2zM12 11h2v1h-2zM15 11h3v1h-3zM20 11h3v1h-3zM0 12h1v1h-1zM3 12h2v1h-2zM6 12h2v1h-2zM9 12h1v1h-1zM12 12h3v1h-3zM17 12h2v1h-2zM20 12h1v1h-1zM22 12h3v1h-3zM1 13h3v1h-3zM7 13h3v1h-3zM11 13h1v1h-1zM13 13h4v1h-4zM18 13h3v1h-3zM24 13h1v1h-1zM1 14h2v1h-2zM4 14h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM13 14h2v1h-2zM16 14h1v1h-1zM20 14h1v1h-1zM22 14h2v1h-2zM0 15h1v1h-1zM2 15h2v1h-2zM5 15h1v1h-1zM8 15h1v1h-1zM10 15h1v1h-1zM12 15h1v1h-1zM16 15h2v1h-2zM19 15h2v1h-2zM24 15h1v1h-1zM3 16h1v1h-1zM5 16h2v1h-2zM11 16h1v1h-1zM13 16h12v1h-12zM8 17h2v1h-2zM16 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM24 17h1v1h-1zM0 18h7v1h-7zM8 18h1v1h-1zM10 18h1v1h-1zM13 18h2v1h-2zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM22 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h5v1h-5zM14 19h1v1h-1zM16 19h1v1h-1zM20 19h1v1h-1zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h1v1h-1zM11 20h1v1h-1zM14 20h1v1h-1zM16 20h6v1h-6zM24 20h1v1h-1zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM8 21h1v1h-1zM10 21h2v1h-2zM16 21h3v1h-3zM20 21h5v1h-5zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM8 22h7v1h-7zM17 22h2v1h-2zM20 22h1v1h-1zM22 22h2v1h-2zM0 23h1v1h-1zM6 23h1v1h-1zM11 23h4v1h-4zM18 23h1v1h-1zM20 23h1v1h-1zM22 23h1v1h-1zM0 24h7v1h-7zM8 24h2v1h-2zM11 24h4v1h-4zM17 24h8v1h-8z";

/** Revival Party: the same link as the QR code Jaywhy gave (https://revival-in-toronto.vercel.app/), 29x29 squares. */
const REVIVAL_SIZE = 29;
const REVIVAL_PATH = "M0 0h7v1h-7zM8 0h2v1h-2zM14 0h1v1h-1zM16 0h5v1h-5zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h2v1h-2zM14 1h1v1h-1zM18 1h1v1h-1zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h1v1h-1zM12 2h2v1h-2zM16 2h1v1h-1zM18 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM11 3h3v1h-3zM15 3h3v1h-3zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h7v1h-7zM19 4h1v1h-1zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM11 5h1v1h-1zM14 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h4v1h-4zM17 7h1v1h-1zM19 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM13 8h1v1h-1zM16 8h3v1h-3zM22 8h1v1h-1zM25 8h1v1h-1zM27 8h2v1h-2zM0 9h1v1h-1zM3 9h3v1h-3zM7 9h1v1h-1zM9 9h3v1h-3zM13 9h1v1h-1zM16 9h1v1h-1zM19 9h2v1h-2zM22 9h3v1h-3zM28 9h1v1h-1zM2 10h1v1h-1zM6 10h2v1h-2zM10 10h2v1h-2zM13 10h1v1h-1zM17 10h2v1h-2zM20 10h2v1h-2zM26 10h2v1h-2zM0 11h1v1h-1zM2 11h1v1h-1zM8 11h4v1h-4zM15 11h1v1h-1zM19 11h2v1h-2zM24 11h1v1h-1zM28 11h1v1h-1zM0 12h2v1h-2zM4 12h3v1h-3zM10 12h1v1h-1zM14 12h1v1h-1zM17 12h1v1h-1zM20 12h1v1h-1zM25 12h2v1h-2zM0 13h2v1h-2zM3 13h3v1h-3zM7 13h1v1h-1zM9 13h3v1h-3zM14 13h2v1h-2zM19 13h1v1h-1zM22 13h1v1h-1zM26 13h3v1h-3zM1 14h1v1h-1zM3 14h4v1h-4zM9 14h3v1h-3zM13 14h1v1h-1zM16 14h5v1h-5zM22 14h1v1h-1zM24 14h1v1h-1zM26 14h3v1h-3zM0 15h1v1h-1zM4 15h1v1h-1zM9 15h3v1h-3zM14 15h3v1h-3zM20 15h1v1h-1zM23 15h2v1h-2zM27 15h1v1h-1zM2 16h1v1h-1zM4 16h3v1h-3zM9 16h1v1h-1zM12 16h1v1h-1zM14 16h2v1h-2zM19 16h3v1h-3zM24 16h2v1h-2zM27 16h1v1h-1zM2 17h1v1h-1zM4 17h1v1h-1zM9 17h4v1h-4zM14 17h2v1h-2zM17 17h1v1h-1zM23 17h1v1h-1zM25 17h3v1h-3zM0 18h1v1h-1zM3 18h1v1h-1zM6 18h1v1h-1zM10 18h1v1h-1zM12 18h6v1h-6zM22 18h3v1h-3zM26 18h1v1h-1zM9 19h6v1h-6zM16 19h2v1h-2zM19 19h1v1h-1zM26 19h1v1h-1zM1 20h1v1h-1zM3 20h5v1h-5zM10 20h2v1h-2zM13 20h2v1h-2zM16 20h3v1h-3zM20 20h7v1h-7zM8 21h1v1h-1zM16 21h1v1h-1zM20 21h1v1h-1zM24 21h5v1h-5zM0 22h7v1h-7zM8 22h1v1h-1zM10 22h1v1h-1zM12 22h1v1h-1zM14 22h1v1h-1zM16 22h1v1h-1zM18 22h3v1h-3zM22 22h1v1h-1zM24 22h2v1h-2zM27 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM8 23h1v1h-1zM13 23h4v1h-4zM20 23h1v1h-1zM24 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM9 24h1v1h-1zM15 24h1v1h-1zM17 24h1v1h-1zM20 24h5v1h-5zM26 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM8 25h1v1h-1zM11 25h2v1h-2zM15 25h3v1h-3zM19 25h2v1h-2zM23 25h3v1h-3zM28 25h1v1h-1zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM8 26h5v1h-5zM14 26h1v1h-1zM16 26h1v1h-1zM18 26h3v1h-3zM23 26h1v1h-1zM26 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM10 27h3v1h-3zM14 27h1v1h-1zM20 27h1v1h-1zM22 27h1v1h-1zM25 27h1v1h-1zM27 27h1v1h-1zM0 28h7v1h-7zM8 28h3v1h-3zM12 28h3v1h-3zM16 28h1v1h-1zM18 28h4v1h-4zM23 28h1v1h-1zM25 28h1v1h-1zM27 28h1v1h-1z";

/**
 * The posters in the sheet, in order. Each one fills the whole sheet, like a story. Both use the same stack, measured
 * from the top, so nothing moves as you swipe and the bottom of the picture stays open: the logo (same width on both, same bottom line), the tagline, the
 * code (as big as the screen allows, with the same space above and below it), the address, then Close. The pictures
 * are the art with the old logo, tagline and code taken out; everything on top is drawn by the page, so it stays sharp.
 */
const POSTERS = [
  {
    label: "music.kinsppl.com",
    href: "https://music.kinsppl.com",
    img: "/preview/posters/kinsppl.webp",
    // Pinned to the bottom, so the picnic faces sit in the open space under the code.
    imgClass: "object-bottom",
    anchor: 0,
    logo: "/preview/posters/kinsppl-logo.webp",
    logoName: "kinsppl",
    tagline: "Experience Everything",
    // Navy words with a soft white glow, so they stay clear on the leaves and the sky.
    ink: "text-[#0d1f4d] [text-shadow:0_0_4px_rgb(255_255_255/0.95),0_0_12px_rgb(255_255_255/0.8)]",
    size: QR_SIZE,
    path: QR_PATH,
    fg: "#0d1f4d",
    dark: false,
  },
  {
    label: "revivalparty.io",
    // The same page the code opens.
    href: "https://revival-in-toronto.vercel.app/",
    img: "/preview/posters/revival.webp",
    imgClass: "object-top",
    // Moved down so the dove sits where the picnic sits on the kinsppl poster (see DOVE_DROP).
    anchor: 1,
    logo: "/preview/posters/revival-logo.webp",
    logoName: "Revival",
    tagline: "Surrender Room",
    ink: "text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.9)]",
    size: REVIVAL_SIZE,
    path: REVIVAL_PATH,
    fg: "#ececec",
    dark: true,
  },
] as const;
/**
 * One type system for both posters, under the logo: the tagline is the event line, in small capitals with light letter
 * spacing, about as wide as the logo; the address is the quiet line, a little smaller, in regular case. Only the color
 * changes per poster.
 */
const TAGLINE = "text-[3.9cqw] leading-none font-semibold tracking-[0.08em] uppercase";
const ADDRESS = "text-[3.6cqw] leading-none font-medium tracking-[0.02em] opacity-90";

/**
 * Where the Revival art sits. Both pictures are shown at the same scale, just covering the poster (nothing is
 * enlarged). On kinsppl the art ends at the bottom edge, so the kids' heads start 25.5% of the art's height above it.
 * The dove (with its glow) starts at 27% of the Revival art, so moving that art down by 47.5% of its height puts the
 * dove's top on the same line as the kids' heads: the same spot, the same size, the head above Close, the body behind.
 */
const ART_W = "max(100cqw, (100cqh + 4rem) * 0.5625)";
const DOVE_DROP = 0.475;

/** One poster. The code is drawn straight on the picture: navy on the Kinsppl sky, light grey on the Revival black. */
function Poster({ p }: { p: (typeof POSTERS)[number] }) {
  return (
    <div className="relative flex h-full w-full shrink-0 snap-center flex-col overflow-hidden pt-16 [container-type:size]">
      {p.anchor ? (
        // eslint-disable-next-line @next/next/no-img-element -- static poster art, moved down so the dove sits where the picnic does
        <img src={p.img} alt="" className="absolute left-1/2 aspect-[9/16] max-w-none -translate-x-1/2" style={{ width: `calc(${ART_W})`, bottom: `calc(${ART_W} / 0.5625 * ${-DOVE_DROP})` }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- static poster art
        <img src={p.img} alt="" className={cn("absolute inset-0 size-full object-cover", p.imgClass)} />
      )}
      {/* The stack starts under the story bars: logo, tagline, address, then the code. Its gaps are the same on both
          posters, so the code sits in the same spot as you swipe. */}
      <div className="relative flex flex-col items-center">
        {/* Same box for both logos (the height of the taller one), with each logo on its bottom line. A soft light haze
            keeps the navy logo clear of the leaves. */}
        <div className="relative flex h-[calc(56cqw/3.06)] w-full flex-col items-center justify-end">
          {!p.dark && <span aria-hidden className="absolute inset-x-[16%] -top-[10%] -bottom-[60%] rounded-full bg-white/45 blur-[18px]" />}
          {/* eslint-disable-next-line @next/next/no-img-element -- the official logo */}
          <img src={p.logo} alt={p.logoName} data-guide="logo" className="relative block w-[56cqw]" />
        </div>
        <p data-guide="tagline" className={cn("relative mt-[2.2cqh] ps-[0.08em] text-center", TAGLINE, p.ink)}>
          {p.tagline}
        </p>
        {/* The address is a link: it opens the same page as the code, in a new tab. */}
        <p data-guide="url" className={cn("relative mt-[1.4cqh] text-center", ADDRESS, p.ink)}>
          <a href={p.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-[3px]">
            {p.label}
          </a>
        </p>
        <div data-guide="code" className="relative mt-[3.6cqh] size-[min(74cqw,42cqh)]">
          {/* A soft haze behind the code (light on Kinsppl, dark on Revival), so the trees or the clouds under it don't confuse a camera. */}
          <span aria-hidden className={cn("absolute -inset-[6%] rounded-[12%] blur-[12px]", p.dark ? "bg-black/80" : "bg-white/60")} />
          <svg viewBox={`0 0 ${p.size} ${p.size}`} shapeRendering="crispEdges" role="img" aria-label={tr("qr.codeFor", { site: p.label })} className="relative block size-full">
            <path d={p.path} fill={p.fg} />
          </svg>
        </div>
      </div>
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
 * one is on screen. The sheet is the full 92% of the screen height, so the code can be as big as possible.
 */
function Codes() {useLang();
  const [at, setAt] = useState(0);
  return (
    <div className="relative h-[92dvh] w-full">
      <div
        onScroll={(e) => setAt(Math.round(Math.abs(e.currentTarget.scrollLeft) / Math.max(1, e.currentTarget.clientWidth)))}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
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
        <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} data-guide="close" className={cn(GLASS, "flex h-[54px] w-full cursor-pointer items-center justify-center rounded-full text-[17px] font-semibold active:scale-[0.98]")}>
          <T k="common.close" />
        </button>
      </div>
    </div>
  );
}
