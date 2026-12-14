"use client";

import { LoaderCircle, LocateFixed, LogIn, LogOut, MapPinOff } from "lucide-react";
import { useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import { SignaturePad } from "@/components/signature-pad";
import { Alert, Button, Field, Input } from "@/components/ui";
import { lookupPlaceName, recordTravelSignOff } from "@/lib/actions";
import type { SignOffKind } from "@/lib/types";
import { formatCoordinates } from "./sign-off-ui";

type Location =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "located"; latitude: number; longitude: number; accuracy: number; placeName?: string | null }
  | { status: "unavailable"; reason: string };

const PHONE_PATTERN = String.raw`\+?[\d\s()\-]{7,20}`;

function locationError(error: GeolocationPositionError) {
  if (error.code === error.PERMISSION_DENIED) return "Location access was blocked. Allow it in the browser to record where this was signed.";
  if (error.code === error.TIMEOUT) return "Finding the location took too long.";
  return "The device couldn't find its location.";
}

const COPY = {
  arrival: { verb: "arrival", Icon: LogIn },
  departure: { verb: "departure", Icon: LogOut },
} satisfies Record<SignOffKind, unknown>;

export function SignOffForm({
  id,
  places,
  today,
  now,
  minDate,
  arrivals,
  suggested,
}: {
  id: number;
  /** Prefilled place for each kind. */
  places: Record<SignOffKind, string>;
  today: string;
  now: string;
  minDate: string;
  /** Arrivals recorded so far, to title the next one. */
  arrivals: number;
  /** What the traveller most likely records next. */
  suggested: SignOffKind;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const first = arrivals === 0 && suggested === "arrival";
  const [kind, setKind] = useState<SignOffKind | null>(first ? "arrival" : null);
  const [padKey, setPadKey] = useState(0);
  const [signature, setSignature] = useState<string | null>(null);
  const [location, setLocation] = useState<Location>({ status: "idle" });
  const [submitting, startTransition] = useTransition();

  const [state, dispatch] = useActionState(async (previous: Awaited<ReturnType<typeof recordTravelSignOff>>, formData: FormData) => {
    const result = await recordTravelSignOff(id, previous, formData);
    if (result?.success) close();
    return result;
  }, undefined);

  function close() {
    formRef.current?.reset();
    setSignature(null);
    setLocation({ status: "idle" });
    setPadKey((key) => key + 1);
    setKind(null);
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setLocation({ status: "unavailable", reason: "This browser can't share its location." });
      return;
    }
    setLocation({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const { latitude, longitude, accuracy } = coords;
        setLocation({ status: "located", latitude, longitude, accuracy });
        void lookupPlaceName(latitude, longitude).then((placeName) =>
          // Ignore a late answer for a position that has since been replaced.
          setLocation((current) =>
            current.status === "located" && current.latitude === latitude && current.longitude === longitude
              ? { ...current, placeName }
              : current,
          ),
        );
      },
      (error) => setLocation({ status: "unavailable", reason: locationError(error) }),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }

  function changeSignature(dataUrl: string | null) {
    setSignature(dataUrl);
    if (!dataUrl) setLocation({ status: "idle" });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signature) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  if (!kind) {
    const order: SignOffKind[] = suggested === "departure" ? ["departure", "arrival"] : ["arrival", "departure"];
    return (
      <div className="space-y-3">
        {state?.success && <Alert tone="success">{state.success}</Alert>}
        <div className="flex flex-wrap gap-2">
          {order.map((option, index) => {
            const { Icon } = COPY[option];
            return (
              <Button key={option} variant={index === 0 ? "primary" : "secondary"} onClick={() => setKind(option)}>
                <Icon aria-hidden />
                Record {option === "arrival" && arrivals > 0 ? "another arrival" : option}
              </Button>
            );
          })}
        </div>
      </div>
    );
  }

  const { verb } = COPY[kind];
  const title =
    kind === "departure"
      ? "Departure from the destination"
      : arrivals === 0
        ? "Arrival at the first place of destination"
        : "Arrival at the next destination";

  const located = location.status === "located" ? location : null;

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-5 border-t border-line pt-5">
      <h3 className="font-headline text-xl">{title}</h3>
      <input type="hidden" name="kind" value={kind} />
      {state?.error && <Alert tone="error">{state.error}</Alert>}

      <Field label="Place of destination" htmlFor="place">
        <Input id="place" name="place" required minLength={2} maxLength={160} defaultValue={places[kind]} key={kind} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
        <Field label={`Date of ${verb}`} htmlFor="date">
          <Input id="date" name="date" type="date" required min={minDate} defaultValue={today} />
        </Field>
        <Field label="Time" htmlFor="time">
          <Input id="time" name="time" type="time" required defaultValue={now} />
        </Field>
      </div>

      <fieldset className="space-y-5">
        <legend className="text-sm font-bold text-ink-muted uppercase">Appointed authority at this destination</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" htmlFor="authorityName">
            <Input id="authorityName" name="authorityName" required minLength={2} maxLength={120} autoComplete="off" />
          </Field>
          <Field label="Phone number" htmlFor="authorityPhone">
            <Input
              id="authorityPhone"
              name="authorityPhone"
              type="tel"
              required
              pattern={PHONE_PATTERN}
              placeholder="+250 7xx xxx xxx"
              autoComplete="off"
            />
          </Field>
        </div>

        <div className="space-y-1.5">
          <p id="signature-label" className="text-sm font-bold text-ink">
            Signature
          </p>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem]">
            <SignaturePad
              key={padKey}
              label="Signature of the appointed authority"
              onChange={changeSignature}
              onStart={locate}
            />
            <div
              aria-live="polite"
              className="flex flex-col gap-2 rounded-lg border border-line bg-canvas p-3 text-sm"
            >
              <p className="text-xs font-bold text-ink-muted uppercase">Where it was signed</p>
              {location.status === "idle" && <p className="text-ink-subtle">The GPS position is recorded when signing starts.</p>}
              {location.status === "locating" && (
                <p className="inline-flex items-center gap-1.5 text-ink-muted">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden />
                  Finding location…
                </p>
              )}
              {located && (
                <>
                  <p className="inline-flex items-start gap-1.5 font-mono text-[13px]">
                    <LocateFixed className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    {formatCoordinates(located.latitude, located.longitude)}
                  </p>
                  <p className="text-xs text-ink-subtle">Accurate to about {Math.round(located.accuracy)} m</p>
                  {located.placeName === undefined ? (
                    <p className="text-xs text-ink-subtle">Looking up the place…</p>
                  ) : (
                    located.placeName && <p className="text-[13px] leading-snug">Near {located.placeName}</p>
                  )}
                </>
              )}
              {location.status === "unavailable" && (
                <>
                  <p className="inline-flex items-start gap-1.5 text-danger">
                    <MapPinOff className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {location.reason}
                  </p>
                  <button type="button" onClick={locate} className="self-start text-xs font-bold text-ink underline">
                    Try again
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </fieldset>

      <input type="hidden" name="signature" value={signature ?? ""} />
      <input type="hidden" name="latitude" value={located?.latitude ?? ""} />
      <input type="hidden" name="longitude" value={located?.longitude ?? ""} />
      <input type="hidden" name="accuracy" value={located?.accuracy ?? ""} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!signature || submitting || location.status === "locating"}>
          {submitting && <LoaderCircle className="animate-spin" aria-hidden />}
          {submitting ? "Saving" : `Save ${verb}`}
        </Button>
        {!first && (
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        )}
        {!signature && <span className="text-xs text-ink-subtle">Saving is possible once the authority has signed.</span>}
        {signature && location.status === "locating" && <span className="text-xs text-ink-subtle">Waiting for the GPS position…</span>}
      </div>
    </form>
  );
}
