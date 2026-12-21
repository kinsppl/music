// The one footer for every tab and page: the simple one-line footer from the home page.

import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-4 mb-14 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[13px] leading-[18px] text-muted">
      <span>&copy; 2026 Jaywhynot Inc.</span>
      <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
      <Link href="/terms" className="underline underline-offset-2">Terms</Link>
    </footer>
  );
}
