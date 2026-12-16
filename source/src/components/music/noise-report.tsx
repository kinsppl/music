"use client";

import { useEffect, useRef, useState } from "react";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { DecibelTracker, type Reading } from "@/components/music/decibel-tracker";
import { Verification, musicApi, sessionSlug } from "@/components/music/live-api";
import { cn } from "@/lib/format";

/** The event that the noise banner's "Send a report" link sends to open this sheet. */
export const OPEN_NOISE_REPORT = "kinsmusic:open-noise-report";

const REASONS = [
  { key: "loud", label: "Too loud" },
  { key: "bass", label: "Too much bass" },
  { key: "late", label: "Too late at night" },
  { key: "other", label: "Something else" },
] as const;

/** The Toronto limit right now: 55 dB from 7 am to 11 pm, 50 dB at night. */
function limitNow() {
  const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", hour12: false }).format(new Date())) % 24;
  return hour >= 7 && hour < 23 ? 55 : 50;
}

function ReportForm() {
  const box = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState(0);
  const [reading, setReading] = useState<Reading | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [contact, setContact] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  function reset() {
    setRound((r) => r + 1);
    setReading(null);
    setReason("");
    setNote("");
    setContact("");
    setToken("");
    setError("");
    setSent(false);
  }

  // When the sheet closes, start fresh. Remounting the meter also lets go of the microphone.
  useEffect(() => {
    const dialog = box.current?.closest("dialog");
    if (!dialog) return;
    dialog.addEventListener("close", reset);
    return () => dialog.removeEventListener("close", reset);
  }, []);

  async function send() {
    if (busy || !reason || !token) return;
    setBusy(true);
    setError("");
    try {
      await musicApi("/api/noise/report", { reason, note, contact, session: sessionSlug(), token, ...(reading ?? {}) });
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send the report. Please try again.");
      setToken("");
      setRound((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }

  const limit = limitNow();
  if (sent)
    return (
      <div ref={box} className="flex flex-col items-center gap-3 py-6 text-center" role="status" aria-live="polite">
        <p className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-ink">Thanks, we&apos;ve got your report.</p>
        <p className="max-w-[340px] text-[16px] leading-6 text-body">
          Our team has been told and is turning the sound down now. If it&apos;s still too loud, you can send another report anytime.
        </p>
        <button type="button" onClick={reset} className="b secondary mt-3 w-full cursor-pointer">
          Send another report
        </button>
      </div>
    );

  return (
    <div ref={box} className="flex flex-col gap-6">
      <div>
        <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-ink">Send a noise report</h2>
        <p className="mt-1 text-[15px] leading-5 text-muted">Measure the sound, tell us what&apos;s wrong, and we&apos;ll turn it down.</p>
      </div>

      <section className="card flex flex-col gap-3 p-[18px]" aria-labelledby="report-measure">
        <h3 id="report-measure" className="text-[17px] leading-6 font-semibold text-ink">1. Measure the sound</h3>
        <p className="text-[14px] leading-5 text-body">The limit right now is {limit} dB. Hold your phone where you hear the music and tap the button below.</p>
        <DecibelTracker key={round} title={null} onReading={setReading} />
        {reading && (
          <p className={cn("rounded-xl px-3 py-2.5 text-[14px] leading-5 font-medium", reading.peak > limit ? "bg-[#fbe9e6] text-[#B02A1B]" : "bg-accent-tint text-body")}>
            Loudest: {reading.peak} dB, average {reading.average} dB{reading.peak > limit ? `. That's over the ${limit} dB limit.` : "."} This goes with your report.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="report-reason">
        <h3 id="report-reason" className="text-[17px] leading-6 font-semibold text-ink">2. What&apos;s wrong?</h3>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button key={r.key} type="button" aria-pressed={reason === r.key} onClick={() => setReason(r.key)} className={cn(reason === r.key ? "kp-chip on" : "kp-chip", "cursor-pointer")}>
              {r.label}
            </button>
          ))}
        </div>
        <label htmlFor="report-note" className="mt-2 text-[14px] leading-5 font-medium text-ink">
          Anything else? (optional)
        </label>
        <textarea id="report-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the bass is shaking my windows" className="kp-input h-auto! resize-none py-2.5! text-[16px]!" />
        <label htmlFor="report-contact" className="mt-2 text-[14px] leading-5 font-medium text-ink">
          Email or phone, if you want a reply (optional)
        </label>
        <input id="report-contact" maxLength={200} value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="email" className="kp-input text-[16px]!" />
      </section>

      <div className="flex flex-col gap-3">
        <Verification key={round} onToken={setToken} />
        <button type="button" disabled={busy || !reason || !token} onClick={() => void send()} className="b primary big w-full cursor-pointer disabled:opacity-50">
          {busy ? "Sending…" : "Send report"}
        </button>
        {!reason && <p className="text-center text-[13px] leading-[18px] text-muted">Pick what&apos;s wrong to send the report.</p>}
        {error && (
          <p role="alert" className="text-center text-[14px] leading-5 text-[#B02A1B]">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** The "Send a report" button in the noise limit tile. The banner's link opens it too. */
export function NoiseReportButton({ className }: { className?: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const open = () => trigger.current?.click();
    window.addEventListener(OPEN_NOISE_REPORT, open);
    return () => window.removeEventListener(OPEN_NOISE_REPORT, open);
  }, []);
  return (
    <BottomSheetTile label="Send a noise report" triggerRef={trigger} className={className} sheet={<ReportForm />}>
      Send a report
    </BottomSheetTile>
  );
}
