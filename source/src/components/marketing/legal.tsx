import type { ReactNode } from "react";
import { Container, PageHero } from "./primitives";

/*
 * Layout for the policy pages (privacy, terms, community guidelines): the
 * usual page hero, then readable sections. Copy follows
 * docs/marketing-copy-guide.md (no dashes in sentences).
 */

export const LEGAL_UPDATED = "November 7, 2026";

export function LegalPage({
  href,
  name,
  title,
  lead,
  children,
}: {
  href: string;
  name: string;
  title: string;
  lead: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <PageHero
        breadcrumbs={[{ name, href }]}
        eyebrow={`Last updated ${LEGAL_UPDATED}`}
        title={title}
        lead={<p>{lead}</p>}
      />
      <section className="pb-20">
        <Container>
          <div className="surface-card max-w-3xl p-6 md:p-10">
            <div className="flex flex-col gap-9">{children}</div>
          </div>
        </Container>
      </section>
    </>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.01em] text-black">{title}</h2>
      <div className="flex flex-col gap-3 text-[16px] leading-7 text-ink/80 [&_a]:font-medium [&_a]:text-accent [&_a:hover]:underline [&>ul]:flex [&>ul]:flex-col [&>ul]:gap-1.5 [&>ul>li]:ml-5 [&>ul>li]:list-disc">
        {children}
      </div>
    </section>
  );
}
