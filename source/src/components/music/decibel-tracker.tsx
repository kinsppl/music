"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";

/** The loudest the meter shows. Everyday sounds sit well under this. */
const MAX_DB = 110;

function describe(db: number) {
  if (db < 50) return "Quiet";
  if (db < 70) return "Conversation";
  if (db < 85) return "Loud";
  return "Very loud";
}

/**
 * Part of the "Help us maintain policy noise levels and reduce harm to your neighbours" tile. Listens through the phone's microphone and shows an estimate of how loud it is
 * around the player, in decibels. Phone microphones are not calibrated, so the
 * number is a guide, not a measurement. Nothing is recorded or sent anywhere:
 * the level is worked out on the phone and thrown away.
 */
/** What one listen measured: the loudest moment, the average and how long it listened. */
export type Reading = { peak: number; average: number; seconds: number };

export function DecibelTracker({ className, title = "Help us maintain policy noise levels and reduce harm to your neighbours", onReading }: { className?: string; title?: string | null; onReading?: (reading: Reading) => void }) {
  const [db, setDb] = useState<number | null>(null);
  const [state, setState] = useState<"idle" | "listening" | "blocked">("idle");
  const stop = useRef<(() => void) | null>(null);

  // Let go of the microphone when leaving the page.
  useEffect(() => () => stop.current?.(), []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let frame = 0;
      let smooth = 0;
      let peak = 0;
      let total = 0;
      let count = 0;
      let lastSent = 0;
      const began = performance.now();
      const tick = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const rms = Math.sqrt(sum / samples.length);
        // Loudness against full scale, nudged up to a rough sound pressure level.
        const estimate = Math.min(MAX_DB, Math.max(0, 20 * Math.log10(Math.max(rms, 1e-5)) + 94));
        smooth = smooth * 0.85 + estimate * 0.15;
        setDb(Math.round(smooth));
        // Skip the first half second, while the reading settles from zero.
        if (onReading && performance.now() - began > 500) {
          peak = Math.max(peak, smooth);
          total += smooth;
          count += 1;
          const t = performance.now();
          if (t - lastSent > 250) {
            lastSent = t;
            onReading({ peak: Math.round(peak), average: Math.round(total / count), seconds: Math.round((t - began) / 1000) });
          }
        }
        frame = requestAnimationFrame(tick);
      };
      tick();
      setState("listening");
      stop.current = () => {
        cancelAnimationFrame(frame);
        stream.getTracks().forEach((track) => track.stop());
        void context.close();
        stop.current = null;
      };
    } catch {
      setState("blocked");
    }
  }

  function halt() {
    stop.current?.();
    setState("idle");
    setDb(null);
  }

  const level = db ?? 0;
  return (
    <div className={cn("flex flex-col", className)}>
      {title && <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.01em] text-ink">{title}</h3>}
      <div className={cn("flex items-end justify-between gap-3", title && "mt-4")}>
        <p className="text-[44px] leading-none font-semibold tracking-[-0.03em] text-accent tabular-nums">
          {db === null ? "--" : db}
          <span className="ml-1 text-[18px] font-medium tracking-normal text-muted">dB</span>
        </p>
        <p className="pb-1 text-[15px] leading-5 font-medium text-ink">{db === null ? "Not listening" : describe(db)}</p>
      </div>
      <div
        className="mt-3 h-3 overflow-hidden rounded-full bg-accent-tint"
        role="meter"
        aria-label="Sound level in decibels"
        aria-valuemin={0}
        aria-valuemax={MAX_DB}
        aria-valuenow={level}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#7fa8ff] via-[#3f66c4] to-[#b3402a] transition-[width] duration-150 ease-out"
          style={{ width: `${(level / MAX_DB) * 100}%` }}
        />
      </div>
      <p className="mt-4 text-[13px] leading-[18px] text-body">
        {state === "blocked"
          ? "The microphone is blocked. Allow it in your browser settings to help us detect noise levels."
          : "Enabling uses your microphone to detect noise levels. Nothing is recorded."}
      </p>
      <button
        type="button"
        onClick={state === "listening" ? halt : start}
        className="b secondary mt-3 w-full cursor-pointer gap-2"
      >
        {state === "listening" ? "Stop" : "Enable microphone"}
      </button>
      <p className="mt-3 text-[12px] leading-4 text-muted">An estimate from your phone&apos;s microphone, not an exact measurement.</p>
    </div>
  );
}
