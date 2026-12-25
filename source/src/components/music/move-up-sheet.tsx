"use client";

import { SheetTitle } from "@/components/music/bottom-sheet";
import { T, tr , useLang } from "@/lib/i18n";
import { useRef, useState } from "react";
import { Verification } from "@/components/music/live-api";
import { ArrowUpFilled } from "@/components/icons";

/** Price of one move up, in dollars (CAD). */
export const MOVE_UP_PRICE = 1;

/**
 * The inside of the sheet for moving your own song up the queue: what happens, then one action.
 * Signed in with today's free move up left: tr("move.free"). Otherwise: pay $1 through Stripe.
 * Not signed in: a card that offers 1 free move up a day with a free account.
 */
export function MoveUpSheet({ title, signedIn, freeLeft, onMove, onPay, onSignUp }: { title: string; signedIn: boolean; freeLeft: number | null; onMove: (check?: string) => Promise<void>; onPay: () => Promise<void>; onSignUp: () => void }) {useLang();
  const [busy, setBusy] = useState(false);
  // The free move up needs Cloudflare's check. It starts only when the guest taps, and shows a box only if Cloudflare wants a tap.
  const [checking, setChecking] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [status, setStatus] = useState("");
  const free = signedIn && (freeLeft ?? 0) > 0;
  async function go(event: React.MouseEvent<HTMLButtonElement>) {
    if (busy) return;
    const dialog = event.currentTarget.closest("dialog");
    setBusy(true);
    setStatus("");
    try {
      if (free) {
        dialogRef.current = dialog;
        setChecking(true);
        setStatus(tr("move.checking"));
        return;
      } else await onPay();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : tr("common.tryAgain"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <SheetTitle><T k="move.title" /></SheetTitle>
        <p className="mt-1 truncate text-[14px] leading-5 text-muted">{title}</p>
      </div>
      <div className="kp-card flex flex-col gap-2">
        <p className="text-[14px] leading-5 text-ink"><T k="move.body" /></p>
        <p className="text-[13px] leading-[18px] text-muted"><T k="move.rule" /></p>
        <div className="mt-1 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[14px] leading-5 font-semibold text-ink">{free ? "Today" : "Total"}</span>
          <span className="text-[17px] leading-6 font-semibold text-ink tabular-nums">{free ? tr("common.free") : `$${MOVE_UP_PRICE}.00 CAD`}</span>
        </div>
      </div>
      {signedIn && <p className="kp-help m-0!">{free ? "1 free move up left today." : "Today's free move up is used. This one is $1."}</p>}
      <button type="button" disabled={busy} onClick={(e) => void go(e)} className="b primary big w-full gap-2">
        <ArrowUpFilled className="size-5" />
        {free ? tr("move.free") : tr("pay.withStripe", { price: MOVE_UP_PRICE })}
      </button>
      {checking && (
        <Verification
          quiet
          onToken={(t) => {
            if (!t) return;
            setChecking(false);
            setStatus("");
            setBusy(true);
            onMove(t)
              .then(() => dialogRef.current?.close())
              .catch((e) => setStatus(e instanceof Error ? e.message : tr("common.tryAgain")))
              .finally(() => setBusy(false));
          }}
        />
      )}
      <p role="status" className="text-[13px] text-muted empty:hidden">{status}</p>
      {!signedIn && (
        <div className="kp-card flex flex-col gap-3">
          <div>
            <p className="text-[15px] leading-5 font-semibold text-ink"><T k="move.getFree" /></p>
            <p className="mt-0.5 text-[14px] leading-5 text-muted"><T k="move.signupBody" /></p>
          </div>
          <button type="button" onClick={onSignUp} className="filter-pill lit-pill h-11 px-5 text-[15px] font-semibold w-full cursor-pointer">
            <T k="move.google" />
          </button>
        </div>
      )}
    </div>
  );
}
