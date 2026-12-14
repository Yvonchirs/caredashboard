import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatRwf } from "@/lib/money";
import { requireUser } from "@/lib/session";
import type { AdvanceRequest } from "@/lib/types";
import { formatTimestamp, formatTripDates, TravelStatusBadge } from "../travel/travel-ui";

export const metadata: Metadata = { title: "Expenses" };

type Tab = "mine" | "approvals" | "all";

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const [mine, approvals, all] = await Promise.all([
    api<AdvanceRequest[]>("/advance-requests/mine"),
    api<AdvanceRequest[]>("/advance-requests/approvals"),
    isAdmin ? api<AdvanceRequest[]>("/advance-requests") : Promise.resolve([]),
  ]);
  const waiting = approvals.filter((advance) => advance.status === "pending").length;

  const tabs: { id: Tab; label: string; count?: number; show: boolean }[] = [
    { id: "mine", label: "My advances", show: true },
    { id: "approvals", label: "To approve", count: waiting, show: approvals.length > 0 },
    { id: "all", label: "All advances", show: isAdmin },
  ];
  const visible = tabs.filter((tab) => tab.show);
  const params = await searchParams;
  const tab = visible.find((t) => t.id === params.tab)?.id ?? (waiting > 0 ? "approvals" : "mine");
  const advances = { mine, approvals, all }[tab];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Travel expenses"
        title="Expenses"
        description="Ask for an advance for meals from an approved travel request. The manager of the trip's fund code approves it."
      />

      {visible.length > 1 && (
        <nav aria-label="Advance requests" className="-mt-2 flex gap-6 border-b border-line">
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

      {advances.length === 0 ? (
        <p className="rounded-md border border-line bg-surface px-5 py-10 text-center text-sm text-ink-subtle">
          {tab === "mine" ? (
            <>
              You haven&apos;t asked for an advance yet. Open an approved trip on the{" "}
              <Link href="/travel" className="font-bold text-ink underline">
                Travel
              </Link>{" "}
              page and choose <span className="font-bold text-ink">Request advance</span>.
            </>
          ) : (
            "No advance requests here yet."
          )}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-line bg-ink-50 text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">
              <tr>
                <th scope="col" className="w-36 px-5 py-3">Created</th>
                <th scope="col" className="w-48 px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3">Trip</th>
                <th scope="col" className="w-36 px-5 py-3 text-right">Amount</th>
                <th scope="col" className="w-10"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {advances.map((advance) => {
                const created = formatTimestamp(advance.createdAt);
                const decided = advance.decidedAt ? formatTimestamp(advance.decidedAt) : null;
                return (
                  <tr key={advance.id} className="relative align-top hover:bg-ink-50/60">
                    <td className="px-5 py-4 tabular">
                      <p>{created.day}</p>
                      <p className="text-xs text-ink-subtle">{created.time}</p>
                    </td>
                    <td className="px-5 py-4">
                      <TravelStatusBadge status={advance.status} />
                      {decided && <p className="mt-1.5 text-xs text-ink-muted tabular">on {decided.day}</p>}
                    </td>
                    <td className="max-w-0 px-5 py-4">
                      <Link
                        href={`/expenses/${advance.id}`}
                        className="font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-brand/40"
                      >
                        {advance.travel.destination}
                      </Link>
                      <span className="ml-3 text-ink-muted tabular">{formatTripDates(advance.travel)}</span>
                      <p className="mt-1 text-xs text-ink-subtle">
                        Fund code <span className="font-mono">{advance.fundCode}</span>
                        {tab !== "mine" && ` · ${advance.requester.name}`}
                        {tab !== "approvals" && ` · approver ${advance.approver.name}`}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right font-bold tabular">{formatRwf(advance.total)}</td>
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
