import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountingTable } from "@/components/accounting-table";
import { PrintButton } from "@/components/print-button";
import { Alert, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatRwf } from "@/lib/money";
import { requireUser } from "@/lib/session";
import type { ExpenseRequest } from "@/lib/types";
import {
  formatTimestamp,
  formatTripDates,
  TravelStatusBadge,
} from "../../travel/travel-ui";
import { countMeals, MealSummary } from "../meal-grid";
import { ExpenseDecisionForm, CancelExpenseButton } from "./expense-actions";
import { PrintableExpense } from "./printable-expense";

export const metadata: Metadata = { title: "Expense request" };

async function loadRequest(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await api<ExpenseRequest>(`/expense-requests/${id}`);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 403 || error.status === 404)
    )
      notFound();
    throw error;
  }
}

export default async function ExpenseRequestPage({
  params,
  searchParams,
}: PageProps<"/expenses/[id]">) {
  const [user, { id }, query] = await Promise.all([
    requireUser(),
    params,
    searchParams,
  ]);
  const request = await loadRequest(id);
  const { travel } = request;
  const pending = request.status === "pending";
  const isRequester = request.requester.id === user.id;
  const isApprover = request.approver.id === user.id;
  const meals = countMeals(request.days);
  const canSeeTrip =
    isRequester || user.role === "admin" || travel.approver.id === user.id;

  return (
    <>
      <div className="space-y-8 print:hidden">
        <PageHeader
          eyebrow={`${request.kind === "advance" ? "Advance request" : "Reimbursement claim"} #${request.id}`}
          title={formatRwf(request.total)}
          description={`${request.kind === "advance" ? "Advance for meals on" : "Meals to reimburse for"} ${request.requester.name}'s trip to ${travel.destination}, ${formatTripDates(travel)}.`}
          actions={
            <div className="flex flex-wrap items-start gap-2">
              <PrintButton />
              {isRequester && pending && (
                <CancelExpenseButton id={request.id} />
              )}
            </div>
          }
        />

        {query.submitted && pending && (
          <Alert tone="success">
            Request sent. {request.approver.name} has been asked to approve it.
          </Alert>
        )}

        <section aria-labelledby="codes-heading" className="space-y-3">
          <h2 id="codes-heading" className="font-headline text-2xl">
            Charged to
          </h2>
          <AccountingTable request={travel} />
          {canSeeTrip && (
            <Link
              href={`/travel/${travel.id}`}
              className="inline-block text-sm font-bold underline"
            >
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
                {meals} meal{meals === 1 ? "" : "s"} for a total of{" "}
                <span className="font-bold text-ink">
                  {formatRwf(request.total)}
                </span>
                , at the rates in force when the request was sent.
              </p>
            </section>
          </div>

          <aside
            aria-labelledby="approval-heading"
            className="space-y-4 border-t-4 border-brand bg-surface p-5 sm:p-7"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="approval-heading" className="font-headline text-2xl">
                Approval
              </h2>
              <TravelStatusBadge status={request.status} />
            </div>
            <p className="text-sm text-ink-muted">
              {pending
                ? "Waiting for "
                : request.status === "cancelled"
                  ? "Was waiting for "
                  : "Decided by "}
              <span className="font-bold text-ink">
                {request.approver.name}
              </span>
              , manager of fund code{" "}
              <span className="font-mono">{request.fundCode}</span>
              {request.decidedAt &&
                ` on ${formatTimestamp(request.decidedAt).day}`}
              .
            </p>
            <p className="text-sm text-ink-muted">
              Requested by{" "}
              <span className="font-bold text-ink">
                {request.requester.name}
              </span>{" "}
              on {formatTimestamp(request.createdAt).day}.
            </p>
            {request.decisionComment && (
              <blockquote className="border-l-4 border-line-strong pl-3 text-sm whitespace-pre-line">
                {request.decisionComment}
              </blockquote>
            )}
            {isApprover && pending && (
              <ExpenseDecisionForm
                id={request.id}
                requester={request.requester.name}
              />
            )}
          </aside>
        </div>
      </div>
      <PrintableExpense request={request} />
    </>
  );
}
