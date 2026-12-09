"use client";

import { ExternalLink } from "lucide-react";
import { Info } from "@/components/icons";
import { useState } from "react";
import { adminDecide, useDemo } from "@/lib/demo-store";
import { cn, formatDuration } from "@/lib/format";
import { parseMapsLink } from "@/lib/place-review";
import type { HostActivity } from "@/lib/types";
import { HostStatusTag, placeLabel } from "./host-status";
import { BackLink, Button, Card, Help, Note, PageTitle, Skeleton } from "./ui";

/*
 * Admin review queue (docs/host-onboarding.md). The automatic check never
 * rejects: anything it can't approve lands here for a person. Admins also
 * spot-check what the check approved and can take it down.
 */

type View = "queue" | "ai" | "decided";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function AdminQueue() {
  const demo = useDemo();
  const [view, setView] = useState<View>("queue");
  if (!demo) return <Skeleton className="h-[560px]" />;

  const all = demo.hostActivities ?? [];
  const lists: Record<View, HostActivity[]> = {
    queue: all.filter((a) => a.status === "in_review").toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)),
    ai: all.filter((a) => a.status === "live" && a.history.at(-1)?.by === "ai"),
    decided: all.filter((a) => a.history.some((h) => h.by === "admin")),
  };
  const tabs: Array<{ key: View; label: string }> = [
    { key: "queue", label: `Needs review (${lists.queue.length})` },
    { key: "ai", label: `Auto-approved (${lists.ai.length})` },
    { key: "decided", label: "Decided" },
  ];
  const items = lists[view];

  return (
    <>
      <BackLink href="/dashboard/host">Back to hosting</BackLink>
      <PageTitle>Activity review</PageTitle>
      <Note icon={<Info />}>
        Preview: anyone signed in can see this queue. In production only admins can, and every decision is kept in an
        audit log.
      </Note>

      <div role="tablist" aria-label="Review lists" className="flex h-9 max-w-[520px] rounded-full bg-ios-fill p-[2px]">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={view === t.key}
            onClick={() => setView(t.key)}
            className={cn(
              "flex min-w-0 flex-1 items-center justify-center rounded-full px-3 text-[13px] leading-none whitespace-nowrap transition-[background-color,box-shadow] duration-200 sm:text-[14px]",
              view === t.key ? "bg-white font-semibold shadow-[0_2px_6px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.04)]" : "font-medium active:opacity-60",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {items.length ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {items.map((a) => (
            <ReviewCard key={a.id} activity={a} view={view} />
          ))}
        </div>
      ) : (
        <Card className="py-10 text-center">
          <p className="text-[15px] font-semibold">{view === "queue" ? "Nothing waiting. Nice." : "Nothing here yet."}</p>
        </Card>
      )}
    </>
  );
}

function ReviewCard({ activity: a, view }: { activity: HostActivity; view: View }) {
  const [note, setNote] = useState("");
  const [needNote, setNeedNote] = useState(false);
  const ai = a.history.find((h) => h.by === "ai");
  // Only link to the place if it really is a Google Maps link.
  const linkOk = parseMapsLink(a.mapsUrl) !== null;

  function reject() {
    if (!note.trim()) {
      setNeedNote(true);
      return;
    }
    adminDecide(a.id, "rejected", note);
  }

  return (
    <Card as="section" aria-label={a.title} className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold">{a.title}</h2>
          <Help>
            {a.hostName} · {a.category} · {formatDuration(a.minutes)} · submitted {when(a.createdAt)}
          </Help>
        </div>
        <HostStatusTag status={a.status} />
      </div>

      <p className="text-[14px] leading-5 text-body">{a.summary}</p>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-app px-4 py-3">
        <span className="min-w-0 text-[14px] font-medium">{placeLabel(a.place)}</span>
        {linkOk ? (
          <a href={a.mapsUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-[14px] font-semibold text-accent hover:underline">
            Open in Google Maps
            <ExternalLink className="size-3.5" strokeWidth={2.4} aria-hidden />
          </a>
        ) : (
          <span className="text-[13px] text-bad">Not a Google Maps link</span>
        )}
      </div>

      {ai ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[13px] font-semibold text-muted uppercase">
            Automatic check: {ai.outcome === "approved" ? "approved" : "sent to a person"}
          </p>
          {ai.reasons.length ? (
            <ul className="flex list-disc flex-col gap-1 pl-5 text-[14px] leading-5 text-body">
              {ai.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : (
            <Help>All four checks passed.</Help>
          )}
        </div>
      ) : null}

      {a.history
        .filter((h) => h.by === "admin")
        .map((h) => (
          <p key={h.at} className="text-[13px] text-muted">
            Admin {h.outcome === "approved" ? "approved" : "rejected"} · {when(h.at)}
            {h.note ? ` · “${h.note}”` : ""}
          </p>
        ))}

      {view !== "decided" ? (
        <div className="flex flex-col gap-2.5 border-t border-line-soft pt-3.5">
          <label htmlFor={`note-${a.id}`} className="text-[14px] font-semibold">
            Note to the host {view === "queue" ? "(required to reject)" : "(required to take down)"}
          </label>
          <textarea
            id={`note-${a.id}`}
            rows={2}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setNeedNote(false);
            }}
            placeholder="e.g. Hotels aren't allowed. Try the café across the street."
            className={cn(
              "w-full resize-none rounded-[16px] border bg-white px-4 py-2.5 text-[16px] outline-none md:text-[14px]",
              needNote ? "border-bad" : "border-line focus:border-accent/50",
            )}
          />
          {needNote ? (
            <p role="alert" className="text-[13px] font-medium text-bad">
              Tell the host why, so they can fix it.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2.5">
            {view === "queue" ? (
              <>
                <Button variant="filled" onClick={() => adminDecide(a.id, "approved", note)}>
                  Approve
                </Button>
                <Button danger onClick={reject}>
                  Reject
                </Button>
              </>
            ) : (
              <Button danger onClick={reject}>
                Take down
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
