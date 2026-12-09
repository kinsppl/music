"use client";

import { Bookmark } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import type { Kinsperson } from "@/lib/types";
import { KinspersonCard } from "./kinsperson-card";
import { ButtonLink, Skeleton } from "./ui";

/** S1 — Saved Kinspeople. */
export function SavedView({ kinspeople }: { kinspeople: Kinsperson[] }) {
  const demo = useDemo();
  const saved = demo ? kinspeople.filter((k) => demo.saved.includes(k.slug)) : [];

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-3.5">
        <h1 className="ios-large-title">Saved</h1>
        <span className="text-[14px] text-muted">
          {demo ? `${saved.length} ${saved.length === 1 ? "Kinsperson" : "Kinspeople"}` : ""}
        </span>
        <ButtonLink href="/dashboard" variant="tinted" size="sm" className="ml-auto">
          Browse more
        </ButtonLink>
      </div>

      {!demo ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 xl:grid-cols-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="aspect-[4/6]" />
          ))}
        </div>
      ) : saved.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 xl:grid-cols-4">
          {saved.map((kin) => (
            <KinspersonCard key={kin.id} kin={kin} />
          ))}
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
          <Bookmark className="size-7 text-heart" strokeWidth={1.8} aria-hidden />
          <p className="text-[15px] font-semibold">No one saved yet</p>
          <p className="max-w-sm text-[13px] text-muted">
            Tap the bookmark on any Kinsperson to keep them here for later.
          </p>
          <ButtonLink href="/dashboard" variant="filled">
            Find a Kinsperson
          </ButtonLink>
        </div>
      )}
    </>
  );
}
