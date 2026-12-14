import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountingTable } from "@/components/accounting-table";
import { Alert, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatRwf } from "@/lib/money";
import { requireUser } from "@/lib/session";
import type { AdvanceRequest } from "@/lib/types";
import { formatTimestamp, formatTripDates, TravelStatusBadge } from "../../travel/travel-ui";
import { countMeals, MealSummary } from "../meal-grid";
import { AdvanceDecisionForm, CancelAdvanceButton } from "./advance-actions";

export const metadata: Metadata = { title: "Advance request" };

async function loadAdvance(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await api<AdvanceRequest>(`/advance-requests/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
}

export default async function AdvancePage({ params, searchParams }: PageProps<"/expenses/[id]">) {
  const [user, { id }, query] = await Promise.all([requireUser(), params, searchParams]);
  const advance = await loadAdvance(id);
  const { travel } = advance;
  const pending = advance.status === "pending";
  const isRequester = advance.requester.id === user.id;
  const isApprover = advance.approver.id === user.id;
  const meals = countMeals(advance.days);
  const canSeeTrip = isRequester || user.role === "admin" || travel.approver.id === user.id;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Advance request #${advance.id}`}
        title={formatRwf(advance.total)}
        description={`Meals for ${advance.requester.name}'s trip to ${travel.destination}, ${formatTripDates(travel)}.`}
        actions={isRequester && pending ? <CancelAdvanceButton id={advance.id} /> : undefined}
      />

      {query.submitted && pending && <Alert tone="success">Request sent. {advance.approver.name} has been asked to approve it.</Alert>}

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
            <MealSummary days={advance.days} rates={advance.rates} />
            <p className="text-sm text-ink-muted">
              {meals} meal{meals === 1 ? "" : "s"} for a total of <span className="font-bold text-ink">{formatRwf(advance.total)}</span>, at the
              rates in force when the request was sent.
            </p>
          </section>
        </div>

        <aside aria-labelledby="approval-heading" className="space-y-4 border-t-4 border-brand bg-surface p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 id="approval-heading" className="font-headline text-2xl">
              Approval
            </h2>
            <TravelStatusBadge status={advance.status} />
          </div>
          <p className="text-sm text-ink-muted">
            {pending ? "Waiting for " : advance.status === "cancelled" ? "Was waiting for " : "Decided by "}
            <span className="font-bold text-ink">{advance.approver.name}</span>, manager of fund code{" "}
            <span className="font-mono">{advance.fundCode}</span>
            {advance.decidedAt && ` on ${formatTimestamp(advance.decidedAt).day}`}.
          </p>
          <p className="text-sm text-ink-muted">
            Requested by <span className="font-bold text-ink">{advance.requester.name}</span> on {formatTimestamp(advance.createdAt).day}.
          </p>
          {advance.decisionComment && (
            <blockquote className="border-l-4 border-line-strong pl-3 text-sm whitespace-pre-line">{advance.decisionComment}</blockquote>
          )}
          {isApprover && pending && <AdvanceDecisionForm id={advance.id} requester={advance.requester.name} />}
        </aside>
      </div>
    </div>
  );
}
