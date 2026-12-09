"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search } from "@/components/icons";
import { addDays, cn, parseISODate, toISODate } from "@/lib/format";
import { BOOK_AHEAD_DAYS } from "@/lib/booking";
import { useNow } from "@/lib/demo-store";
import type { Kinsperson } from "@/lib/types";
import { Calendar } from "./booking-parts";

export const AGE_RANGES = [
  { key: "18-24", label: "18 to 24", min: 18, max: 24 },
  { key: "25-34", label: "25 to 34", min: 25, max: 34 },
  { key: "35-44", label: "35 to 44", min: 35, max: 44 },
  { key: "45+", label: "45 and over", min: 45, max: 200 },
] as const;

export const GENDERS: Array<{ key: Kinsperson["pronouns"]; label: string }> = [
  { key: "she/her", label: "Women" },
  { key: "he/him", label: "Men" },
  { key: "they/them", label: "Non-binary" },
];

type Panel = "age" | "when" | "gender" | null;

export interface SearchBarProps {
  location: string;
  onLocation: (v: string) => void;
  age: string;
  onAge: (v: string) => void;
  /** ISO date (YYYY-MM-DD) or "". */
  date: string;
  onDate: (v: string) => void;
  gender: "" | Kinsperson["pronouns"];
  onGender: (v: "" | Kinsperson["pronouns"]) => void;
  onSearch: () => void;
  /** Rendered at the right end of the bar (the profile menu). */
  trailing?: ReactNode;
}

/** Airbnb-style segmented search: Age · Location · Availability · Gender. */
export function SearchBar({ location, onLocation, age, onAge, date, onDate, gender, onGender, onSearch, trailing }: SearchBarProps) {
  const [open, setOpen] = useState<Panel>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const now = useNow();
  const today = now ? toISODate(new Date(now)) : null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const ageLabel = AGE_RANGES.find((r) => r.key === age)?.label;
  const genderLabel = GENDERS.find((g) => g.key === gender)?.label;
  const dateLabel = date ? parseISODate(date).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }) : "";

  const toggle = (p: Exclude<Panel, null>) => setOpen(open === p ? null : p);

  return (
    <div
      ref={rootRef}
      role="search"
      className="relative grid min-w-0 flex-1 grid-cols-2 items-stretch rounded-[28px] border border-black/[0.06] bg-white shadow-[0_3px_14px_rgb(0_0_0/0.12)] md:flex md:rounded-full"
    >
      <button
        type="button"
        aria-label="Search"
        onClick={() => {
          setOpen(null);
          onSearch();
        }}
        className="m-2 grid size-12 shrink-0 place-items-center rounded-full text-black hover:bg-black/[0.06] active:scale-95 max-md:order-first md:self-center"
      >
        <Search className="size-7" aria-hidden />
      </button>

      <Segment label="Age" value={ageLabel} placeholder="Add age" open={open === "age"} onClick={() => toggle("age")} className="md:w-[19%]">
        <Options
          label="Age"
          options={AGE_RANGES.map((r) => ({ key: r.key, label: r.label }))}
          value={age}
          onPick={(k) => {
            onAge(k);
            setOpen(null);
          }}
        />
      </Segment>
      <Divider />

      <label
        className="relative flex min-w-0 cursor-text flex-col justify-center rounded-full px-6 py-2.5 hover:bg-black/[0.04] focus-within:bg-black/[0.04] max-md:rounded-none md:flex-1 md:basis-[28%]"
        onClick={() => setOpen(null)}
      >
        <span className="text-[13px] leading-4 font-semibold text-ink">Location</span>
        <input
          type="text"
          value={location}
          onChange={(e) => onLocation(e.target.value)}
          placeholder="Search neighbourhoods"
          className="w-full min-w-0 truncate bg-transparent text-[15px] leading-5 text-ink outline-none placeholder:text-muted"
        />
      </label>

      <Divider />

      <Segment
        label="Availability"
        value={dateLabel || undefined}
        placeholder="Add dates"
        open={open === "when"}
        onClick={() => toggle("when")}
        className="md:flex-1 md:basis-[24%]"
        align="left"
      >
        {today ? (
          <div className="flex flex-col gap-2">
            <Calendar
              value={date}
              today={today}
              onChange={(iso) => {
                onDate(iso === date ? "" : iso);
                setOpen(null);
              }}
              isEnabled={(iso) => iso >= today && iso <= addDays(today, BOOK_AHEAD_DAYS)}
            />
            {date ? (
              <button type="button" onClick={() => onDate("")} className="self-start px-2 text-[13px] font-semibold text-accent">
                Clear date
              </button>
            ) : null}
          </div>
        ) : null}
      </Segment>

      <Divider />

      <Segment
        label="Gender"
        value={genderLabel}
        placeholder="Add gender"
        open={open === "gender"}
        onClick={() => toggle("gender")}
        className="md:flex-1 md:basis-[20%]"
        align="right"
        trailing
      >
        <Options
          label="Gender"
          options={GENDERS}
          value={gender}
          onPick={(k) => {
            onGender(k as Kinsperson["pronouns"]);
            setOpen(null);
          }}
        />
      </Segment>

      {trailing ? <div className="m-2 flex shrink-0 items-center justify-self-end max-md:order-first md:self-center">{trailing}</div> : null}
    </div>
  );
}

/** Short vertical rule between segments (desktop only). */
function Divider() {
  return <span aria-hidden className="my-auto hidden h-8 w-px shrink-0 bg-black/15 md:block" />;
}

function Segment({
  label,
  value,
  placeholder,
  open,
  onClick,
  children,
  className,
  align = "left",
  trailing,
}: {
  label: string;
  value?: string;
  placeholder: string;
  open: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  align?: "left" | "right";
  trailing?: boolean;
}) {
  return (
    <div className={cn("relative flex min-w-0", className, trailing && "md:pr-0")}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={onClick}
        className={cn(
          "flex w-full min-w-0 flex-col justify-center rounded-full px-6 py-2.5 text-left hover:bg-black/[0.04] max-md:rounded-none",
          open && "bg-black/[0.04]",
        )}
      >
        <span className="text-[13px] leading-4 font-semibold text-ink">{label}</span>
        <span className={cn("truncate text-[15px] leading-5", value ? "text-ink" : "text-muted")}>{value ?? placeholder}</span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={label}
          className={cn(
            "absolute top-[calc(100%+12px)] z-30 rounded-[24px] bg-white p-2 shadow-[0_8px_30px_rgb(0_0_0/0.18)]",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function Options({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: ReadonlyArray<{ key: string; label: string }>;
  value: string;
  onPick: (key: string) => void;
}) {
  return (
    <ul aria-label={label} className="flex min-w-[200px] flex-col">
      {[{ key: "", label: `Any ${label.toLowerCase()}` }, ...options].map((o) => (
        <li key={o.key}>
          <button
            type="button"
            aria-pressed={value === o.key}
            onClick={() => onPick(o.key)}
            className={cn(
              "w-full rounded-2xl px-4 py-3 text-left text-[16px] hover:bg-black/[0.05]",
              value === o.key ? "font-semibold text-ink" : "text-body",
            )}
          >
            {o.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
