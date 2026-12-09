"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
import { ChevronDown } from "@/components/icons";
import Link from "next/link";
import { useActionState, useId } from "react";
import { AREAS } from "@/lib/areas";
import { cn } from "@/lib/format";
import { joinWaitlist, type WaitlistRole, type WaitlistState } from "@/lib/waitlist";

const INITIAL: WaitlistState = { status: "idle" };

/**
 * Early-access sign-up. Used on the cover page, the area pages and in the
 * app's "Request booking" sheet. `source` says where the intent came from
 * (e.g. "cover:hero" or "book:jake-kim") so sign-ups can be compared.
 */
export function WaitlistForm({
  source,
  defaultArea = "",
  defaultRole = "member",
  showRole = true,
  submitLabel = "Get early access",
  tone = "light",
  className,
}: {
  source: string;
  defaultArea?: string;
  defaultRole?: WaitlistRole;
  showRole?: boolean;
  submitLabel?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  const [state, action, pending] = useActionState(joinWaitlist, INITIAL);
  const id = useId();
  const dark = tone === "dark";

  if (state.status === "success") {
    return (
      <div
        role="status"
        className={cn(
          "flex items-start gap-3 rounded-2xl p-4 text-left",
          dark ? "bg-white/10 text-white" : "bg-accent-soft text-ink",
          className,
        )}
      >
        <CircleCheck className={cn("mt-0.5 size-5 shrink-0", dark ? "text-white" : "text-accent")} strokeWidth={2.2} />
        <div>
          <p className="text-[15px] leading-5 font-semibold">You&apos;re on the list.</p>
          <p className={cn("mt-1 text-label", dark ? "text-white/75" : "text-ink/70")}>
            We&apos;ll email you as soon as Kinspeople opens in your area. Until then, keep browsing. You don&apos;t need
            an account to look around.
          </p>
        </div>
      </div>
    );
  }

  const fieldClass = cn(
    "h-12 w-full rounded-xl border px-4 text-[16px] outline-none transition-[border-color,box-shadow] duration-200",
    dark
      ? "border-white/15 bg-white/10 text-white placeholder:text-white/50 focus:border-white/40 focus:shadow-[0_0_0_4px_rgb(255_255_255/0.12)]"
      : "border-black/10 bg-white text-ink placeholder:text-ink/45 focus:border-accent/50 focus:shadow-[0_0_0_4px_rgb(86_73_151/0.12)]",
  );

  return (
    <form action={action} className={cn("flex flex-col gap-3 text-left", className)}>
      <input type="hidden" name="source" value={source} />
      <PageField />
      {/* Honeypot for bots — hidden from people and assistive tech. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor={`${id}-email`} className="sr-only">
          Email
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@email.com"
          className={cn(fieldClass, "sm:flex-[1.4]")}
        />
        <label htmlFor={`${id}-area`} className="sr-only">
          Your area
        </label>
        <div className="relative sm:flex-1">
          <select
            id={`${id}-area`}
            name="area"
            defaultValue={defaultArea}
            className={cn(fieldClass, "appearance-none pr-10")}
          >
            <option value="">Your area</option>
            {AREAS.map((area) => (
              <option key={area.slug} value={area.slug}>
                {area.name}
              </option>
            ))}
            <option value="elsewhere">Outside the GTA</option>
          </select>
          <ChevronDown
            aria-hidden
            strokeWidth={2.4}
            className={cn(
              "pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2",
              dark ? "text-white/60" : "text-ink/50",
            )}
          />
        </div>
      </div>

      {showRole ? (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">I want to</legend>
          <RoleOption name="role" value="member" defaultChecked={defaultRole === "member"} dark={dark}>
            Find things to do
          </RoleOption>
          <RoleOption name="role" value="kinsperson" defaultChecked={defaultRole === "kinsperson"} dark={dark}>
            Host activities
          </RoleOption>
        </fieldset>
      ) : (
        <input type="hidden" name="role" value={defaultRole} />
      )}

      <button
        type="submit"
        disabled={pending}
        className={cn(
          "ios-btn h-[50px] px-6 text-[17px]",
          dark ? "bg-white text-black hover:bg-white/90" : "ios-filled",
        )}
      >
        {pending ? <LoaderCircle className="size-4 animate-spin" strokeWidth={2.6} aria-hidden /> : null}
        {submitLabel}
      </button>

      {state.status === "error" ? (
        <p role="alert" className={cn("text-label", dark ? "text-[#ffb4ae]" : "text-destructive")}>
          {state.message}
        </p>
      ) : null}

      <p className={cn("text-pill", dark ? "text-white/55" : "text-ink/55")}>
        One email when we open in your area. No spam, unsubscribe anytime. See our{" "}
        <Link href="/privacy" className={cn("underline underline-offset-2", dark ? "hover:text-white" : "hover:text-black")}>
          Privacy policy
        </Link>
        .
      </p>
    </form>
  );
}

/** The page the visitor signed up from — filled in on the client. */
function PageField() {
  return (
    <input
      type="hidden"
      name="page"
      ref={(el) => {
        if (el) el.value = window.location.pathname + window.location.search;
      }}
    />
  );
}

function RoleOption({
  name,
  value,
  defaultChecked,
  dark,
  children,
}: {
  name: string;
  value: WaitlistRole;
  defaultChecked: boolean;
  dark: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "pressable cursor-pointer rounded-full border px-4 py-2 text-label font-medium",
        dark
          ? "border-white/15 text-white/80 has-[:checked]:border-white has-[:checked]:bg-white has-[:checked]:text-black"
          : "border-black/10 bg-white text-ink/80 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
      )}
    >
      <input type="radio" name={name} value={value} defaultChecked={defaultChecked} className="sr-only" />
      {children}
    </label>
  );
}
