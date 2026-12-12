"use client";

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

const AMOUNTS = [5, 10, 25, 50] as const;

/** The inside of the donation bottom sheet: a short thank you, amounts to pick, and the Donate button. */
export function DonateSheetContent() {
  const [amount, setAmount] = useState<number>(10);
  const [token,setToken]=useState(""),[round,setRound]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function donate(){setBusy(true);setError("");try{const d=await musicApi("/api/donations/checkout",{amount_cents:amount*100,token});location.assign(d.url);}catch(e){setError(e instanceof Error?e.message:"Checkout unavailable");setToken("");setRound(v=>v+1);}finally{setBusy(false);}}
  const button =
    "ios-btn ios-filled h-14 w-full cursor-pointer gap-3 px-6 text-[17px] leading-[22px] font-medium shadow-[0_6px_18px_-6px_rgb(46_75_145/0.55)]";
  return (
    <div className="flex flex-col items-center gap-5 pt-2 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent">
        <HeartOutline className="size-9" />
      </span>
      <div>
        <h2 className="text-[24px] leading-8 font-semibold tracking-[-0.02em] text-ink">Support Kinsmusic</h2>
        <p className="mt-1.5 text-[16px] leading-[22px] text-body">Every gift helps us keep the music playing for our neighbours. Thank you.</p>
      </div>
      <div className="grid w-full grid-cols-4 gap-2" role="radiogroup" aria-label="Donation amount">
        {AMOUNTS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={amount === value}
            onClick={() => setAmount(value)}
            className={cn(
              "h-12 cursor-pointer rounded-full text-[17px] leading-6 font-semibold tabular-nums transition-colors active:scale-95",
              amount === value ? "bg-accent text-white" : "bg-accent-tint text-accent",
            )}
          >
            ${value}
          </button>
        ))}
      </div>
      {liveConfigured ? (<><Verification key={round} onToken={setToken}/><p role="status">{error}</p><button type="button" disabled={!token||busy} onClick={()=>void donate()} className={button}>Donate ${amount}</button></>) : DONATE_URL ? (
        <a href={DONATE_URL} target="_blank" rel="noopener noreferrer" className={button}>
          Donate ${amount}
        </a>
      ) : (
        <button type="button" title="Link coming soon" className={button}>
          Donate ${amount}
        </button>
      )}
    </div>
  );
}
