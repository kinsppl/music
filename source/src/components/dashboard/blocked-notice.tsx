"use client";

import { ShieldAlert } from "lucide-react";
import { unblockKinsperson, useDemo } from "@/lib/demo-store";
import { firstName } from "@/lib/format";
import type { Kinsperson } from "@/lib/types";

/** Shown on a profile or thread after the member blocks this kinsperson. */
export function BlockedNotice({ kin }: { kin: Pick<Kinsperson, "slug" | "name"> }) {
  const demo = useDemo();
  if (!demo?.blocked.includes(kin.slug)) return null;
  const name = firstName(kin.name);

  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-bad-soft px-4 py-3 text-[14px] text-bad">
      <ShieldAlert className="size-4 shrink-0" strokeWidth={2.2} aria-hidden />
      <span className="flex-1">You blocked {name}. They can&apos;t message you or receive your requests.</span>
      <button type="button" onClick={() => unblockKinsperson(kin.slug)} className="font-semibold underline-offset-2 hover:underline">
        Unblock
      </button>
    </div>
  );
}
