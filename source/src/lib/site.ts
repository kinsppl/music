/**
 * Site-wide constants for metadata, sitemap and structured data.
 * The SEO setup and the launch switch are described in docs/seo.md.
 */

/** The one address we want search engines to use (www, https). */
export const PRODUCTION_URL = "https://www.kinsppl.ca";

/**
 * Origin for canonical URLs, the sitemap and social cards. Every Vercel
 * deployment (production and previews) points at PRODUCTION_URL, so Google
 * only ever sees one address. NEXT_PUBLIC_SITE_URL overrides it.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  if (process.env.VERCEL) return PRODUCTION_URL;
  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();

/**
 * The launch switch. Until SITE_INDEXING is "on", every page says noindex,
 * every response carries an X-Robots-Tag: noindex header, and robots.txt
 * doesn't list the sitemap. Preview deployments always stay hidden.
 * The value is read at build time, so redeploy after changing it.
 */
export const SITE_INDEXABLE =
  process.env.SITE_INDEXING === "on" && (process.env.VERCEL_ENV ?? "production") === "production";

export const SITE_NAME = "Kinspeople";

/** ≤ 155 characters, no dashes (docs/marketing-copy-guide.md). */
export const SITE_DESCRIPTION =
  "Find someone to hang out with in Toronto and the GTA. Meet a friendly local for coffee, a walk, language exchange, board games or a museum visit.";

/** Default <title> and the cover page title (≤ 60 characters). */
export const SITE_TITLE = "Rent a Friend in Toronto | Someone to Hang Out With";

/** The default social card (app/opengraph-image.tsx). */
export const SOCIAL_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Kinspeople: find someone to hang out with in Toronto and the GTA",
};

/**
 * Open Graph tags for a page. A page that sets its own openGraph replaces the
 * layout's completely (Next merges metadata shallowly), so every page goes
 * through this to keep the social card, site name and locale.
 */
export function pageOpenGraph(page: { title: string; description: string; url?: string }) {
  return { type: "website" as const, siteName: SITE_NAME, locale: "en_CA", images: [SOCIAL_IMAGE], ...page };
}

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Serialises JSON-LD safely for a <script> tag (see Next docs: guides/json-ld). */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
