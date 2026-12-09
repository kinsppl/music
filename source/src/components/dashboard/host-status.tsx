import { Check } from "lucide-react";
import type { HostActivityStatus, MapsPlace } from "@/lib/types";
import { Tag } from "./ui";

export function HostStatusTag({ status }: { status: HostActivityStatus }) {
  if (status === "live")
    return (
      <Tag tone="ok">
        <Check className="size-[11px]" strokeWidth={3.2} aria-hidden />
        Live
      </Tag>
    );
  if (status === "in_review") return <Tag tone="wait">In review</Tag>;
  return <Tag tone="bad">Not approved</Tag>;
}

/** "Art Gallery of Ontario", "Dropped pin at 43.66, -79.42", … */
export function placeLabel(p: MapsPlace) {
  if (p.kind === "short") return "Short Google Maps link";
  if (p.kind === "pin") return p.lat !== undefined ? `Dropped pin at ${p.lat.toFixed(4)}, ${p.lng!.toFixed(4)}` : "Dropped pin";
  return p.name ?? "Unknown place";
}
