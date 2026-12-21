// The one footer for every page and tab: the white Kinsmusic card from the home page, with the
// booking button, contact buttons, share, the legal links and the copyright line.

import { BriefcaseBusiness, Calendar, Mail } from "lucide-react"; // no design-system icons for these yet
import Image from "next/image";
import Link from "next/link";
import { InstagramIcon } from "@/components/icons";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { ShareButton } from "@/components/preview/share-button";

const SHARE_URL = "https://music.kinsppl.com/";
/** Jaywhy's booking page on Koalendar (shown inside the page). */
const BOOKING_URL = "https://koalendar.com/e/meet-with-jaywhy";
const LINKS = [
  { label: "jaywhyk@gmail", href: "mailto:jaywhyk@gmail.com", Icon: Mail },
  { label: "/in/jaywhykim", href: "https://www.linkedin.com/in/jaywhykim/", Icon: BriefcaseBusiness },
  { label: "@jaywhykim", href: "https://www.instagram.com/jaywhykim/", Icon: InstagramIcon },
];

export function SiteFooter() {
  return (
      <footer className="card mt-5 flex flex-col gap-4 p-[22px]">
        <div className="flex items-center gap-3">
          <Image src="/preview/kinspeople-k.png" alt="" width={96} height={96} className="size-11 shrink-0 object-contain" />
          <div>
            <p className="text-[17px] leading-6 font-semibold tracking-[-0.01em] text-ink">Kinsmusic</p>
            <p className="text-[14px] leading-5 text-muted">By Kinspeople</p>
          </div>
        </div>
        <p className="text-[15px] leading-[22px] text-body">Every Kinsmusic party happens in a public place, open to everyone nearby.</p>
        {/* Opens the booking calendar (Koalendar) in a bottom sheet. It is loaded as a page inside a frame, the same address as the embed code, so no outside script runs on this site. */}
        <BottomSheetTile
          label="Chat with Jaywhy. Opens the booking calendar"
          className="b secondary w-full cursor-pointer gap-2"
          sheet={
            <div className="flex flex-col gap-3.5">
              <div className="overflow-hidden rounded-[26px] border-[3px] border-white bg-white shadow-[0_2px_12px_rgb(0_0_0/0.1)]">
                <iframe src={BOOKING_URL} title="Book a time with Jaywhy" loading="lazy" className="block h-[760px] w-full border-0 md:h-[680px]" />
              </div>
            </div>
          }
        >
          <Calendar className="size-5" aria-hidden />
          <span>Chat with Jaywhy</span>
        </BottomSheetTile>
          {/* Email, LinkedIn and Instagram (the contact buttons that have a link; the coffee one has none yet). */}
        {LINKS.map(({ label, href, Icon }) => (
          <a
            key={label}
            href={href}
            className="b secondary w-full cursor-pointer gap-2"
            {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            <Icon className="size-5" aria-hidden />
            <span>{label}</span>
          </a>
        ))}
      <ShareButton title="Kinsmusic" url={SHARE_URL} className="b secondary w-full cursor-pointer gap-2" />
        {/* The legal pages and privacy choices, always open to everyone. */}
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] leading-[18px] text-muted">
          <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link>
          <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>
          <Link href="/privacy#choices" className="underline underline-offset-2">Privacy choices</Link>
        </p>
        <p className="text-[13px] leading-[18px] text-muted">&copy; 2026 Kinspeople</p>
      </footer>
  );
}
