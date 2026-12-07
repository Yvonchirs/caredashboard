"use client";

import { Check, Printer, X } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, Field, Textarea } from "@/components/ui";
import { cancelTravelRequest, decideTravelRequest } from "@/lib/actions";
import type { FormState } from "@/lib/types";

export function PrintButton() {
  return (
    <Button variant="secondary" onClick={() => window.print()}>
      <Printer aria-hidden />
      Print form
    </Button>
  );
}

export function CancelRequestButton({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormState>();
  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant="danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            if (confirm("Cancel this travel request?")) setResult(await cancelTravelRequest(id));
          })
        }
      >
        Cancel request
      </Button>
      {result?.error && <Alert tone="error">{result.error}</Alert>}
    </div>
  );
}

export function DecisionForm({ id, traveller }: { id: number; traveller: string }) {
  const [approveState, approve] = useActionState(decideTravelRequest.bind(null, id, "approve"), undefined);
  const [rejectState, reject] = useActionState(decideTravelRequest.bind(null, id, "reject"), undefined);
  const error = approveState?.error ?? rejectState?.error;

  return (
    <form className="space-y-4 border-t border-line pt-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Field label="Note to the traveller" htmlFor="comment" optional hint={`${traveller.split(" ")[0]} sees this with your decision.`}>
        <Textarea id="comment" name="comment" maxLength={1000} placeholder="e.g. the reason, if you reject it" />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton formAction={approve} pendingText="Saving">
          <Check aria-hidden />
          Approve
        </SubmitButton>
        <SubmitButton formAction={reject} variant="danger" pendingText="Saving">
          <X aria-hidden />
          Reject
        </SubmitButton>
      </div>
    </form>
  );
}
