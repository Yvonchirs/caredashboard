import { TRAVEL_CODE_FIELDS, type TravelRequest } from "@/lib/types";

/** The travel form's accounting codes, laid out as on the paper form. */
export function AccountingTable({ request }: { request: TravelRequest }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] table-fixed border-collapse text-center text-sm">
        <thead>
          <tr>
            {TRAVEL_CODE_FIELDS.map(({ key, label, hint }) => (
              <th key={key} scope="col" className="border border-line-strong bg-ink-50 px-2 py-2 align-top">
                <span className="block text-xs font-bold text-ink">{label}</span>
                <span className="mt-0.5 block text-[11px] font-normal text-ink-subtle">{hint}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {TRAVEL_CODE_FIELDS.map(({ key }) => (
              <td key={key} className="h-10 border border-line-strong px-2 font-mono text-[13px] font-bold">
                {request[key] ?? ""}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
