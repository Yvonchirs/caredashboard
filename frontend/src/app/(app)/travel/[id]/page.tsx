import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import Link from "next/link";
import { PrintButton } from "@/components/print-button";
import { Alert, buttonStyles, PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { APP_TIME_ZONE, formatLongDate, todayIso } from "@/lib/dates";
import { formatRwf } from "@/lib/money";
import { requireUser } from "@/lib/session";
import { EXPENSE_KIND_LABEL, TRAVEL_CODE_FIELDS, type ExpenseRequest, type TravelRequestDetail } from "@/lib/types";
import { ExpenseStatusBadge, OPEN_EXPENSE_STATUSES } from "../../expenses/expense-ui";
import { TravelStatusBadge } from "../travel-ui";
import { SignOffForm } from "./sign-off-form";
import { SignOffCard, signOffLabels } from "./sign-off-ui";
import { CancelRequestButton, DecisionForm } from "./travel-request-actions";
import { PrintableForm } from "./printable-form";

export const metadata: Metadata = { title: "Travel request" };

async function loadRequest(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await api<TravelRequestDetail>(`/travel-requests/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
}

const when = (date: string, time: string | null) => `${formatLongDate(date)}${time ? ` at ${time}` : ""}`;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm font-bold text-ink-muted">{label}</dt>
      <dd className="text-[15px] whitespace-pre-line">{children}</dd>
    </div>
  );
}

export default async function TravelRequestPage({ params, searchParams }: PageProps<"/travel/[id]">) {
  const [user, { id }, query] = await Promise.all([requireUser(), params, searchParams]);
  const request = await loadRequest(id);
  const isTraveller = request.traveller.id === user.id;
  const isApprover = request.approver.id === user.id;
  const pending = request.status === "pending";
  const returned = request.status === "returned";
  const approved = request.status === "approved";
  const labels = signOffLabels(request.signOffs);
  const arrivals = request.signOffs.filter(({ kind }) => kind === "arrival");
  const lastArrival = arrivals.at(-1);
  const last = request.signOffs.at(-1);
  const codes = TRAVEL_CODE_FIELDS.filter(({ key }) => request[key]);
  const expenses =
    isTraveller && approved
      ? (await api<ExpenseRequest[]>("/expense-requests/mine")).filter((expense) => expense.travel.id === request.id)
      : [];
  const openExpense = expenses.find(({ status }) => OPEN_EXPENSE_STATUSES.includes(status));
  const now = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: APP_TIME_ZONE }).format(
    new Date(),
  );
  const today = todayIso();
  // Matches the API: an advance only before the trip starts, a reimbursement once the arrival and departure are signed.
  const tripStage =
    arrivals.length > 0 && last?.kind === "departure"
      ? "complete"
      : request.signOffs.length > 0 || `${today} ${now}` >= `${request.departureDate} ${request.departureTime ?? "00:00"}`
        ? "under-way"
        : "before";

  return (
    <>
      <div className="space-y-8 print:hidden">
        <PageHeader
          eyebrow={`Travel request #${request.id}`}
          title={request.destination}
          actions={
            <>
              <PrintButton />
              {isTraveller && (pending || returned) && <CancelRequestButton id={request.id} />}
            </>
          }
        />

        {query.submitted && pending && (
          <Alert tone="success">Request submitted. {request.approver.name} has been asked to approve it.</Alert>
        )}

        {returned && (
          <div className="flex flex-wrap items-start justify-between gap-4 border-l-4 border-navy bg-surface p-5">
            <div className="space-y-1 text-sm">
              <p className="font-bold">Sent back for changes by {request.approver.name}</p>
              <p className="whitespace-pre-line">{request.returnComment}</p>
            </div>
            {isTraveller && (
              <Link href={`/travel/${request.id}/edit`} className={buttonStyles({ variant: "navy" })}>
                Edit and resubmit
              </Link>
            )}
          </div>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="space-y-8">
            <section aria-labelledby="trip-heading" className="border-t-4 border-navy bg-surface px-5 pb-2 sm:px-7">
              <h2 id="trip-heading" className="pt-5 font-headline text-2xl">
                The trip
              </h2>
              <dl className="mt-2 divide-y divide-line">
                <Row label="Traveller">
                  {request.traveller.name}
                  {request.traveller.jobTitle && <span className="text-ink-muted"> · {request.traveller.jobTitle}</span>}
                </Row>
                <Row label="Destination">{request.destination}</Row>
                <Row label="Purpose">{request.purpose}</Row>
                <Row label="Departure">{when(request.departureDate, request.departureTime)}</Row>
                <Row label="Expected return">{when(request.returnDate, request.returnTime)}</Row>
                {request.comments && <Row label="Comments">{request.comments}</Row>}
              </dl>
            </section>

            <section aria-labelledby="codes-heading" className="border-t-4 border-navy bg-surface px-5 pb-2 sm:px-7">
              <h2 id="codes-heading" className="pt-5 font-headline text-2xl">
                Charge expenses to
              </h2>
              {codes.length === 0 ? (
                <p className="py-4 text-sm text-ink-subtle">No accounting codes given.</p>
              ) : (
                <dl className="mt-2 divide-y divide-line">
                  {codes.map(({ key, label }) => (
                    <Row key={key} label={label}>
                      <span className="font-mono text-sm">{request[key]}</span>
                    </Row>
                  ))}
                </dl>
              )}
            </section>

            {approved && (
              <section aria-labelledby="sign-offs-heading" className="border-t-4 border-brand bg-surface px-5 pb-5 sm:px-7">
                <h2 id="sign-offs-heading" className="pt-5 font-headline text-2xl">
                  Arrival and departure sign-offs
                </h2>
                <p className="mt-1 mb-4 text-sm text-ink-muted">
                  {isTraveller
                    ? "When you arrive at or leave a destination, ask the appointed authority there to fill this in and sign on your phone or laptop."
                    : "Signed by the appointed authority at each destination, with the GPS position where they signed."}
                </p>
                {request.signOffs.length > 0 ? (
                  <ol className="mb-4">
                    {request.signOffs.map((signOff, index) => (
                      <SignOffCard key={signOff.id} signOff={signOff} label={labels[index]} />
                    ))}
                  </ol>
                ) : (
                  !isTraveller && <p className="border-t border-line py-4 text-sm text-ink-subtle">Nothing signed yet.</p>
                )}
                {isTraveller && (
                  <SignOffForm
                    id={request.id}
                    places={{ arrival: arrivals.length === 0 ? request.destination : "", departure: lastArrival?.place ?? request.destination }}
                    today={today}
                    now={now}
                    minDate={request.departureDate}
                    arrivals={arrivals.length}
                    suggested={last?.kind === "arrival" ? "departure" : "arrival"}
                  />
                )}
              </section>
            )}
          </div>

          <aside aria-labelledby="approval-heading" className="space-y-4 border-t-4 border-brand bg-surface p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 id="approval-heading" className="font-headline text-2xl">
                Approval
              </h2>
              <TravelStatusBadge status={request.status} />
            </div>
            <p className="text-sm text-ink-muted">
              {pending ? "Waiting for " : returned ? "Sent back by " : request.status === "cancelled" ? "Was waiting for " : "Decided by "}
              <span className="font-bold text-ink">{request.approver.name}</span>
              {request.approver.jobTitle && `, ${request.approver.jobTitle}`}
              {request.decidedAt && (
                <>
                  {" "}on{" "}
                  {new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Kigali" }).format(
                    new Date(request.decidedAt),
                  )}
                </>
              )}
              .
            </p>
            {pending && request.returnComment && (
              <p className="text-sm text-ink-muted">
                Resubmitted after being sent back: <span className="italic">&ldquo;{request.returnComment}&rdquo;</span>
              </p>
            )}
            {request.decisionComment && (
              <blockquote className="border-l-4 border-line-strong pl-3 text-sm whitespace-pre-line">{request.decisionComment}</blockquote>
            )}
            {isApprover && pending && <DecisionForm id={request.id} traveller={request.traveller.name} />}
            {approved && <p className="text-xs text-ink-subtle">Arrivals and departures signed here are printed on the form.</p>}
            {isTraveller && approved && (
              <div className="space-y-3 border-t border-line pt-4">
                <h3 className="font-headline text-xl">Travel expenses</h3>
                {expenses.length > 0 && (
                  <ul className="space-y-2">
                    {expenses.map((expense) => (
                      <li key={expense.id}>
                        <Link href={`/expenses/${expense.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                          <span>
                            <span className="font-bold tabular">{formatRwf(expense.total)}</span>
                            <span className="ml-2 text-ink-muted">{EXPENSE_KIND_LABEL[expense.kind]}</span>
                          </span>
                          <ExpenseStatusBadge status={expense.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {!openExpense &&
                  (tripStage === "under-way" ? (
                    <p className="text-sm text-ink-muted">
                      Advances can only be requested before the trip starts. Once your arrival and departure are signed on this page, you can claim
                      reimbursement for your meals.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-ink-muted">
                        {tripStage === "complete"
                          ? "Your arrival and departure are signed. Claim back what you spent on meals; it is reimbursed once approved."
                          : "Ask for money in advance for meals on this trip, before it starts."}
                      </p>
                      <Link href={`/expenses/new?travel=${request.id}`} className={buttonStyles({ variant: "navy" })}>
                        {tripStage === "complete" ? "Claim reimbursement" : "Request advance"}
                      </Link>
                    </>
                  ))}
              </div>
            )}
          </aside>
        </div>
      </div>

      <PrintableForm request={request} />
    </>
  );
}
