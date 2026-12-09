import type { ReactNode } from "react";
import type { Kinsperson } from "@/lib/types";
import { Divider, Line, Thumb } from "./ui";

/** Side card on booking screens: who, then label/value lines. */
export function BookingSummary({
  kin,
  lines,
  children,
  stackedMeta,
}: {
  kin: Kinsperson;
  lines: Array<[label: string, value: ReactNode]>;
  children?: ReactNode;
  /** Price on its own line (B10–B14). */
  stackedMeta?: boolean;
}) {
  return (
    <section aria-label="Booking" className="card flex flex-col gap-3.5 p-[22px]">
      <div className="flex items-center gap-3.5">
        <Thumb person={kin} size={64} />
        <div className="min-w-0">
          <p className="text-[16px] font-semibold">{kin.name}</p>
          <p className="text-[13px] leading-[18px] text-muted">
            {kin.pronouns} · {kin.areaLong}
            {stackedMeta ? <br /> : " · "}${kin.price} / hour
          </p>
        </div>
      </div>
      <Divider />
      {lines.map(([label, value]) => (
        <Line key={label} label={label}>
          {value}
        </Line>
      ))}
      {children}
    </section>
  );
}
