"use client";

import { Check, Undo2, X } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, Field, Textarea } from "@/components/ui";
import { cancelExpenseRequest, decideExpenseRequest } from "@/lib/actions";
import type { FormState } from "@/lib/types";

export function CancelExpenseButton({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormState>();
  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        variant="danger"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            if (confirm("Cancel this request?")) setResult(await cancelExpenseRequest(id));
          })
        }
      >
        Cancel request
      </Button>
      {result?.error && <Alert tone="error">{result.error}</Alert>}
    </div>
  );
}

/** A controller checks or sends back; the fund code manager approves, rejects or sends back. */
export function ExpenseReviewForm({ id, requester, role }: { id: number; requester: string; role: "controller" | "approver" }) {
  const [checkState, check] = useActionState(decideExpenseRequest.bind(null, id, "check"), undefined);
  const [approveState, approve] = useActionState(decideExpenseRequest.bind(null, id, "approve"), undefined);
  const [rejectState, reject] = useActionState(decideExpenseRequest.bind(null, id, "reject"), undefined);
  const [returnState, sendBack] = useActionState(decideExpenseRequest.bind(null, id, "send-back"), undefined);
  const error = checkState?.error ?? approveState?.error ?? rejectState?.error ?? returnState?.error;
  const first = requester.split(" ")[0];

  return (
    <form className="space-y-4 border-t border-line pt-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Field
        label={role === "controller" ? "Comment" : `Note to ${first}`}
        htmlFor="comment"
        optional
        hint={`Required to send it back, so ${first} knows what to change.`}
      >
        <Textarea
          id="comment"
          name="comment"
          maxLength={1000}
          placeholder={role === "controller" ? "e.g. what doesn't match the policy" : "e.g. the reason, if you reject it"}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        {role === "controller" ? (
          <SubmitButton formAction={check} pendingText="Saving">
            <Check aria-hidden />
            Checked, send to approver
          </SubmitButton>
        ) : (
          <>
            <SubmitButton formAction={approve} pendingText="Saving">
              <Check aria-hidden />
              Approve
            </SubmitButton>
            <SubmitButton formAction={reject} variant="danger" pendingText="Saving">
              <X aria-hidden />
              Reject
            </SubmitButton>
          </>
        )}
        <SubmitButton formAction={sendBack} variant="secondary" pendingText="Saving">
          <Undo2 aria-hidden />
          Send back
        </SubmitButton>
      </div>
    </form>
  );
}
