"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { ChevronLeft, X } from "@/components/icons";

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
}: {
  label: string;
  className?: string;
  sheet: ReactNode;
  children: ReactNode;
  /** Lets other code open the sheet by clicking the button (for example a hidden one). */
  triggerRef?: Ref<HTMLButtonElement>;
}) {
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
    const el = dialog.current;
    if (!el || el.open) return;
    el.showModal();
    // The browser puts focus on the first button (the X) and draws a focus box around it. Focus the
    // sheet itself instead, so no box shows on any sheet; keyboard users still tab from there.
    el.focus({ preventScroll: true });
    trackKeyboard(true);
    document.body.style.overflow = "hidden";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0)" }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
  }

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
        className="fixed inset-x-0 top-auto bottom-0 m-0 outline-none max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] bg-app p-0 text-ink shadow-[0_-8px_40px_rgb(0_0_0/0.25)] backdrop:bg-black/45 md:inset-0 md:m-auto md:h-fit md:max-h-[88dvh] md:max-w-[560px] md:rounded-[28px]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-center bg-app/90 px-4 pt-3 pb-2 backdrop-blur-md">
          {back && (
            <button
              type="button"
              onClick={back}
              aria-label="Back"
              className="absolute top-2 left-3 grid size-9 cursor-pointer place-items-center text-ink active:opacity-60"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
          )}
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-black/20" />
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute top-2 right-3 grid size-9 cursor-pointer place-items-center text-ink active:opacity-60"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <SheetGuard.Provider value={registerGuard}>
        <SheetBack.Provider value={register}>
          <div className="flex flex-col gap-8 px-4 pt-2 pb-[max(24px,env(safe-area-inset-bottom))]">{sheet}</div>
        </SheetBack.Provider>
        </SheetGuard.Provider>
      </dialog>
    </>
  );
}
