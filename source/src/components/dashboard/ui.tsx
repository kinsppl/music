import { Check } from "lucide-react";
import { ArrowLeft, ChevronLeft, Heart } from "@/components/icons";
import Image from "next/image";
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes, ReactNode } from "react";
import { cn, initials } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";

/* Shared building blocks for the dashboard, matching the Phase 1 design. */

/* --------------------------------- Portraits -------------------------------- */

type Person = Pick<Kinsperson, "name" | "photo" | "palette">;

function placeholder({ palette: [from, to] }: Person) {
  return `radial-gradient(120% 80% at 30% 10%, rgb(255 255 255 / 0.35), transparent 60%), linear-gradient(160deg, ${from}, ${to})`;
}

/** Fills its (relative) parent. Photo when set, otherwise initials on a tint. */
export function Portrait({
  person,
  sizes = "(max-width: 640px) 50vw, 25vw",
  priority,
  initialsClassName = "text-5xl",
}: {
  person: Person;
  sizes?: string;
  priority?: boolean;
  initialsClassName?: string;
}) {
  if (person.photo) {
    return (
      <Image
        src={person.photo}
        alt=""
        fill
        sizes={sizes}
        priority={priority}
        className="object-cover"
        style={{ objectPosition: "50% 22%" }}
      />
    );
  }
  return (
    <div
      aria-hidden
      className="absolute inset-0 grid place-items-center"
      style={{ backgroundImage: placeholder(person) }}
    >
      <span className={cn("font-semibold tracking-tight text-white/95 select-none", initialsClassName)}>
        {initials(person.name)}
      </span>
    </div>
  );
}

/** Rounded-square thumbnail (64 / 84px in the design) or a round avatar. */
export function Thumb({
  person,
  size,
  round,
  className,
}: {
  person: Person;
  size: number;
  round?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("relative block shrink-0 overflow-hidden bg-portrait", round ? "rounded-full" : "rounded-2xl", className)}
      style={{ width: size, height: size }}
    >
      <Portrait person={person} sizes={`${size}px`} initialsClassName={size >= 64 ? "text-xl" : "text-sm"} />
    </span>
  );
}

/* ----------------------------------- Tags ----------------------------------- */

const TAG_TONES = {
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok-soft text-ok",
  wait: "bg-wait-soft text-wait",
  bad: "bg-bad-soft text-bad",
  neutral: "bg-chip text-muted",
} as const;

export type TagTone = keyof typeof TAG_TONES;

export function Tag({ tone = "accent", children, className }: { tone?: TagTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full px-2 text-[11px] leading-[14px] font-semibold whitespace-nowrap shadow-[0_1px_4px_rgb(0_0_0/0.08),inset_0_1px_0_rgb(255_255_255/0.95)]",
        TAG_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function VerifiedTag({ label = "Verified" }: { label?: string }) {
  return (
    <Tag>
      <Check className="size-[11px]" strokeWidth={3.2} aria-hidden />
      {label}
    </Tag>
  );
}

/* ---------------------------------- Buttons --------------------------------- */

/** iOS control sizes: large (50pt), medium (44pt), small (34pt). */
const BUTTON_SIZES = {
  lg: "h-[50px] px-6 text-[17px]",
  md: "h-11 px-5 text-[15px]",
  sm: "h-[34px] px-3.5 text-[14px]",
} as const;

const BUTTON_VARIANTS = {
  filled: "ios-filled",
  tinted: "ios-tinted",
  gray: "ios-gray",
  plain: "ios-plain",
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

type ButtonLook = {
  variant?: ButtonVariant;
  size?: keyof typeof BUTTON_SIZES;
  /** Destructive: red label (or red fill with `filled`). */
  danger?: boolean;
  block?: boolean;
};

export function buttonClass({ variant = "gray", size = "md", danger, block }: ButtonLook, className?: string) {
  return cn("ios-btn", BUTTON_VARIANTS[variant], BUTTON_SIZES[size], danger && "ios-danger", block && "w-full", className);
}

export function Button({
  variant,
  size,
  danger,
  block,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & ButtonLook) {
  return <button type={type} className={buttonClass({ variant, size, danger, block }, className)} {...props} />;
}

export function ButtonLink({ variant, size, danger, block, className, ...props }: ComponentProps<typeof Link> & ButtonLook) {
  return <Link className={buttonClass({ variant, size, danger, block }, className)} {...props} />;
}

/* ----------------------------------- Layout ---------------------------------- */

export function Card({
  children,
  className,
  as: As = "div",
  ...rest
}: { as?: "div" | "section" | "aside" } & HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn("card p-[22px]", className)} {...rest}>
      {children}
    </As>
  );
}

/**
 * Back navigation. Phones: the iOS 26 floating glass circle with a chevron,
 * pinned under the status bar. Desktop: a plain "← Back to …" link.
 */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <>
      <Link
        href={href}
        aria-label={typeof children === "string" ? children : "Back"}
        className="liquid-glass -mb-2 grid size-11 shrink-0 place-items-center self-start rounded-full text-ink active:scale-95 md:hidden"
      >
        <ChevronLeft className="size-6 -translate-x-px" strokeWidth={2.2} aria-hidden />
      </Link>
      <Link
        href={href}
        className="hidden items-center gap-2 self-start rounded-full text-[15px] font-medium text-accent hover:opacity-70 md:inline-flex"
      >
        <ArrowLeft className="size-[18px]" strokeWidth={2} aria-hidden />
        {children}
      </Link>
    </>
  );
}

export function PageTitle({ children, tag, className }: { children: ReactNode; tag?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3.5", className)}>
      <h1 className="ios-large-title">{children}</h1>
      {tag}
    </div>
  );
}

/** Main column + 360px side column from `lg`, stacked below. */
export function TwoColumn({ children, side, className }: { children: ReactNode; side: ReactNode; className?: string }) {
  return (
    <div className={cn("grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7", className)}>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
      <div className="flex min-w-0 flex-col gap-4">{side}</div>
    </div>
  );
}

/** Label / value row (".ln"). */
export function Line({ label, children, strong }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4 text-[14px] leading-5", strong && "text-[16px] font-semibold")}>
      <span className={strong ? undefined : "text-muted"}>{label}</span>
      <span className={cn("text-right", !strong && "font-semibold")}>{children}</span>
    </div>
  );
}

export function Divider() {
  return <div className="h-px bg-line-soft" />;
}

/** Tinted info box (safety notes, rules). */
export function Note({ icon, children, className }: { icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl bg-accent-tint px-4 py-3 text-[13px] leading-[18px] text-body", className)}>
      {icon ? <span className="mt-px shrink-0 text-accent [&_svg]:size-4">{icon}</span> : null}
      <div>{children}</div>
    </div>
  );
}

export function Help({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[13px] leading-[18px] text-muted", className)}>{children}</p>;
}

export function SectionLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  const cls = "mb-2.5 block text-[14px] leading-5 font-semibold";
  return htmlFor ? (
    <label htmlFor={htmlFor} className={cls}>
      {children}
    </label>
  ) : (
    <span className={cls}>{children}</span>
  );
}

export function RatingHeart({ className }: { className?: string }) {
  return <Heart className={cn("size-[13px] fill-accent text-accent", className)} strokeWidth={2} aria-hidden />;
}

/** Skeleton block while browser-only state loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-[20px] bg-black/[0.05]", className)} />;
}

/** Page content area inside the dashboard shell. */
export function PageBody({
  children,
  className,
  wide,
}: {
  children: ReactNode;
  className?: string;
  /** Spans the screen: up to 1400px wide with 24px edges (the home page). */
  wide?: boolean;
}) {
  return (
    <main
      className={cn(
        "mx-auto flex w-full flex-col gap-[22px] px-4 pt-4 pb-8 md:pt-7 md:pb-12",
        wide ? "max-w-[1400px] md:px-6" : "max-w-[1200px] md:px-10",
        // Under the top bar (app-header.tsx) the bar already gives the top spacing.
        "[.dash-topbar+div>&]:pt-1",
        className,
      )}
    >
      {children}
    </main>
  );
}

/**
 * iOS segmented control: a gray capsule track with a white thumb on the
 * selected segment. Segments are links (URL state) or plain labels.
 */
export function Segmented({
  label,
  items,
  className,
}: {
  label: string;
  items: Array<{ key: string; label: ReactNode; href?: string; selected?: boolean; disabled?: boolean }>;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("flex h-9 rounded-full bg-ios-fill p-[2px]", className)}>
      {items.map((item) => {
        const cls = cn(
          "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] leading-none whitespace-nowrap transition-[background-color,box-shadow] duration-200",
          item.selected
            ? "bg-white font-semibold text-ink shadow-[0_2px_6px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.04)]"
            : "font-medium text-ink",
          item.disabled && "text-ios-gray",
        );
        return item.href && !item.disabled ? (
          <Link key={item.key} href={item.href} scroll={false} aria-current={item.selected ? "page" : undefined} className={cn(cls, "active:opacity-60")}>
            {item.label}
          </Link>
        ) : (
          <span key={item.key} aria-current={item.selected ? "page" : undefined} aria-disabled={item.disabled || undefined} className={cls}>
            {item.label}
          </span>
        );
      })}
    </nav>
  );
}
