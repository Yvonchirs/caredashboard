import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountingTable } from "@/components/accounting-table";
import { PrintButton } from "@/components/print-button";
import { Alert, buttonStyles, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatLongDate } from "@/lib/dates";
import { formatRwf } from "@/lib/money";
import { requireUser } from "@/lib/session";
import type { ExpenseRequest } from "@/lib/types";
import { formatTimestamp, formatTripDates } from "../../travel/travel-ui";
import { ExpenseHistory, ExpenseStatusBadge } from "../expense-ui";
import { countMeals, MealSummary } from "../meal-grid";
import { CancelExpenseButton, ExpenseReviewForm } from "./expense-actions";
import { PrintableExpense } from "./printable-expense";

/** "Wednesday 30 December 2026 at 07:00", or just the date when no time was given. */
const when = (date: string, time: string | null) => `${formatLongDate(date)}${time ? ` at ${time}` : ""}`;

export const metadata: Metadata = { title: "Expense request" };

async function loadRequest(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await api<ExpenseRequest>(`/expense-requests/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
}

export default async function ExpenseRequestPage({ params, searchParams }: PageProps<"/expenses/[id]">) {
  const [user, { id }, query] = await Promise.all([requireUser(), params, searchParams]);
  const request = await loadRequest(id);
  const { travel } = request;
  const { status } = request;
  const isRequester = request.requester.id === user.id;
  const isApprover = request.approver.id === user.id;
  const canCheck = status === "checking" && user.isExpenseController && !isRequester && !isApprover;
  const canCancel = isRequester && (status === "checking" || status === "pending" || status === "returned");
  const lastReturn = status === "returned" ? request.history.findLast(({ action }) => action === "returned") : undefined;
  const decided = status === "approved" || status === "rejected";
  const meals = countMeals(request.days);
  const canSeeTrip = isRequester || user.role === "admin" || travel.approver.id === user.id;

  return (
    <>
      <div className="space-y-8 print:hidden">
        <PageHeader
          eyebrow={`${request.kind === "advance" ? "Advance request" : "Reimbursement claim"} #${request.id}`}
          title={formatRwf(request.total)}
          description={`${request.kind === "advance" ? "Advance for meals on" : "Meals to reimburse for"} ${request.requester.name}'s trip to ${travel.destination}, ${formatTripDates(travel)}.`}
          actions={
            <div className="flex flex-wrap items-start gap-2">
              {status === "approved" && request.checkedBy && (
                <a href={`/expenses/${request.id}/finance-pack`} download className={buttonStyles()}>
                  <Download aria-hidden />
                  Download for finance
                </a>
              )}
              <PrintButton />
              {canCancel && <CancelExpenseButton id={request.id} />}
            </div>
          }
        />

        {query.submitted && status === "checking" && (
          <Alert tone="success">Request sent. An expense controller will check it, then {request.approver.name} approves it.</Alert>
        )}
        {lastReturn && (
          <div className="flex flex-wrap items-start justify-between gap-4 border-l-4 border-navy bg-surface p-5">
            <div className="space-y-1 text-sm">
              <p className="font-bold">Sent back for changes by {lastReturn.by.name}</p>
              <p className="whitespace-pre-line">{lastReturn.comment}</p>
            </div>
            {isRequester && (
              <Link href={`/expenses/${request.id}/edit`} className={buttonStyles({ variant: "navy" })}>
                Edit and resubmit
              </Link>
            )}
          </div>
        )}

        <section aria-labelledby="trip-heading" className="space-y-3">
          <h2 id="trip-heading" className="font-headline text-2xl">
            The trip
          </h2>
          <dl className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-3">
            {[
              { label: "Destination", value: travel.destination },
              { label: "Departure", value: when(travel.departureDate, travel.departureTime) },
              { label: "Return", value: when(travel.returnDate, travel.returnTime) },
            ].map(({ label, value }) => (
              <div key={label} className="bg-surface px-5 py-4">
                <dt className="text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">{label}</dt>
                <dd className="mt-1 text-[15px] font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="codes-heading" className="space-y-3">
          <h2 id="codes-heading" className="font-headline text-2xl">
            Charged to
          </h2>
          <AccountingTable request={travel} />
          {canSeeTrip && (
            <Link href={`/travel/${travel.id}`} className="inline-block text-sm font-bold underline">
              View travel request #{travel.id}
            </Link>
          )}
        </section>

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-8">
            <section aria-labelledby="meals-heading" className="space-y-3">
              <h2 id="meals-heading" className="font-headline text-2xl">
                Meals
              </h2>
              <MealSummary days={request.days} rates={request.rates} />
              <p className="text-sm text-ink-muted">
                {meals} meal{meals === 1 ? "" : "s"} for a total of <span className="font-bold text-ink">{formatRwf(request.total)}</span>,
                at the rates in force when the request was sent.
              </p>
            </section>
          </div>

          <aside aria-labelledby="approval-heading" className="space-y-5 border-t-4 border-brand bg-surface p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 id="approval-heading" className="font-headline text-2xl">
                Approval
              </h2>
              <ExpenseStatusBadge status={status} />
            </div>
            <ol className="space-y-3 text-sm">
              <li>
                <p className="text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">1. Policy check</p>
                <p className="text-ink-muted">
                  {request.checkedBy ? (
                    <>
                      Checked by <span className="font-bold text-ink">{request.checkedBy.name}</span>
                      {request.checkedAt && ` on ${formatTimestamp(request.checkedAt).day}`}.
                    </>
                  ) : status === "checking" ? (
                    "Waiting for any expense controller."
                  ) : status === "returned" ? (
                    `Checked again once ${request.requester.name.split(" ")[0]} resubmits it.`
                  ) : (
                    "Not checked."
                  )}
                </p>
              </li>
              <li>
                <p className="text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">2. Fund code manager</p>
                <p className="text-ink-muted">
                  {decided ? "Decided by " : status === "pending" ? "Waiting for " : ""}
                  <span className="font-bold text-ink">{request.approver.name}</span>, manager of fund code{" "}
                  <span className="font-mono">{request.fundCode}</span>
                  {decided && request.decidedAt && ` on ${formatTimestamp(request.decidedAt).day}`}.
                </p>
              </li>
            </ol>
            {canCheck && <ExpenseReviewForm id={request.id} requester={request.requester.name} role="controller" />}
            {isApprover && status === "pending" && <ExpenseReviewForm id={request.id} requester={request.requester.name} role="approver" />}
            {request.history.length > 0 && (
              <div className="space-y-3 border-t border-line pt-4">
                <h3 className="font-headline text-xl">History</h3>
                <ExpenseHistory events={request.history} />
              </div>
            )}
          </aside>
        </div>
      </div>
      <PrintableExpense request={request} />
    </>
  );
}
