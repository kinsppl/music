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
import { cn } from "@/lib/format";
import { T, tr, useLang } from "@/lib/i18n";

// Kinsmusic is left out: you are already on it.
type Product = { name: string; href: string; logo?: string };
const PRODUCTS: Product[] = [
  { name: "Kinsppl", href: "https://kinsppl.com/", logo: "/preview/logos/kinsppl-3d.webp" },
  { name: "Kinshop", href: "https://shop.kinsppl.com/" },
  { name: "Kinsocial", href: "https://social.kinsppl.com/" },
  { name: "Kinsdesign", href: "https://design.kinsppl.com/", logo: "/preview/logos/kinsdesign.png" },
  { name: "Kinscoin", href: "https://coin.kinsppl.com/", logo: "/preview/logos/kinscoin-3d.png" },
];

function Logo({ p, size }: { p: Product; size: string }) {
  return p.logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- small static logos
    <img src={p.logo} alt="" className={cn(size, "object-contain drop-shadow-[0_6px_8px_rgb(0_0_0/0.22)]")} />
  ) : (
    // Placeholder until the 3D logo exists: same size, so the spacing is final.
    <span aria-hidden className={cn(size, "block rounded-[22%] bg-[linear-gradient(145deg,#e9e9ef,#cfd0d8)] text-[13px] font-semibold text-black/35 shadow-[0_4px_12px_rgb(0_0_0/0.12)]")} />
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

const PILL = "glass-pill relative h-11! gap-1.5! ps-3.5! pe-2.5! text-ink!";

function Face() {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small static logo */}
      <img src="/preview/brand/kinsmusic-wordmark-2.png" alt="Kinsmusic" width={115} height={18} className="h-[17px] w-auto max-[349px]:h-[14px] md:h-[19px]" />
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
    <BottomSheetTile glass label={tr("kins.title")} className={cn(PILL, "kp-glass-light cursor-pointer")} sheet={<SheetBody />}>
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
        }} className={cn(PILL, "kp-glass-light cursor-pointer")}>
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
