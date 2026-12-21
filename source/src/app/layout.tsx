import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE_DESCRIPTION, SITE_INDEXABLE, SITE_NAME, SITE_TITLE, SITE_URL, pageOpenGraph } from "@/lib/site";
import "./globals.css";
import "./kp-footer.css";
import "./kinsppl-ds.css";

/*
 * Apple devices render the built-in SF Pro (see --font-sans in globals.css).
 * Elsewhere, Inter — the closest open typeface — self-hosted by next/font with
 * a size-matched fallback (no layout shift, no request to Google). It isn't
 * preloaded, so iPhones and Macs never download it; the `opsz` axis gives
 * large text the tighter Display cut, like SF Pro Display.
 */
const inter = localFont({ src: "./fonts/inter.woff2", weight: "100 900", variable: "--font-inter", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: pageOpenGraph({ title: SITE_TITLE, description: SITE_DESCRIPTION }),
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false, address: false, email: false },
  // Hidden from search until launch (SITE_INDEXING=on, see docs/seo.md). Pages
  // that set their own robots (bookings, admin…) stay noindex either way.
  robots: SITE_INDEXABLE
    ? {
        index: true,
        follow: true,
        googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
      }
    : { index: false, follow: false, googleBot: { index: false, follow: false } },
  // Search Console and Bing Webmaster Tools ownership, if verified by meta tag.
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Stops iOS from zooming into inputs smaller than 16px; pinch-zoom still works.
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#f2f2f2",
  colorScheme: "light",
};

/*
 * Two sections share this document:
 *  - (marketing) — the public cover page and GTA area pages: normal,
 *    document-scrolling web pages built for search.
 *  - (app) — the member dashboard (/dashboard): browse, message and book.
 *    See app/(app)/dashboard/layout.tsx.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" className={inter.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
