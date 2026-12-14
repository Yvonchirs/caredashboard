import { MapPin, Phone } from "lucide-react";
import { formatLongDate } from "@/lib/dates";
import type { TravelSignOff } from "@/lib/types";

export const formatCoordinates = (latitude: number, longitude: number) => `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

export const mapLink = (latitude: number, longitude: number) =>
  `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;

/** Labels each sign-off as the paper form does: the first arrival, then numbered destinations. */
export function signOffLabels(signOffs: TravelSignOff[]) {
  let arrivals = 0;
  return signOffs.map((signOff) => {
    if (signOff.kind === "departure") return "Departure";
    arrivals += 1;
    return arrivals === 1 ? "Arrival · first place of destination" : `Arrival · destination ${arrivals}`;
  });
}

export function SignOffCard({ signOff, label }: { signOff: TravelSignOff; label: string }) {
  const { latitude, longitude, accuracy } = signOff;
  return (
    <li className="grid gap-4 border-t border-line py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]">
      <div className="space-y-2">
        <p className="text-xs font-bold text-ink-muted uppercase">{label}</p>
        <p className="text-lg font-bold">{signOff.place}</p>
        <p className="text-sm text-ink-muted">
          {signOff.kind === "arrival" ? "Arrived" : "Left"} {formatLongDate(signOff.date)} at {signOff.time}
        </p>
        <div className="pt-2 text-sm">
          <p>
            Signed by <span className="font-bold">{signOff.authorityName}</span>
          </p>
          <a href={`tel:${signOff.authorityPhone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 text-ink-muted hover:text-ink">
            <Phone className="size-3.5" aria-hidden />
            {signOff.authorityPhone}
          </a>
        </div>
      </div>
      <div className="space-y-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
        <img
          src={signOff.signature}
          alt={`Signature of ${signOff.authorityName}`}
          className="h-24 w-full rounded-lg border border-line bg-white object-contain"
        />
        {latitude != null && longitude != null ? (
          <a
            href={mapLink(latitude, longitude)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-start gap-1.5 text-xs text-ink-muted hover:text-ink"
          >
            <MapPin className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              <span className="font-mono">{formatCoordinates(latitude, longitude)}</span>
              {accuracy != null && ` · ±${Math.round(accuracy)} m`}
              {signOff.locationName && <span className="mt-0.5 block text-ink">Near {signOff.locationName}</span>}
              <span className="block underline">View on map</span>
            </span>
          </a>
        ) : (
          <p className="text-xs text-ink-subtle">No GPS position was recorded.</p>
        )}
      </div>
    </li>
  );
}
