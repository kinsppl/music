import { Heart } from "@/components/icons";
import { priceFor } from "@/lib/booking";
import { findKinsperson, findPlace } from "@/lib/data/mock";
import { firstName, formatDuration } from "@/lib/format";
import type { Activity } from "@/lib/types";
import { CATEGORY_IMAGE } from "./activity-card";
import { Tile } from "./shelf";

/** Row version of an activity (see Shelf): illustration on top, details below. */
export function ActivityTile({ activity }: { activity: Activity }) {
  const kin = findKinsperson(activity.kinspersonSlug);
  const place = findPlace(activity.placeId);
  if (!kin) return null;

  return (
    <Tile
      href={`/dashboard/activities/${activity.id}`}
      image={CATEGORY_IMAGE[activity.category]}
      badge={kin.rating >= 4.9 ? "Top rated" : undefined}
      saveKin={kin}
      title={activity.title}
      lines={[
        `with ${firstName(kin.name)} · ${formatDuration(activity.minutes)}${place ? ` · ${place.name}` : ""}`,
        <span key="price" className="inline-flex items-center gap-1">
          ${priceFor(kin, activity.minutes).toFixed(0)} total ·
          <Heart className="size-3.5 text-muted" aria-hidden />
          {kin.rating.toFixed(1)}
        </span>,
      ]}
    />
  );
}
