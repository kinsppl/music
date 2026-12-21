// The one footer for every page and tab: the Kinsppl homepage footer (kinsppl/home, "kp-foot"),
// with the same logo, tagline, columns, links and copyright. Its links point to the homepage;
// Terms and Privacy point to the Kinsmusic pages, which are the ones guests agree to here.

import Image from "next/image";
import Link from "next/link";

const HOME = "https://kinsppl.github.io/home/";
const KINSPPL = "https://www.kinsppl.ca/";

type Item = { label: string; href: string; local?: boolean };
const COLUMNS: { title: string; items: Item[] }[] = [
  {
    title: "Explore",
    items: [
      { label: "Home", href: HOME },
      { label: "Revival: The Surrender Room", href: HOME + "listing.html" },
      { label: "Store", href: HOME + "store.html" },
      { label: "Kinsdesign", href: "https://kinsppl.github.io/kinsdesign/" },
      { label: "Start screen", href: HOME + "launch.html" },
    ],
  },
  { title: "Apps", items: [{ label: "Revival app", href: HOME + "revival.html" }] },
  { title: "Earn", items: [{ label: "Earn Kinscoins", href: KINSPPL + "affiliate?from=demo" }] },
  {
    title: "You",
    items: [
      { label: "Finder page", href: KINSPPL + "finder/jaywhy-kim" },
      { label: "Kinsperson profile", href: KINSPPL + "kins/jaywhy-kim" },
    ],
  },
  {
    title: "Kinsppl",
    items: [
      { label: "About", href: KINSPPL + "about" },
      { label: "Safety", href: KINSPPL + "safety" },
      { label: "Become a host", href: KINSPPL + "become-a-host" },
      { label: "Contact", href: KINSPPL + "contact" },
      { label: "Terms", href: "/terms", local: true },
      { label: "Privacy", href: "/privacy", local: true },
      { label: "Site map", href: HOME + "sitemap.html" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="kp-foot" aria-label="Site map">
      <div className="kp-foot-in">
        <div className="kp-foot-brand">
          <Image alt="Kinsppl" width={147} height={36} src="/music/kinsppl-wordmark-navy.png" className="kp-foot-logo" />
          <p>Find something to do together in Toronto and the GTA.</p>
        </div>
        <nav className="kp-foot-grid" aria-label="Site map">
          {COLUMNS.map((col) => (
            <div key={col.title} className="kp-foot-col">
              <h2 className="kp-foot-h">{col.title}</h2>
              <ul>
                {col.items.map((it) => (
                  <li key={it.label}>{it.local ? <Link href={it.href}>{it.label}</Link> : <a href={it.href}>{it.label}</a>}</li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <p className="kp-foot-copy">&copy; 2026 Kinsppl</p>
    </footer>
  );
}
