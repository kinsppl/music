import { ArrowRight, ChevronRight } from "@/components/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { absoluteUrl, jsonLd } from "@/lib/site";
import { FluidBorder } from "./fluid-border";

/*
 * Building blocks for the marketing pages (cover page, GTA area pages).
 * They sit outside the app shell and scroll the document like a normal site.
 */

/** Page-width container with the 16px phone gutter. */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

export function Section({
  id,
  children,
  className,
  tone = "app",
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  tone?: "app" | "white" | "dark";
}) {
  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-20 py-16 md:py-24",
        tone === "white" && "bg-white",
        tone === "dark" && "bg-[#1c1a2b] text-white",
        className,
      )}
    >
      <Container>{children}</Container>
    </section>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[13px] leading-5 font-semibold tracking-[0.08em] text-accent uppercase", className)}>
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "left",
  as: Heading = "h2",
  dark,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2";
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow ? <Eyebrow className={dark ? "text-[#b9aef0]" : undefined}>{eyebrow}</Eyebrow> : null}
      <Heading
        className={cn(
          "mt-3 text-[32px] leading-[1.1] font-bold tracking-[-0.022em] text-balance md:text-[44px]",
          dark ? "text-white" : "text-black",
        )}
      >
        {title}
      </Heading>
      {lead ? (
        <p className={cn("mt-4 text-[17px] leading-7 text-pretty", dark ? "text-white/70" : "text-ink/75")}>{lead}</p>
      ) : null}
    </div>
  );
}

/* iOS large buttons (50pt, 17pt semibold), same styles as the dashboard. */
const BUTTON_BASE = "ios-btn h-[50px] px-6 text-[17px]";

/** Primary call to action: opens the product, wrapped in the fluid border. */
export function BrowseLink({ children = "Browse kinspeople", className }: { children?: ReactNode; className?: string }) {
  return (
    <FluidBorder className={className}>
      <Link href="/dashboard" className="ios-btn ios-filled h-[44px] w-full px-6 text-[17px]">
        {children}
        <ArrowRight className="size-4" strokeWidth={2.6} aria-hidden />
      </Link>
    </FluidBorder>
  );
}

export function SecondaryLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn(BUTTON_BASE, "ios-tinted", className)}>
      {children}
    </Link>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

/**
 * Visible breadcrumb trail plus its BreadcrumbList structured data, so the two
 * never disagree. The last item is the current page.
 */
export function Breadcrumbs({ items }: { items: Array<{ name: string; href: string }> }) {
  const trail = [{ name: "Home", href: "/" }, ...items];
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: trail.map((item, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: i === 0 ? "Kinspeople" : item.name,
            item: absoluteUrl(item.href),
          })),
        }}
      />
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1 text-[13px] font-medium text-ink/55">
          {trail.map((item, i) => {
            const last = i === trail.length - 1;
            return (
              <li key={item.href} className="flex items-center gap-1">
                {i > 0 ? <ChevronRight className="size-3.5" strokeWidth={2.4} aria-hidden /> : null}
                {last ? (
                  <span aria-current="page" className="text-ink">
                    {item.name}
                  </span>
                ) : (
                  <Link href={item.href} className="hover:text-black">
                    {item.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}

/** Top of an inner marketing page: eyebrow, the page's only H1, lead and actions. */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  breadcrumbs,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
  breadcrumbs?: Array<{ name: string; href: string }>;
}) {
  return (
    <section className="pt-8 pb-14 md:pt-12 md:pb-20">
      <Container>
        {breadcrumbs ? <Breadcrumbs items={breadcrumbs} /> : null}
        <div className="mt-8 max-w-3xl">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h1 className="mt-3 text-[40px] leading-[1.05] font-bold tracking-[-0.025em] text-balance text-black sm:text-[52px] lg:text-[60px]">
            {title}
          </h1>
          {lead ? <div className="mt-5 flex flex-col gap-3 text-[18px] leading-7 text-pretty text-ink/75">{lead}</div> : null}
          {children ? <div className="mt-8 flex flex-col gap-3 sm:flex-row">{children}</div> : null}
        </div>
      </Container>
    </section>
  );
}
