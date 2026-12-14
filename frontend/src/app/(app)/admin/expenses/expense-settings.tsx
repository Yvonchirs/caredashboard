"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { createFundCode, deleteFundCode, saveMealRates, updateFundCode } from "@/lib/actions";
import { MEALS, type FormState, type FundCode, type MealRates, type StaffRef } from "@/lib/types";

export function MealRatesForm({ rates }: { rates: MealRates }) {
  const [state, action] = useActionState(saveMealRates, undefined);
  return (
    <form action={action} className="space-y-5 border-t-4 border-navy bg-surface p-5 sm:p-7">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.success && <Alert tone="success">{state.success}</Alert>}
      <div className="grid gap-5 sm:grid-cols-3">
        {MEALS.map(({ key, label }) => (
          <Field key={key} label={label} htmlFor={`rate-${key}`} hint="RWF per meal">
            <Input
              id={`rate-${key}`}
              name={key}
              type="number"
              inputMode="numeric"
              min={0}
              max={10_000_000}
              step={1}
              required
              defaultValue={rates[key]}
              className="tabular"
            />
          </Field>
        ))}
      </div>
      <SubmitButton pendingText="Saving">Save rates</SubmitButton>
    </form>
  );
}

export function NewFundCodeButton({ staff }: { staff: StaffRef[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Add fund code
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Add fund code">
        <FundCodeForm action={createFundCode} staff={staff} onDone={() => setOpen(false)} submitLabel="Add fund code" />
      </Dialog>
    </>
  );
}

export function FundCodeActions({ fundCode, staff }: { fundCode: FundCode; staff: StaffRef[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormState>();

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label={`Edit ${fundCode.code}`}>
          <Pencil aria-hidden />
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          aria-label={`Remove ${fundCode.code}`}
          onClick={() =>
            startTransition(async () => {
              if (confirm(`Remove fund code ${fundCode.code}? Requests already sent keep their approver.`)) {
                setResult(await deleteFundCode(fundCode.id));
              }
            })
          }
        >
          <Trash2 aria-hidden />
          Remove
        </Button>
      </div>
      {result?.error && <Alert tone="error">{result.error}</Alert>}
      <Dialog open={open} onClose={() => setOpen(false)} title={`Edit ${fundCode.code}`}>
        <FundCodeForm
          fundCode={fundCode}
          action={updateFundCode.bind(null, fundCode.id)}
          staff={staff}
          onDone={() => setOpen(false)}
          submitLabel="Save changes"
        />
      </Dialog>
    </div>
  );
}

function FundCodeForm({
  fundCode,
  action,
  staff,
  onDone,
  submitLabel,
}: {
  fundCode?: FundCode;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  staff: StaffRef[];
  onDone: () => void;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(async (previous: FormState, formData: FormData) => {
    const result = await action(previous, formData);
    if (result?.success) onDone();
    return result;
  }, undefined);

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Field label="Fund code" htmlFor="code" hint="Agreement or award number, as written on travel requests">
        <Input
          id="code"
          name="code"
          required
          pattern="[A-Za-z0-9\s\-\/.]{2,40}"
          title="2–40 letters, numbers, spaces or - / ."
          className="font-mono uppercase"
          defaultValue={fundCode?.code}
          placeholder="e.g. CA792"
        />
      </Field>
      <Field label="Name" htmlFor="name" optional>
        <Input id="name" name="name" maxLength={160} defaultValue={fundCode?.name ?? ""} placeholder="e.g. the award or donor" />
      </Field>
      <Field label="Manager" htmlFor="managerId" hint="Approves advances and reimbursement claims charged to this fund code">
        <Select id="managerId" name="managerId" required defaultValue={fundCode?.manager?.id ?? ""}>
          <option value="" disabled>
            Choose a person
          </option>
          {staff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
              {person.jobTitle ? ` · ${person.jobTitle}` : ""}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <SubmitButton pendingText="Saving">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
