import { estimatedCost, venueStops, type CustomEvent } from "@/lib/data/events";
import { findKinsperson } from "@/lib/data/mock";
import { Tile } from "./shelf";

/** Row version of a custom event (see Shelf). */
export function EventTile({ event }: { event: CustomEvent }) {
  const host = findKinsperson(event.hostSlug);
  const venues = venueStops(event);
  const [, max] = estimatedCost(event);

  return (
    <Tile
      href={`/dashboard/events/${event.id}`}
      image={venueStops(event)[0]?.image ?? "/music/artwork/night-out.svg"}
      badge={`${venues.length} stops`}
      saveKin={host}
      title={event.title}
      lines={[`${event.when} · ${event.span}`, venues.map((v) => v.name).join(" → "), `Up to $${max} · rides included`]}
    />
  );
}
