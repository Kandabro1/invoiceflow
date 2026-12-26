import { Injectable } from '@nestjs/common';
import type { Invoice } from '../../database/entities/invoice.entity';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}

/** Contrat attendu de PdfService (D3). Sert aussi de jeton d'injection. */
export abstract class InvoicePdfPort {
  abstract genererPdf(invoice: Invoice): Promise<Buffer>;
}

/** Contrat attendu de MailService (D3). */
export abstract class MailPort {
  abstract envoyerEmail(message: MailMessage): Promise<void>;
}

// PROVISOIRE : à remplacer par PdfService et MailService quand D3 sera fusionné.
@Injectable()
export class UnavailablePdf extends InvoicePdfPort {
  genererPdf(): Promise<Buffer> {
    return Promise.reject(new Error('PdfService absent (D3).'));
  }
}

@Injectable()
export class UnavailableMail extends MailPort {
  envoyerEmail(): Promise<void> {
    return Promise.reject(new Error('MailService absent (D3).'));
  }
}
