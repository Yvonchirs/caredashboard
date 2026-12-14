import { Badge } from "@/components/ui";
import { APP_TIME_ZONE, formatShortDate } from "@/lib/dates";
import type { TravelRequest, TravelStatus } from "@/lib/types";

const STATUS: Record<TravelStatus, { label: string; tone: "brand" | "success" | "danger" | "neutral" | "ink" }> = {
  pending: { label: "Awaiting approval", tone: "brand" },
  returned: { label: "Sent back", tone: "ink" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export function TravelStatusBadge({ status }: { status: TravelStatus }) {
  return (
    <Badge tone={STATUS[status].tone} className="shrink-0">
      {STATUS[status].label}
    </Badge>
  );
}

export function formatTripDates(request: Pick<TravelRequest, "departureDate" | "returnDate">) {
  const year = request.returnDate.slice(0, 4);
  return request.departureDate === request.returnDate
    ? `${formatShortDate(request.departureDate)} ${year}`
    : `${formatShortDate(request.departureDate)} – ${formatShortDate(request.returnDate)} ${year}`;
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: APP_TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: APP_TIME_ZONE });

/** A timestamp as "7 Dec 2026" and "17:49", in Kigali time. */
export function formatTimestamp(iso: string) {
  const date = new Date(iso);
  return { day: dayFormat.format(date), time: timeFormat.format(date) };
}
