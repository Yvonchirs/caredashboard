import { Badge } from "@/components/ui";
import type { ExpenseAction, ExpenseEvent, ExpenseStatus } from "@/lib/types";
import { formatTimestamp } from "../travel/travel-ui";

const STATUS: Record<ExpenseStatus, { label: string; tone: "brand" | "success" | "danger" | "neutral" | "ink" }> = {
  checking: { label: "Awaiting check", tone: "brand" },
  pending: { label: "Awaiting approval", tone: "brand" },
  returned: { label: "Sent back", tone: "ink" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** Requests that block another one on the same trip. */
export const OPEN_EXPENSE_STATUSES: ExpenseStatus[] = ["checking", "pending", "returned", "approved"];

export function ExpenseStatusBadge({ status }: { status: ExpenseStatus }) {
  return (
    <Badge tone={STATUS[status].tone} className="shrink-0">
      {STATUS[status].label}
    </Badge>
  );
}

const ACTION: Record<ExpenseAction, string> = {
  submitted: "Submitted",
  checked: "Checked against the policy",
  returned: "Sent back for changes",
  resubmitted: "Edited and resubmitted",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

/** Every step of a request, oldest first. */
export function ExpenseHistory({ events }: { events: ExpenseEvent[] }) {
  return (
    <ol className="space-y-3 border-l-2 border-line pl-4">
      {events.map((event, index) => {
        const at = formatTimestamp(event.at);
        return (
          <li key={index} className="relative text-sm">
            <span
              aria-hidden
              className={`absolute top-1.5 -left-[1.3rem] size-2.5 rounded-full ${event.action === "returned" || event.action === "rejected" ? "bg-danger" : "bg-navy"}`}
            />
            <p>
              <span className="font-bold">{ACTION[event.action]}</span> by {event.by.name}
            </p>
            <p className="text-xs text-ink-subtle tabular">
              {at.day} at {at.time}
            </p>
            {event.comment && <p className="mt-1 border-l-4 border-line-strong pl-2 whitespace-pre-line">{event.comment}</p>}
          </li>
        );
      })}
    </ol>
  );
}
