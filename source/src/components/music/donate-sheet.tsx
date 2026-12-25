"use client";

import { SheetTitle } from "@/components/music/bottom-sheet";
import { T, tr, useLang } from "@/lib/i18n";
import {liveConfigured,musicApi,Verification} from "./live-api";
import { useState } from "react";
import { HeartOutline } from "@/components/icons";
import { cn } from "@/lib/format";

/**
 * Where the Donate button goes: the full web address of the donation page
 * (for example a Stripe or Buy Me a Coffee link). Until one is added the
 * button shows but does nothing, and nothing is collected on this page.
 */
const DONATE_URL = "";

/** Quick amounts, smallest first. tr("donate.other") lets the guest type their own amount; the server accepts $1 to $1,000. */
const AMOUNTS = [1, 5, 10] as const;
const MIN = 1;
const MAX = 1000;

/** The inside of the donation bottom sheet: a short thank you, amounts to pick, and the Donate button. */
export function DonateSheetContent() {
  useLang();
  const [choice, setChoice] = useState<number | "custom">(5);
  const [custom, setCustom] = useState("");
  const typed = Math.round(Number(custom.replace(/[^0-9.]/g, "")) * 100) / 100;
  const amount = choice === "custom" ? typed : choice;
  const valid = Number.isFinite(amount) && amount >= MIN && amount <= MAX;
  const label = tr("donate.button");
  const [token,setToken]=useState(""),[round,setRound]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[amountError,setAmountError]=useState("");
  async function donate(){setBusy(true);setError("");setAmountError("");try{if(!valid){setAmountError(amount > MAX ? `That’s more than we can take at once. Try $${MAX.toLocaleString()} or less.` : `The smallest gift is $${MIN}.`);setBusy(false);return;}const d=await musicApi("/api/donations/checkout",{amount_cents:Math.round(amount*100),token});location.assign(d.url);}catch(e){setError(e instanceof Error?e.message:tr("donate.na"));setToken("");setRound(v=>v+1);}finally{setBusy(false);}}
  const button =
    "b primary big w-full";
  return (
    <div className="flex flex-col items-center gap-5 pt-2 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent">
        <HeartOutline className="size-9" />
      </span>
      <div>
        <SheetTitle><T k="donate.title" /></SheetTitle>
        <p className="mt-1.5 text-[16px] leading-[22px] text-body"><T k="donate.body" /></p>
      </div>
      <div className="grid w-full grid-cols-4 gap-2" role="radiogroup" aria-label={tr("donate.amount")}>
        {[...AMOUNTS, "custom" as const].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={choice === value}
            onClick={() => {
              setChoice(value);
              setError("");
              setAmountError("");
            }}
            className={cn(
              "h-12 cursor-pointer rounded-full font-semibold tabular-nums transition-colors active:scale-95",
              value === "custom" ? "text-[15px] leading-5" : "text-[17px] leading-6",
              choice === value ? "bg-accent text-white" : "bg-accent-tint text-accent",
            )}
          >
            {value === "custom" ? "Other" : `$${value}`}
          </button>
        ))}
      </div>
      {choice === "custom" && (
        <div className="flex w-full flex-col gap-1.5 text-left">
          <label className="kp-label" htmlFor="donate-custom">
            <T k="donate.yours" />
          </label>
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[16px] text-muted">
              $
            </span>
            <input
              id="donate-custom"
              autoFocus
              inputMode="decimal"
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value.replace(/[^0-9.]/g, "").slice(0, 7));
                setError("");
                setAmountError("");
              }}
              placeholder="15"
              aria-invalid={amountError ? true : undefined}
              aria-describedby="donate-custom-error"
              className={cn("kp-input pl-8! text-[16px]!", amountError && "border-bad!")}
            />
          </div>
          <p id="donate-custom-error" role="alert" className="m-0 text-[13px] leading-[18px] text-bad empty:hidden">
            {amountError}
          </p>
        </div>
      )}
      {liveConfigured ? (<><Verification key={round} quiet onToken={setToken}/><p role="status" className="text-[13px] text-bad empty:hidden">{error}</p><button type="button" disabled={!token||busy} onClick={()=>void donate()} className={button}>{label}</button></>) : DONATE_URL ? (
        <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={button}>
          {label}
        </a>
      ) : (
        <button type="button" title={tr("res.soon")} className={button}>
          {label}
        </button>
      )}
    </div>
  );
}
