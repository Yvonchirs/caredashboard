import {
  Blank,
  dmy,
  Line,
  PrintCodesTable,
  PrintSheet,
} from "@/components/print-sheet";
import type { TravelRequestDetail, TravelSignOff } from "@/lib/types";
import { formatCoordinates } from "./sign-off-ui";

function Signed({
  signOff,
  authority,
}: {
  signOff: TravelSignOff;
  authority: string;
}) {
  const { latitude, longitude, accuracy } = signOff;
  return (
    <div className="flex items-end justify-between gap-4 break-inside-avoid">
      <div className="space-y-0.5 leading-6">
        <p>
          {signOff.kind === "arrival"
            ? "Date and time of arrival at"
            : "Date and time of departure from"}{" "}
          <strong>{signOff.place}</strong>, Date:{" "}
          <strong>{dmy(signOff.date)}</strong> Time:{" "}
          <strong>{signOff.time}</strong>
        </p>
        <p>
          Name and Signature of the appointed authority ({authority}):{" "}
          <strong>{signOff.authorityName}</strong>, Tel.{" "}
          {signOff.authorityPhone}
        </p>
        <p className="text-[8.5pt] italic">
          {latitude != null && longitude != null
            ? `Signed online at GPS ${formatCoordinates(latitude, longitude)}${accuracy != null ? ` (±${Math.round(accuracy)} m)` : ""}${signOff.locationName ? `, near ${signOff.locationName}` : ""}`
            : "Signed online (no GPS position recorded)"}
        </p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
      <img
        src={signOff.signature}
        alt=""
        className="h-14 w-40 shrink-0 border-b border-black object-contain"
      />
    </div>
  );
}

/** Paper version of the travel authorization form (Appendix 14), shown only when printing. */
export function PrintableForm({ request }: { request: TravelRequestDetail }) {
  const approved = request.status === "approved";
  const arrivals = request.signOffs.filter(({ kind }) => kind === "arrival");
  const departures = request.signOffs.filter(
    ({ kind }) => kind === "departure",
  );
  const authorityFor = (signOff: TravelSignOff) => {
    if (signOff.kind === "departure")
      return signOff === departures.at(-1)
        ? "last place of destination"
        : "place of departure";
    const index = arrivals.indexOf(signOff);
    return index === 0
      ? "first place of destination"
      : `destination ${index + 1}`;
  };
  return (
    <PrintSheet
      title="TRAVEL AUTHORIZATION FORM"
      reference={`Request #${request.id}`}
      appendix="Appendix 14"
    >
      <div className="mt-5 space-y-1">
        <Line>
          This is to advise that Mr. / Mrs.{" "}
          <strong>{request.traveller.name}</strong>
          {request.traveller.jobTitle && `, ${request.traveller.jobTitle},`} is
          authorized to travel to <strong>{request.destination}</strong>.
        </Line>
        <Line>
          Purpose of the trip: <strong>{request.purpose}</strong>
        </Line>
        <Line>
          Travel expenses to be charged to the following accounting information.
        </Line>
      </div>

      <PrintCodesTable request={request} />

      <div className="mt-5 space-y-1">
        <Line>
          Date &amp; Time of Departure:{" "}
          <strong>{dmy(request.departureDate)}</strong> at{" "}
          {request.departureTime ? (
            <strong>{request.departureTime}</strong>
          ) : (
            <Blank className="min-w-20" />
          )}
        </Line>
        <Line>
          Expected Date of Return: <strong>{dmy(request.returnDate)}</strong> at{" "}
          {request.returnTime ? (
            <strong>{request.returnTime}</strong>
          ) : (
            <Blank className="min-w-20" />
          )}
        </Line>
        <Line>
          Travel authorized by:{" "}
          {approved ? (
            <strong>
              {request.approver.name}
              {request.approver.jobTitle &&
                `, ${request.approver.jobTitle}`}{" "}
              (approved online
              {request.decidedAt &&
                ` on ${dmy(request.decidedAt.slice(0, 10))}`}
              )
            </strong>
          ) : (
            <>
              <Blank className="min-w-72" />{" "}
              <em className="text-[9pt]">
                ({request.status}: not yet authorized)
              </em>
            </>
          )}
        </Line>
        <p className="text-[9pt] italic">
          (Name and Signature of the appointment authority)
        </p>
      </div>

      <div className="mt-6 space-y-3 border-t border-black pt-4">
        {arrivals.length === 0 && (
          <>
            <Line>
              Date and time of arrival (place of destination): <Blank /> Date:{" "}
              <Blank className="min-w-24" /> Time:{" "}
              <Blank className="min-w-16" />
            </Line>
            <Line>
              Name and Signature of the appointed authority (first place of
              destination): <Blank className="min-w-56" />
            </Line>
          </>
        )}
        {request.signOffs.map((signOff) => (
          <Signed
            key={signOff.id}
            signOff={signOff}
            authority={authorityFor(signOff)}
          />
        ))}
        {departures.length === 0 && (
          <>
            <Line>
              Date and time of departure from <Blank /> Date:{" "}
              <Blank className="min-w-24" /> Time:{" "}
              <Blank className="min-w-16" />
            </Line>
            <Line>
              Name &amp; Signature of the appointed authority (last place of
              destination): <Blank className="min-w-56" />
            </Line>
          </>
        )}
      </div>
    </PrintSheet>
  );
}
