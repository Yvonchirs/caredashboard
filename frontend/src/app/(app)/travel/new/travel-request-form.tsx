"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, buttonStyles, Field, Input, Select, Textarea } from "@/components/ui";
import { createTravelRequest, updateTravelRequest } from "@/lib/actions";
import { TRAVEL_CODE_FIELDS, type ProjectCode, type StaffRef, type TravelCodeField, type TravelRequest } from "@/lib/types";

/** Codes that are the same on almost every form; the rest depend on the project. */
const DEFAULT_CODES: Partial<Record<TravelCodeField, string>> = { businessUnit: "RWA01", account: "542200", deptId: "RW 0001" };

const PLACEHOLDERS: Partial<Record<TravelCodeField, string>> = {
  projectId: "e.g. CCANRW0012",
  activityId: "e.g. 3.8",
};

/** New request, or `request` when editing one that was sent back. */
export function TravelRequestForm({
  manager,
  today,
  projectCodes,
  request,
}: {
  manager: StaffRef | null;
  today: string;
  projectCodes: ProjectCode[];
  request?: TravelRequest;
}) {
  const [state, action] = useActionState(request ? updateTravelRequest.bind(null, request.id) : createTravelRequest, undefined);
  const [departure, setDeparture] = useState(request?.departureDate ?? today);

  if (!manager) {
    return (
      <Alert tone="error">
        You don&apos;t have a line manager set yet, so there&apos;s nobody to approve a request. Ask an administrator to set your manager on
        the Users page.
      </Alert>
    );
  }

  const section = "space-y-5 border-t-4 border-navy bg-surface p-5 sm:p-7";

  return (
    <form action={action} className="max-w-3xl space-y-6">
      {state?.error && <Alert tone="error">{state.error}</Alert>}

      <section aria-labelledby="trip-heading" className={section}>
        <h2 id="trip-heading" className="font-headline text-2xl">
          The trip
        </h2>
        <Field label="Destination" htmlFor="destination">
          <Input
            id="destination"
            name="destination"
            required
            minLength={2}
            maxLength={160}
            placeholder="e.g. Nyamagabe District"
            defaultValue={request?.destination}
          />
        </Field>
        <Field label="Purpose of the trip" htmlFor="purpose">
          <Textarea
            id="purpose"
            name="purpose"
            required
            minLength={3}
            maxLength={1000}
            placeholder="What the trip is for"
            defaultValue={request?.purpose}
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
          <Field label="Departure date" htmlFor="departureDate">
            <Input
              id="departureDate"
              name="departureDate"
              type="date"
              required
              value={departure}
              onChange={(event) => setDeparture(event.target.value)}
            />
          </Field>
          <Field label="Time" htmlFor="departureTime">
            <Input id="departureTime" name="departureTime" type="time" required defaultValue={request?.departureTime ?? undefined} />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
          <Field label="Expected return date" htmlFor="returnDate">
            <Input
              id="returnDate"
              name="returnDate"
              type="date"
              required
              min={departure}
              defaultValue={request && departure === request.departureDate ? request.returnDate : departure}
              key={departure}
            />
          </Field>
          <Field label="Time" htmlFor="returnTime">
            <Input id="returnTime" name="returnTime" type="time" required defaultValue={request?.returnTime ?? undefined} />
          </Field>
        </div>
      </section>

      <section aria-labelledby="codes-heading" className={section}>
        <div>
          <h2 id="codes-heading" className="font-headline text-2xl">
            Charge expenses to
          </h2>
          <p className="mt-1 text-sm text-ink-muted">Accounting codes the travel expenses are charged to. Fill in what applies.</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {TRAVEL_CODE_FIELDS.map(({ key, label, hint }) =>
            key === "fundCode" ? (
              <Field key={key} label={label} htmlFor={key} hint="The project code">
                <Select id={key} name={key} required defaultValue={request?.fundCode ?? ""}>
                  <option value="" disabled>
                    Choose a project code
                  </option>
                  {/* Keeps an old free-text code selectable when editing a request sent back. */}
                  {request?.fundCode && !projectCodes.some(({ code }) => code === request.fundCode) && (
                    <option value={request.fundCode}>{request.fundCode}</option>
                  )}
                  {projectCodes.map(({ code, name }) => (
                    <option key={code} value={code}>
                      {code} · {name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <Field key={key} label={label} htmlFor={key} hint={hint}>
                <Input
                  id={key}
                  name={key}
                  maxLength={40}
                  defaultValue={request ? (request[key] ?? "") : DEFAULT_CODES[key]}
                  placeholder={PLACEHOLDERS[key]}
                />
              </Field>
            ),
          )}
        </div>
      </section>

      <section aria-labelledby="comments-heading" className={section}>
        <h2 id="comments-heading" className="font-headline text-2xl">
          Comments
        </h2>
        <Field label="Anything your manager should know" htmlFor="comments" optional>
          <Textarea
            id="comments"
            name="comments"
            maxLength={2000}
            placeholder="Transport, who you travel with…"
            defaultValue={request?.comments ?? ""}
          />
        </Field>
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-muted">
          Goes to <span className="font-bold text-ink">{manager.name}</span> for approval.
        </p>
        <div className="flex gap-2">
          <Link href={request ? `/travel/${request.id}` : "/travel"} className={buttonStyles({ variant: "secondary" })}>
            Cancel
          </Link>
          <SubmitButton pendingText="Submitting">{request ? "Resubmit" : "Submit request"}</SubmitButton>
        </div>
      </div>
    </form>
  );
}
