"use client";

import { MapPin, Plus, Sparkles } from "@/components/icons";
import { Phone, ShieldCheck } from "lucide-react";
import { formatPhone } from "@/lib/host-phone";
import { currentUser } from "@/lib/data/mock";
import { useDemo } from "@/lib/demo-store";
import { formatDuration } from "@/lib/format";
import { AGREEMENT_VERSION } from "@/lib/agreements";
import { HostStatusTag, placeLabel } from "./host-status";
import { ButtonLink, Card, Help, Line, PageTitle, Skeleton, Tag } from "./ui";

/** Hosting: become a host, then manage your activities and their review status. */
export function HostHub() {
  const demo = useDemo();
  if (!demo) return <Skeleton className="h-[480px]" />;

  const host = demo.host;
  if (!host) {
    return (
      <>
        <PageTitle>Host activities</PageTitle>
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_320px]">
          <Card className="flex flex-col gap-4">
            <h2 className="flex items-center gap-2 text-[18px] font-semibold">
              <Sparkles className="size-5 text-accent" aria-hidden />
              Get paid to share what you enjoy
            </h2>
            <p className="text-[15px] leading-6 text-body">
              Host coffee chats, walks, language practice, board games or museum visits at public places in Toronto and
              the GTA. Guests book the activity, at your hourly rate.
            </p>
            <ul className="flex flex-col gap-3 text-[14px] leading-5 text-body">
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-[18px] shrink-0 text-accent" strokeWidth={2} aria-hidden />
                Verify a Toronto or GTA mobile number. No ID upload or selfie.
              </li>
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-[18px] shrink-0 text-accent" aria-hidden />
                Add each activity with a Google Maps link to the public place where it happens.
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-accent" strokeWidth={2} aria-hidden />
                Clear public places go live right away. Anything else is checked by a person, usually within a day.
              </li>
            </ul>
            <ButtonLink href="/dashboard/host/apply" variant="filled" size="lg" className="self-start">
              Get started
            </ButtonLink>
          </Card>
          <Card className="flex flex-col gap-2">
            <h2 className="text-[16px] font-semibold">Both sides agree</h2>
            <Help>
              You accept the host agreement once, and confirm each activity. Guests accept the guest agreement with every
              request. Same rules for everyone: platonic, public places, everything in the app.
            </Help>
          </Card>
        </div>
      </>
    );
  }

  const mine = (demo.hostActivities ?? []).filter((a) => a.hostName === currentUser.name);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle
          tag={
            <Tag tone="ok">
              <Phone className="size-[11px]" strokeWidth={3} aria-hidden />
              Phone verified
            </Tag>
          }
        >
          Hosting
        </PageTitle>
        <ButtonLink href="/dashboard/host/activities/new" variant="filled">
          <Plus className="size-4" aria-hidden />
          New activity
        </ButtonLink>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-7">
        <section aria-labelledby="your-activities" className="flex min-w-0 flex-col gap-3">
          <h2 id="your-activities" className="text-[18px] font-semibold">
            Your activities
          </h2>
          {mine.length ? (
            mine.map((a) => {
              const last = a.history.at(-1)!;
              return (
                <Card key={a.id} as="section" aria-label={a.title} className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[16px] font-semibold">{a.title}</h3>
                    <HostStatusTag status={a.status} />
                  </div>
                  <Help>
                    {a.category} · {formatDuration(a.minutes)} · {placeLabel(a.place)}
                  </Help>
                  {a.status === "in_review" ? (
                    <p className="rounded-xl bg-wait-soft px-3 py-2 text-[13px] text-wait">
                      A person on our team is checking this, usually within a day.
                    </p>
                  ) : null}
                  {a.status === "not_approved" ? (
                    <p className="rounded-xl bg-bad-soft px-3 py-2 text-[13px] text-bad">
                      {last.note ?? "This activity wasn't approved."}
                    </p>
                  ) : null}
                  {a.status === "live" && last.by === "admin" && last.note ? <Help>Reviewer note: {last.note}</Help> : null}
                </Card>
              );
            })
          ) : (
            <Card className="flex flex-col items-start gap-3">
              <p className="text-[15px] font-semibold">No activities yet</p>
              <Help>Add your first activity. You&apos;ll need a Google Maps link to the public place where it happens.</Help>
              <ButtonLink href="/dashboard/host/activities/new" variant="tinted">
                Add an activity
              </ButtonLink>
            </Card>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <h2 className="text-[16px] font-semibold">Your host account</h2>
            <Line label="Mobile">{formatPhone(host.phone.slice(2))}</Line>
            <Line label="Languages">{host.languages.join(", ")}</Line>
            <Line label="Host agreement">
              {host.agreement.version === AGREEMENT_VERSION ? "Accepted" : "New version to accept"}
            </Line>
            {host.headline ? <Help>“{host.headline}”</Help> : null}
          </Card>
          <Card className="flex flex-col gap-2">
            <h2 className="text-[16px] font-semibold">Review queue</h2>
            <Help>See what admins see when the automatic check sends an activity to a person.</Help>
            <ButtonLink href="/dashboard/admin" variant="tinted" className="self-start">
              Open review queue
            </ButtonLink>
          </Card>
        </aside>
      </div>
    </>
  );
}
