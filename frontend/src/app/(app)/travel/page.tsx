import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { requireUser } from "@/lib/session";
import type { TravelRequest } from "@/lib/types";
import { formatTripDates, TravelStatusBadge } from "./travel-ui";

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
  const requested = (await searchParams).tab;
  const tab = visible.find((t) => t.id === requested)?.id ?? (waiting > 0 ? "approvals" : "mine");
  const requests = { mine, approvals, all }[tab];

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

      {requests.length === 0 ? (
        <p className="rounded-md border border-line bg-surface px-5 py-10 text-center text-sm text-ink-subtle">
          {tab === "mine" ? "You haven't requested any travel yet." : "No travel requests here yet."}
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line bg-surface">
          {requests.map((request) => (
            <li key={request.id}>
              <Link href={`/travel/${request.id}`} className="flex items-center gap-4 px-5 py-4 hover:bg-ink-50/60">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="font-bold">{request.destination}</p>
                    <span className="text-sm text-ink-muted tabular">{formatTripDates(request)}</span>
                    <TravelStatusBadge status={request.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-ink-muted">{request.purpose}</p>
                  {tab !== "mine" && (
                    <p className="mt-1 text-xs text-ink-subtle">
                      {request.traveller.name}
                      {request.traveller.jobTitle && ` · ${request.traveller.jobTitle}`}
                      {tab === "all" && ` · approver ${request.approver.name}`}
                    </p>
                  )}
                </div>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
