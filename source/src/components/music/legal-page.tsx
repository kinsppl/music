import Link from "next/link";
import type { ReactNode } from "react";

// The shared layout for the Privacy Policy and Terms of Service: the page's own background, H2 style
// and white cards. Open to everyone; reading it never counts as agreeing.

export type LegalSection = { heading: string; body: ReactNode[] };

const H2 = "text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8";

export function LegalPage({ title, effective, intro, sections, extra }: { title: string; effective: string; intro: ReactNode[]; sections: LegalSection[]; extra?: ReactNode }) {
  return (
    <main className="min-h-dvh bg-app px-4 pt-6 pb-16" style={{ "--color-accent": "#2e4b91", "--color-accent-tint": "#ebf1fb" } as React.CSSProperties}>
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
        <Link href="/" className="self-start text-[15px] leading-[22px] font-medium text-accent underline underline-offset-2">
          Back to Kinsmusic
        </Link>
        <header className="flex flex-col gap-1">
          <h1 className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
          <p className="text-[14px] leading-5 text-muted">Effective {effective}</p>
        </header>
        <div className="card flex flex-col gap-3 p-[22px]">
          {intro.map((p, i) => (
            <p key={i} className="text-[15px] leading-[22px] text-body">{p}</p>
          ))}
        </div>
        {sections.map((s) => (
          <section key={s.heading} className="flex flex-col gap-3">
            <h2 className={H2}>{s.heading}</h2>
            <div className="card flex flex-col gap-3 p-[22px]">
              {s.body.map((p, i) => (
                <p key={i} className="text-[15px] leading-[22px] text-body [&_a]:break-words [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2">{p}</p>
              ))}
            </div>
          </section>
        ))}
        {extra}
        <p className="text-[13px] leading-[18px] text-muted">&copy; 2026 Jaywhynot Inc.</p>
      </div>
    </main>
  );
}

export const OPERATOR = "Jaywhynot Inc.";
export const EMAIL = "jaywhyk@gmail.com";
export const ADDRESS = "804-88 Sheppard Ave E, North York, ON M2N 0G9, Canada";
export const EFFECTIVE = "December 21, 2026";
