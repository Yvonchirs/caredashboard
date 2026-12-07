import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { todayIso } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { TravelRequestForm } from "./travel-request-form";

export const metadata: Metadata = { title: "New travel request" };

export default async function NewTravelRequestPage() {
  const user = await requireUser();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Travel"
        title="New travel request"
        description="Fill in the travel authorization form. It goes to your line manager, who approves or rejects it."
      />
      <TravelRequestForm manager={user.manager} today={todayIso()} />
    </div>
  );
}
