/**
 * Formatting helpers shared by Server and Client Components.
 *
 * Anything relative to "now" takes the current time as an argument instead
 * of reading the clock, so Server Components stay deterministic while
 * prerendering and Client Components pass the real clock after hydration.
 */

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}

/** 90 → "$90.00" */
export function money(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

/** Minutes after midnight → "3:00 pm". */
export function formatTime(minutesOfDay: number): string {
  const total = ((minutesOfDay % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** 17 → "5 pm" */
export function formatHour(hour: number): string {
  const suffix = hour >= 12 && hour < 24 ? "pm" : "am";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12} ${suffix}`;
}

/** "3:00 pm to 5:00 pm" */
export function formatRange(start: number, minutes: number): string {
  return `${formatTime(start)} to ${formatTime(start + minutes)}`;
}

/** 150 → "2 hours 30 min", 60 → "1 hour", 45 → "45 min" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h ? `${h} ${h === 1 ? "hour" : "hours"}` : "";
  const mins = m ? `${m} min` : "";
  return [hours, mins].filter(Boolean).join(" ") || "0 min";
}

/* ---------------------------------- Dates --------------------------------- */

/** Local calendar date → "YYYY-MM-DD". */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** "YYYY-MM-DD" → local Date at midnight. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** "2026-11-07" → "Sat, Nov 7" */
export function formatDay(iso: string): string {
  return parseISODate(iso).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
}

/** "2026-11-07" → "Nov 7" */
export function formatMonthDay(iso: string): string {
  return parseISODate(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}

/** Message list timestamps: "2:14 pm", "Yesterday", "Mon", "Oct 28". */
export function formatMessageTime(iso: string, now: number): string {
  const at = new Date(iso);
  const today = toISODate(new Date(now));
  const day = toISODate(at);
  if (day === today) return formatTime(at.getHours() * 60 + at.getMinutes());
  if (day === addDays(today, -1)) return "Yesterday";
  if (now - at.getTime() < 6 * 86_400_000) return at.toLocaleDateString("en-CA", { weekday: "short" });
  return at.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}

/** 2_840_000 → "0:47:20" */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 85_200_000 → "23 h 40 min" */
export function formatTimeLeft(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

/**
 * A YouTube title without the upload extras: "(Official Music Video)", "[Lyrics]", "Audio",
 * "HD", @handles and #tags. The song name and the artist stay.
 */
const EXTRAS = "official|music\\s*video|video|audio|lyrics?|lyric\\s*video|visuali[sz]er|hd|hq|4k|m\\/?v|remaster(?:ed)?|with\\s+lyrics";
export function cleanTitle(title: string): string {
  const t = title
    .replace(new RegExp(`[(\\[【]([^)\\]】]*\\b(?:${EXTRAS})\\b[^)\\]】]*)[)\\]】]`, "gi"), " ")
    .replace(/\bofficial\s+(?:music\s+)?(?:video|audio|lyric\s+video|visuali[sz]er)\b/gi, " ")
    .replace(/(^|\s)[@#][\w.]+/g, " ")
    .replace(/\s*[|｜]\s*(?:[^|｜]*\b(?:official|lyrics?|video|audio)\b[^|｜]*)$/i, " ")
    .replace(/\s+(?:hd|hq|4k)\s*$/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s\-–—|:·,]+$/g, "")
    .replace(/\s+(?:w\/|ft\.?|feat\.?|with)$/i, "")
    .replace(/[\s\-–—|:·,]+$/g, "")
    .trim();
  return t || title;
}
