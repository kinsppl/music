"use client";

import { Minus, Plus } from "lucide-react";
import { ChevronLeft, ChevronRight, MapPin } from "@/components/icons";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { addDays, cn, parseISODate, toISODate } from "@/lib/format";
import type { Place } from "@/lib/types";

/* --------------------------------- Steps --------------------------------- */

const STEPS = ["Details", "Review and pay", "Request sent"];

export function Steps({
  current,
  labels = STEPS,
  label: listLabel = "Booking steps",
}: {
  current: number;
  labels?: readonly string[];
  label?: string;
}) {
  return (
    <ol aria-label={listLabel} className="flex items-center gap-2.5 md:gap-3.5">
      {labels.map((label, i) => {
        const n = i + 1;
        const on = n === current;
        const done = n < current;
        return (
          <li key={label} aria-current={on ? "step" : undefined} className="flex items-center gap-2.5 md:gap-3.5">
            {i > 0 ? <span aria-hidden className="h-px w-5 bg-[#cfcfd2] md:w-9" /> : null}
            <span className={cn("flex items-center gap-2 text-[14px] font-semibold", on || done ? "text-ink" : "text-muted")}>
              <span
                className={cn(
                  "grid size-[26px] place-items-center rounded-full text-[13px]",
                  on ? "bg-ink text-white" : done ? "bg-accent-soft text-accent" : "bg-chip text-muted",
                )}
              >
                {n}
              </span>
              <span className={cn(!on && "max-md:sr-only")}>{label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* -------------------------------- Calendar -------------------------------- */

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function Calendar({
  value,
  onChange,
  today,
  isEnabled,
}: {
  value: string;
  onChange: (iso: string) => void;
  today: string;
  isEnabled: (iso: string) => boolean;
}) {
  const [month, setMonth] = useState(() => (value || today).slice(0, 7));
  const first = parseISODate(`${month}-01`);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: first.getDay() }, () => null);
  for (let d = 1; d <= lastDay; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);

  const minMonth = today.slice(0, 7);
  const maxMonth = addDays(today, 7).slice(0, 7);
  const shift = (delta: number) => {
    const d = new Date(first.getFullYear(), first.getMonth() + delta, 1);
    setMonth(toISODate(d).slice(0, 7));
  };

  return (
    <div role="group" aria-label={`Choose a date, ${first.toLocaleDateString("en-CA", { month: "long", year: "numeric" })}`} className="w-full max-w-[322px] rounded-[20px] bg-white p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <button type="button" aria-label="Previous month" disabled={month <= minMonth} onClick={() => shift(-1)} className="ios-btn ios-gray size-9 p-0">
          <ChevronLeft className="size-4" strokeWidth={2.4} />
        </button>
        <span className="text-[15px] font-semibold">{first.toLocaleDateString("en-CA", { month: "long", year: "numeric" })}</span>
        <button type="button" aria-label="Next month" disabled={month >= maxMonth} onClick={() => shift(1)} className="ios-btn ios-gray size-9 p-0">
          <ChevronRight className="size-4" strokeWidth={2.4} />
        </button>
      </div>
      <div className="mb-1 grid grid-cols-7 text-center text-[13px] font-medium text-muted">
        {WEEKDAYS.map((d, i) => (
          <span key={i} aria-hidden>
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 justify-items-center gap-y-0.5">
        {cells.map((iso, i) =>
          iso ? (
            <button
              key={iso}
              type="button"
              disabled={!isEnabled(iso)}
              aria-pressed={iso === value}
              aria-label={parseISODate(iso).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}
              onClick={() => onChange(iso)}
              className={cn(
                "grid size-10 place-items-center rounded-full border text-[14px] font-medium transition-colors",
                iso === value
                  ? "border-accent bg-accent-soft font-semibold text-accent"
                  : isEnabled(iso)
                    ? "border-line bg-white hover:border-accent hover:bg-accent-tint"
                    : "border-transparent text-[#a8a8ac]",
                iso === today && "underline underline-offset-[3px]",
              )}
            >
              {Number(iso.slice(8))}
            </button>
          ) : (
            <span key={`pad-${i}`} />
          ),
        )}
      </div>
    </div>
  );
}

export function CalendarLegend() {
  const dot = (cls: string) => <span className={cn("size-3.5 shrink-0 rounded-full", cls)} />;
  return (
    <>
      <p className="flex items-center gap-2 text-[13px] text-muted">{dot("border border-accent bg-accent-soft")}Selected date</p>
      <p className="flex items-center gap-2 text-[13px] text-muted">{dot("border border-[#cfcfd2] bg-white")}Available</p>
      <p className="flex items-center gap-2 text-[13px] text-muted">{dot("bg-app")}Unavailable or too far ahead</p>
    </>
  );
}

/* ------------------------------ Wheel picker ------------------------------ */

const ROW = 40;

export interface WheelOption<T> {
  value: T;
  label: string;
}

/** iOS-style scroll wheel column (start time, duration). */
export function Wheel<T extends string | number>({
  options,
  value,
  onChange,
  label,
  suffix,
  width = 56,
}: {
  options: WheelOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  suffix?: string;
  width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const settle = useRef<number | undefined>(undefined);
  const index = Math.max(0, options.findIndex((o) => o.value === value));

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && Math.round(el.scrollTop / ROW) !== index) el.scrollTop = index * ROW;
  }, [index]);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  function onScroll() {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.min(options.length - 1, Math.max(0, Math.round(el.scrollTop / ROW)));
      if (options[i] && options[i].value !== value) onChange(options[i].value);
    }, 90);
  }

  function select(i: number) {
    const next = options[Math.min(options.length - 1, Math.max(0, i))];
    if (!next) return;
    onChange(next.value);
    ref.current?.scrollTo({ top: options.indexOf(next) * ROW, behavior: "smooth" });
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      select(index - 1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      select(index + 1);
    }
  }

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuetext={`${options[index]?.label ?? ""}${suffix ? ` ${suffix}` : ""}`}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      className="wheel relative z-[1] h-[200px] overflow-y-auto rounded-xl focus-visible:outline-offset-[-2px]"
      style={{ width }}
    >
      <div style={{ height: ROW * 2 }} />
      {options.map((o, i) => {
        const d = Math.abs(i - index);
        return (
          <div
            key={String(o.value)}
            onClick={() => select(i)}
            className={cn(
              "flex h-10 cursor-pointer snap-center items-center justify-center whitespace-nowrap text-ink transition-[font-size,opacity]",
              d === 0 ? "text-[24px] font-semibold" : d === 1 ? "text-[20px] opacity-50" : "text-[17px] opacity-25",
            )}
          >
            {o.label}
            {d === 0 && suffix ? <span className="ml-1 text-[14px] font-medium text-accent">{suffix}</span> : null}
          </div>
        );
      })}
      <div style={{ height: ROW * 2 }} />
    </div>
  );
}

/** White rounded frame with the highlight band and fades around wheels. */
export function WheelFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="relative flex h-[200px] justify-center gap-1.5 rounded-[20px] bg-white px-5">
      <div aria-hidden className="pointer-events-none absolute inset-x-2.5 top-20 h-10 rounded-xl border border-accent bg-accent-soft opacity-70" />
      {children}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-[70px] rounded-t-[20px] bg-gradient-to-b from-white to-white/0" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-[70px] rounded-b-[20px] bg-gradient-to-t from-white to-white/0" />
    </div>
  );
}

/* ---------------------------------- Map ---------------------------------- */

/** Stylised map of the approved public places (no map provider yet). */
export function PlacesMap({ places, selected, onSelect }: { places: Place[]; selected: string; onSelect: (id: string) => void }) {
  const [zoom, setZoom] = useState(1);
  return (
    <div className="relative h-[300px] overflow-hidden rounded-[20px] bg-map-ground md:h-[360px]">
      <div className="absolute inset-0 origin-center transition-transform duration-300" style={{ transform: `scale(${zoom})` }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <rect x="0" y="86" width="100" height="14" className="fill-map-water" />
          <path d="M0 86 Q 30 80 55 84 T 100 82" fill="none" className="stroke-map-water brightness-95" strokeWidth="0.6" />
          <rect x="12" y="38" width="12" height="14" rx="2" className="fill-map-park" />
          <rect x="36" y="54" width="7" height="8" rx="1.5" className="fill-map-park" />
          <rect x="84" y="10" width="12" height="10" rx="2" className="fill-map-park" />
          {[18, 34, 50, 66].map((y) => (
            <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="#fff" strokeWidth="1.2" />
          ))}
          {[20, 40, 58, 76].map((x) => (
            <line key={x} y1="0" y2="86" x1={x} x2={x} stroke="#fff" strokeWidth="1.2" />
          ))}
          <line x1="58" x2="58" y1="0" y2="86" stroke="#f6f6f8" strokeWidth="2" />
        </svg>
        {places.map((p) => {
          const on = p.id === selected;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p.id)}
              aria-label={`${p.name} on the map`}
              aria-pressed={on}
              className="absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              <MapPin
                className={cn("drop-shadow-md transition-transform", on ? "size-9 scale-110 fill-pin-selected text-white" : "size-7 fill-white text-accent")}
                strokeWidth={1.8}
              />
            </button>
          );
        })}
      </div>
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, z + 0.2))} className="ios-btn size-[42px] bg-white p-0 text-ink shadow-[0_2px_8px_rgb(0_0_0/0.15)]">
          <Plus className="size-4" strokeWidth={2.4} />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(1, z - 0.2))} className="ios-btn size-[42px] bg-white p-0 text-ink shadow-[0_2px_8px_rgb(0_0_0/0.15)]">
          <Minus className="size-4" strokeWidth={2.4} />
        </button>
      </div>
      <p className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5 rounded-[14px] bg-white/90 px-2.5 py-1.5 text-[12px] font-medium text-body">
        <MapPin className="size-3.5 text-accent" strokeWidth={2.4} aria-hidden />
        Approved public places only
      </p>
    </div>
  );
}
