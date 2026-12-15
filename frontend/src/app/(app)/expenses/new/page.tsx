import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AccountingTable } from "@/components/accounting-table";
import { Alert, buttonStyles, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { requireUser } from "@/lib/session";
import type { ExpenseDraft, FundCode } from "@/lib/types";
import { formatTripDates } from "../../travel/travel-ui";
import { ExpenseForm } from "./expense-form";

export const metadata: Metadata = { title: "New expense request" };

async function loadDraft(travelId: string | string[] | undefined) {
  if (typeof travelId !== "string" || !/^\d+$/.test(travelId)) notFound();
  try {
    return await api<ExpenseDraft>(
      `/expense-requests/draft?travelId=${travelId}`,
    );
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 400 || error.status === 404)
    )
      notFound();
    throw error;
  }
}

export default async function NewExpensePage({
  searchParams,
}: PageProps<"/expenses/new">) {
  const [, query] = await Promise.all([requireUser(), searchParams]);
  const [draft, fundCodes] = await Promise.all([
    loadDraft(query.travel),
    api<FundCode[]>("/expense-requests/fund-codes"),
  ]);
  const { travel } = draft;
  const advance = draft.kind === "advance";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={advance ? "Travel advance" : "Travel expense claim"}
        title={`${advance ? "Advance" : "Reimbursement"} for ${travel.destination}`}
        description={
          advance
            ? `Ask for money in advance for meals on your approved trip, ${formatTripDates(travel)}, before it starts.`
            : `Claim back what you spent on meals on your trip, ${formatTripDates(travel)}; it is reimbursed once approved.`
        }
      />

      <section aria-labelledby="codes-heading" className="space-y-3">
        <h2 id="codes-heading" className="font-headline text-2xl">
          Charged to
        </h2>
        <p className="text-sm text-ink-muted">
          The accounting codes from your approved travel request. Choose the
          fund code for this request below.
        </p>
        <AccountingTable request={travel} />
      </section>

      <section aria-labelledby="meals-heading" className="space-y-3">
        <h2 id="meals-heading" className="font-headline text-2xl">
          Fund code and meals
        </h2>
        {draft.blocker ? (
          <div className="space-y-4">
            <Alert tone="error">{draft.blocker}</Alert>
            <Link
              href={`/travel/${travel.id}`}
              className={buttonStyles({ variant: "secondary" })}
            >
              Back to the trip
            </Link>
          </div>
        ) : (
          <>
            <p className="text-sm text-ink-muted">
              {advance
                ? "Tick each meal you need an advance for, for each day of the trip."
                : "Tick each meal you paid for, for each day of the trip."}
            </p>
            <ExpenseForm
              travelId={travel.id}
              kind={draft.kind}
              dates={draft.dates}
              rates={draft.rates}
              fundCodes={fundCodes}
              fundCode={travel.fundCode ?? ""}
            />
          </>
        )}
      </section>
    </div>
  );
}
