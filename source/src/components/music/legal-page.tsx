import { Check } from "lucide-react"; // no design-system icon for this yet
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { ScrollChevron } from "@/components/music/scroll-chevron";
import { ConsentSwitchBar } from "@/components/music/consent";
import type { ReactNode } from "react";

// The shared layout for the Privacy Policy and Terms of Service: a short summary, a list of sections
// to jump to, the full text in the page's white cards, the scroll chevron and a simple footer.
// Open to everyone; reading it never counts as agreeing.

export type LegalSection = { heading: string; body: ReactNode[] };

const H2 = "text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8";
/** The round button from the top bar's profile circle. */
const ROUND = "bg-[var(--color-app)] border border-black/[0.04] shadow-[4px_4px_8px_rgb(0_0_0/0.10),-4px_-4px_8px_rgb(255_255_255/0.90)]";
const BODY = "text-[15px] leading-[22px] text-body [&_a]:break-words [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2";
const slug = (h: string) => h.toLowerCase().replace(/^\d+\.\s*/, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export function LegalPage({ title, effective, summary, intro, sections, extra }: { title: string; effective: string; summary: string[]; intro: ReactNode[]; sections: LegalSection[]; extra?: ReactNode }) {
  return (
    <main className="min-h-dvh bg-app px-4 pb-28" style={{ "--color-accent": "#2e4b91", "--color-accent-tint": "#ebf1fb" } as React.CSSProperties}>
      {/* A small top bar: back to the music, and which page this is. */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-app/90 px-4 py-3 backdrop-blur-md">
        <Link href="/" aria-label="Back to Kinsmusic" className={`${ROUND} grid size-11 shrink-0 place-items-center rounded-full text-ink`}>
          <ChevronLeft className="size-6" aria-hidden />
        </Link>
        <span className="text-[17px] leading-6 font-semibold text-ink">Kinsmusic</span>
      </div>
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6 pt-2">
        <header className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
          <p className="text-[14px] leading-5 text-muted">Effective {effective} · {OPERATOR}</p>
        </header>

        {/* The short version: what most people want to know, in plain words. */}
        <section className="flex flex-col gap-3" aria-labelledby="short">
          <h2 id="short" className={H2}>The short version</h2>
          <div className="card flex flex-col gap-3 p-[22px]">
            {summary.map((line) => (
              <p key={line} className="flex gap-3 text-[15px] leading-[22px] text-body">
                <Check className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
                <span>{line}</span>
              </p>
            ))}
            <p className="text-[13px] leading-[18px] text-muted">This summary helps you read the full text below. The full text is what applies.</p>
          </div>
        </section>

        {/* Jump to any part. */}
        <nav aria-labelledby="contents" className="flex flex-col gap-3">
          <h2 id="contents" className={H2}>On this page</h2>
          <div className="card flex flex-col divide-y divide-black/5 px-4 py-1">
            {sections.map((sec) => (
              <a key={sec.heading} href={`#${slug(sec.heading)}`} className="flex items-center justify-between gap-3 py-3 text-[15px] leading-[22px] font-medium text-ink">
                {sec.heading}
                <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
              </a>
            ))}
          </div>
        </nav>

        <div className="card flex flex-col gap-3 p-[22px]">
          {intro.map((p, i) => (
            <p key={i} className={BODY}>{p}</p>
          ))}
        </div>
        {sections.map((sec) => (
          <section key={sec.heading} id={slug(sec.heading)} className="flex scroll-mt-20 flex-col gap-3">
            <h2 className={H2}>{sec.heading}</h2>
            <div className="card flex flex-col gap-3 p-[22px]">
              {sec.body.map((p, i) => (
                <p key={i} className={BODY}>{p}</p>
              ))}
            </div>
          </section>
        ))}
        {extra}

        {/* A simple footer. */}
        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-black/5 pt-5 text-center text-[13px] leading-[18px] text-muted">
          <span>&copy; 2026 {OPERATOR}</span>
          <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
          <Link href="/terms" className="underline underline-offset-2">Terms</Link>
          <a href={`mailto:${EMAIL}`} className="underline underline-offset-2">Contact</a>
        </footer>
      </div>
      {/* The scroll chevron floats above the switch bar, as on the music page. */}
      <div className="fixed right-4 bottom-[calc(max(14px,env(safe-area-inset-bottom))+88px)] z-30">
        <ScrollChevron scope="page" />
      </div>
      <ConsentSwitchBar />
    </main>
  );
}

export const OPERATOR = "Jaywhynot Inc.";
export const EMAIL = "jaywhyk@gmail.com";
export const ADDRESS = "804-88 Sheppard Ave E, North York, ON M2N 0G9, Canada";
export const EFFECTIVE = "December 21, 2026";
