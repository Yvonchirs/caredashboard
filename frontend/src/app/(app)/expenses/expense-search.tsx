import { Search } from "lucide-react";
import Link from "next/link";
import { Button, Field, Input } from "@/components/ui";

export const readSearch = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 160) || undefined;

/** Plain GET form, so the search lives in the URL and works without JavaScript. */
export function ExpenseSearch({ tab, q }: { tab: string; q?: string }) {
  return (
    <form
      action="/expenses"
      role="search"
      aria-label="Search expense requests"
      className="grid items-end gap-4 rounded-md border border-line bg-surface p-4 sm:grid-cols-[1fr_auto]"
    >
      <input type="hidden" name="tab" value={tab} />
      <Field label="Search" htmlFor="expense-q">
        <Input
          id="expense-q"
          name="q"
          type="search"
          maxLength={160}
          defaultValue={q}
          placeholder="Destination, purpose, fund code, name or request #"
        />
      </Field>
      <div className="flex items-center gap-2">
        <Button type="submit" variant="navy">
          <Search aria-hidden />
          Search
        </Button>
        {q && (
          <Link href={`/expenses?tab=${tab}`} className="px-2 text-sm font-bold text-ink-muted underline hover:text-ink">
            Clear
          </Link>
        )}
      </div>
    </form>
  );
}
