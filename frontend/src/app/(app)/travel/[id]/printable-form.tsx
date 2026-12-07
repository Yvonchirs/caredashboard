import type { ReactNode } from "react";
import { TRAVEL_CODE_FIELDS, type TravelArrival, type TravelRequestDetail } from "@/lib/types";
import { arrivalHeading, formatCoordinates } from "./arrival-ui";

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function Blank({ className = "min-w-40" }: { className?: string }) {
  return <span className={`inline-block border-b border-black align-bottom ${className}`}>&nbsp;</span>;
}

function Line({ children }: { children: ReactNode }) {
  return <p className="leading-8">{children}</p>;
}

function SignedArrival({ arrival, index }: { arrival: TravelArrival; index: number }) {
  return (
    <div className="flex items-end justify-between gap-4 break-inside-avoid">
      <div className="space-y-0.5 leading-6">
        <p>
          Date and time of arrival ({arrivalHeading(index).toLowerCase()}): <strong>{arrival.place}</strong>, Date:{" "}
          <strong>{dmy(arrival.arrivalDate)}</strong> Time: <strong>{arrival.arrivalTime}</strong>
        </p>
        <p>
          Name and Signature of the appointed authority: <strong>{arrival.authorityName}</strong>, Tel. {arrival.authorityPhone}
        </p>
        <p className="text-[8.5pt] italic">
          {arrival.latitude != null && arrival.longitude != null
            ? `Signed online at GPS ${formatCoordinates(arrival.latitude, arrival.longitude)}${arrival.accuracy != null ? ` (±${Math.round(arrival.accuracy)} m)` : ""}`
            : "Signed online (no GPS position recorded)"}
        </p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
      <img src={arrival.signature} alt="" className="h-14 w-40 shrink-0 border-b border-black object-contain" />
    </div>
  );
}

/** Paper version of the travel authorization form (Appendix 14), shown only when printing. */
export function PrintableForm({ request }: { request: TravelRequestDetail }) {
  const approved = request.status === "approved";
  return (
    <article className="hidden font-sans text-[11pt] text-black print:block">
      <header className="border-b-2 border-black pb-3 text-center">
        <p className="text-[10pt] font-bold tracking-wide">CARE INTERNATIONAL AU RWANDA</p>
        <h1 className="mt-2 text-[16pt] font-bold underline">TRAVEL AUTHORIZATION FORM</h1>
        <p className="mt-1 text-[9pt]">Request #{request.id}</p>
      </header>

      <div className="mt-5 space-y-1">
        <Line>
          This is to advise that Mr. / Mrs. <strong>{request.traveller.name}</strong>
          {request.traveller.jobTitle && `, ${request.traveller.jobTitle},`} is authorized to travel to{" "}
          <strong>{request.destination}</strong>.
        </Line>
        <Line>
          Purpose of the trip: <strong>{request.purpose}</strong>
        </Line>
        <Line>Travel expenses to be charged to the following accounting information.</Line>
      </div>

      <table className="mt-2 w-full table-fixed border-collapse text-center text-[8.5pt]">
        <tbody>
          <tr>
            {TRAVEL_CODE_FIELDS.map(({ key, label }) => (
              <th key={key} className="border border-black px-1 py-1 font-bold">
                {label}
              </th>
            ))}
          </tr>
          <tr>
            {TRAVEL_CODE_FIELDS.map(({ key, hint }) => (
              <td key={key} className="border border-black px-1 py-1 italic">
                {hint}
              </td>
            ))}
          </tr>
          <tr>
            {TRAVEL_CODE_FIELDS.map(({ key }) => (
              <td key={key} className="h-7 border border-black px-1 py-1 font-bold">
                {request[key] ?? ""}
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      <div className="mt-5 space-y-1">
        <Line>
          Date &amp; Time of Departure: <strong>{dmy(request.departureDate)}</strong> at{" "}
          {request.departureTime ? <strong>{request.departureTime}</strong> : <Blank className="min-w-20" />}
        </Line>
        <Line>
          Expected Date of Return: <strong>{dmy(request.returnDate)}</strong> at{" "}
          {request.returnTime ? <strong>{request.returnTime}</strong> : <Blank className="min-w-20" />}
        </Line>
        <Line>
          Travel authorized by:{" "}
          {approved ? (
            <strong>
              {request.approver.name}
              {request.approver.jobTitle && `, ${request.approver.jobTitle}`} (approved online
              {request.decidedAt && ` on ${dmy(request.decidedAt.slice(0, 10))}`})
            </strong>
          ) : (
            <>
              <Blank className="min-w-72" /> <em className="text-[9pt]">({request.status}: not yet authorized)</em>
            </>
          )}
        </Line>
        <p className="text-[9pt] italic">(Name and Signature of the appointment authority)</p>
      </div>

      <div className="mt-6 space-y-3 border-t border-black pt-4">
        {request.arrivals.length > 0 ? (
          request.arrivals.map((arrival, index) => <SignedArrival key={arrival.id} arrival={arrival} index={index} />)
        ) : (
          <>
            <Line>
              Date and time of arrival (place of destination): <Blank /> Date: <Blank className="min-w-24" /> Time:{" "}
              <Blank className="min-w-16" />
            </Line>
            <Line>
              Name and Signature of the appointed authority (first place of destination): <Blank className="min-w-56" />
            </Line>
          </>
        )}
        <Line>
          Date and time of departure from <Blank /> Date: <Blank className="min-w-24" /> Time: <Blank className="min-w-16" />
        </Line>
        <Line>
          Name &amp; Signature of the appointed authority (last place of destination): <Blank className="min-w-56" />
        </Line>
        <Line>
          Date and time of arrival at the initial place of departure (duty base): ___/___/_____ at <Blank className="min-w-16" />
        </Line>
        <Line>
          Name and signature of the appointed authority (duty base): <Blank className="min-w-64" />
        </Line>
      </div>

      <div className="mt-5">
        <p className="font-bold">COMMENTS</p>
        <p className="mt-1 min-h-20 border-b border-black whitespace-pre-line">
          {[request.comments, request.decisionComment && `Approver: ${request.decisionComment}`].filter(Boolean).join("\n")}
        </p>
      </div>

      <footer className="mt-10 border-t border-black pt-2 text-center text-[8pt]">
        <p className="font-bold">CARE INTERNATIONAL AU RWANDA</p>
        <p>B.P. 550, KIGALI • RWANDA • KACYIRU • Tél. : + (250) 0788304454 / 0788306241 • E-mail : care.rw@co.care.org</p>
        <p className="mt-1">Appendix 14</p>
      </footer>
    </article>
  );
}
