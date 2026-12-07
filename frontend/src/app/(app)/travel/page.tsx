import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { requireUser } from "@/lib/session";
import type { StaffRef, TravelRequest } from "@/lib/types";
import { filterQuery, hasFilters, readFilters, TravelFilterBar } from "./travel-filters";
import { formatTimestamp, formatTripDates, TravelStatusBadge } from "./travel-ui";

export const metadata: Metadata = { title: "Travel" };

type Tab = "mine" | "approvals" | "all";

export default async function TravelPage({ searchParams }: PageProps<"/travel">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const [mine, approvals, all] = await Promise.all([
    api<TravelRequest[]>("/travel-requests/mine"),
    api<TravelRequest[]>("/travel-requests/approvals"),
    isAdmin ? api<TravelRequest[]>("/travel-requests") : Promise.resolve([]),
  ]);
  const waiting = approvals.filter((request) => request.status === "pending").length;

  const tabs: { id: Tab; label: string; count?: number; show: boolean }[] = [
    { id: "mine", label: "My requests", show: true },
    { id: "approvals", label: "To approve", count: waiting, show: approvals.length > 0 },
    { id: "all", label: "All requests", show: isAdmin },
  ];
  const visible = tabs.filter((tab) => tab.show);
  const params = await searchParams;
  const tab = visible.find((t) => t.id === params.tab)?.id ?? (waiting > 0 ? "approvals" : "mine");
  const unfiltered = { mine, approvals, all }[tab];

  const filterable = tab !== "mine";
  const filters = readFilters(params);
  const filtering = filterable && hasFilters(filters);
  const requests = filtering
    ? await api<TravelRequest[]>(`/travel-requests${tab === "approvals" ? "/approvals" : ""}${filterQuery(filters)}`)
    : unfiltered;
  const travellers = [...new Map(unfiltered.map(({ traveller }) => [traveller.id, traveller])).values()].sort(
    (a: StaffRef, b: StaffRef) => a.name.localeCompare(b.name),
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Travel authorization"
        title="Travel"
        description={
          user.manager
            ? `Request authorization before travelling. Your requests go to ${user.manager.name} for approval.`
            : "Request authorization before travelling. Your line manager approves each request."
        }
        actions={
          <Link href="/travel/new" className={buttonStyles()}>
            <Plus aria-hidden />
            New request
          </Link>
        }
      />

      {visible.length > 1 && (
        <nav aria-label="Travel requests" className="-mt-2 flex gap-6 border-b border-line">
          {visible.map((t) => (
            <Link
              key={t.id}
              href={`/travel?tab=${t.id}`}
              aria-current={t.id === tab ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-4 py-3 text-[13px] font-bold tracking-[0.06em] uppercase",
                t.id === tab ? "border-brand text-ink" : "border-transparent text-ink-subtle hover:text-ink",
              )}
            >
              {t.label}
              {!!t.count && (
                <span className="rounded-full bg-brand px-1.5 text-xs leading-5 text-ink tabular">{t.count}</span>
              )}
            </Link>
          ))}
        </nav>
      )}

      {filterable && unfiltered.length > 0 && <TravelFilterBar tab={tab} filters={filters} travellers={travellers} />}
      {filtering && (
        <p className="-mt-4 text-sm text-ink-muted" aria-live="polite">
          Showing {requests.length} of {unfiltered.length} requests.
        </p>
      )}

      {requests.length === 0 ? (
        <p className="rounded-md border border-line bg-surface px-5 py-10 text-center text-sm text-ink-subtle">
          {filtering
            ? "No requests match these filters."
            : tab === "mine"
              ? "You haven't requested any travel yet."
              : "No travel requests here yet."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line bg-ink-50 text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">
              <tr>
                <th scope="col" className="w-36 px-5 py-3">
                  Created
                </th>
                <th scope="col" className="w-48 px-5 py-3">
                  Status
                </th>
                <th scope="col" className="px-5 py-3">
                  Trip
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
                      <TravelStatusBadge status={request.status} />
                      {decided && (
                        <p className="mt-1.5 text-xs text-ink-muted tabular">
                          on {decided.day}
                        </p>
                      )}
                    </td>
                    <td className="max-w-0 px-5 py-4">
                      <Link
                        href={`/travel/${request.id}`}
                        className="font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-brand/40"
                      >
                        {request.destination}
                      </Link>
                      <span className="ml-3 text-ink-muted tabular">{formatTripDates(request)}</span>
                      <p className="mt-1 truncate text-ink-muted">{request.purpose}</p>
                      {tab !== "mine" && (
                        <p className="mt-1 text-xs text-ink-subtle">
                          {request.traveller.name}
                          {request.traveller.jobTitle && ` · ${request.traveller.jobTitle}`}
                          {tab === "all" && ` · approver ${request.approver.name}`}
                        </p>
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
