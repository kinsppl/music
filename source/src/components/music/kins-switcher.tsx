"use client";

/*
 * The Kinsmusic logo, top left, in a glass pill with a chevron: opens the Kins products switcher.
 * Phones: a liquid glass bottom sheet. Desktop (768px and up): a glass dropdown under the pill.
 * Each product shows its 3D logo as it is (transparent, soft shadow); products without one yet show a grey placeholder of the same size.
 * No title and no Kinsmusic item: the sheet is only the places you can go.
 */
import { ChevronDown } from "lucide-react"; // no design-system chevron-down yet
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { LIGHT_GLASS } from "@/components/music/glass";
import { cn } from "@/lib/format";
import { T, tr, useLang } from "@/lib/i18n";

// Kinsmusic is left out: you are already on it.
type Product = { name: string; href: string; logo?: string };
const PRODUCTS: Product[] = [
  { name: "Kinsppl", href: "https://kinsppl.com/" },
  { name: "Kinshop", href: "https://shop.kinsppl.com/" },
  { name: "Kinsocial", href: "https://social.kinsppl.com/" },
  { name: "Kinspuzzle", href: "https://puzzle.kinsppl.com/" },
  { name: "Kinscoin", href: "https://coin.kinsppl.com/" },
  { name: "Kinship", href: "https://kinship.kinsppl.com/" },
];

/*
 * Stand-in shapes until the real 3D logos arrive: soft, lit shapes that hint at each product.
 * Kinsppl: two people (spheres). Kinshop: a bag. Kinsocial: a chat bubble. Kinspuzzle: a puzzle piece. Kinscoin: a coin.
 * Each is a 60x60 SVG with its own light and shadow, so it reads as 3D on the glass.
 */
function Shape({ name }: { name: string }) {
  const id = name.toLowerCase();
  const ball = (cx: number, cy: number, r: number, a: string, b: string, k: string) => (
    <>
      <defs>
        <radialGradient id={`${id}-${k}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-${k})`} />
    </>
  );
  const grad = (k: string, a: string, b: string) => (
    <defs>
      <linearGradient id={`${id}-${k}`} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stopColor={a} />
        <stop offset="1" stopColor={b} />
      </linearGradient>
    </defs>
  );
  switch (name) {
    case "Kinsppl":
      return (
        <svg viewBox="0 0 60 60" className="size-full">
          {ball(22, 24, 11, "#8fb2ff", "#1d3f9a", "a")}
          {ball(40, 27, 9, "#c3d4ff", "#3b62c4", "b")}
          {grad("c", "#4f77e0", "#14307e")}
          <path d="M6 54c0-10 7.5-17 16-17s16 7 16 17z" fill={`url(#${id}-c)`} />
          <path d="M30 54c1-8 5.5-13.5 10-13.5S53 46 54 54z" fill="#5b80dc" opacity=".9" />
        </svg>
      );
    case "Kinshop":
      return (
        <svg viewBox="0 0 60 60" className="size-full">
          {grad("a", "#ff9fc3", "#b8285c")}
          <path d="M21 22v-4a9 9 0 0 1 18 0v4" fill="none" stroke="#8f1f49" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="10" y="20" width="40" height="34" rx="9" fill={`url(#${id}-a)`} />
          <rect x="15" y="24" width="30" height="7" rx="3.5" fill="#fff" opacity=".35" />
        </svg>
      );
    case "Kinsocial":
      return (
        <svg viewBox="0 0 60 60" className="size-full">
          {grad("a", "#7fe0be", "#0f6e56")}
          <path d="M30 8c13.8 0 24 8.7 24 20s-10.2 20-24 20c-2.6 0-5-.3-7.3-.9L12 53l2.6-10.2C9.4 39.2 6 34 6 28 6 16.7 16.2 8 30 8z" fill={`url(#${id}-a)`} />
          <circle cx="20" cy="28" r="3.2" fill="#fff" />
          <circle cx="30" cy="28" r="3.2" fill="#fff" />
          <circle cx="40" cy="28" r="3.2" fill="#fff" />
          <ellipse cx="24" cy="16" rx="9" ry="3.5" fill="#fff" opacity=".35" />
        </svg>
      );
    case "Kinspuzzle":
      return (
        <svg viewBox="0 0 60 60" className="size-full">
          {grad("a", "#b3adff", "#4a40b0")}
          {/* A puzzle piece: a square with a knob on top and on the right. */}
          <path d="M10 18h12a6 6 0 1 1 12 0h12v12a6 6 0 1 1 0 12v12H10z" fill={`url(#${id}-a)`} stroke="#3c3489" strokeWidth="1" strokeLinejoin="round" />
          <path d="M14 22h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".45" />
        </svg>
      );
    case "Kinship": // two people whose bodies join into one heart
      return (
        <svg viewBox="0 0 60 60" className="size-full">
          <defs><radialGradient id={`${id}-a`} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#ffd0a1"/><stop offset="1" stopColor="#e8720c"/></radialGradient></defs><circle cx="17.5" cy="11.5" r="7.5" fill={`url(#${id}-a)`}/><defs><radialGradient id={`${id}-b`} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#ffb27a"/><stop offset="1" stopColor="#c2570c"/></radialGradient></defs><circle cx="42.5" cy="11.5" r="7.5" fill={`url(#${id}-b)`}/><defs><linearGradient id={`${id}-c`} gradientUnits="userSpaceOnUse" x1="20" y1="20" x2="36" y2="56"><stop offset="0" stopColor="#ffb066"/><stop offset="1" stopColor="#e8720c"/></linearGradient></defs><defs><linearGradient id={`${id}-d`} gradientUnits="userSpaceOnUse" x1="20" y1="20" x2="36" y2="56"><stop offset="0" stopColor="#ff9450"/><stop offset="1" stopColor="#b34700"/></linearGradient></defs><path d="M30 56C16 47.500 6 39.500 6 31c0-6.500 5-10.500 11-10.500 6 0 10.500 3.500 13 8.500z" fill={`url(#${id}-c)`}/><path d="M30 56c14-8.500 24-16.500 24-25 0-6.500-5-10.500-11-10.500-6 0-10.500 3.500-13 8.500z" fill={`url(#${id}-d)`}/><path d="M11 30c.5-3 2.500-4.700 5.500-5" fill="none" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" opacity=".5"/>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 60 60" className="size-full">
          {grad("a", "#b8730e", "#7a4806")}
          <ellipse cx="30" cy="33" rx="23" ry="23" fill={`url(#${id}-a)`} />
          {ball(30, 30, 23, "#ffe39a", "#d99a1e", "b")}
          <circle cx="30" cy="30" r="16.5" fill="none" stroke="#b9800f" strokeWidth="2" opacity=".7" />
          <text x="30" y="37" textAnchor="middle" fontSize="20" fontWeight="700" fill="#a46a08" fontFamily="Georgia, serif">k</text>
        </svg>
      );
  }
}

function Logo({ p, size }: { p: Product; size: string }) {
  return p.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- small static logos
    <img src={p.logo} alt="" className={cn(size, "object-contain drop-shadow-[0_6px_8px_rgb(0_0_0/0.22)]")} />
  ) : (
    <span aria-hidden className={cn(size, "block drop-shadow-[0_6px_8px_rgb(0_0_0/0.22)]")}>
      <Shape name={p.name} />
    </span>
  );
}

/** One product: its 3D logo as it is, the name under it. */
function Item({ p, compact = false }: { p: Product; compact?: boolean }) {
  return (
    <a href={p.href} className="flex w-[calc((100%-16px)/3)] flex-col items-center gap-2 rounded-[18px] px-1 py-2.5 hover:bg-black/[0.04] active:opacity-60">
      <Logo p={p} size={compact ? "size-12" : "size-[60px]"} />
      <span className="text-[14px] leading-[18px] font-semibold text-ink">{p.name}</span>
    </a>
  );
}

function Grid({ compact = false }: { compact?: boolean }) {
  return (
    // Three a row; the last row is centred.
    <nav aria-label={tr("kins.title")} className="flex flex-wrap justify-center gap-x-2 gap-y-1">
      {PRODUCTS.map((p) => (
        <Item key={p.name} p={p} compact={compact} />
      ))}
    </nav>
  );
}

const PILL = cn(LIGHT_GLASS, "flex h-11 shrink-0 items-center gap-1.5 rounded-full ps-3.5 pe-2.5 active:opacity-70 md:h-12 max-[349px]:gap-[3px] max-[349px]:ps-2.5 max-[349px]:pe-1.5");

function Face() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small static logo */}
      <img src="/preview/brand/kinsmusic-wordmark-pill.png" alt="Kinsmusic" width={111} height={27} className="h-[27px] w-auto max-[349px]:h-[22px] md:h-[30px]" />
      <ChevronDown aria-hidden className="size-[18px] text-[#000d33]/70" strokeWidth={2.4} />
    </>
  );
}

export function KinsSwitcher() {useLang();
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 768px)");
    const on = () => setDesktop(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  if (desktop) return <Dropdown />;
  return (
    <BottomSheetTile glass label={tr("kins.title")} className={PILL} sheet={<SheetBody />}>
      <Face />
    </BottomSheetTile>
  );
}

function SheetBody() {
  return (
    <div className="flex flex-col gap-4">
      <Grid />
      <div className="sticky bottom-0 z-10 -mx-4 px-4 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className="b primary big w-full cursor-pointer">
          <T k="common.close" />
        </button>
      </div>
    </div>
  );
}

function Dropdown() {
  const [open, setOpen] = useState(false);
  // Pinned to the screen under the pill, outside the top bar, so nothing on the page can sit on top of it.
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && !panel.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={root} className="relative">
      <button type="button" aria-haspopup="true" aria-expanded={open} aria-label={tr("kins.title")} onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ top: r.bottom + 10, left: r.left });
          setOpen((v) => !v);
        }} className={PILL}>
        <Face />
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={panel} style={{ top: pos.top, left: pos.left }} className="kp-glass-sheet fixed z-[60] w-[360px] rounded-[24px] bg-[rgb(248_248_252/0.9)]! p-3">
            <Grid compact />
          </div>,
          document.body,
        )}
    </div>
  );
}
