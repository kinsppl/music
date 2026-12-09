import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";
import { AREAS } from "@/lib/areas";
import { TOPICS } from "@/lib/topics";
import { Container } from "./primitives";

export function MarketingFooter() {
  return (
    <footer className="border-t border-black/[0.06] bg-white pt-14 pb-[calc(var(--safe-bottom)+40px)]">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_2.4fr]">
          <div>
            <Link href="/" aria-label="Kinspeople home" className="inline-block rounded-md">
              <Wordmark aria-hidden className="h-6 w-auto text-black" />
            </Link>
            <p className="mt-4 max-w-xs text-[15px] leading-6 text-ink/70">
              Find someone to hang out with at public places across Toronto. Opening in the Greater Toronto Area first.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            <FooterColumn title="Activities">
              {TOPICS.map((t) => (
                <FooterLink key={t.slug} href={`/activities/${t.slug}`}>
                  {t.name}
                </FooterLink>
              ))}
            </FooterColumn>
            <FooterColumn title="Rent a friend in">
              {AREAS.slice(0, 5).map((area) => (
                <FooterLink key={area.slug} href={`/rent-a-friend/${area.slug}`}>
                  {area.name}
                </FooterLink>
              ))}
            </FooterColumn>
            <FooterColumn title="More GTA areas">
              {AREAS.slice(5).map((area) => (
                <FooterLink key={area.slug} href={`/rent-a-friend/${area.slug}`}>
                  {area.name}
                </FooterLink>
              ))}
            </FooterColumn>
            <FooterColumn title="Kinspeople">
              <FooterLink href="/dashboard">Browse kinspeople</FooterLink>
              <FooterLink href="/#how-it-works">How it works</FooterLink>
              <FooterLink href="/safety">Safety rules</FooterLink>
              <FooterLink href="/become-a-host">Become a host</FooterLink>
              <FooterLink href="/about">About</FooterLink>
              <FooterLink href="/#faq">FAQ</FooterLink>
              <FooterLink href="/contact">Contact us</FooterLink>
            </FooterColumn>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-black/[0.06] pt-6 text-[13px] text-ink/55 sm:flex-row sm:justify-between">
          <p>© 2026 Kinspeople. Made in Toronto.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {[
              ["/privacy", "Privacy"],
              ["/terms", "Terms"],
              ["/community-guidelines", "Community guidelines"],
              ["/contact", "Contact"],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="transition-colors hover:text-black">
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </Container>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[13px] font-semibold text-black">{title}</h2>
      <ul className="mt-3 flex flex-col gap-2">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-[14px] text-ink/70 transition-colors hover:text-black">
        {children}
      </Link>
    </li>
  );
}
