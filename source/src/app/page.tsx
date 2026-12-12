import { BriefcaseBusiness, Calendar, DollarSign, Download, Mail } from "lucide-react"; // no design-system icons for these yet
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { HeartOutline, InstagramIcon, KinspeopleWordmark } from "@/components/icons";
import { Card } from "@/components/dashboard/ui";
import { BottomSheetTile } from "@/components/music/bottom-sheet";
import { AnalyticsTile } from "@/components/music/analytics-tile";
import { DonateSheetContent } from "@/components/music/donate-sheet";
import { MusicTabs } from "@/components/music/music-tabs";
import { NoiseBanner } from "@/components/music/noise-banner";
import { TabsProvider } from "@/components/music/tabs-context";
import { NoiseTile } from "@/components/music/noise-tile";
import { LivePill, PlayerControls, PlayerProvider, UpNext } from "@/components/music/player";
import { VenueMap } from "@/components/music/venue-map";
import { PublishedBanners } from "@/components/music/published-banners";
import { SongSearchBar } from "@/components/music/song-search-bar";
import { ShareButton } from "@/components/preview/share-button";
import { cn } from "@/lib/format";

/*
 * kinsppl.ca/music: Jaywhy's profile as one tall page. It is built from the
 * same pieces as the app: the Card panel, the white-bordered photo cards and
 * lit pill buttons from Home, the design-system icons and the accent colors.
 * Phone first (one column); from tablets up the photo card stays fixed on the
 * left while the rest scrolls in one stacked column on the right.
 */

export const metadata: Metadata = {
  title: "Jaywhy Kim, Angel Designer",
  description: "Jaywhy Kim is an Angel Designer. Instead of lending money, he lends you design.",
  // A private preview: never listed in search, whatever the launch switch says.
  robots: { index: false, follow: false },
};

/** The address "Share website link" shares (always the real public address, even when the page is opened from a preview link). */
/** Where the music is playing: a public square in Toronto. */
const VENUE = "Mel Lastman Square";
const VENUE_ADDRESS = "5100 Yonge St, North York, ON M2N 5V7";

const SHARE_URL = "https://kinsppl.github.io/music/";

/** Jaywhy's LinkedIn: the LinkedIn button and Roxanne's recommendation card both open it. */
const LINKEDIN_URL = "https://www.linkedin.com/in/jaywhykim/";

/**
 * Contact buttons. All of them show. Fill in the link for each (full address,
 * for example "https://www.linkedin.com/in/...", "mailto:...") to make it work;
 * until then the button shows but does nothing. Share always works.
 */
const CONTACT_LINKS: { label: string; href: string; Icon: (props: { className?: string }) => ReactNode; filled?: boolean }[] = [
  { label: "jaywhyk@gmail", href: "mailto:jaywhyk@gmail.com", Icon: Mail },
  { label: "/in/jaywhykim", href: LINKEDIN_URL, Icon: BriefcaseBusiness },
  { label: "@jaywhykim", href: "https://www.instagram.com/jaywhykim/", Icon: InstagramIcon },
  { label: "Buy me a coffee", href: "", Icon: DollarSign, filled: true },
];

/**
 * This page uses blue where the rest of the app uses purple. The blues come
 * straight from the profile photo (the cloak): the royal navy of the cloak is
 * the main blue, and the soft tints are its light highlight blue (#799ee4)
 * mixed with white. Only the accent colors are swapped, here, so the app itself
 * is untouched.
 */
const BLUE = {
  "--color-accent": "#2e4b91",
  "--color-accent-soft": "#d7e2f7",
  "--color-accent-tint": "#ebf1fb",
} as CSSProperties;

/** Jaywhy's booking page on Koalendar (shown inside the page). */
const BOOKING_URL = "https://koalendar.com/e/meet-with-jaywhy";

/** Section titles: the same size as the row titles on Home. */
const H2 = "text-[22px] leading-7 font-semibold tracking-[-0.02em] md:text-[26px] md:leading-8";
/** The white-bordered photo card shell every card on Home uses. */
const PHOTO_CARD = "@container relative overflow-hidden rounded-[26px] border-[3px] border-white bg-portrait shadow-[0_2px_12px_rgb(0_0_0/0.1)]";
/** Pill buttons: the lit white pill used for the filters and arrows on Home. */
const PILL = "filter-pill lit-pill h-14 w-full cursor-pointer gap-3 px-6 text-[17px] leading-[22px]";
/** The main action: the app's solid filled purple button (ios-filled), white label. */
const PILL_FILLED = "ios-btn ios-filled h-14 w-full cursor-pointer gap-3 px-6 text-[17px] leading-[22px] font-medium shadow-[0_6px_18px_-6px_rgb(46_75_145/0.55)]";

const TILES: { heading: string; body?: string }[] = [
  { heading: "Examples of what I can give you" },
  { heading: "Examples of what you can give me" },
  { heading: "Spirit-Led Ideation", body: "I listen for the heart of your idea and shape it into clear concepts you can build." },
  { heading: "Network Expansion", body: "You introduce me to people you know who could help bring my ideas to life." },
  { heading: "Key Concepts", body: "I design a few app screens that show how your idea works, so people can see it before it is built." },
  { heading: "Equity stake", body: "You give me a share of ownership in your project, at an amount we agree on together." },
];

export default function MusicPage() {
  return (
    <main className="min-h-dvh bg-app px-4 pt-4 pb-28 md:px-6 md:pt-8 md:pb-32" style={BLUE}>
      <PlayerProvider>
      <TabsProvider initial="request">
      {/* The banner at the very top of the page. */}
      <div className="mx-auto mb-4 w-full max-w-[430px] md:mb-6 md:max-w-[1080px]">
        <NoiseBanner text="Help us reduce noise harm" button="Learn more" opens="more" scrollTo="noise-limit" />
      </div>
      <div className="mx-auto grid w-full max-w-[430px] items-start gap-6 md:max-w-[1080px] md:grid-cols-[320px_minmax(0,1fr)] md:gap-8 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-10">
        {/* The photo and name. Fixed on the left from tablets up while the rest scrolls. */}
        <header className="md:sticky md:top-8">
          <div className={cn(PHOTO_CARD, "aspect-[4/3]")}>
            <VenueMap venue={VENUE_ADDRESS} />
            <LivePill venue={VENUE} className="absolute top-3.5 right-3.5 z-10" />
            <span className="liquid-glass-clear absolute top-3.5 left-3.5 z-10 grid size-16 place-items-center rounded-full bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]!">
              <Image src="/music/preview/kinspeople-k.png" alt="Kinspeople" width={96} height={96} className="size-10 object-contain" />
            </span>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-b from-transparent via-black/45 to-black/85" />
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-0.5 p-5 text-center text-white [text-shadow:0_1px_6px_rgb(0_0_0/0.5)]">
              <h1 className="sr-only">Music player</h1>
              <PlayerControls />
            </div>
          </div>
        </header>

        <div className="flex min-w-0 flex-col gap-3">
          <MusicTabs
            tabs={[
              { key: "request", label: "Live Playlist" },
              { key: "resources", label: "Resources" },
              { key: "more", label: "More" },
            ]}
            hideFooterOn="request"
            footer={
              <footer className="card mt-5 flex flex-col gap-4 p-[22px]">
                <div className="flex items-center gap-3">
                  <Image src="/music/preview/kinspeople-k.png" alt="" width={96} height={96} className="size-11 shrink-0 object-contain" />
                  <div>
                    <p className="text-[17px] leading-6 font-semibold tracking-[-0.01em] text-ink">Kinsmusic</p>
                    <p className="text-[14px] leading-5 text-muted">By Kinspeople</p>
                  </div>
                </div>
                <p className="text-[15px] leading-[22px] text-body">Every Kinsmusic party happens in a public place, open to everyone nearby.</p>
                {/* Opens the booking calendar (Koalendar) in a bottom sheet. It is loaded as a page inside a frame, the same address as the embed code, so no outside script runs on this site. */}
                <BottomSheetTile
                  label="Chat with Jaywhy. Opens the booking calendar"
                  className="filter-pill lit-pill h-11 w-full cursor-pointer gap-2 px-5 text-[15px] leading-5"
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
                {CONTACT_LINKS.filter((link) => link.href && !link.filled).map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    className="filter-pill lit-pill h-11 w-full cursor-pointer gap-2 px-5 text-[15px] leading-5"
                    {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    <Icon className="size-5" aria-hidden />
                    <span>{label}</span>
                  </a>
                ))}
              <ShareButton title="Kinsmusic" url={SHARE_URL} className="filter-pill lit-pill h-11 w-full cursor-pointer gap-2 px-5 text-[15px] leading-5" />
                <p className="text-[13px] leading-[18px] text-muted">&copy; 2026 Kinspeople</p>
              </footer>
            }
            panels={{
              request: (
                <>
                  <UpNext />
                  <PublishedBanners />
                </>
              ),
              resources: (
                <>
              {/* Resources: two tiles of the same size side by side (not a carousel). */}
              <section className="flex min-w-0 flex-col gap-3.5" aria-label="Resources">
                <div className="grid grid-cols-2 items-stretch gap-3">
                  {/* A smaller gradient card: tapping it opens the partner sheet. */}
                  <BottomSheetTile
                    label="Share your brand with +1000 local views a day, partner with us. Opens the partner sheet"
                    className="card flex h-full min-h-[176px] w-full cursor-pointer flex-col justify-between gap-5 bg-gradient-to-br from-[#2e4b91] via-[#3f66c4] to-[#7fa8ff] p-4 text-left text-white transition-transform active:scale-[0.98]"
                  sheet={
                    <>
              <section className="flex flex-col gap-3.5" aria-labelledby="principles">
                <h2 id="principles" className={H2}>
                  Why partner with me
                </h2>
                <a href="/music/advertise/" className={PILL_FILLED}>Submit a business banner</a>
                <Card>
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <Image src="/music/preview/bartering.png" alt="" width={192} height={192} className="size-16 object-contain" />
                      <p className="mt-3 text-[15px] leading-[22px] text-body">
                        <strong className="text-ink">Bartering:</strong> is the direct exchange of goods or services for other goods or services without using money
                      </p>
                    </div>
                    <div>
                      <Image src="/music/preview/mutual-agreement.png" alt="" width={192} height={192} className="size-16 object-contain" />
                      <p className="mt-3 text-[15px] leading-[22px] text-body">
                        <strong className="text-ink">Mutual agreement:</strong> Both parties must agree that the items or services being swapped have equal or fair value.
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-1 overflow-hidden rounded-[14px]">
                    {TILES.map((tile) => (
                      <div key={tile.heading} className="bg-accent-tint p-4">
                        <h3 className="text-[16px] leading-[22px] font-semibold text-accent">{tile.heading}</h3>
                        {tile.body ? <p className="mt-1.5 text-[15px] leading-[22px] text-body">{tile.body}</p> : null}
                      </div>
                    ))}
                  </div>
                </Card>
              </section>

              <section className="flex flex-col gap-3.5" aria-labelledby="contact">
                <h2 id="contact" className={H2}>
                  Let&apos;s connect
                </h2>
                {/* Booking: Koalendar's own booking page, embedded under the title. */}
                <div id="booking" className="scroll-mt-4 overflow-hidden rounded-[26px] border-[3px] border-white bg-white shadow-[0_2px_12px_rgb(0_0_0/0.1)]">
                  <iframe
                    src={BOOKING_URL}
                    title="Book a time with Jaywhy"
                    loading="lazy"
                    className="block h-[760px] w-full border-0 md:h-[720px]"
                  />
                </div>
                <div className="flex flex-col gap-3 xl:grid xl:grid-cols-2">
                  <ShareButton title="Jaywhy Kim, Angel Designer" url={SHARE_URL} className={PILL} />
                  {CONTACT_LINKS.map(({ label, href, Icon, filled }) =>
                    href ? (
                      <a key={label} href={href} className={filled ? PILL_FILLED : PILL} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                        <Icon className="size-5" aria-hidden />
                        <span>{label}</span>
                      </a>
                    ) : (
                      <button key={label} type="button" aria-disabled={filled ? undefined : true} title="Link coming soon" className={filled ? PILL_FILLED : PILL}>
                        <Icon className="size-5" aria-hidden />
                        <span>{label}</span>
                      </button>
                    ),
                  )}
                </div>
              </section>

                    </>
                  }
                  >
                    <p className="text-[17px] leading-[1.2] font-semibold tracking-[-0.02em]">Share your brand with +1000 local views a day</p>
                    {/* The same dark liquid glass pill as on the Kinspeople cards. It is a look-alike button: the whole card opens the sheet. */}
                    <span className="liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! self-start rounded-full px-3.5 py-1.5 text-[14px] leading-5 font-medium whitespace-nowrap">
                      Partner with us
                    </span>
                  </BottomSheetTile>
                  {/* Promotes the cape hoodie. A warm gradient, since it is the one that warms you up. */}
                  <div className="card flex h-full min-h-[176px] flex-col justify-between gap-5 bg-gradient-to-br from-[#b3402a] via-[#e0702f] to-[#f6b44d] p-4 text-white">
                    <div>
                      <p className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-white/85 uppercase">Kinsclothing</p>
                      <p className="mt-1 text-[17px] leading-[1.2] font-semibold tracking-[-0.02em]">The cape hoodie that warms you up</p>
                    </div>
                    {/* The same dark liquid glass pill as on the Kinspeople cards. No web address yet, so it does nothing until one is added. */}
                    <button type="button" title="Link coming soon" className="liquid-glass-clear bg-[rgb(0_0_0/0.3)]! [background-image:linear-gradient(180deg,rgb(255_255_255/0.16),rgb(255_255_255/0.02)_50%,rgb(255_255_255/0.08))]! border-white/40! shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.55),0_2px_8px_rgb(0_0_0/0.18)]! flex cursor-pointer items-center gap-2 self-start rounded-full px-3.5 py-1.5 text-[14px] leading-5 font-medium whitespace-nowrap">
                      Shop with us
                    </button>
                  </div>
                </div>
              </section>

              {/* The Kinspeople tile: the silver k on the left, the wordmark and tagline on the right. Tapping it opens kinsppl.ca. */}
              <a
                href="https://www.kinsppl.ca"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Kinspeople, Arranged Friendship Platform. Opens kinsppl.ca"
                className="relative flex cursor-pointer items-center gap-5 overflow-hidden rounded-[26px] bg-[#262626] px-6 py-6 shadow-[0_2px_12px_rgb(0_0_0/0.1)] transition-transform active:scale-[0.99] sm:gap-8 sm:px-10 sm:py-8"
              >
                <Image
                  src="/music/preview/kinspeople-k.png"
                  alt="The Kinspeople logo, a silver k with a dot"
                  width={720}
                  height={680}
                  sizes="(max-width: 430px) 30vw, 140px"
                  className="h-auto w-[28%] max-w-[150px] shrink-0"
                />
                <div className="min-w-0 text-white">
                  <h3>
                    <KinspeopleWordmark className="h-7 w-auto brightness-0 invert sm:h-10" />
                  </h3>
                  <p className="mt-2 text-[14px] leading-5 text-white/90 sm:text-[17px] sm:leading-6">Arranged Friendship Platform</p>
                </div>
              </a>

              {/* The festival tile: the picture fills the card, with a dark fade at the bottom so the white title and description read clearly. */}
              <div className="@container relative aspect-[16/10] overflow-hidden rounded-[26px] bg-[#050b18] shadow-[0_2px_12px_rgb(0_0_0/0.1)]">
                <Image
                  src="/music/music/revival-festival.webp"
                  alt="Revival Music Festival 2027: a night festival under the stars, with a glowing stage, mountains, waterfalls and a crowd with their hands raised"
                  fill
                  sizes="(max-width: 430px) 100vw, 640px"
                  className="object-cover"
                />
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-transparent via-[#030a1a]/65 to-[#030a1a]/95" />
                <div className="absolute inset-x-0 bottom-0 flex flex-col gap-[1.2cqw] p-[5cqw] text-white [text-shadow:0_1px_8px_rgb(2_8_24/0.8)]">
                  <h3 className="text-[max(20px,6.4cqw)] leading-[1.1] font-semibold tracking-[-0.02em]">Revival Music Festival 2027</h3>
                  <p className="text-[max(13px,3.6cqw)] leading-snug text-white/90">A night of worship and music under the open sky, with our neighbours.</p>
                </div>
              </div>
                </>
              ),
              more: (
                <>
              {/* About: a title above the Kinsmusic tile. */}
              <section className="flex flex-col gap-3.5" aria-label="About">
                <Card as="section" aria-labelledby="why">
                  <div className="flex items-center gap-3">
                    <Image src="/music/preview/kinspeople-k.png" alt="" width={96} height={96} className="size-11 shrink-0 object-contain" />
                    <div>
                      <h2 id="why" className="text-[17px] leading-6 font-semibold tracking-[-0.01em] text-ink">
                        Kinsmusic
                      </h2>
                      <p className="text-[14px] leading-5 text-muted">Local outdoor healing parties</p>
                    </div>
                  </div>
                  <p className="mt-4 text-[17px] leading-6 text-body">
                    Live worship music in a public square, open to everyone nearby. Bring a blanket, meet your neighbours and let the music do the
                    healing. Request a song, move it up the queue and hear it played live, all in the open air.
                  </p>
                  {/* Opens the donation bottom sheet (the same one as the heart button in the bottom bar). */}
                  <BottomSheetTile
                    label="Support us. Opens the donation sheet"
                    className="filter-pill lit-pill mt-4 h-11 w-full cursor-pointer gap-2 px-5 text-[15px] leading-5"
                    sheet={<DonateSheetContent />}
                  >
                    <HeartOutline className="size-5" aria-hidden />
                    Support us
                  </BottomSheetTile>
                </Card>
              </section>

              {/* Our promise: one tile with the Toronto noise limit in big type. Its button opens the sound tracker (microphone) inside the same tile. */}
              <section className="flex flex-col gap-3.5" aria-label="Our promise">
                <NoiseTile />
              </section>

              {/* The busker permit, a preview of the PDF and a way to download it. The copy has the home address blacked out and is flattened, so the hidden text is really gone. */}
                <Card as="section" aria-labelledby="busking">
                  <h3 id="busking" className="text-[17px] leading-6 font-semibold tracking-[-0.01em] text-ink">
                    Busking permit
                  </h3>
                  <p className="mt-1 text-[14px] leading-5 text-muted">City of Toronto Busker permit for music, Toronto, Ontario</p>
                  <div className="relative mt-4 overflow-hidden rounded-[14px] border border-line bg-white">
                    <Image src="/music/music/busker-permit-preview.webp" alt="Preview of the City of Toronto busker permit. It says Busker, with a permit number and the conditions: performance, musician, non-amplified" width={1000} height={691} sizes="(max-width: 430px) 100vw, 520px" className="h-auto w-full" />
                  </div>
                  <a href="/music/music/busker-permit.pdf" download="busker-permit.pdf" className="filter-pill lit-pill mt-4 h-11 w-full cursor-pointer gap-2 px-5 text-[15px] leading-5">
                    <Download className="size-5" aria-hidden />
                    Download (PDF)
                  </a>
                </Card>

              {/* The analytics dashboard: songs played to date and partners on the platform. */}
              <AnalyticsTile />
                </>
              ),
            }}
          />
        </div>
      </div>
      <SongSearchBar />
      </TabsProvider>
      </PlayerProvider>
    </main>
  );
}
