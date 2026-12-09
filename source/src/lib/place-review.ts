import type { ActivityCategory, MapsPlace, ReviewDecision } from "@/lib/types";

/*
 * Activity review (docs/host-onboarding.md). Every activity needs a Google
 * Maps link to where it happens. An automatic check approves it only when all
 * of these pass; anything else is escalated to the admin queue — the check
 * never rejects on its own, a person does.
 *
 *   1. The link points to a named Google Maps place (not a dropped pin).
 *   2. The place is in the GTA.
 *   3. The place is a clearly public type (café, library, museum, park…).
 *   4. The activity reads as platonic.
 *
 * Production: on the server, expand short links (maps.app.goo.gl) by
 * following the redirect, read the place ID, call Google Places API (New)
 * Place Details for `types`, `businessStatus`, `regularOpeningHours` and
 * `location`, and have an LLM read the title and description against the host
 * agreement. Store the place ID (Google allows keeping it indefinitely).
 * The preview stands in for Places with the place name in the link.
 */

/** Rough GTA bounds: Burlington/Milton to Clarington, Lake Ontario to Georgina. */
const GTA_BOUNDS = { south: 43.3, north: 44.45, west: -80.25, east: -78.45 };

/** Place types we approve automatically (stand-in for Places `types`). */
const PUBLIC_PLACE = /\b(caf[eé]s?|coffee|espresso|roasters?|tea ?house|bakery|library|museum|gallery|art centre|park|garden|gardens|square|market|bookstore|books|conservatory|community centre|science centre|aquarium|zoo|waterfront|trail|beach|board game caf[eé])\b/i;

/** Types that always go to a person: private, overnight, alcohol or body-contact venues. */
const NEEDS_PERSON = /\b(hotel|inn|motel|suites?|hostel|airbnb|residences?|apartments?|condos?|lofts?|homes?|spa|massage|sauna|bath ?house|wellness|club|nightclub|lounge|bar|pub|karaoke|studio|private)\b/i;

/** Words in an activity that a person should read before it goes live. */
const SENSITIVE_TEXT = [
  "date", "dating", "romantic", "romance", "girlfriend", "boyfriend", "gfe", "cuddle", "cuddling", "kiss", "massage",
  "sexy", "intimate", "overnight", "sleepover", "hotel", "my place", "your place", "my apartment", "my condo",
  "escort", "sugar", "lingerie", "adult", "nsfw", "drinks at",
];

export interface ReviewCheck {
  label: string;
  pass: boolean;
  detail: string;
}

export interface ActivityInput {
  title: string;
  category: ActivityCategory;
  summary: string;
  minutes: number;
  mapsUrl: string;
}

const GOOGLE_HOST = /^(www\.)?google\.[a-z.]+$|^maps\.google\.[a-z.]+$/;

function coords(text: string): { lat: number; lng: number } | null {
  // !3d<lat>!4d<lng> is the place's own pin; @lat,lng is the map's centre.
  const pin = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  const at = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  const m = pin ?? at;
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}

const LATLNG = /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/;

/** Reads a Google Maps link. Null when it isn't one. */
export function parseMapsLink(raw: string): MapsPlace | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();

  if (host === "maps.app.goo.gl" || (host === "goo.gl" && url.pathname.startsWith("/maps"))) return { kind: "short" };
  if (!GOOGLE_HOST.test(host)) return null;
  const isMaps = host.startsWith("maps.") || url.pathname.startsWith("/maps");
  if (!isMaps) return null;

  const placeId = url.searchParams.get("query_place_id") ?? undefined;
  const decode = (s: string) => decodeURIComponent(s.replace(/\+/g, " ")).trim();
  const full = decodeURIComponent(url.pathname + url.search);

  const place = url.pathname.match(/\/maps\/place\/([^/]+)/);
  if (place) {
    const name = decode(place[1]!);
    const at = coords(full);
    if (LATLNG.test(name)) {
      const [, lat, lng] = name.match(LATLNG)!;
      return { kind: "pin", lat: Number(lat), lng: Number(lng) };
    }
    return { kind: "place", name, placeId, ...at };
  }

  const q = url.searchParams.get("q") ?? url.searchParams.get("query") ?? url.pathname.match(/\/maps\/search\/([^/]+)/)?.[1];
  if (q) {
    const text = decode(q);
    const ll = text.match(LATLNG);
    if (ll) return { kind: "pin", lat: Number(ll[1]), lng: Number(ll[2]) };
    // A search with a place ID is as good as a place link.
    return { kind: placeId ? "place" : "search", name: text, placeId, ...coords(full) };
  }

  const at = coords(full);
  return at ? { kind: "pin", ...at } : null;
}

function inGta(p: MapsPlace) {
  if (p.lat === undefined || p.lng === undefined) return null;
  const b = GTA_BOUNDS;
  return p.lat >= b.south && p.lat <= b.north && p.lng >= b.west && p.lng <= b.east;
}

function sensitiveWords(text: string) {
  const lower = ` ${text.toLowerCase().replace(/[^a-z0-9' ]+/g, " ")} `;
  return SENSITIVE_TEXT.filter((w) => lower.includes(` ${w} `));
}

/** The automatic check. Approves, or escalates to an admin with the reasons. */
export function reviewActivity(input: ActivityInput, now = new Date()): { place: MapsPlace | null; checks: ReviewCheck[]; decision: ReviewDecision } {
  const place = parseMapsLink(input.mapsUrl);
  const checks: ReviewCheck[] = [];

  // 1. A named place
  if (!place) {
    checks.push({ label: "Google Maps place", pass: false, detail: "This isn't a Google Maps link." });
  } else if (place.kind === "place") {
    checks.push({ label: "Google Maps place", pass: true, detail: place.name ?? "Named place" });
  } else {
    const detail = {
      pin: "A dropped pin, not a named place. Could be a home address.",
      search: "A search, not a specific place.",
      short: "A short link. The server expands these in production; a person checks it in the preview.",
    }[place.kind];
    checks.push({ label: "Google Maps place", pass: false, detail });
  }

  // 2. In the GTA
  const gta = place ? inGta(place) : null;
  checks.push(
    gta === null
      ? { label: "In Toronto and the GTA", pass: false, detail: "Couldn't read the location from the link." }
      : { label: "In Toronto and the GTA", pass: gta, detail: gta ? "Inside the GTA." : "Outside the GTA." },
  );

  // 3. A public place type
  const name = place?.name ?? "";
  const risky = name.match(NEEDS_PERSON)?.[0];
  const isPublic = PUBLIC_PLACE.test(name);
  checks.push(
    risky
      ? { label: "Public place", pass: false, detail: `The name includes “${risky.toLowerCase()}”, so a person checks it.` }
      : isPublic
        ? { label: "Public place", pass: true, detail: "A public place type." }
        : { label: "Public place", pass: false, detail: "Couldn't tell if this place is public." },
  );

  // 4. Platonic
  const words = sensitiveWords(`${input.title} ${input.summary}`);
  checks.push(
    words.length
      ? { label: "Platonic activity", pass: false, detail: `Mentions ${words.map((w) => `“${w}”`).join(", ")}.` }
      : { label: "Platonic activity", pass: true, detail: "Reads as a platonic activity." },
  );

  const failed = checks.filter((c) => !c.pass);
  return {
    place,
    checks,
    decision: {
      by: "ai",
      outcome: failed.length ? "escalated" : "approved",
      reasons: failed.map((c) => `${c.label}: ${c.detail}`),
      at: now.toISOString(),
    },
  };
}
