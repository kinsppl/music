import { T } from "@/lib/i18n";
import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

/*
 * Rendered by the root layout, outside both the app shell and the marketing
 * layout, so it stands on its own.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-app px-8 text-center">
      <span className="splash-logo mb-6 !size-24 !animate-none">
        <LogoMark className="h-9 w-auto text-black" />
      </span>
      <h1 className="text-section font-bold"><T k="nf.title" /></h1>
      <p className="mt-1 text-label text-ink/60">This page or Kinsperson may have moved.</p>
      <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
        <Link
          href="/dashboard"
          className="pressable flex h-[54px] items-center justify-center rounded-full bg-accent text-label font-medium text-white hover:bg-[#4b3f86]"
        >
          Browse kinspeople
        </Link>
        <Link
          href="/"
          className="button-light pressable flex h-[54px] items-center justify-center text-label font-medium text-black"
        >
          <T k="nf.home" />
        </Link>
      </div>
    </main>
  );
}
