"use client";

import {
  Bookmark,
  CalendarDays,
  FlaskConical,
  House,
  LogIn,
  MessageCircle,
  UserRound,
} from "lucide-react";
import { Info, Sparkles } from "@/components/icons";
import { FluidBorder, LiquidFilterDefs } from "@/components/marketing/fluid-border";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useDemo } from "@/lib/demo-store";
import { useSignedIn } from "@/lib/use-signed-in";
import { cn } from "@/lib/format";

const NAV = [
  { href: "/dashboard", label: "Home", Icon: House },
  { href: "/dashboard/saved", label: "Saved", Icon: Bookmark },
  { href: "/dashboard/messages", label: "Messages", Icon: MessageCircle },
  { href: "/dashboard/bookings", label: "Bookings", Icon: CalendarDays },
  { href: "/dashboard/profile", label: "Profile", Icon: UserRound },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/dashboard")
    return (
      pathname === "/dashboard" || pathname.startsWith("/dashboard/kinspeople")
    );
  return pathname.startsWith(href);
}

function useUnreadCount() {
  const demo = useDemo();
  return demo ? Object.values(demo.threads).filter((t) => t.unread).length : 0;
}

/** Profile photo that opens the main menu (replaces the old desktop sidebar). */
export function ProfileMenu({
  className,
  size = 48,
  align = "right",
  trigger = "photo",
}: {
  className?: string;
  size?: number;
  /** Which edge of the button the dropdown lines up with. */
  align?: "left" | "right";
  /**
   * "photo" is the round profile picture; "pill" is the same height as the tab pills, with the
   * round picture inside.
   */
  trigger?: "photo" | "pill";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const unread = useUnreadCount();
  const signedIn = useSignedIn();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Signed out: a Sign in button in place of the member's photo and unread badge.
  // While we don't know yet (first paint), an empty glass circle, so the photo never flashes.
  if (signedIn !== true && trigger === "pill") {
    const ring = "liquid-glass shadow-[0_4px_14px_-4px_rgb(0_0_0/0.2),0_1px_4px_rgb(0_0_0/0.06),inset_0_1px_1px_rgb(255_255_255/0.95),inset_0_-1px_1px_rgb(255_255_255/0.45),inset_0_0_0_0.5px_rgb(0_0_0/0.05)] flex h-12 shrink-0 items-center justify-center rounded-full md:h-[60px]";
    if (signedIn === null) return <span aria-hidden className={cn(ring, "w-12 md:w-[60px]", className)} />;
    return (
      // Button in the same liquid glass as the top bar circles, black text, and a thick moving purple ring.
      // 4px ring + 40px button = 48px on phones; 4px + 52px = 60px from md up, the top bar's height.
      <FluidBorder className={cn("fluid-border--thick shrink-0", className)}>
        <LiquidFilterDefs />
        <Link
          href={`/sign-in?next=${encodeURIComponent(pathname ?? "/dashboard")}`}
          aria-label="Sign in"
          className="flex h-10 items-center justify-center px-4 liquid-glass-clear [backdrop-filter:blur(12px)]! [-webkit-backdrop-filter:blur(12px)]! rounded-full text-black shadow-[0_4px_14px_-4px_rgb(0_0_0/0.2),0_1px_4px_rgb(0_0_0/0.06),inset_0_1px_1px_rgb(255_255_255/0.95),inset_0_-1px_1px_rgb(255_255_255/0.45)] active:scale-95 sm:px-5 md:h-[52px] md:px-6"
        >
          <span className="text-[15px] font-semibold tracking-[-0.01em] md:text-[17px]">Sign in</span>
        </Link>
      </FluidBorder>
    );
  }

  return (
    <div ref={ref} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
        style={trigger === "pill" ? undefined : { width: size, height: size }}
        className={cn(
          "relative active:opacity-70",
          trigger === "photo" &&
            "block overflow-hidden rounded-full border-[3px] border-white shadow-[0_2px_8px_rgb(0_0_0/0.18)]",
          // Liquid glass, the same height as the glass tab bar next to it (48px on phones, 60px from md up).
          trigger === "pill" &&
            "liquid-glass flex size-12 items-center justify-center rounded-full p-0 shadow-[0_4px_14px_-4px_rgb(0_0_0/0.2),0_1px_4px_rgb(0_0_0/0.06),inset_0_1px_1px_rgb(255_255_255/0.95),inset_0_-1px_1px_rgb(255_255_255/0.45),inset_0_0_0_0.5px_rgb(0_0_0/0.05)] md:size-[60px]",
        )}
      >
        {trigger === "pill" ? (
          <>
            <span className="relative block size-[38px] shrink-0 md:size-[48px]">
              <span className="relative block size-full overflow-hidden rounded-full">
                <Image
                  src="/music/people/me.jpg"
                  alt=""
                  fill
                  sizes={`${size}px`}
                  className="object-cover object-[50%_25%]"
                />
              </span>
              {/* On the photo's top-right corner. */}
              {unread ? (
                <Badge
                  count={unread}
                  className="pointer-events-none absolute -top-1.5 -right-1.5"
                />
              ) : null}
            </span>
          </>
        ) : (
          <Image
            src="/music/people/me.jpg"
            alt=""
            fill
            sizes={`${size}px`}
            className="object-cover object-[50%_25%]"
          />
        )}
      </button>
      {unread && trigger === "photo" ? (
        <Badge
          count={unread}
          className="pointer-events-none absolute -top-1 -right-1"
        />
      ) : null}
      {open ? (
        <nav
          aria-label="Main"
          className={cn(
            "absolute top-[calc(100%+10px)] z-50 flex w-[260px] flex-col gap-0.5 rounded-[24px] bg-white p-2 shadow-[0_8px_30px_rgb(0_0_0/0.18)]",
            align === "left" ? "left-0" : "right-0",
          )}
        >
          {NAV.filter((item) => item.href !== "/dashboard").map(
            ({ href, label, Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-full px-3.5 text-[17px] leading-[22px] tracking-[-0.02em] active:opacity-60",
                    active
                      ? "bg-black/[0.06] font-semibold text-accent"
                      : "text-ink hover:bg-black/[0.04]",
                  )}
                >
                  <Icon
                    className="size-[22px]"
                    strokeWidth={active ? 2.1 : 1.8}
                    aria-hidden
                  />
                  {label}
                  {label === "Messages" && unread ? (
                    <Badge count={unread} />
                  ) : null}
                </Link>
              );
            },
          )}
          {signedIn === false ? (
            <Link
              href="/sign-in?next=/dashboard"
              onClick={() => setOpen(false)}
              className="mt-1 flex h-11 items-center gap-3 rounded-full bg-black px-3.5 text-[17px] leading-[22px] font-medium tracking-[-0.02em] text-white active:opacity-70"
            >
              <LogIn className="size-[22px]" aria-hidden />
              Sign in
            </Link>
          ) : null}
          <div aria-hidden className="mx-3 my-1 h-px bg-black/10" />
          <Link
            href="/dashboard/host"
            onClick={() => setOpen(false)}
            aria-current={
              isActive(pathname, "/dashboard/host") ? "page" : undefined
            }
            className="flex h-11 items-center gap-3 rounded-full px-3.5 text-[15px] font-medium text-muted hover:bg-black/[0.04] hover:text-ink"
          >
            <Sparkles className="size-[22px]" aria-hidden />
            Hosting
          </Link>
          <Link
            href="/about"
            onClick={() => setOpen(false)}
            className="flex h-11 items-center gap-3 rounded-full px-3.5 text-[15px] font-medium text-muted hover:bg-black/[0.04] hover:text-ink"
          >
            <Info className="size-[22px]" aria-hidden />
            About Kinspeople
          </Link>
        </nav>
      ) : null}
    </div>
  );
}

/** Icons that read well filled when selected (iOS prefers filled tab symbols). */
const FILLABLE = new Set(["Home", "Saved", "Messages", "Profile"]);

/** iOS badge: system red oval with white text. */
function Badge({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        "grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ios-red px-1.5 text-[12px] leading-none font-semibold text-white",
        className ?? "ml-auto",
      )}
    >
      {count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

/** Phones and tablets (< lg): floating Liquid Glass tab bar. Hidden inside a chat thread. */
export function TabBar() {
  return <TabBarView pathname={usePathname()} />;
}

export function TabBarView({ pathname }: { pathname: string | null }) {
  const unread = useUnreadCount();
  if (pathname && /^\/dashboard\/messages\/[^/]+/.test(pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className="liquid-glass fixed inset-x-4 bottom-[max(12px,var(--safe-bottom))] z-40 mx-auto flex max-w-[420px] gap-0.5 rounded-full p-1 lg:hidden"
    >
      {NAV.map(({ href, label, Icon }) => {
        const active = pathname !== null && isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-[54px] flex-1 flex-col items-center justify-center gap-[3px] rounded-full text-[10px] leading-3 font-semibold tracking-[0.01em] transition-colors active:scale-95",
              active ? "bg-black/[0.06] text-accent" : "text-ink",
            )}
          >
            <Icon
              className={cn(
                "size-[23px]",
                active && FILLABLE.has(label) && "fill-current",
              )}
              strokeWidth={active ? 2.1 : 1.8}
              aria-hidden
            />
            {label}
            {label === "Messages" && unread ? (
              <Badge
                count={unread}
                className="absolute top-1 left-1/2 ml-1.5"
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: the iOS scroll-edge blur under the status bar and floating controls. */
export function TopScrollEdge() {
  return (
    <div
      aria-hidden
      className="scroll-edge-top pointer-events-none fixed inset-x-0 top-0 z-20 h-[calc(var(--safe-top)+64px)] lg:hidden"
    />
  );
}

export interface DemoAction {
  label: string;
  onClick: () => void;
}

/**
 * Floating "Demo" controls that stand in for the other person (the
 * kinsperson accepting, replying, entering a PIN…) so the whole flow can be
 * walked through alone.
 */
export function DemoControls({
  title,
  actions,
  hint,
  placement = "bottom",
}: {
  title: string;
  actions: DemoAction[];
  hint?: ReactNode;
  /** "top" keeps it clear of a bottom composer (chat threads). */
  placement?: "bottom" | "top";
}) {
  // Rendered only in the browser (after demo data loads). On phones a top
  // panel would cover the conversation, so it starts folded there.
  const [open, setOpen] = useState(
    () =>
      !(
        placement === "top" && window.matchMedia("(max-width: 1023px)").matches
      ),
  );
  if (!actions.length) return null;

  return (
    <div
      className={cn(
        "fixed right-4 z-50 w-[min(20rem,calc(100vw-2rem))]",
        placement === "top"
          ? "bottom-[calc(var(--safe-bottom)+92px)] lg:right-auto lg:bottom-6 lg:left-6"
          : "bottom-[calc(84px+var(--safe-bottom))] lg:bottom-6",
      )}
    >
      {open ? (
        <div className="animate-fade-up rounded-[20px] border border-white bg-[#1c1a2b] p-4 text-white shadow-[0_20px_50px_rgb(0_0_0/0.25)]">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.06em] text-[#b9aef0] uppercase">
              <FlaskConical
                className="size-3.5"
                strokeWidth={2.4}
                aria-hidden
              />
              Demo · {title}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[12px] font-medium text-white/60 hover:text-white"
            >
              Hide
            </button>
          </div>
          {hint ? (
            <p className="mt-2 text-[12px] leading-4 text-white/70">{hint}</p>
          ) : null}
          <div className="mt-3 flex flex-col gap-2">
            {actions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="pressable h-10 rounded-full bg-white/10 px-4 text-left text-[13px] font-semibold hover:bg-white/15"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ml-auto flex h-10 items-center gap-1.5 rounded-full bg-[#1c1a2b] px-4 text-[12px] font-semibold text-white shadow-lg"
        >
          <FlaskConical className="size-3.5" strokeWidth={2.4} aria-hidden />
          Demo
        </button>
      )}
    </div>
  );
}
