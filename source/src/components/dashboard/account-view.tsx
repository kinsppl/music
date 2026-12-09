"use client";

import { CreditCard, LogOut, RotateCcw, ShieldCheck } from "lucide-react";
import { Info, Sparkles } from "@/components/icons";
import Link from "next/link";
import { signOut } from "@/lib/auth-actions";
import { findKinsperson } from "@/lib/data/mock";
import { resetDemo, unblockKinsperson, useDemo } from "@/lib/demo-store";
import type { CurrentUser } from "@/lib/types";
import { Button, Card, Help, Line } from "./ui";

/** Profile tab (not in the Phase 1 design yet): account basics. */
export function AccountView({ user }: { user: CurrentUser }) {
  const demo = useDemo();
  const blocked = (demo?.blocked ?? []).map(findKinsperson).filter((k) => k !== undefined);

  return (
    <>
      <h1 className="ios-large-title">Profile</h1>
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-[#707070] text-[24px] font-semibold text-white">{user.name[0]}</span>
          <div>
            <p className="text-[18px] font-semibold">{user.name}</p>
            <p className="text-[14px] text-muted">{user.city}</p>
            <p className="text-[14px] text-muted">{user.email}</p>
          </div>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <CreditCard className="size-[18px] text-accent" strokeWidth={2} aria-hidden />
            Payment method
          </h2>
          <Line label={`${user.card.brand} ending ${user.card.last4}`}>Expires {user.card.expires}</Line>
          <Help>Payments are processed by Stripe. Cards are only held, never charged, until your time together ends.</Help>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <ShieldCheck className="size-[18px] text-accent" strokeWidth={2} aria-hidden />
            Safety
          </h2>
          {blocked.length ? (
            <ul className="flex flex-col gap-2">
              {blocked.map((kin) => (
                <li key={kin.slug} className="flex items-center justify-between gap-3 text-[14px]">
                  {kin.name}
                  <button type="button" onClick={() => unblockKinsperson(kin.slug)} className="font-semibold text-accent hover:underline">
                    Unblock
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Help>You haven&apos;t blocked anyone.</Help>
          )}
          <Help>Every kinship happens in a public place, and every chat stays in the app.</Help>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <Sparkles className="size-[18px] text-accent" strokeWidth={2} aria-hidden />
            Host activities
          </h2>
          <Help>Get paid to host coffee chats, walks and more at public places in the GTA. Verify a GTA mobile number to start.</Help>
          <Link href="/dashboard/host" className="ios-btn ios-tinted h-11 self-start px-5 text-[15px]">
            {demo?.host ? "Go to hosting" : "Become a host"}
          </Link>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <Info className="size-[18px] text-accent" strokeWidth={2} aria-hidden />
            About Kinspeople
          </h2>
          <Help>How it works, safety, GTA areas and answers to common questions.</Help>
          <Link href="/" className="ios-btn ios-tinted h-11 self-start px-5 text-[15px]">
            Visit kinspeople
          </Link>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="text-[16px] font-semibold">Account</h2>
          <Help>Signed in on this device.</Help>
          <form action={signOut}>
            <button type="submit" className="ios-btn ios-gray ios-danger h-11 px-5 text-[15px]">
              <LogOut className="size-4" strokeWidth={2.2} aria-hidden />
              Sign out
            </button>
          </form>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="text-[16px] font-semibold">Preview data</h2>
          <Help>Saved people, messages and bookings in this preview live only in this browser.</Help>
          <Button danger className="self-start" onClick={resetDemo}>
            <RotateCcw className="size-4" strokeWidth={2.4} aria-hidden />
            Reset demo
          </Button>
        </Card>
      </div>
    </>
  );
}
