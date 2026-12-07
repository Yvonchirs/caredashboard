import { Badge } from "@/components/ui";
import { formatShortDate } from "@/lib/dates";
import type { TravelRequest, TravelStatus } from "@/lib/types";

const STATUS: Record<TravelStatus, { label: string; tone: "brand" | "success" | "danger" | "neutral" }> = {
  pending: { label: "Awaiting approval", tone: "brand" },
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
