"use client";
import { useLang } from "@/lib/i18n";

import { Check, SquareArrowOutUpRight } from "lucide-react";
import { useState } from "react";

/** Copies the given web address to the clipboard (and falls back to the phone's share sheet if copying isn't allowed). */
export function ShareButton({ className, title, url }: { className?: string; title: string; url: string }) {useLang();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Copying can be blocked (for example in some in-app browsers): offer the share sheet instead.
      try {
        await navigator.share?.({ title, url });
      } catch {
        // Cancelling the share sheet is fine: nothing to do.
      }
    }
  }

  return (
    <button type="button" onClick={copy} className={className}>
      {copied ? <Check className="size-5" aria-hidden /> : <SquareArrowOutUpRight className="size-5" aria-hidden />}
      <span>{copied ? "Link copied" : "Copy website link"}</span>
    </button>
  );
}
