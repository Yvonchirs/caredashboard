"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { assignFundManager, removeFundManager, saveMealRates } from "@/lib/actions";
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

export function AssignFundManagerButton({ fundCodes, staff }: { fundCodes: FundCode[]; staff: StaffRef[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Assign manager
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Assign a fund code manager">
        <FundManagerForm fundCodes={fundCodes} staff={staff} onDone={() => setOpen(false)} submitLabel="Assign manager" />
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
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label={`Change the manager of ${fundCode.code}`}>
          <Pencil aria-hidden />
          Change
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          aria-label={`Remove the manager of ${fundCode.code}`}
          onClick={() =>
            startTransition(async () => {
              if (
                confirm(
                  `Remove ${fundCode.manager?.name ?? "the manager"} from ${fundCode.code}? Requests already sent keep their approver.`,
                )
              ) {
                setResult(await removeFundManager(fundCode.projectId));
              }
            })
          }
        >
          <Trash2 aria-hidden />
          Remove
        </Button>
      </div>
      {result?.error && <Alert tone="error">{result.error}</Alert>}
      <Dialog open={open} onClose={() => setOpen(false)} title={`Manager of ${fundCode.code}`}>
        <FundManagerForm fundCodes={[fundCode]} fixed={fundCode} staff={staff} onDone={() => setOpen(false)} submitLabel="Save" />
      </Dialog>
    </div>
  );
}

const codeLabel = ({ code, name, isActive }: FundCode) => `${code} · ${name}${isActive ? "" : " (archived)"}`;

/** Choose a project code from the list (or keep `fixed`) and its manager. */
function FundManagerForm({
  fundCodes,
  fixed,
  staff,
  onDone,
  submitLabel,
}: {
  fundCodes: FundCode[];
  fixed?: FundCode;
  staff: StaffRef[];
  onDone: () => void;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(async (previous: FormState, formData: FormData) => {
    const result = await assignFundManager(previous, formData);
    if (result?.success) onDone();
    return result;
  }, undefined);
  const unassigned = fundCodes.filter((fundCode) => !fundCode.manager);
  const assigned = fundCodes.filter((fundCode) => fundCode.manager);

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {fixed ? (
        <>
          <input type="hidden" name="projectId" value={fixed.projectId} />
          <p className="text-sm">
            Fund code <span className="font-mono font-bold">{fixed.code}</span> · {fixed.name}
          </p>
        </>
      ) : (
        <Field label="Project code" htmlFor="projectId" hint="The project code is the fund code written on travel requests">
          <Select id="projectId" name="projectId" required defaultValue="">
            <option value="" disabled>
              Choose a project code
            </option>
            {unassigned.length > 0 && (
              <optgroup label="No manager yet">
                {unassigned.map((fundCode) => (
                  <option key={fundCode.projectId} value={fundCode.projectId}>
                    {codeLabel(fundCode)}
                  </option>
                ))}
              </optgroup>
            )}
            {assigned.length > 0 && (
              <optgroup label="Already managed (choosing one replaces its manager)">
                {assigned.map((fundCode) => (
                  <option key={fundCode.projectId} value={fundCode.projectId}>
                    {codeLabel(fundCode)} – {fundCode.manager!.name}
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
        </Field>
      )}
      <Field label="Manager" htmlFor="managerId" hint="Approves advances and reimbursement claims charged to this fund code">
        <Select id="managerId" name="managerId" required defaultValue={fixed?.manager?.id ?? ""}>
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
