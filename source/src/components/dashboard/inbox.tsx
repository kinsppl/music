"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { findKinsperson } from "@/lib/data/mock";
import { useDemo, useNow } from "@/lib/demo-store";
import { cn, formatMessageTime } from "@/lib/format";
import { Skeleton, Thumb } from "./ui";

/** Conversation list: the left column on desktop, the whole screen on phones. */
export function Inbox() {
  const demo = useDemo();
  const now = useNow();
  const pathname = usePathname();
  const active = pathname.split("/")[3];

  const threads = demo
    ? Object.values(demo.threads)
        .filter((t) => t.messages.length && !demo.blocked.includes(t.slug))
        .toSorted((a, b) => b.messages.at(-1)!.at.localeCompare(a.messages.at(-1)!.at))
    : [];

  return (
    <section
      aria-label="Conversations"
      className={cn(
        "flex w-full flex-col gap-3.5 px-4 pt-4 pb-8 lg:sticky lg:top-[101px] lg:h-[calc(100dvh-101px)] lg:w-[340px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-line-soft lg:px-4 lg:pt-7",
        active && "max-lg:hidden",
      )}
    >
      <div className="mx-2 flex items-center justify-between gap-3">
        <h1 className="ios-large-title">Messages</h1>
      </div>
      {!demo ? (
        <div className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[68px] rounded-2xl" />
          ))}
        </div>
      ) : threads.length ? (
        <ul className="flex flex-col gap-1">
          {threads.map((thread) => {
            const kin = findKinsperson(thread.slug);
            if (!kin) return null;
            const last = thread.messages.at(-1)!;
            const on = thread.slug === active;
            return (
              <li key={thread.slug}>
                <Link
                  href={`/dashboard/messages/${thread.slug}`}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex gap-3 rounded-2xl p-3 transition-colors",
                    on ? "bg-surface shadow-card" : "hover:bg-[#eaeaea]",
                  )}
                >
                  <Thumb person={kin} size={44} round />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-[14px] font-semibold">
                      <span className="truncate">{kin.name}</span>
                      <span className={cn("shrink-0 text-[12px]", thread.unread ? "font-semibold text-accent" : "font-normal text-muted")}>
                        {now ? formatMessageTime(last.at, now) : ""}
                      </span>
                    </div>
                    <p className={cn("truncate text-[13px]", thread.unread ? "font-semibold text-ink" : "text-muted")}>
                      {last.from === "me" ? "You: " : ""}
                      {last.text}
                    </p>
                  </div>
                  {thread.unread ? (
                    <span className="size-2.5 shrink-0 self-center rounded-full bg-accent">
                      <span className="sr-only">Unread</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mx-2 text-[14px] text-muted">
          No conversations yet. Open a Kinsperson&apos;s profile and tap “Message” to ask a question before booking.
        </p>
      )}
    </section>
  );
}
