"use client";

import { Flag, ShieldAlert } from "lucide-react";
import { X } from "@/components/icons";
import { useRef, useState } from "react";
import { blockKinsperson, unblockKinsperson, useDemo } from "@/lib/demo-store";
import { cn, firstName } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";

/**
 * "Report or block" (profile, thread) and "Report a concern" (bookings).
 * The report is a mock for now; blocking hides messaging and booking.
 */
export function ReportButton({
  kin,
  variant = "report-or-block",
  className,
  size = "sm",
}: {
  kin: Pick<Kinsperson, "slug" | "name">;
  variant?: "report-or-block" | "concern";
  className?: string;
  size?: "sm" | "md";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const demo = useDemo();
  const [sent, setSent] = useState(false);
  const name = firstName(kin.name);
  const blocked = demo?.blocked.includes(kin.slug) ?? false;
  const label = variant === "concern" ? "Report a concern" : "Report or block";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSent(false);
          ref.current?.showModal();
        }}
        className={cn(
          "ios-btn ios-gray ios-danger",
          size === "sm" ? "h-11 px-5 text-[15px]" : "h-11 px-5 text-[15px]",
          className,
        )}
      >
        <Flag className="size-4" strokeWidth={2.2} aria-hidden />
        {label}
      </button>

      <dialog ref={ref} className="kp-dialog m-auto" aria-labelledby={`report-${kin.slug}`}>
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`report-${kin.slug}`} className="text-[18px] font-semibold">
              {variant === "concern" ? "Report a concern" : `Report or block ${name}`}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => ref.current?.close()}
              className="grid size-8 place-items-center rounded-full bg-black/[0.06]"
            >
              <X className="size-4" strokeWidth={2.4} />
            </button>
          </div>

          {sent ? (
            <p role="status" className="rounded-2xl bg-ok-soft px-4 py-3 text-[14px] text-ok">
              Thanks for telling us. Our safety team reviews every report. Any payment on hold stays on hold while we
              look into it.
            </p>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
            >
              <label htmlFor={`concern-${kin.slug}`} className="text-[14px] font-semibold">
                What happened?
              </label>
              <textarea
                id={`concern-${kin.slug}`}
                required
                rows={4}
                placeholder="Tell us what went wrong. If you feel unsafe right now, leave and call 911."
                className="rounded-[20px] border border-line bg-white px-4 py-3 text-[14px] outline-none focus:border-accent/50"
              />
              <button type="submit" className="ios-btn ios-filled ios-danger h-[50px] text-[17px]">
                Send report
              </button>
            </form>
          )}

          {variant === "report-or-block" ? (
            <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
              <p className="flex items-center gap-2 text-[14px] font-semibold">
                <ShieldAlert className="size-4 text-bad" strokeWidth={2.2} aria-hidden />
                {blocked ? `${name} is blocked` : `Block ${name}`}
              </p>
              <p className="text-[13px] leading-[18px] text-muted">
                {blocked
                  ? `${name} can't message you or receive requests from you.`
                  : `${name} won't be able to message you, and you won't see them in your results.`}
              </p>
              <button
                type="button"
                onClick={() => (blocked ? unblockKinsperson(kin.slug) : blockKinsperson(kin.slug))}
                className="ios-btn ios-gray ios-danger h-11 text-[15px]"
              >
                {blocked ? `Unblock ${name}` : `Block ${name}`}
              </button>
            </div>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
