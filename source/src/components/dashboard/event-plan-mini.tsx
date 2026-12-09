import type { CustomEvent } from "@/lib/data/events";
import { cn } from "@/lib/format";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/**
 * A small, scaled-down version of the event's Plan timeline, drawn to float
 * over a photo (no background): lettered circles for the public stops, small
 * squares for the rides, a dashed line between, and each stop's time and name.
 * `activeName` fills that stop's circle so the card shows where you are in it.
 */
export function EventPlanMini({
  event,
  activeName,
  className,
}: {
  event: CustomEvent;
  activeName?: string;
  className?: string;
}) {
  return (
    <ol
      aria-label={`${event.title}: plan`}
      className={cn("pointer-events-none flex flex-col text-white [text-shadow:0_1px_5px_rgb(0_0_0/0.6)]", className)}
    >
      {event.stops.map((stop, i) => {
        const isVenue = stop.kind === "venue";
        const venueNumber = event.stops.slice(0, i).filter((s) => s.kind === "venue").length;
        const last = i === event.stops.length - 1;
        const active = isVenue && stop.name === activeName;
        return (
          <li key={i} className="flex gap-2">
            <div className="flex w-4 shrink-0 flex-col items-center">
              <span
                aria-hidden
                className={cn(
                  "grid shrink-0 place-items-center border-[1.5px] border-white [text-shadow:none]",
                  isVenue
                    ? cn("size-4 rounded-full text-[9px] leading-none font-semibold", active ? "bg-white text-black" : "bg-black/20 text-white")
                    : "mt-[3px] size-2.5 rounded-[3px] bg-white",
                )}
              >
                {isVenue ? LETTERS[venueNumber] : null}
              </span>
              {last ? null : <span aria-hidden className="my-0.5 w-0 flex-1 border-l-[1.5px] border-dashed border-white/70" />}
            </div>
            <p className={cn("flex min-w-0 items-baseline gap-1.5 leading-4", last ? "" : "pb-1.5")}>
              <span className="shrink-0 text-[10px] font-semibold text-white/80">{stop.at}</span>
              <span className={cn("truncate text-[11px]", active ? "font-bold" : "font-medium")}>{stop.name}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
