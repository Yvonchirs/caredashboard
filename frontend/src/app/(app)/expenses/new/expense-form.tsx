"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, buttonStyles } from "@/components/ui";
import { createExpenseRequest, updateExpenseRequest } from "@/lib/actions";
import { formatRwf } from "@/lib/money";
import { type ExpenseDay, type ExpenseKind, MEALS, type Meal, type MealRates, type StaffRef } from "@/lib/types";
import { countMeals, dayTotal, MealTable } from "../meal-grid";

type Ticks = Record<string, Record<Meal, boolean>>;

const emptyDay = (): Record<Meal, boolean> => ({ breakfast: false, lunch: false, dinner: false });

export function ExpenseForm({
  travelId,
  kind,
  dates,
  rates,
  approver,
  fundCode,
  requestId,
  initialDays,
}: {
  travelId: number;
  kind: ExpenseKind;
  dates: string[];
  rates: MealRates;
  approver: StaffRef;
  fundCode: string;
  /** Set when editing a request that was sent back. */
  requestId?: number;
  initialDays?: ExpenseDay[];
}) {
  const [state, action] = useActionState(
    requestId ? updateExpenseRequest.bind(null, requestId, dates) : createExpenseRequest.bind(null, travelId, dates),
    undefined,
  );
  const [ticks, setTicks] = useState<Ticks>(() =>
    Object.fromEntries(
      dates.map((date) => {
        const day = initialDays?.find((initial) => initial.date === date);
        return [date, day ? { breakfast: day.breakfast, lunch: day.lunch, dinner: day.dinner } : emptyDay()];
      }),
    ),
  );

  const days = dates.map((date) => ticks[date]);
  const total = days.reduce((sum, day) => sum + dayTotal(day, rates), 0);
  const meals = countMeals(days);

  const toggle = (date: string, meal: Meal, checked: boolean) =>
    setTicks((current) => ({ ...current, [date]: { ...current[date], [meal]: checked } }));
  const toggleRow = (meal: Meal, checked: boolean) =>
    setTicks((current) => Object.fromEntries(dates.map((date) => [date, { ...current[date], [meal]: checked }])));

  return (
    <form action={action} className="space-y-5">
      {state?.error && <Alert tone="error">{state.error}</Alert>}

      <MealTable
        dates={dates}
        rates={rates}
        totals={days.map((day) => dayTotal(day, rates))}
        rowHeader={(meal) => {
          const all = dates.every((date) => ticks[date][meal]);
          const label = MEALS.find(({ key }) => key === meal)!.label;
          return (
            <label className="flex items-center gap-1 text-[11px] text-ink-subtle">
              <input
                type="checkbox"
                className="size-3.5 accent-navy"
                checked={all}
                onChange={(event) => toggleRow(meal, event.target.checked)}
                aria-label={`Every ${label.toLowerCase()}`}
              />
              All
            </label>
          );
        }}
        cell={(date, meal, label) => (
          <input
            type="checkbox"
            name={`${date}:${meal}`}
            className="size-5 cursor-pointer accent-brand"
            checked={ticks[date][meal]}
            onChange={(event) => toggle(date, meal, event.target.checked)}
            aria-label={label}
          />
        )}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-t-4 border-navy bg-surface p-5 sm:p-6">
        <div aria-live="polite">
          <p className="text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">{kind === "advance" ? "Total advance" : "Total to reimburse"}</p>
          <p className="font-headline text-4xl tabular">{formatRwf(total)}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {meals === 0
              ? kind === "advance"
                ? "Tick the meals you need an advance for."
                : "Tick the meals you paid for."
              : `${meals} meal${meals === 1 ? "" : "s"} over ${dates.length} day${dates.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="max-w-md text-right text-sm text-ink-muted">
            Checked by an expense controller, then approved by <span className="font-bold text-ink">{approver.name}</span>, manager of
            fund code <span className="font-mono">{fundCode}</span>
          </p>
          <div className="flex gap-2">
            <Link href={requestId ? `/expenses/${requestId}` : `/travel/${travelId}`} className={buttonStyles({ variant: "secondary" })}>
              Cancel
            </Link>
            <SubmitButton disabled={meals === 0} pendingText="Sending">
              {requestId ? "Resubmit" : "Send request"}
            </SubmitButton>
          </div>
        </div>
      </div>
    </form>
  );
}
