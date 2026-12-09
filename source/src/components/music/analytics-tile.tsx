import { Card } from "@/components/dashboard/ui";
import { cn } from "@/lib/format";

/** Counts for the dashboard: songs played live to date and partners on the platform. Sample numbers: real ones come once songs and partners are counted. */
const TOTALS: { label: string; value: string; light?: boolean; grey?: boolean }[] = [
  { label: "Songs requested & played live to date", value: "1,284", light: true },
  { label: "Partners on the platform", value: "12", light: true, grey: true },
];

/** A short analytics dashboard: songs played to date, partners on the platform, and how many people on the street a song request reaches. */
export function AnalyticsTile() {
  return (
    <Card as="section" aria-labelledby="analytics">
      <h3 id="analytics" className="text-[13px] leading-[18px] font-semibold tracking-[0.06em] text-accent uppercase">
        Dashboard
      </h3>
      <p className="mt-1 text-[14px] leading-5 text-muted">Since March 1st, 2027</p>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {TOTALS.map(({ label, value, light, grey }) => (
          // Light blue with blue text, or (grey) light grey with dark grey text.
          <div key={label} className={light ? (grey ? "rounded-2xl bg-chip p-3.5" : "rounded-2xl bg-accent-tint p-3.5") : "rounded-2xl bg-accent p-3.5 text-white"}>
            <dd className={cn("text-[34px] leading-none font-semibold tracking-[-0.03em] tabular-nums", light ? (grey ? "text-ink" : "text-accent") : "")}>{value}</dd>
            <dt className={light ? "mt-2 text-[13px] leading-[18px] text-body" : "mt-2 text-[13px] leading-[18px] text-white/85"}>{label}</dt>
          </div>
        ))}
        {/* What a song request brings: about 10 people on the street hear it live. */}
        <div className="col-span-2 flex items-center gap-4 rounded-2xl bg-accent p-3.5 text-white">
          <dd className="shrink-0 text-[34px] leading-none font-semibold tracking-[-0.03em] tabular-nums">~10</dd>
          <dt className="text-[14px] leading-5 text-white">
            Viewers on the street for every song request
            <span className="block text-[12px] leading-4 text-white/75">An approximate average</span>
          </dt>
        </div>
      </dl>
    </Card>
  );
}
