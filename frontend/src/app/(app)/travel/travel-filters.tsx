import { Search } from "lucide-react";
import Link from "next/link";
import { Button, Field, Input, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import { isIsoDate } from "@/lib/dates";
import type { StaffRef } from "@/lib/types";

export type TravelFilters = { q?: string; travellerId?: string; createdOn?: string };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

/** Keeps only well-formed filter values from the URL. */
export function readFilters(params: Record<string, string | string[] | undefined>): TravelFilters {
  const travellerId = first(params.traveller);
  const createdOn = first(params.created);
  return {
    q: first(params.q)?.slice(0, 160),
    travellerId: travellerId && /^\d+$/.test(travellerId) ? travellerId : undefined,
    createdOn: isIsoDate(createdOn) ? createdOn : undefined,
  };
}

export const hasFilters = (filters: TravelFilters) => Object.values(filters).some(Boolean);

export function filterQuery(filters: TravelFilters) {
  const query = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => !!entry[1]));
  return query.size ? `?${query}` : "";
}

/** Plain GET form, so filters live in the URL and work without JavaScript. */
export function TravelFilterBar({ tab, filters, travellers }: { tab: string; filters: TravelFilters; travellers?: StaffRef[] }) {
  return (
    <form
      action="/travel"
      role="search"
      aria-label="Search travel requests"
      className={cn(
        "grid items-end gap-4 rounded-md border border-line bg-surface p-4 sm:grid-cols-2",
        travellers ? "lg:grid-cols-[1fr_1fr_11rem_auto]" : "lg:grid-cols-[1fr_11rem_auto]",
      )}
    >
      <input type="hidden" name="tab" value={tab} />
      <Field label="Search" htmlFor="filter-q">
        <Input
          id="filter-q"
          name="q"
          type="search"
          maxLength={160}
          defaultValue={filters.q}
          placeholder="Destination, purpose, name or request #"
        />
      </Field>
      {travellers && (
        <Field label="Requester" htmlFor="filter-traveller">
          <Select id="filter-traveller" name="traveller" defaultValue={filters.travellerId ?? ""}>
            <option value="">Everyone</option>
            {travellers.map((traveller) => (
              <option key={traveller.id} value={traveller.id}>
                {traveller.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Created on" htmlFor="filter-created">
        <Input id="filter-created" name="created" type="date" defaultValue={filters.createdOn} />
      </Field>
      <div className="flex items-center gap-2">
        <Button type="submit" variant="navy">
          <Search aria-hidden />
          Search
        </Button>
        {hasFilters(filters) && (
          <Link href={`/travel?tab=${tab}`} className="px-2 text-sm font-bold text-ink-muted underline hover:text-ink">
            Clear
          </Link>
        )}
      </div>
    </form>
  );
}
