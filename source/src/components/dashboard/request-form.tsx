"use client";

import { Check } from "lucide-react";
import { Info, Search } from "@/components/icons";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MAX_MINUTES, MIN_MINUTES, bookableDates, contactWarning, dayName, priceFor, timeProblem, windowFor } from "@/lib/booking";
import { setDraft, useDemo, useNow } from "@/lib/demo-store";
import { addDays, cn, firstName, formatDay, formatDuration, formatMonthDay, formatRange, formatTime, money, toISODate } from "@/lib/format";
import type { Activity, BookingDraft, Kinsperson, Place } from "@/lib/types";
import { BlockedNotice } from "./blocked-notice";
import { Calendar, CalendarLegend, PlacesMap, Steps, Wheel, WheelFrame } from "./booking-parts";
import { BookingSummary } from "./booking-summary";
import { BackLink, Divider, Help, Line, Note, PageTitle, SectionLabel, Skeleton, Tag } from "./ui";

const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = Array.from({ length: 12 }, (_, i) => ({ value: i * 5, label: String(i * 5).padStart(2, "0") }));
const MERIDIEM = [
  { value: "am", label: "AM" },
  { value: "pm", label: "PM" },
] as const;
const DUR_HOURS = [1, 2, 3, 4].map((h) => ({ value: h, label: String(h) }));
const DUR_MINUTES = [0, 15, 30, 45].map((m) => ({ value: m, label: String(m).padStart(2, "0") }));

function initialDraft(
  kin: Kinsperson,
  today: string,
  existing: BookingDraft | null | undefined,
  placeId: string,
  activity?: Activity,
): BookingDraft {
  const sameRequest = existing && existing.slug === kin.slug && existing.activityId === activity?.id;
  if (sameRequest && bookableDates(kin, today).includes(existing.date)) return existing;
  const dates = bookableDates(kin, today);
  // Prefer a day that isn't today, so the default time is comfortably ahead.
  const date = dates.find((d) => d !== today) ?? dates[0] ?? today;
  const window = windowFor(kin, date);
  const from = window ? window[0] * 60 : 15 * 60;
  const to = window ? window[1] * 60 : 17 * 60;
  // An activity brings its own length and meeting place.
  const wanted = activity?.minutes ?? 120;
  const minutes = to - from >= wanted ? wanted : Math.max(MIN_MINUTES, Math.min(wanted, to - from));
  const start = Math.max(from, Math.min(to - minutes, 15 * 60));
  return { slug: kin.slug, activityId: activity?.id, date, start, minutes, placeId: activity?.placeId ?? placeId, note: "" };
}

/** B1 — Request details. */
export function RequestForm({ kin, places, activity }: { kin: Kinsperson; places: Place[]; activity?: Activity }) {
  const demo = useDemo();
  const now = useNow();
  if (!demo || !now) return <Skeleton className="h-[900px]" />;
  return (
    <RequestFormInner
      kin={kin}
      places={places}
      activity={activity}
      now={now}
      existing={demo.draft}
      blocked={demo.blocked.includes(kin.slug)}
    />
  );
}

function RequestFormInner({
  kin,
  places,
  activity,
  now,
  existing,
  blocked,
}: {
  kin: Kinsperson;
  places: Place[];
  activity?: Activity;
  now: number;
  existing: BookingDraft | null;
  blocked: boolean;
}) {
  const router = useRouter();
  const name = firstName(kin.name);
  const today = toISODate(new Date(now));
  const [draft, update] = useState(() => initialDraft(kin, today, existing, places[0]!.id, activity));
  const [placeQuery, setPlaceQuery] = useState("");
  const set = (patch: Partial<BookingDraft>) => update((d) => ({ ...d, ...patch }));

  const dates = useMemo(() => bookableDates(kin, today), [kin, today]);
  const offDays = kin.availability.flatMap((w, i) => (w ? [] : [["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][i]!]));
  const window = windowFor(kin, draft.date);
  const place = places.find((p) => p.id === draft.placeId) ?? places[0]!;
  const visiblePlaces = places.filter((p) => `${p.name} ${p.kind} ${p.address}`.toLowerCase().includes(placeQuery.trim().toLowerCase()));

  const hour24 = Math.floor(draft.start / 60);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const meridiem = hour24 >= 12 ? "pm" : "am";
  const minute = draft.start % 60;
  const setStart = (h12: number, m: number, mer: "am" | "pm") => set({ start: ((h12 % 12) + (mer === "pm" ? 12 : 0)) * 60 + m });

  const durH = Math.floor(draft.minutes / 60);
  const durM = draft.minutes % 60;
  const setDuration = (h: number, m: number) => set({ minutes: Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, h * 60 + m)) });

  const problem = timeProblem(kin, draft.date, draft.start, draft.minutes, now);
  const noteWarning = contactWarning(draft.note);
  const total = priceFor(kin, draft.minutes);
  const canContinue = !problem && !noteWarning && !blocked && dates.includes(draft.date);

  function onContinue() {
    if (!canContinue) return;
    setDraft(draft);
    router.push(`/dashboard/kinspeople/${kin.slug}/request/review`);
  }

  return (
    <>
      {/* As in Samira's B1: always back to the host's profile. */}
      <BackLink href={`/dashboard/kinspeople/${kin.slug}`}>Back to {name}&apos;s profile</BackLink>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{activity ? activity.title : "Request a kinship"}</PageTitle>
        <Steps current={1} />
      </div>
      <BlockedNotice kin={kin} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
        <div className="card flex min-w-0 flex-col gap-[26px] p-4 md:p-[22px]">
          {/* Date */}
          <div>
            <SectionLabel>Date</SectionLabel>
            <div className="flex flex-wrap items-start gap-5 md:gap-7">
              <Calendar value={draft.date} today={today} isEnabled={(d) => dates.includes(d)} onChange={(date) => set({ date })} />
              <div className="flex max-w-[260px] flex-col gap-2.5">
                <p className="text-[13px] leading-[18px] text-body">
                  <b className="font-semibold">Book up to 7 days ahead.</b> In this phase you can pick any date from today (
                  {formatMonthDay(today)}) to {formatMonthDay(addDays(today, 7))}.
                </p>
                <CalendarLegend />
                {offDays.length ? <Help>{name} is off on {offDays.join(" and ")}.</Help> : null}
              </div>
            </div>
          </div>

          {/* Time */}
          <div className="flex flex-wrap items-start gap-5 md:gap-7">
            <div>
              <SectionLabel>Start time</SectionLabel>
              <WheelFrame label="Start time">
                <Wheel label="Hour" options={HOURS} value={hour12} onChange={(h) => setStart(h, minute, meridiem)} />
                <Wheel label="Minute" options={MINUTES} value={minute} onChange={(m) => setStart(hour12, m, meridiem)} />
                <Wheel label="AM or PM" options={[...MERIDIEM]} value={meridiem} onChange={(mer) => setStart(hour12, minute, mer)} />
              </WheelFrame>
            </div>
            <div>
              <SectionLabel>Duration</SectionLabel>
              <WheelFrame label="Duration">
                <Wheel label="Hours" options={DUR_HOURS} value={durH} suffix="hr" width={70} onChange={(h) => setDuration(h, h === 4 ? 0 : durM)} />
                <Wheel
                  label="Minutes"
                  options={DUR_MINUTES}
                  value={durM}
                  suffix="min"
                  width={78}
                  onChange={(m) => setDuration(durH, durH === 4 ? 0 : m)}
                />
              </WheelFrame>
            </div>
            <div className="flex max-w-[230px] flex-col gap-2 md:pt-[30px]">
              <p className="text-[13px] leading-[18px] text-body">
                <b className="font-semibold">Ends at {formatTime(draft.start + draft.minutes)}</b>
              </p>
              <Help>
                {window
                  ? `${name} is available ${formatTime(window[0] * 60)} to ${formatTime(window[1] * 60)} on ${dayName(draft.date)}s. `
                  : ""}
                Pick any start time and a length from 1 to 4 hours, in 15-minute steps.
              </Help>
              {problem ? (
                <p role="alert" className="rounded-xl bg-bad-soft px-3 py-2 text-[13px] leading-[18px] font-medium text-bad">
                  {problem}
                </p>
              ) : null}
            </div>
          </div>

          {/* Place */}
          <div>
            <SectionLabel>Public meeting place</SectionLabel>
            <div className="flex flex-wrap items-stretch gap-5">
              <div className="relative min-w-0 flex-[1_1_340px]">
                <PlacesMap places={places} selected={place.id} onSelect={(placeId) => set({ placeId })} />
                <label htmlFor="place-search" className="sr-only">
                  Search public places
                </label>
                <Search className="pointer-events-none absolute top-[25px] left-6 z-10 size-4 text-muted" strokeWidth={2.2} aria-hidden />
                <input
                  id="place-search"
                  type="search"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  placeholder="Search approved public places"
                  className="absolute top-3 right-[68px] left-3 z-10 h-[42px] rounded-full border border-white bg-white pr-4 pl-9 text-[16px] shadow-[0_2px_8px_rgb(0_0_0/0.12)] outline-none md:text-[14px]"
                />
              </div>
              <div role="group" aria-label="Approved public places" className="flex max-h-[360px] min-w-[240px] flex-[1_1_260px] flex-col gap-2 overflow-y-auto">
                {visiblePlaces.length ? (
                  visiblePlaces.map((p) => {
                    const on = p.id === place.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set({ placeId: p.id })}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-colors",
                          on ? "border-accent bg-accent-soft" : "border-line-soft bg-surface hover:bg-accent-tint",
                        )}
                      >
                        <span className="w-4 shrink-0 text-accent">{on ? <Check className="size-4" strokeWidth={2.6} /> : null}</span>
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-[14px] font-semibold">{p.name}</span>
                          <span className="text-[13px] text-muted">
                            {p.kind} · {p.hours}
                          </span>
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <Help className="px-1 py-2">No approved places match “{placeQuery}”.</Help>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Tag tone="ok">
                <Check className="size-[11px]" strokeWidth={3.2} aria-hidden />
                Public place
              </Tag>
              <Help>
                {place.name}, {place.address}. Busy and open during your booking.
              </Help>
            </div>
            <Note icon={<Info />} className="mt-3.5">
              You can choose any approved place in Toronto and the GTA, even outside your area. Kinships happen in public
              places only. Home addresses and private rooms are not accepted.
            </Note>
          </div>

          {/* Note */}
          <div>
            <SectionLabel htmlFor="note">Note for {name} (optional)</SectionLabel>
            <textarea
              id="note"
              rows={3}
              maxLength={400}
              value={draft.note}
              onChange={(e) => set({ note: e.target.value })}
              placeholder="Say what you would like to do. Do not share phone numbers or links."
              className={cn(
                "w-full resize-none rounded-[20px] border bg-white px-4 py-3 text-[16px] outline-none md:text-[14px]",
                noteWarning ? "border-bad" : "border-line focus:border-accent/50",
              )}
            />
            {noteWarning ? (
              <p role="alert" className="mt-2 text-[13px] font-medium text-bad">
                {noteWarning}
              </p>
            ) : null}
          </div>
        </div>

        <aside className="lg:sticky lg:top-6">
          <BookingSummary
            kin={kin}
            lines={[
              ...(activity ? ([["Activity", activity.title]] as Array<[string, string]>) : []),
              ["Date", formatDay(draft.date)],
              ["Time", formatRange(draft.start, draft.minutes)],
              ["Place", place.name],
            ]}
          >
            <Divider />
            <Line label={<span className="text-ink">{`${money(kin.price)} x ${formatDuration(draft.minutes)}`}</span>}>{money(total)}</Line>
            <Line label="Total (CAD)" strong>
              {money(total)}
            </Line>
            <button type="button" disabled={!canContinue} onClick={onContinue} className="ios-btn ios-filled h-[50px] text-[17px]">
              Continue
            </button>
            <Help className="text-center">
              You are not charged yet.
            </Help>
          </BookingSummary>
        </aside>
      </div>
    </>
  );
}
