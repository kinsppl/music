import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";
import { FluidBorder } from "./fluid-border";
import { Container } from "./primitives";

const NAV = [
  { href: "/activities", label: "Activities" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/safety", label: "Safety" },
  { href: "/rent-a-friend", label: "GTA areas" },
  { href: "/become-a-host", label: "Become a host" },
];

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-app/85 pt-[var(--safe-top)] backdrop-blur-xl backdrop-saturate-150">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link href="/" aria-label="Kinspeople home" className="shrink-0 rounded-md">
          <Wordmark aria-hidden className="h-6 w-auto text-black" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-[14px] font-medium text-ink/80 transition-colors hover:bg-black/[0.05] hover:text-black"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="#early-access"
            className="hidden rounded-full px-3.5 py-2 text-[14px] font-medium text-ink/80 transition-colors hover:bg-black/[0.05] hover:text-black sm:inline-flex"
          >
            Early access
          </Link>
          <FluidBorder className="!p-[2px]">
            <Link href="/dashboard" className="ios-btn ios-filled h-9 px-4 text-[14px]">
              Browse
              <span className="-ml-1.5 hidden sm:inline">&nbsp;kinspeople</span>
            </Link>
          </FluidBorder>
        </div>
      </Container>
    </header>
  );
}
