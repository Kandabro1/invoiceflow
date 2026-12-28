import type { Invoice } from '../database/entities/invoice.entity';
import type { MailMessage } from './ports/document-ports';

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);

export function buildInvoiceEmail(
  invoice: Invoice,
  to: string,
  pdf: Buffer,
): MailMessage {
  const issuer = invoice.issuerSnapshot?.name ?? '';
  const number = invoice.number ?? '';
  const text = `Bonjour, veuillez trouver ci-joint la facture ${number} de ${issuer}.`;
  return {
    to,
    subject: `Facture ${number} - ${issuer}`,
    text,
    html: `<p>${escapeHtml(text)}</p>`,
    attachments: [
      {
        filename: `${number}.pdf`,
        content: pdf,
        contentType: 'application/pdf',
      },
    ],
  };
}
