import { Injectable } from '@nestjs/common';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { nowInAppTz } from '../common/date.util.js';
import { MEALS, type ExpenseRequest, type TravelRequest, type TravelSignOff, type User } from '../entities/index.js';

const LOGO = fileURLToPath(new URL('../assets/care-logo.png', import.meta.url));
const MARGIN = 48;
const WIDTH = 595.28 - 2 * MARGIN;

const CODE_FIELDS = [
  ['businessUnit', 'Business Unit', 'Country Office or CI HQ Office'],
  ['account', 'Account', 'Pamodzi Account'],
  ['deptId', 'Dept ID', 'Main office / Sub-office'],
  ['fundCode', 'Fund Code', 'Agreement or Award Number'],
  ['projectId', 'Project ID', 'Pamodzi Projects'],
  ['activityId', 'Activity ID', 'Budget Line Item'],
  ['sourceType', 'Source Type', 'CARE Activity or Task'],
  ['category', 'Category', 'Sub-Analysis, Employee ID, etc.'],
] as const;

const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' } as const;

type Part = string | { b: string };
type Cell = { text: string; font?: string; size?: number; align?: 'left' | 'center' | 'right' };

const b = (text: string) => ({ b: text });
const rwf = (amount: number) => `RWF ${new Intl.NumberFormat('en-US').format(amount)}`;
/** YYYY-MM-DD → DD/MM/YYYY, as on CARE's paper forms. */
const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const day = (at: Date) => dmy(nowInAppTz(at).date);
const withTitle = ({ name, jobTitle }: User) => (jobTitle ? `${name}, ${jobTitle}` : name);

/** One PDF for finance: the signed travel authorization (Appendix 14) followed by the approved expense form. */
@Injectable()
export class FinancePackService {
  generate(request: ExpenseRequest, signOffs: TravelSignOff[]): PDFKit.PDFDocument {
    const doc = new PDFDocument({ size: 'A4', margin: MARGIN, bufferPages: true, info: { Title: `Finance pack: expense request #${request.id}` } });
    const pen = new Pen(doc);

    pen.travelAuthorization(request.travel, signOffs);
    const travelPages = doc.bufferedPageRange().count;
    doc.addPage();
    pen.expenseForm(request);

    const pages = doc.bufferedPageRange();
    for (let i = pages.start; i < pages.start + pages.count; i++) {
      doc.switchToPage(i);
      pen.footer(i < travelPages ? 'Appendix 14' : null);
    }
    doc.end();
    return doc;
  }
}

class Pen {
  constructor(private readonly doc: PDFKit.PDFDocument) {}

  travelAuthorization(travel: TravelRequest, signOffs: TravelSignOff[]) {
    const { doc } = this;
    this.header('TRAVEL AUTHORIZATION FORM', `Request #${travel.id}`);
    const traveller = travel.traveller;
    this.line([
      'This is to advise that Mr. / Mrs. ',
      b(traveller.name),
      traveller.jobTitle ? `, ${traveller.jobTitle},` : '',
      ' is authorized to travel to ',
      b(travel.destination),
      '.',
    ]);
    this.line(['Purpose of the trip: ', b(travel.purpose)]);
    this.line(['Travel expenses to be charged to the following accounting information.']);
    this.codes(travel);
    this.line(['Date & Time of Departure: ', b(dmy(travel.departureDate)), ' at ', b(travel.departureTime ?? '—')]);
    this.line(['Expected Date of Return: ', b(dmy(travel.returnDate)), ' at ', b(travel.returnTime ?? '—')]);
    this.line([
      'Travel authorized by: ',
      b(`${withTitle(travel.approver)} (approved online${travel.decidedAt ? ` on ${day(travel.decidedAt)}` : ''})`),
    ]);
    doc.font('Helvetica-Oblique').fontSize(8.5).text('(Name and Signature of the appointment authority)');

    this.rule();
    const arrivals = signOffs.filter(({ kind }) => kind === 'arrival');
    const departures = signOffs.filter(({ kind }) => kind === 'departure');
    for (const signOff of signOffs) {
      const index = arrivals.indexOf(signOff);
      const authority =
        signOff.kind === 'departure'
          ? signOff === departures.at(-1)
            ? 'last place of destination'
            : 'place of departure'
          : index === 0
            ? 'first place of destination'
            : `destination ${index + 1}`;
      this.signOff(signOff, authority);
    }
  }

  expenseForm(request: ExpenseRequest) {
    const { doc } = this;
    const { travel } = request;
    const advance = request.kind === 'advance';
    const rates = { breakfast: request.breakfastRate, lunch: request.lunchRate, dinner: request.dinnerRate };
    this.header(
      advance ? 'TRAVEL ADVANCE REQUEST' : 'TRAVEL EXPENSE CLAIM',
      `${advance ? 'Advance request' : 'Reimbursement claim'} #${request.id} · Travel request #${travel.id}`,
    );
    this.line([
      'Mr. / Mrs. ',
      b(withTitle(request.requester)),
      advance ? ' requests an advance for meals on the authorized trip to ' : ' claims reimbursement of meals paid during the authorized trip to ',
      b(travel.destination),
      ', from ',
      b(dmy(travel.departureDate)),
      ...(travel.departureTime ? [' at ', b(travel.departureTime)] : []),
      ' to ',
      b(dmy(travel.returnDate)),
      ...(travel.returnTime ? [' at ', b(travel.returnTime)] : []),
      '.',
    ]);
    this.line(['Purpose of the trip: ', b(travel.purpose)]);
    this.line(['Travel authorized by: ', b(withTitle(travel.approver)), travel.decidedAt ? ` on ${day(travel.decidedAt)}` : '']);
    this.line(['Expenses to be charged to the following accounting information.']);
    this.codes(travel);

    const widths = [110, 105, 105, 105, WIDTH - 425];
    this.row(widths, [
      { text: 'Date', font: 'Helvetica-Bold', align: 'left' },
      ...MEALS.map((meal) => ({ text: `${MEAL_LABEL[meal]}\n${rwf(rates[meal])}`, font: 'Helvetica-Bold' })),
      { text: 'Day total', font: 'Helvetica-Bold', align: 'right' },
    ]);
    for (const d of request.days) {
      const total = MEALS.reduce((sum, meal) => sum + (d[meal] ? rates[meal] : 0), 0);
      this.row(widths, [
        { text: dmy(d.date), align: 'left' },
        ...MEALS.map((meal) => ({ text: d[meal] ? 'X' : '' })),
        { text: total ? rwf(total) : '–', align: 'right' },
      ]);
    }
    this.row(widths, [
      { text: 'Total', font: 'Helvetica-Bold', align: 'left' },
      ...MEALS.map((meal) => ({ text: `${request.days.filter((d) => d[meal]).length} × ${rwf(rates[meal])}`, font: 'Helvetica-Bold' })),
      { text: rwf(request.total), font: 'Helvetica-Bold', align: 'right' },
    ]);
    doc.moveDown(1);

    this.line([`Total ${advance ? 'advance requested' : 'to reimburse'}: `, b(rwf(request.total))]);
    this.line(['Requested by: ', b(request.requester.name), ` (submitted online on ${day(request.createdAt)})`]);
    if (request.checkedBy) {
      this.line([
        'Checked against the policy by (expense controller): ',
        b(`${withTitle(request.checkedBy)} (checked online${request.checkedAt ? ` on ${day(request.checkedAt)}` : ''})`),
      ]);
    }
    this.line([
      `Approved by (manager of fund code ${request.fundCode}): `,
      b(`${withTitle(request.approver)} (approved online${request.decidedAt ? ` on ${day(request.decidedAt)}` : ''})`),
    ]);
    if (request.decisionComment) this.line(['Note: ', request.decisionComment]);
  }

  footer(appendix: string | null) {
    const { doc } = this;
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - MARGIN - (appendix ? 34 : 24);
    doc.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).lineWidth(0.5).strokeColor('black').stroke();
    doc.fillColor('black').font('Helvetica-Bold').fontSize(7.5).text('CARE INTERNATIONAL IN RWANDA', MARGIN, y + 5, { width: WIDTH, align: 'center' });
    doc
      .font('Helvetica')
      .text('B.P. 550, KIGALI • RWANDA • KACYIRU • Tél. : + (250) 0788304454 / 0788306241 • E-mail : care.rw@co.care.org', {
        width: WIDTH,
        align: 'center',
      });
    if (appendix) doc.text(appendix, { width: WIDTH, align: 'center' });
    doc.page.margins.bottom = bottom;
  }

  private header(title: string, reference: string) {
    const { doc } = this;
    const top = doc.y;
    doc.image(LOGO, MARGIN, top + 4, { height: 34 });
    doc.fillColor('black').font('Helvetica-Bold').fontSize(9.5).text('CARE INTERNATIONAL IN RWANDA', MARGIN, top, { width: WIDTH, align: 'center' });
    doc.moveDown(0.4).fontSize(15).text(title, { width: WIDTH, align: 'center', underline: true });
    doc.moveDown(0.2).font('Helvetica').fontSize(8.5).text(reference, { width: WIDTH, align: 'center' });
    doc.y = Math.max(doc.y, top + 42) + 6;
    doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + WIDTH, doc.y).lineWidth(1.5).strokeColor('black').stroke();
    doc.y += 14;
  }

  /** A paragraph mixing regular and bold runs. */
  private line(parts: Part[]) {
    const { doc } = this;
    const runs = parts.filter((part) => (typeof part === 'string' ? part : part.b));
    doc.fillColor('black').fontSize(10.5);
    doc.x = MARGIN;
    runs.forEach((part, i) => {
      const bold = typeof part !== 'string';
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').text(bold ? part.b : part, { width: WIDTH, continued: i < runs.length - 1, lineGap: 3 });
    });
    doc.moveDown(0.45);
  }

  private codes(travel: TravelRequest) {
    const widths = CODE_FIELDS.map(() => WIDTH / CODE_FIELDS.length);
    this.row(widths, CODE_FIELDS.map(([, label]) => ({ text: label, font: 'Helvetica-Bold', size: 7.5 })));
    this.row(widths, CODE_FIELDS.map(([, , hint]) => ({ text: hint, font: 'Helvetica-Oblique', size: 7 })));
    this.row(widths, CODE_FIELDS.map(([key]) => ({ text: travel[key] ?? '', font: 'Helvetica-Bold', size: 8 })), 20);
    this.doc.moveDown(1);
  }

  /** One bordered table row; wraps to a new page when it doesn't fit. */
  private row(widths: number[], cells: Cell[], minHeight = 0) {
    const { doc } = this;
    const pad = 4;
    const heights = cells.map((cell, i) =>
      doc.font(cell.font ?? 'Helvetica').fontSize(cell.size ?? 9).heightOfString(cell.text || ' ', { width: widths[i] - 2 * pad }),
    );
    const height = Math.max(minHeight, ...heights) + 2 * pad;
    if (doc.y + height > doc.page.height - MARGIN - 50) doc.addPage();
    const y = doc.y;
    let x = MARGIN;
    cells.forEach((cell, i) => {
      doc.rect(x, y, widths[i], height).lineWidth(0.6).strokeColor('black').stroke();
      doc
        .fillColor('black')
        .font(cell.font ?? 'Helvetica')
        .fontSize(cell.size ?? 9)
        .text(cell.text, x + pad, y + pad, { width: widths[i] - 2 * pad, align: cell.align ?? 'center' });
      x += widths[i];
    });
    doc.x = MARGIN;
    doc.y = y + height;
  }

  private signOff(signOff: TravelSignOff, authority: string) {
    const { doc } = this;
    if (doc.y + 70 > doc.page.height - MARGIN - 50) doc.addPage();
    const top = doc.y;
    const textWidth = WIDTH - 150;
    const { latitude, longitude, accuracy, locationName } = signOff;
    doc.fillColor('black').fontSize(9.5);
    const run = (text: string, bold = false, continued = true) =>
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').text(text, { width: textWidth, continued, lineGap: 2 });
    doc.x = MARGIN;
    run(signOff.kind === 'arrival' ? 'Date and time of arrival at ' : 'Date and time of departure from ');
    run(signOff.place, true);
    run(', Date: ');
    run(dmy(signOff.date), true);
    run(' Time: ');
    run(signOff.time, true, false);
    run(`Name and Signature of the appointed authority (${authority}): `);
    run(signOff.authorityName, true);
    run(`, Tel. ${signOff.authorityPhone}`, false, false);
    const where =
      latitude != null && longitude != null
        ? `Signed online at GPS ${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}${accuracy != null ? ` (±${Math.round(Number(accuracy))} m)` : ''}${locationName ? `, near ${locationName}` : ''}`
        : 'Signed online (no GPS position recorded)';
    doc.font('Helvetica-Oblique').fontSize(8).text(where, { width: textWidth });
    const textBottom = doc.y;

    const image = /^data:image\/(png|jpeg);base64,(.+)$/.exec(signOff.signature)?.[2];
    const box = { x: MARGIN + WIDTH - 140, y: top, w: 140, h: 44 };
    if (image) {
      try {
        doc.image(Buffer.from(image, 'base64'), box.x, box.y, { fit: [box.w, box.h], align: 'center', valign: 'bottom' });
      } catch {
        // Unreadable image: the line below still marks where it was signed.
      }
    } else {
      doc.font('Helvetica-Oblique').fontSize(8).text('(signature recorded online)', box.x, box.y + box.h - 12, { width: box.w, align: 'center' });
    }
    doc.moveTo(box.x, box.y + box.h).lineTo(box.x + box.w, box.y + box.h).lineWidth(0.6).strokeColor('black').stroke();
    doc.x = MARGIN;
    doc.y = Math.max(textBottom, box.y + box.h) + 12;
  }

  private rule() {
    const { doc } = this;
    doc.moveDown(0.6);
    doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + WIDTH, doc.y).lineWidth(0.8).strokeColor('black').stroke();
    doc.y += 12;
  }
}
