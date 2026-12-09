import type { BookingStatus } from "@/lib/types";
import { Tag, type TagTone } from "./ui";

export const STATUS: Record<BookingStatus, { label: string; tone: TagTone }> = {
  requested: { label: "Waiting for reply", tone: "wait" },
  confirmed: { label: "Confirmed", tone: "ok" },
  live: { label: "In progress", tone: "ok" },
  ended: { label: "Feedback needed", tone: "wait" },
  completed: { label: "Completed", tone: "neutral" },
  declined: { label: "Declined", tone: "bad" },
  expired: { label: "Expired", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export function StatusTag({ status }: { status: BookingStatus }) {
  const { label, tone } = STATUS[status];
  return <Tag tone={tone}>{label}</Tag>;
}
