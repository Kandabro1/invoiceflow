import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { Decimal } from 'decimal.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Invoice } from '../database/entities/invoice.entity';
import type { PartySnapshot } from '../database/types/party-snapshot';
import {
  FONT_BOLD,
  FONT_REGULAR,
  PAGE_BOTTOM,
  PAGE_MARGIN,
  TABLE_HEADER_HEIGHT,
  TABLE_ROW_HEIGHT,
} from './pdf.constants';

const Money = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
const round2 = (v: Decimal): Decimal =>
  v.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

// Chemins candidats pour les polices :
// 1) dist/pdf/fonts (prod / après npm run build)
// 2) src/pdf/fonts (dev / jest)
// 3) ../../src/pdf/fonts (nest start --watch : __dirname = dist/pdf)
const FONT_DIRS: readonly string[] = [
  join(__dirname, 'fonts'),
  join(__dirname, '..', '..', 'src', 'pdf', 'fonts'),
];

function loadFont(filename: string): Buffer {
  for (const dir of FONT_DIRS) {
    try {
      return readFileSync(join(dir, filename));
    } catch {
      // essaie le répertoire suivant
    }
  }
  throw new Error(
    `Police introuvable : ${filename} (cherché dans ${FONT_DIRS.join(' et ')}).`,
  );
}

export interface PdfServiceOptions {
  compress?: boolean;
}

@Injectable()
export class PdfService {
  private readonly regular: Buffer;
  private readonly bold: Buffer;
  private readonly compress: boolean;

  constructor(options: PdfServiceOptions = {}) {
    this.regular = loadFont('OpenSans-Regular.ttf');
    this.bold = loadFont('OpenSans-Bold.ttf');
    this.compress = options.compress ?? true;
  }

  async genererPdf(invoice: Invoice): Promise<Buffer> {
    const issuer = invoice.issuerSnapshot;
    const client = invoice.clientSnapshot;
    if (!issuer || !client) {
      throw new Error('Snapshots émetteur/client absents : PDF impossible.');
    }

    const doc = new PDFDocument({
      size: 'A4',
      margin: PAGE_MARGIN,
      bufferPages: true,
      compress: this.compress,
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));

    doc.registerFont(FONT_REGULAR, this.regular);
    doc.registerFont(FONT_BOLD, this.bold);

    doc.on('pageAdded', () => {
      const pageNum = doc.bufferedPageRange().count;
      doc
        .font(FONT_REGULAR)
        .fontSize(8)
        .fillColor('#666666')
        .text(
          `Facture ${invoice.number ?? ''} — page ${pageNum}`,
          PAGE_MARGIN,
          792 - 30,
          { align: 'center', width: 595.28 - PAGE_MARGIN * 2 },
        );
    });

    this.drawHeader(doc, issuer, invoice);
    this.drawParty(doc, 'Client', client);

    let currentY = doc.y + 10;
    currentY = this.drawLinesTable(doc, invoice, currentY);
    currentY = this.drawTotals(doc, invoice, currentY);
    this.drawFooterMentions(doc, issuer, invoice, currentY);

    doc.end();
    await new Promise<void>((resolve) => {
      doc.on('end', () => resolve());
    });
    return Buffer.concat(chunks);
  }

  private drawHeader(
    doc: PDFKit.PDFDocument,
    issuer: PartySnapshot,
    invoice: Invoice,
  ): void {
    doc.font(FONT_BOLD).fontSize(18).fillColor('#000000');
    doc.text(issuer.name, PAGE_MARGIN, PAGE_MARGIN);
    doc.font(FONT_REGULAR).fontSize(9).fillColor('#333333');
    if (issuer.legalForm) doc.text(issuer.legalForm);
    doc.text(
      [issuer.address, issuer.city, issuer.country].filter(Boolean).join(', '),
    );
    doc.text(`NIU : ${issuer.niu || '—'}   RCCM : ${issuer.rccm || '—'}`);

    const rightX = 350;
    const rightWidth = 595.28 - PAGE_MARGIN - rightX;
    doc.font(FONT_BOLD).fontSize(16).fillColor('#000000');
    doc.text('FACTURE', rightX, PAGE_MARGIN, {
      width: rightWidth,
      align: 'right',
    });
    doc.font(FONT_REGULAR).fontSize(10);
    doc.text(invoice.number ?? '—', rightX, doc.y, {
      width: rightWidth,
      align: 'right',
    });
    doc.text(`Émission : ${invoice.issueDate}`, rightX, doc.y, {
      width: rightWidth,
      align: 'right',
    });
    doc.text(`Échéance : ${invoice.dueDate}`, rightX, doc.y, {
      width: rightWidth,
      align: 'right',
    });
  }

  private drawParty(
    doc: PDFKit.PDFDocument,
    label: string,
    party: PartySnapshot,
  ): void {
    doc.moveDown(1.5);
    doc.x = PAGE_MARGIN;
    doc.font(FONT_BOLD).fontSize(10).fillColor('#000000').text(`${label} :`);
    doc.font(FONT_REGULAR).fontSize(9).fillColor('#333333');
    doc.text(party.name);
    if (party.legalForm) doc.text(party.legalForm);
    doc.text(
      [party.address, party.city, party.country].filter(Boolean).join(', '),
    );
    if (party.niu) doc.text(`NIU : ${party.niu}`);
    if (party.email) doc.text(party.email);
  }

  private drawLinesTable(
    doc: PDFKit.PDFDocument,
    invoice: Invoice,
    startY: number,
  ): number {
    const columns = [
      { label: 'Description', x: PAGE_MARGIN, width: 220 },
      { label: 'Qté', x: 280, width: 45, align: 'right' as const },
      { label: 'PU HT', x: 330, width: 70, align: 'right' as const },
      { label: 'TVA', x: 405, width: 45, align: 'right' as const },
      { label: 'Total HT', x: 455, width: 75, align: 'right' as const },
    ];

    const drawHeader = (y: number): number => {
      doc.font(FONT_BOLD).fontSize(8).fillColor('#000000');
      for (const col of columns) {
        doc.text(col.label, col.x, y, {
          width: col.width,
          align: col.align ?? 'left',
        });
      }
      doc
        .moveTo(PAGE_MARGIN, y + TABLE_HEADER_HEIGHT - 4)
        .lineTo(595.28 - PAGE_MARGIN, y + TABLE_HEADER_HEIGHT - 4)
        .strokeColor('#cccccc')
        .stroke();
      return y + TABLE_HEADER_HEIGHT;
    };

    let y = drawHeader(startY);
    const lines = [...invoice.lines].sort((a, b) => a.position - b.position);

    for (const line of lines) {
      if (y + TABLE_ROW_HEIGHT > PAGE_BOTTOM) {
        doc.addPage();
        y = drawHeader(PAGE_MARGIN);
      }
      doc.font(FONT_REGULAR).fontSize(8).fillColor('#333333');
      const ht = round2(
        new Money(line.quantity).times(new Money(line.unitPriceHt)),
      ).toFixed(2);
      doc.text(line.description, columns[0].x, y, {
        width: columns[0].width,
      });
      doc.text(line.quantity, columns[1].x, y, {
        width: columns[1].width,
        align: 'right',
      });
      doc.text(line.unitPriceHt, columns[2].x, y, {
        width: columns[2].width,
        align: 'right',
      });
      doc.text(`${line.appliedRate} %`, columns[3].x, y, {
        width: columns[3].width,
        align: 'right',
      });
      doc.text(ht, columns[4].x, y, {
        width: columns[4].width,
        align: 'right',
      });
      y += TABLE_ROW_HEIGHT;
    }
    return y + 8;
  }

  private drawTotals(
    doc: PDFKit.PDFDocument,
    invoice: Invoice,
    startY: number,
  ): number {
    let y = startY;
    if (y + 60 > PAGE_BOTTOM) {
      doc.addPage();
      y = PAGE_MARGIN;
    }
    const rightX = 380;
    const width = 595.28 - PAGE_MARGIN - rightX;
    doc.font(FONT_REGULAR).fontSize(9).fillColor('#333333');
    doc.text(`Total HT : ${invoice.totalHt} ${invoice.currency}`, rightX, y, {
      width,
      align: 'right',
    });
    doc.text(`TVA : ${invoice.totalVat} ${invoice.currency}`, rightX, y + 14, {
      width,
      align: 'right',
    });
    doc.font(FONT_BOLD).fontSize(11).fillColor('#000000');
    doc.text(
      `Total TTC : ${invoice.totalTtc} ${invoice.currency}`,
      rightX,
      y + 28,
      { width, align: 'right' },
    );
    return y + 50;
  }

  private drawFooterMentions(
    doc: PDFKit.PDFDocument,
    issuer: PartySnapshot,
    invoice: Invoice,
    startY: number,
  ): void {
    if (startY + 40 > PAGE_BOTTOM) {
      doc.addPage();
      startY = PAGE_MARGIN;
    }
    doc.x = PAGE_MARGIN;
    doc.font(FONT_REGULAR).fontSize(8).fillColor('#666666');
    const regime = issuer.vatRegime
      ? `Régime TVA : ${issuer.vatRegime}`
      : 'Régime TVA : non renseigné';
    doc.text(`Devise : ${invoice.currency}. ${regime}`, PAGE_MARGIN, startY);
    if (invoice.notes) {
      doc.text(invoice.notes, PAGE_MARGIN, doc.y + 4, {
        width: 595.28 - PAGE_MARGIN * 2,
      });
    }
  }
}
