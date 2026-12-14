"use client";

import { Check, X } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, Field, Textarea } from "@/components/ui";
import { cancelAdvanceRequest, decideAdvanceRequest } from "@/lib/actions";
import type { FormState } from "@/lib/types";

export function CancelAdvanceButton({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormState>();
  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant="danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            if (confirm("Cancel this advance request?")) setResult(await cancelAdvanceRequest(id));
          })
        }
      >
        Cancel request
      </Button>
      {result?.error && <Alert tone="error">{result.error}</Alert>}
    </div>
  );
}

export function AdvanceDecisionForm({ id, requester }: { id: number; requester: string }) {
  const [approveState, approve] = useActionState(decideAdvanceRequest.bind(null, id, "approve"), undefined);
  const [rejectState, reject] = useActionState(decideAdvanceRequest.bind(null, id, "reject"), undefined);
  const error = approveState?.error ?? rejectState?.error;

  return (
    <form className="space-y-4 border-t border-line pt-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Field label={`Note to ${requester.split(" ")[0]}`} htmlFor="comment" optional>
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
