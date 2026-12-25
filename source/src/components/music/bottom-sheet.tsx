"use client";

import { cn } from "@/lib/format";
import { tr, useLang } from "@/lib/i18n";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { ChevronLeft, X } from "@/components/icons";
import { slideDownOnClose, slideUp } from "@/components/music/sheet-motion";

/** Behind every bottom sheet: the page is blurred and dimmed, so the eye goes to the sheet. */
export const SHEET_BACKDROP = "backdrop:backdrop-blur-[10px]";

/** Lets what is inside a sheet show a back button in the sheet's own top row, lined up with Close. */
const SheetBack = createContext<(back: (() => void) | null) => void>(() => {});

/** Shows a back button in the top row of the sheet while `back` is set; hides it when `back` is null. */
// A step inside the sheet can stop it from closing (return true) to ask something first.
const SheetGuard = createContext<(guard: (() => boolean) | null) => void>(() => {});
export function useSheetGuard(guard: (() => boolean) | null) {
  const set = useContext(SheetGuard);
  useEffect(() => {
    set(guard);
    return () => set(null);
  }, [guard, set]);
}

export function useSheetBack(back: (() => void) | null) {
  const set = useContext(SheetBack);
  useEffect(() => {
    set(back);
    return () => set(null);
  }, [set, back]);
}

/**
 * A tile that opens a bottom sheet. On phones the sheet slides up from the
 * bottom edge and fills most of the screen; from tablets up it opens as a
 * centred card. `children` is what the tile looks like, `sheet` is what is
 * inside the sheet. It is a native dialog, so Escape closes it and the
 * keyboard stays inside while it is open.
 */
export function BottomSheetTile({
  label,
  className,
  sheet,
  children,
  triggerRef,
  onOpen,
  glass = false,
  bare = false,
  navy = false,
  photo = false,
}: {
  label: string;
  className?: string;
  sheet: ReactNode;
  children: ReactNode;
  /** Lets other code open the sheet by clicking the button (for example a hidden one). */
  triggerRef?: Ref<HTMLButtonElement>;
  /** Runs each time the sheet opens. */
  onOpen?: () => void;
  /** Liquid glass sheet: see-through, blurred, for menus that sit on top of the page. */
  glass?: boolean;
  /** Full-bleed sheet: no padding, no grabber, the X floats over the content (for a picture that fills the sheet). */
  bare?: boolean;
  /** The Kinsppl primary navy sheet with white text (the welcome sheet, so the moving bunny's cut-out edge doesn't show). */
  navy?: boolean;
  /** The sheet starts with a picture: the top row is tall enough for the X to sit above it, not on it. */
  photo?: boolean;
}) {useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const [back, setBack] = useState<(() => void) | null>(null);
  const register = useCallback((fn: (() => void) | null) => setBack(() => fn), []);
  const guard = useRef<(() => boolean) | null>(null);
  const registerGuard = useCallback((fn: (() => boolean) | null) => {
    guard.current = fn;
  }, []);

  // When the phone keyboard opens, keep the sheet sitting right on top of it (the visible part of
  // the screen shrinks; the sheet follows it), so a search box at the bottom of the sheet stays in view.
  const followKeyboard = useRef<(() => void) | null>(null);
  function trackKeyboard(on: boolean) {
    const vv = window.visualViewport;
    const el = dialog.current;
    if (!vv || !el) return;
    if (followKeyboard.current) {
      vv.removeEventListener("resize", followKeyboard.current);
      vv.removeEventListener("scroll", followKeyboard.current);
      followKeyboard.current = null;
    }
    if (!on || window.matchMedia("(min-width: 768px)").matches) {
      el.style.bottom = "";
      el.style.maxHeight = "";
      return;
    }
    const follow = () => {
      const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.bottom = covered ? `${covered}px` : "";
      el.style.maxHeight = covered ? `${Math.round(vv.height * 0.94)}px` : "";
    };
    followKeyboard.current = follow;
    vv.addEventListener("resize", follow);
    vv.addEventListener("scroll", follow);
    follow();
  }

  function open() {
    onOpen?.();
    const el = dialog.current;
    if (!el || el.open) return;
    el.showModal();
    // The browser puts focus on the first button (the X) and draws a focus box around it. Focus the
    // sheet itself instead, so no box shows on any sheet; keyboard users still tab from there.
    el.focus({ preventScroll: true });
    trackKeyboard(true);
    document.body.style.overflow = "hidden";
    slideUp(el);
  }

  // Every way of closing (X, Close buttons, a tap outside, Escape, code) slides the sheet back down.
  useEffect(() => {
    const el = dialog.current;
    return el ? slideDownOnClose(el) : undefined;
  }, []);

  function close() {
    if (guard.current?.()) return;
    dialog.current?.close();
  }

  return (
    <>
      <button ref={triggerRef} type="button" onClick={open} aria-haspopup="dialog" aria-label={label} className={className}>
        {children}
      </button>
      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-label={label}
        onClose={() => {
          document.body.style.overflow = "";
          trackKeyboard(false);
        }}
        onCancel={(e) => {
          // Escape: ask the step first, like the close button.
          if (guard.current?.()) e.preventDefault();
        }}
        // A tap on the dimmed area outside the sheet closes it.
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        className={cn("fixed inset-x-0 top-auto bottom-0 m-0 outline-none max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] p-0 text-ink shadow-[0_-8px_40px_rgb(0_0_0/0.25)] md:inset-0 md:m-auto md:h-fit md:max-h-[88dvh] md:max-w-[560px] md:rounded-[28px]", SHEET_BACKDROP, bare ? "overflow-hidden bg-black backdrop:bg-black/55 md:max-w-[440px]" : glass ? "kp-glass-sheet backdrop:bg-black/35" : navy ? "bg-[#000d33] text-white backdrop:bg-black/55" : "bg-app backdrop:bg-black/55")}
      >
        <SheetHeader onClose={close} back={back} glass={glass || navy} bare={bare} navy={navy} tall={photo} />
        <SheetGuard.Provider value={registerGuard}>
        <SheetBack.Provider value={register}>
          {bare ? sheet : <div className="flex flex-col gap-8 px-4 pt-2 pb-[max(24px,env(safe-area-inset-bottom))]">{sheet}</div>}
        </SheetBack.Provider>
        </SheetGuard.Provider>
      </dialog>
    </>
  );
}

/**
 * The one round button for the X and the back arrow, on every sheet and card: the Kinsppl secondary button (the lit pill), 40 px,
 * the same as the round buttons in History. Use this instead of styling a new one, so they all look alike on any background.
 */
export function SheetCircle({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn("filter-pill lit-pill size-10 shrink-0 cursor-pointer p-0! text-ink", className, className?.includes("absolute") && "absolute!")}>
      {children}
    </button>
  );
}

/** The one title for every bottom sheet: 20 px, semibold. Use this instead of a new heading style. */
export function SheetTitle({ className, children }: { className?: string; children: ReactNode }) {
  return <h2 className={cn("text-[20px] leading-[26px] font-semibold tracking-[-0.02em]", className)}>{children}</h2>;
}

/** The one place for a sheet's main button: it stays at the bottom of the sheet while the rest scrolls behind it. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 bg-[linear-gradient(to_top,var(--color-app)_calc(100%-12px),transparent)] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">{children}</div>;
}

/** The one Close button for every bottom sheet: the Kinsppl primary button, full width, last on the sheet. */
export function SheetClose({ navy = false }: { /** On the navy sheet: the glass pill, because the navy button would not show. */ navy?: boolean } = {}) {
  useLang();
  return (
    <button type="button" data-guide="close" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className={navy ? "glass-pill h-[53px]! w-full text-[16px]! font-semibold!" : "b primary big w-full cursor-pointer"}>
      {tr("common.close")}
    </button>
  );
}

/**
 * The top of every bottom sheet: the grabber bar, an optional Back and the X. Dragging down
 * anywhere on it moves the sheet with the finger; letting go far enough (or with a quick flick)
 * closes it, otherwise it springs back. This follows Apple's sheets: people expect to swipe down to dismiss.
 */
export function SheetHeader({ onClose, back, glass = false, bare = false, navy = false, tall = false }: { onClose: () => void; back?: (() => void) | null; glass?: boolean; bare?: boolean; navy?: boolean; tall?: boolean }) {
  useLang();
  const drag = useRef<{ y: number; t: number; dy: number; el: HTMLElement } | null>(null);
  const settle = (el: HTMLElement, to: string, done?: () => void) => {
    el.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
    el.style.transform = to;
    window.setTimeout(() => {
      el.style.transition = "";
      if (done) done();
      el.style.transform = "";
    }, 230);
  };
  return (
    <div
      data-top-bar
      className={cn("top-0 z-10 flex touch-none items-start justify-center px-4 pt-3 pb-2 select-none", !bare && (tall || back) && "h-[60px]", bare ? "absolute inset-x-0 z-20 h-12 bg-transparent" : "sticky", !bare && (glass ? "bg-transparent" : "bg-app/90 backdrop-blur-md"))}
      onPointerDown={(e) => {
        const el = e.currentTarget.closest("dialog");
        if (!el || (e.target as HTMLElement).closest("button")) return;
        drag.current = { y: e.clientY, t: performance.now(), dy: 0, el };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.dy = Math.max(0, e.clientY - d.y);
        d.el.style.transition = "none";
        d.el.style.transform = `translateY(${d.dy}px)`;
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        const fast = d.dy / Math.max(1, performance.now() - d.t) > 0.5;
        if (d.dy > 110 || (fast && d.dy > 30)) settle(d.el, "translateY(100%)", onClose);
        else settle(d.el, "translateY(0)");
      }}
      onPointerCancel={() => {
        const d = drag.current;
        drag.current = null;
        if (d) settle(d.el, "translateY(0)");
      }}
    >
      {back && (
        <SheetCircle label={tr("common.back")} onClick={back} className="absolute top-3 start-4">
          <ChevronLeft className="size-5 rtl:-scale-x-100" aria-hidden />
        </SheetCircle>
      )}
      {!bare && <span aria-hidden className={cn("h-1.5 w-10 rounded-full", navy ? "bg-white/30" : "bg-black/20")} />}
      <SheetCircle label={tr("common.close")} onClick={onClose} className="absolute top-3 end-4">
        <X className="size-5" aria-hidden />
      </SheetCircle>
    </div>
  );
}
