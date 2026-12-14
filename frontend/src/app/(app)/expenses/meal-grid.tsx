import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { formatShortDate, formatWeekday } from "@/lib/dates";
import { formatRwf } from "@/lib/money";
import { MEALS, type ExpenseDay, type Meal, type MealRates } from "@/lib/types";

export const dayTotal = (day: Record<Meal, boolean>, rates: MealRates) =>
  MEALS.reduce((sum, { key }) => sum + (day[key] ? rates[key] : 0), 0);

export const countMeals = (days: Record<Meal, boolean>[]) =>
  days.reduce((count, day) => count + MEALS.filter(({ key }) => day[key]).length, 0);

/** Dates across the top, one row per meal. `cell` draws each date/meal box. */
export function MealTable({
  dates,
  rates,
  totals,
  cell,
  rowHeader,
}: {
  dates: string[];
  rates: MealRates;
  totals: number[];
  cell: (date: string, meal: Meal, label: string) => ReactNode;
  rowHeader?: (meal: Meal) => ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-ink-50">
          <tr>
            <th scope="col" className="sticky left-0 z-10 w-44 min-w-44 border-b border-line bg-ink-50 px-4 py-3 text-left text-xs font-bold text-ink-muted uppercase">
              Meal
            </th>
            {dates.map((date) => (
              <th key={date} scope="col" className="min-w-24 border-b border-l border-line px-2 py-3 text-center font-bold">
                <span className="block text-xs font-normal text-ink-muted">{formatWeekday(date)}</span>
                <span className="tabular">{formatShortDate(date)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MEALS.map(({ key, label }) => (
            <tr key={key} className="border-b border-line">
              <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-3 text-left align-middle font-normal">
                <span className="flex items-center justify-between gap-2">
                  <span>
                    <span className="block font-bold">{label}</span>
                    <span className="text-xs text-ink-subtle tabular">{formatRwf(rates[key])}</span>
                  </span>
                  {rowHeader?.(key)}
                </span>
              </th>
              {dates.map((date) => (
                <td key={date} className="border-l border-line px-2 py-3 text-center">
                  {cell(date, key, `${label}, ${formatWeekday(date)} ${formatShortDate(date)}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-ink-50">
            <th scope="row" className="sticky left-0 z-10 bg-ink-50 px-4 py-3 text-left text-xs font-bold text-ink-muted uppercase">
              Day total
            </th>
            {totals.map((total, index) => (
              <td key={dates[index]} className="border-l border-line px-2 py-3 text-center text-xs font-bold tabular">
                {total ? formatRwf(total) : "—"}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** Read-only grid of the meals asked for. */
export function MealSummary({ days, rates }: { days: ExpenseDay[]; rates: MealRates }) {
  const byDate = new Map(days.map((day) => [day.date, day]));
  return (
    <MealTable
      dates={days.map((day) => day.date)}
      rates={rates}
      totals={days.map((day) => dayTotal(day, rates))}
      cell={(date, meal, label) =>
        byDate.get(date)?.[meal] ? (
          <Check className="mx-auto size-5 text-success" aria-label={`${label}: asked for`} />
        ) : (
          <span className="text-ink-200" aria-label={`${label}: not asked for`}>
            –
          </span>
        )
      }
    />
  );
}
