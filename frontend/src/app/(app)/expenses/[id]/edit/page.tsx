import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AccountingTable } from "@/components/accounting-table";
import { PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { requireUser } from "@/lib/session";
import type { ExpenseRequest, FundCode, MealRates } from "@/lib/types";
import { formatTripDates } from "../../../travel/travel-ui";
import { ExpenseForm } from "../../new/expense-form";

export const metadata: Metadata = { title: "Edit expense request" };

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

export default async function EditExpensePage({
  params,
}: PageProps<"/expenses/[id]/edit">) {
  const [user, { id }] = await Promise.all([requireUser(), params]);
  const [request, rates, fundCodes] = await Promise.all([
    loadRequest(id),
    api<MealRates>("/meal-rates"),
    api<FundCode[]>("/expense-requests/fund-codes"),
  ]);
  if (request.requester.id !== user.id || request.status !== "returned")
    redirect(`/expenses/${request.id}`);
  const { travel } = request;
  const lastReturn = request.history.findLast(
    ({ action }) => action === "returned",
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Edit ${request.kind === "advance" ? "advance request" : "reimbursement claim"} #${request.id}`}
        title={`${request.kind === "advance" ? "Advance" : "Reimbursement"} for ${travel.destination}`}
        description={`Change the meals or fund code for your trip, ${formatTripDates(travel)}, then resubmit. It goes through the policy check again, at today's meal rates.`}
      />

      {lastReturn && (
        <div className="space-y-1 border-l-4 border-navy bg-surface p-5 text-sm">
          <p className="font-bold">Sent back by {lastReturn.by.name}</p>
          <p className="whitespace-pre-line">{lastReturn.comment}</p>
        </div>
      )}

      <section aria-labelledby="codes-heading" className="space-y-3">
        <h2 id="codes-heading" className="font-headline text-2xl">
          Charged to
        </h2>
        <AccountingTable request={travel} />
      </section>

      <section aria-labelledby="meals-heading" className="space-y-3">
        <h2 id="meals-heading" className="font-headline text-2xl">
          Fund code and meals
        </h2>
        <ExpenseForm
          travelId={travel.id}
          kind={request.kind}
          dates={request.days.map(({ date }) => date)}
          rates={rates}
          fundCodes={fundCodes}
          fundCode={request.fundCode}
          requestId={request.id}
          initialDays={request.days}
        />
      </section>
    </div>
  );
}
