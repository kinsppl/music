"use client";

import { useState } from "react";
import { Card } from "@/components/dashboard/ui";
import { DecibelTracker } from "@/components/music/decibel-tracker";
import { NoiseReportButton } from "@/components/music/noise-report";

/**
 * One tile for the noise promise. It shows the City of Toronto limit in big
 * type. The button opens the sound level tracker (the microphone) inside the
 * same tile, and closing it lets go of the microphone again.
 *
 * The limit is from the City of Toronto noise page: amplified and musical
 * instrument sound, a 10 minute average, measured at the neighbour's outdoor
 * living area: 55 dB(A) from 7 am to 11 pm and 50 dB(A) from 11 pm to 7 am.
 */
export function NoiseTile() {
  const [open, setOpen] = useState(false);
  return (
    <Card as="section" id="noise-limit" aria-labelledby="limit" className="scroll-mt-4">
      <h3 id="limit" className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-accent uppercase">
        Toronto noise limit
      </h3>
      <p className="mt-2 text-[72px] leading-none font-semibold tracking-[-0.04em] text-ink tabular-nums">
        55<span className="ml-1.5 text-[24px] font-medium tracking-normal text-muted">dB</span>
      </p>
      <p className="mt-2 text-[14px] leading-5 text-body">The most our music may reach at our neighbours&apos; outdoor space, from 7 am to 11 pm.</p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-accent-tint px-3 py-2.5">
        <p className="text-[14px] leading-5 text-body">11 pm to 7 am</p>
        <p className="text-[20px] leading-6 font-semibold text-accent tabular-nums">50 dB</p>
      </div>
      <p className="mt-3 text-[12px] leading-4 text-muted">A 10 minute average in dB(A). Source: City of Toronto noise bylaw. Check toronto.ca for the latest limits.</p>
      {/* Opens the report sheet: measure the sound, say what's wrong, and the host gets it on Telegram. */}
      <NoiseReportButton className="b primary big mt-4 w-full cursor-pointer" />
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="sound-tracker"
        className="b secondary mt-3 w-full cursor-pointer gap-2"
      >
        {open ? "Hide the sound tracker" : "Check our sound level"}
      </button>
      {open && (
        <div id="sound-tracker" className="mt-4 border-t border-line pt-4">
          <DecibelTracker />
        </div>
      )}
    </Card>
  );
}
