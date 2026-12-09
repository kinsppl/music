"use client";

import { Check, X as XIcon } from "lucide-react";
import { Info, MapPin } from "@/components/icons";
import { useState } from "react";
import { contactWarning } from "@/lib/booking";
import { ACTIVITY_CATEGORIES, currentUser } from "@/lib/data/mock";
import { submitHostActivity, useDemo } from "@/lib/demo-store";
import { cn, formatDuration } from "@/lib/format";
import { parseMapsLink, type ReviewCheck } from "@/lib/place-review";
import type { ActivityCategory } from "@/lib/types";
import { placeLabel } from "./host-status";
import { BackLink, Button, ButtonLink, Card, Help, Note, PageTitle, SectionLabel, Skeleton } from "./ui";

/*
 * New activity (docs/host-onboarding.md). A Google Maps link is required; the
 * automatic check approves clear public places and escalates the rest to an
 * admin. The host confirms the activity is platonic and at that place.
 */

const LENGTHS = [60, 90, 120, 180, 240];
const field = "w-full rounded-[16px] border border-line bg-white px-4 text-[16px] outline-none focus:border-accent/50 md:text-[15px]";

type Result = { checks: ReviewCheck[]; live: boolean; title: string };

export function HostActivityForm() {
  const demo = useDemo();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ActivityCategory>("Coffee and chat");
  const [summary, setSummary] = useState("");
  const [minutes, setMinutes] = useState(60);
  const [mapsUrl, setMapsUrl] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  if (!demo) return <Skeleton className="h-[640px]" />;

  if (!demo.host) {
    return (
      <Card className="flex flex-col items-start gap-3">
        <PageTitle>Verify your phone first</PageTitle>
        <Help>Hosts verify a Toronto or GTA mobile number before adding activities.</Help>
        <ButtonLink href="/dashboard/host/apply" variant="filled">
          Become a host
        </ButtonLink>
      </Card>
    );
  }

  const parsed = mapsUrl.trim() ? parseMapsLink(mapsUrl) : null;
  const linkProblem = mapsUrl.trim() && !parsed ? "Paste a Google Maps link (google.com/maps/… or maps.app.goo.gl/…)." : null;
  const textWarning = contactWarning(`${title} ${summary}`);
  const ready = title.trim() && summary.trim() && parsed && confirmed && !textWarning && !checking;

  function submit() {
    if (!ready) return;
    setChecking(true);
    // The preview check is instant; pause so it reads like the real lookup.
    window.setTimeout(() => {
      const { checks, live } = submitHostActivity(
        { title: title.trim(), category, summary: summary.trim(), minutes, mapsUrl: mapsUrl.trim() },
        currentUser.name,
      );
      setResult({ checks, live, title: title.trim() });
      setChecking(false);
    }, 1200);
  }

  function startOver() {
    setTitle("");
    setSummary("");
    setMapsUrl("");
    setConfirmed(false);
    setResult(null);
  }

  if (result) {
    return (
      <>
        <BackLink href="/dashboard/host">Back to hosting</BackLink>
        <Card className="flex max-w-[640px] flex-col gap-4">
          <PageTitle>{result.live ? "Your activity is live" : "Sent to a person for review"}</PageTitle>
          <Help>
            {result.live
              ? `“${result.title}” passed the automatic check and guests can book it now. Our team still spot-checks approved activities.`
              : `“${result.title}” didn't pass every automatic check, so a person on our team will look at it, usually within a day. Nothing is rejected without a person checking.`}
          </Help>
          <ul className="flex flex-col gap-2.5">
            {result.checks.map((c) => (
              <li key={c.label} className="flex items-start gap-3 text-[14px] leading-5">
                <span className={cn("mt-px grid size-5 shrink-0 place-items-center rounded-full", c.pass ? "bg-ok-soft text-ok" : "bg-wait-soft text-wait")}>
                  {c.pass ? <Check className="size-3" strokeWidth={3.2} aria-hidden /> : <XIcon className="size-3" strokeWidth={3.2} aria-hidden />}
                </span>
                <span>
                  <span className="font-semibold">{c.label}</span>
                  <span className="sr-only">{c.pass ? " passed" : " needs a person"}</span>
                  <span className="block text-muted">{c.detail}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink href="/dashboard/host" variant="filled">
              Back to hosting
            </ButtonLink>
            <Button onClick={startOver}>Add another</Button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <BackLink href="/dashboard/host">Back to hosting</BackLink>
      <PageTitle>New activity</PageTitle>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-7">
        <Card className="flex flex-col gap-5">
          <div>
            <SectionLabel htmlFor="title">What you&apos;ll do</SectionLabel>
            <input
              id="title"
              maxLength={60}
              placeholder="Coffee and Korean conversation"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={cn(field, "h-12")}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <SectionLabel htmlFor="category">Category</SectionLabel>
              <select id="category" value={category} onChange={(e) => setCategory(e.target.value as ActivityCategory)} className={cn(field, "h-12")}>
                {ACTIVITY_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <SectionLabel htmlFor="length">Length</SectionLabel>
              <select id="length" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={cn(field, "h-12")}>
                {LENGTHS.map((m) => (
                  <option key={m} value={m}>
                    {formatDuration(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <SectionLabel htmlFor="summary">Description</SectionLabel>
            <textarea
              id="summary"
              rows={4}
              maxLength={400}
              placeholder="What you'll do together, and who it's good for."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className={cn(field, "resize-none py-3", textWarning && "border-bad")}
            />
            {textWarning ? (
              <p role="alert" className="mt-2 text-[13px] font-medium text-bad">
                {textWarning}
              </p>
            ) : null}
          </div>

          <div>
            <SectionLabel htmlFor="maps">Google Maps link to the place (required)</SectionLabel>
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-muted" aria-hidden />
              <input
                id="maps"
                type="url"
                inputMode="url"
                placeholder="https://maps.app.goo.gl/…"
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                aria-invalid={Boolean(linkProblem)}
                className={cn(field, "h-12 pl-11", linkProblem && "border-bad")}
              />
            </div>
            {linkProblem ? (
              <p role="alert" className="mt-2 text-[13px] font-medium text-bad">
                {linkProblem}
              </p>
            ) : parsed ? (
              <Help className="mt-2">Reads as: {placeLabel(parsed)}</Help>
            ) : (
              <Help className="mt-2">In Google Maps, open the place, tap Share, then Copy link.</Help>
            )}
          </div>

          <label className="flex items-start gap-3 rounded-2xl bg-accent-tint px-4 py-3 text-[14px] leading-5">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#5b4ba6]" />
            This activity is platonic and happens only at this public place. I won&apos;t move it somewhere else.
          </label>

          <Button variant="filled" size="lg" onClick={submit} disabled={!ready} className="self-start">
            {checking ? "Checking the place…" : "Submit for review"}
          </Button>
        </Card>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <Card className="flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold">How it&apos;s checked</h2>
            <ul className="flex flex-col gap-2 text-[14px] leading-5 text-body">
              <li>The link is a named place on Google Maps, not a dropped pin.</li>
              <li>The place is in Toronto or the GTA.</li>
              <li>It&apos;s clearly public: a café, library, museum, gallery or park.</li>
              <li>The activity reads as platonic.</li>
            </ul>
            <Help>All four pass: live right away. Anything else: a person on our team checks it. Hotels, bars, spas and homes always go to a person.</Help>
          </Card>
          <Note icon={<Info />}>
            Preview: rules stand in for the AI and Google Places lookup. Try a café or museum link, then a hotel or a
            dropped pin.
          </Note>
        </aside>
      </div>
    </>
  );
}
