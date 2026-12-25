"use client";

import { ReceiptText } from "lucide-react"; // no design-system icon for this yet
import { useState } from "react";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { guestId, musicApi, useGuestAccount } from "@/components/music/live-api";
import { cn } from "@/lib/format";
import { getLang, T, tr, useLang } from "@/lib/i18n";

type Extra = { kind: "voice" | "move_up"; method: "paid" | "free"; status: "held" | "used" | "captured" | "done" | "canceled" };
type Receipt = { id: string; title: string | null; created_at: string; voice: boolean; extras: Extra[] };

/** What happened to the money, always one of these: Free, $1.00 charged, $1.00 on hold, Not charged. */
function money(e: Extra) {
  if (e.method === "free") return tr("common.free");
  if (e.status === "captured") return tr("rcpt.charged");
  if (e.status === "held") return tr("rcpt.hold");
  return tr("rcpt.notCharged");
}

function when(iso: string) {
  const lang = getLang();
  return new Date(iso).toLocaleString(lang === "en" ? "en-CA" : lang, { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Receipts, in the profile menu: one card for each song this phone (or account) asked for. Works for guests without an account. */
export function ReceiptsRow({ className }: { className: string }) {
  useLang();
  const { token } = useGuestAccount();
  const [list, setList] = useState<Receipt[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    musicApi("/api/extras/receipts", { guest_id: guestId() }, token || undefined)
      .then((d) => setList(Array.isArray(d.receipts) ? d.receipts : []))
      .catch(() => setFailed(true));
  };
  return (
    <BottomSheetTile label={tr("rcpt.title")} onOpen={load} className={className} sheet={<ReceiptsSheet list={list} failed={failed} />}>
      <ReceiptText className="size-[22px]" strokeWidth={1.8} aria-hidden />
      <T k="rcpt.title" />
    </BottomSheetTile>
  );
}

function ReceiptsSheet({ list, failed }: { list: Receipt[] | null; failed: boolean }) {
  useLang();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[20px] leading-[26px] font-semibold text-ink"><T k="rcpt.title" /></p>
      {failed ? (
        <p role="status" className="text-[15px] leading-5 text-muted"><T k="rcpt.failed" /></p>
      ) : !list ? (
        <p role="status" className="text-[15px] leading-5 text-muted"><T k="rcpt.loading" /></p>
      ) : !list.length ? (
        <p className="text-[15px] leading-5 text-muted"><T k="rcpt.none" /></p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((r) => <ReceiptCard key={r.id} receipt={r} />)}
        </ul>
      )}
      <p className="text-center text-[13px] leading-[18px] text-muted"><T k="rcpt.foot" /></p>
      <div className="sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-app via-app to-transparent px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} className="b primary big w-full cursor-pointer">
          <T k="common.close" />
        </button>
      </div>
    </div>
  );
}

function ReceiptCard({ receipt: r }: { receipt: Receipt }) {
  // Voice messages are free now; the ones from before keep what really happened to their $1.
  const lines: { name: string; cost: string; paid?: boolean }[] = [];
  if (r.title) lines.push({ name: tr("rcpt.song"), cost: tr("common.free") });
  if (r.voice && !r.extras.some((e) => e.kind === "voice")) lines.push({ name: tr("voice.title"), cost: tr("common.free") });
  for (const e of r.extras) lines.push({ name: tr(e.kind === "voice" ? "voice.title" : "mine.moveUpShort"), cost: money(e), paid: e.method === "paid" && e.status === "captured" });
  const held = r.extras.some((e) => e.method === "paid" && e.status === "held");
  return (
    <li className="kp-card flex flex-col gap-2">
      <div>
        <p dir="auto" className="truncate text-[17px] leading-6 font-semibold text-ink rtl:text-right">{r.title ?? tr("rcpt.oldSong")}</p>
        <p className="text-[13px] leading-[18px] text-muted">{when(r.created_at)}</p>
      </div>
      <dl className="flex flex-col gap-1.5 border-t border-line pt-2">
        {lines.map((l, i) => (
          <div key={i} className="flex items-baseline justify-between gap-3 text-[15px] leading-5">
            <dt className="text-ink">{l.name}</dt>
            <dd className={cn("shrink-0", l.paid ? "font-semibold text-ink" : "text-muted")}>{l.cost}</dd>
          </div>
        ))}
      </dl>
      {held && <p className="text-[13px] leading-[18px] text-muted"><T k="rcpt.holdNote" /></p>}
    </li>
  );
}
