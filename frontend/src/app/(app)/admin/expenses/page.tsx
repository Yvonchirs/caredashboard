import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { requireAdmin } from "@/lib/session";
import type { FundCode, MealRates, User } from "@/lib/types";
import { AssignFundManagerButton, FundCodeActions, MealRatesForm } from "./expense-settings";

export const metadata: Metadata = { title: "Expense settings" };

export default async function ExpenseSettingsPage() {
  await requireAdmin();
  const [rates, fundCodes, users] = await Promise.all([
    api<MealRates>("/meal-rates"),
    api<FundCode[]>("/fund-codes"),
    api<User[]>("/users"),
  ]);
  const managed = fundCodes.filter((fundCode) => fundCode.manager);
  const staff = users
    .filter((user) => user.isActive)
    .map(({ id, name, jobTitle }) => ({ id, name, jobTitle }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Administration"
        title="Expense settings"
        description="Meal rates used for travel advances and reimbursement claims, and who approves them for each fund code."
      />

      <section aria-labelledby="rates-heading" className="max-w-3xl space-y-4">
        <div>
          <h2 id="rates-heading" className="font-headline text-2xl">
            Meal rates
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Amount paid per meal, in Rwandan francs. Requests already sent keep the rates they were sent with.
          </p>
        </div>
        <MealRatesForm rates={rates} />
      </section>

      <section aria-labelledby="fund-codes-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="fund-codes-heading" className="font-headline text-2xl">
              Fund code managers
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              An advance or reimbursement claim goes to the manager of the fund code on the travel request, who may be different from the
              traveller&apos;s line manager. Choose a project code, or type any other fund code.
            </p>
          </div>
          <AssignFundManagerButton fundCodes={fundCodes} staff={staff} />
        </div>

        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-line bg-ink-50 text-xs font-bold tracking-[0.06em] text-ink-muted uppercase">
              <tr>
                <th scope="col" className="px-5 py-3">Fund code</th>
                <th scope="col" className="px-5 py-3">Manager</th>
                <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {managed.map((fundCode) => (
                <tr key={fundCode.code}>
                  <td className="px-5 py-3.5">
                    <p className="font-mono font-bold">{fundCode.code}</p>
                    <p className="text-xs text-ink-subtle">
                      {fundCode.name ?? "Not a project code"}
                      {!fundCode.isActive && " · archived project"}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <p>{fundCode.manager!.name}</p>
                    {fundCode.manager!.jobTitle && <p className="text-xs text-ink-subtle">{fundCode.manager!.jobTitle}</p>}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <FundCodeActions fundCode={fundCode} staff={staff} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {managed.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-ink-muted">
              No manager assigned yet. Choose <span className="font-bold text-ink">Assign manager</span> so expense requests can be approved.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
