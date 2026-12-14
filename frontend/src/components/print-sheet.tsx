import Image from "next/image";
import type { ReactNode } from "react";
import { TRAVEL_CODE_FIELDS, type TravelRequest } from "@/lib/types";

/** YYYY-MM-DD → DD/MM/YYYY, as on CARE's paper forms. */
export const dmy = (iso: string) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export function Blank({ className = "min-w-40" }: { className?: string }) {
  return (
    <span
      className={`inline-block border-b border-black align-bottom ${className}`}
    >
      &nbsp;
    </span>
  );
}

export function Line({ children }: { children: ReactNode }) {
  return <p className="leading-8">{children}</p>;
}

/** A paper form, hidden on screen and printed in place of the page. */
export function PrintSheet({
  title,
  reference,
  appendix,
  children,
}: {
  title: string;
  reference: string;
  appendix?: string;
  children: ReactNode;
}) {
  return (
    <article className="hidden font-sans text-[11pt] text-black print:block">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-b-2 border-black pb-3 text-center">
        <Image
          src="/brand/care-logo.png"
          alt="CARE"
          width={149}
          height={48}
          loading="eager"
          unoptimized
          className="h-12 w-auto justify-self-start"
        />
        <div>
          <p className="text-[10pt] font-bold tracking-wide">
            CARE INTERNATIONAL IN RWANDA
          </p>
          <h1 className="mt-2 text-[16pt] font-bold underline">{title}</h1>
          <p className="mt-1 text-[9pt]">{reference}</p>
        </div>
      </header>

      {children}

      <footer className="mt-10 border-t border-black pt-2 text-center text-[8pt]">
        <p className="font-bold">CARE INTERNATIONAL IN RWANDA</p>
        <p>
          B.P. 550, KIGALI • RWANDA • KACYIRU • Tél. : + (250) 0788304454 /
          0788306241 • E-mail : care.rw@co.care.org
        </p>
        {appendix && <p className="mt-1">{appendix}</p>}
      </footer>
    </article>
  );
}

/** The accounting codes grid from the travel authorization form. */
export function PrintCodesTable({ request }: { request: TravelRequest }) {
  return (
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
            <td
              key={key}
              className="h-7 border border-black px-1 py-1 font-bold"
            >
              {request[key] ?? ""}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
