"use client";

import { T, tr , useLang } from "@/lib/i18n";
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
export function NoiseTile() {useLang();
  const [open, setOpen] = useState(false);
  return (
    <Card as="section" id="noise-limit" aria-labelledby="limit" className="scroll-mt-4">
      <h3 id="limit" className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-accent uppercase">
        <T k="noise.limitTitle" />
      </h3>
      <p className="mt-2 text-[72px] leading-none font-semibold tracking-[-0.04em] text-ink tabular-nums">
        55<span className="ml-1.5 text-[24px] font-medium tracking-normal text-muted">dB</span>
      </p>
      <p className="mt-2 text-[14px] leading-5 text-body"><T k="noise.limitBody" /></p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-accent-tint px-3 py-2.5">
        <p className="text-[14px] leading-5 text-body"><T k="noise.night" /></p>
        <p className="text-[20px] leading-6 font-semibold text-accent tabular-nums"><bdi dir="ltr">50 dB</bdi></p>
      </div>
      <p className="mt-3 text-[12px] leading-4 text-muted"><T k="noise.source" /></p>
      {/* Opens the report sheet: measure the sound, say what's wrong, and the host gets it on Telegram. */}
      <NoiseReportButton className="b primary big mt-4 w-full cursor-pointer" />
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="sound-tracker"
        className="filter-pill lit-pill h-11 px-5 text-[15px] font-semibold mt-3 w-full cursor-pointer gap-2"
      >
        {open ? tr("noise.hide") : tr("noise.check")}
      </button>
      {open && (
        <div id="sound-tracker" className="mt-4 border-t border-line pt-4">
          <DecibelTracker />
        </div>
      )}
    </Card>
  );
}
