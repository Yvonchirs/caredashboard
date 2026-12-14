import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { todayIso } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import type { ProjectCode, TravelRequest } from "@/lib/types";
import { TravelRequestForm } from "../../new/travel-request-form";

export const metadata: Metadata = { title: "Edit travel request" };

async function loadRequest(id: string) {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await api<TravelRequest>(`/travel-requests/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) notFound();
    throw error;
  }
}

export default async function EditTravelRequestPage({ params }: PageProps<"/travel/[id]/edit">) {
  const [user, { id }] = await Promise.all([requireUser(), params]);
  const [request, projectCodes] = await Promise.all([loadRequest(id), api<ProjectCode[]>("/projects/codes")]);
  if (request.traveller.id !== user.id || request.status !== "returned") redirect(`/travel/${request.id}`);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Edit travel request #${request.id}`}
        title={request.destination}
        description="Make the changes your manager asked for, then resubmit. It goes back to your line manager for approval."
      />
      {request.returnComment && (
        <div className="max-w-3xl space-y-1 border-l-4 border-navy bg-surface p-5 text-sm">
          <p className="font-bold">Sent back by {request.approver.name}</p>
          <p className="whitespace-pre-line">{request.returnComment}</p>
        </div>
      )}
      <TravelRequestForm manager={user.manager} today={todayIso()} projectCodes={projectCodes} request={request} />
    </div>
  );
}
