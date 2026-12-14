import { ChevronRight, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatRwf } from "@/lib/money";
import { requireUser } from "@/lib/session";
import { EXPENSE_KIND_LABEL, type ExpenseRequest } from "@/lib/types";
import { formatTimestamp, formatTripDates } from "../travel/travel-ui";
import { ExpenseSearch, readSearch } from "./expense-search";
import { ExpenseStatusBadge } from "./expense-ui";

export const metadata: Metadata = { title: "Expenses" };

type Tab = "mine" | "checks" | "approvals" | "finance" | "all";

const ENDPOINT: Record<Tab, string> = {
  mine: "/expense-requests/mine",
  checks: "/expense-requests/checks",
  approvals: "/expense-requests/approvals",
  finance: "/expense-requests/ready-for-finance",
  all: "/expense-requests",
};

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const seesFinance = user.isExpenseController || isAdmin;
  const [mine, checks, approvals, finance, all] = await Promise.all([
    api<ExpenseRequest[]>("/expense-requests/mine"),
    user.isExpenseController ? api<ExpenseRequest[]>("/expense-requests/checks") : Promise.resolve([]),
    api<ExpenseRequest[]>("/expense-requests/approvals"),
    seesFinance ? api<ExpenseRequest[]>(ENDPOINT.finance) : Promise.resolve([]),
    isAdmin ? api<ExpenseRequest[]>("/expense-requests") : Promise.resolve([]),
  ]);
  const toCheck = checks.filter((request) => request.status === "checking").length;
  const waiting = approvals.filter((request) => request.status === "pending").length;

  const tabs: { id: Tab; label: string; count?: number; show: boolean }[] = [
    { id: "mine", label: "My requests", show: true },
    { id: "checks", label: "To check", count: toCheck, show: user.isExpenseController },
    { id: "approvals", label: "To approve", count: waiting, show: approvals.length > 0 },
    { id: "finance", label: "Ready for finance", show: seesFinance },
    { id: "all", label: "All requests", show: isAdmin },
  ];
  const visible = tabs.filter((tab) => tab.show);
  const params = await searchParams;
  const tab = visible.find((t) => t.id === params.tab)?.id ?? (toCheck > 0 ? "checks" : waiting > 0 ? "approvals" : "mine");
  const unfiltered = { mine, checks, approvals, finance, all }[tab];
  const q = readSearch(params.q);
  const requests = q
    ? await api<ExpenseRequest[]>(`${ENDPOINT[tab]}?${new URLSearchParams({ q })}`)
    : unfiltered;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Travel expenses"
        title="Expenses"
        description="Meal money for approved trips: an advance before or during the trip, or a reimbursement claim once it is over. An expense controller checks it against the policy, then the manager of the trip's fund code approves it."
      />

      {visible.length > 1 && (
        <nav aria-label="Expense requests" className="-mt-2 flex gap-6 border-b border-line">
          {visible.map((t) => (
            <Link
              key={t.id}
              href={`/expenses?tab=${t.id}`}
              aria-current={t.id === tab ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-4 py-3 text-[13px] font-bold tracking-[0.06em] uppercase",
                t.id === tab ? "border-brand text-ink" : "border-transparent text-ink-subtle hover:text-ink",
              )}
            >
              {t.label}
              {!!t.count && <span className="rounded-full bg-brand px-1.5 text-xs leading-5 text-ink tabular">{t.count}</span>}
            </Link>
          ))}
        </nav>
      )}

      {unfiltered.length > 0 && <ExpenseSearch tab={tab} q={q} />}
      {q && (
        <p className="-mt-4 text-sm text-ink-muted" aria-live="polite">
          Showing {requests.length} of {unfiltered.length} requests.
        </p>
      )}

      {requests.length === 0 ? (
        <p className="rounded-md border border-line bg-surface px-5 py-10 text-center text-sm text-ink-subtle">
          {q ? (
            "No requests match your search."
          ) : tab === "mine" ? (
            <>
              You haven&apos;t sent an expense request yet. Open an approved trip on the{" "}
              <Link href="/travel" className="font-bold text-ink underline">
                Travel
              </Link>{" "}
              page and choose <span className="font-bold text-ink">Request advance</span> or{" "}
              <span className="font-bold text-ink">Claim reimbursement</span>.
            </>
          ) : (
            tab === "finance" ? "No request has been checked and approved yet." : "No expense requests here yet."
          )}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b border-line bg-ink-50 text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">
              <tr>
                <th scope="col" className="w-36 px-5 py-3">
                  Created
                </th>
                <th scope="col" className="w-48 px-5 py-3">
                  Status
                </th>
                <th scope="col" className="w-36 px-5 py-3">
                  Type
                </th>
                <th scope="col" className="px-5 py-3">
                  Trip
                </th>
                <th scope="col" className="w-36 px-5 py-3 text-right">
                  Amount
                </th>
                <th scope="col" className="w-10">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {requests.map((request) => {
                const created = formatTimestamp(request.createdAt);
                const decided = request.decidedAt ? formatTimestamp(request.decidedAt) : null;
                return (
                  <tr key={request.id} className="relative align-top hover:bg-ink-50/60">
                    <td className="px-5 py-4 tabular">
                      <p>{created.day}</p>
                      <p className="text-xs text-ink-subtle">{created.time}</p>
                    </td>
                    <td className="px-5 py-4">
                      <ExpenseStatusBadge status={request.status} />
                      {decided && <p className="mt-1.5 text-xs text-ink-muted tabular">on {decided.day}</p>}
                    </td>
                    <td className="px-5 py-4">{EXPENSE_KIND_LABEL[request.kind]}</td>
                    <td className="max-w-0 px-5 py-4">
                      <Link
                        href={`/expenses/${request.id}`}
                        className="font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-brand/40"
                      >
                        {request.travel.destination}
                      </Link>
                      <span className="ml-3 text-ink-muted tabular">{formatTripDates(request.travel)}</span>
                      <p className="mt-1 text-xs text-ink-subtle">
                        Fund code <span className="font-mono">{request.fundCode}</span>
                        {tab !== "mine" && ` · ${request.requester.name}`}
                        {tab !== "approvals" && ` · approver ${request.approver.name}`}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <p className="font-bold tabular">{formatRwf(request.total)}</p>
                      {tab === "finance" && (
                        <a
                          href={`/expenses/${request.id}/finance-pack`}
                          download
                          className="relative z-10 mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-ink underline hover:text-brand-dark"
                          aria-label={`Download finance pack for request #${request.id}`}
                        >
                          <Download className="size-3.5" aria-hidden />
                          Finance pack
                        </a>
                      )}
                    </td>
                    <td className="py-4 pr-4">
                      <ChevronRight className="size-4 text-ink-subtle" aria-hidden />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
