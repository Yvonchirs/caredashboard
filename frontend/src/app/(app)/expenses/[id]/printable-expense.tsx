import { Blank, dmy, Line, PrintCodesTable, PrintSheet } from "@/components/print-sheet";
import { formatRwf } from "@/lib/money";
import { MEALS, type ExpenseRequest, type ExpenseStatus, type StaffRef } from "@/lib/types";
import { dayTotal } from "../meal-grid";

const NOT_APPROVED: Partial<Record<ExpenseStatus, string>> = {
  checking: "awaiting check",
  pending: "awaiting approval",
  returned: "sent back for changes",
};

const withTitle = ({ name, jobTitle }: StaffRef) => (jobTitle ? `${name}, ${jobTitle}` : name);

/** Paper version of an advance request or reimbursement claim, shown only when printing. */
export function PrintableExpense({ request }: { request: ExpenseRequest }) {
  const { travel, rates } = request;
  const advance = request.kind === "advance";
  const approved = request.status === "approved";
  const counts = MEALS.map(({ key }) => request.days.filter((day) => day[key]).length);

  return (
    <PrintSheet
      title={advance ? "TRAVEL ADVANCE REQUEST" : "TRAVEL EXPENSE CLAIM"}
      reference={`${advance ? "Advance request" : "Reimbursement claim"} #${request.id} · Travel request #${travel.id}`}
    >
      <div className="mt-5 space-y-1">
        <Line>
          Mr. / Mrs. <strong>{withTitle(request.requester)}</strong>{" "}
          {advance
            ? "requests an advance for meals on the authorized trip to"
            : "claims reimbursement of meals paid during the authorized trip to"}{" "}
          <strong>{travel.destination}</strong>, from <strong>{dmy(travel.departureDate)}</strong> to{" "}
          <strong>{dmy(travel.returnDate)}</strong>.
        </Line>
        <Line>
          Purpose of the trip: <strong>{travel.purpose}</strong>
        </Line>
        <Line>
          Travel authorized by: <strong>{withTitle(travel.approver)}</strong>
          {travel.decidedAt && ` on ${dmy(travel.decidedAt.slice(0, 10))}`}
        </Line>
        <Line>Expenses to be charged to the following accounting information.</Line>
      </div>

      <PrintCodesTable request={travel} />

      <table className="mt-5 w-full border-collapse text-[9.5pt]">
        <thead>
          <tr>
            <th className="border border-black px-2 py-1 text-left">Date</th>
            {MEALS.map(({ key, label }) => (
              <th key={key} className="border border-black px-2 py-1">
                {label}
                <span className="block text-[8pt] font-normal">{formatRwf(rates[key])}</span>
              </th>
            ))}
            <th className="border border-black px-2 py-1 text-right">Day total</th>
          </tr>
        </thead>
        <tbody>
          {request.days.map((day) => (
            <tr key={day.date} className="break-inside-avoid">
              <td className="border border-black px-2 py-0.5 tabular-nums">{dmy(day.date)}</td>
              {MEALS.map(({ key }) => (
                <td key={key} className="border border-black px-2 py-0.5 text-center">
                  {day[key] ? "✓" : ""}
                </td>
              ))}
              <td className="border border-black px-2 py-0.5 text-right tabular-nums">
                {dayTotal(day, rates) ? formatRwf(dayTotal(day, rates)) : "–"}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="font-bold">
          <tr>
            <td className="border border-black px-2 py-1">Total</td>
            {MEALS.map(({ key }, i) => (
              <td key={key} className="border border-black px-2 py-1 text-center tabular-nums">
                {counts[i]} × {formatRwf(rates[key])}
              </td>
            ))}
            <td className="border border-black px-2 py-1 text-right tabular-nums">{formatRwf(request.total)}</td>
          </tr>
        </tfoot>
      </table>

      <div className="mt-6 space-y-1 break-inside-avoid">
        <Line>
          Total {advance ? "advance requested" : "to reimburse"}: <strong>{formatRwf(request.total)}</strong>
        </Line>
        <Line>
          Requested by: <strong>{request.requester.name}</strong> (submitted online on {dmy(request.createdAt.slice(0, 10))})
        </Line>
        <Line>
          Checked against the policy by (expense controller):{" "}
          {request.checkedBy ? (
            <strong>
              {withTitle(request.checkedBy)} (checked online{request.checkedAt && ` on ${dmy(request.checkedAt.slice(0, 10))}`})
            </strong>
          ) : (
            <Blank className="min-w-64" />
          )}
        </Line>
        <Line>
          Approved by (manager of fund code {request.fundCode}):{" "}
          {approved ? (
            <strong>
              {withTitle(request.approver)} (approved online
              {request.decidedAt && ` on ${dmy(request.decidedAt.slice(0, 10))}`})
            </strong>
          ) : (
            <>
              <Blank className="min-w-64" />{" "}
              <em className="text-[9pt]">({NOT_APPROVED[request.status] ?? request.status})</em>
            </>
          )}
        </Line>
        {request.decisionComment && (
          <Line>
            Note: <em>{request.decisionComment}</em>
          </Line>
        )}
      </div>

      <div className="mt-6 space-y-3 border-t border-black pt-4 break-inside-avoid">
        <Line>
          Paid by (Finance): <Blank className="min-w-56" /> Date: <Blank className="min-w-24" />
        </Line>
        <Line>
          Received by ({request.requester.name}): <Blank className="min-w-56" /> Date: <Blank className="min-w-24" />
        </Line>
      </div>
    </PrintSheet>
  );
}
