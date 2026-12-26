import { randomInt } from 'node:crypto';
import { QueryFailedError } from 'typeorm';
import type { Proforma } from '../database/entities/proforma.entity';
import type { MailMessage } from '../invoices/ports/document-ports';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Référence non fiscale PRO-AAAA-MM-XXXX. `today` = AAAA-MM-JJ. */
export function nouvelleReference(today: string): string {
  const suffix = Array.from({ length: 4 }, () =>
    ALPHABET.charAt(randomInt(ALPHABET.length)),
  ).join('');
  return `PRO-${today.slice(0, 7)}-${suffix}`;
}

export function isDuplicateKey(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as Error & { code?: string };
  return driver.code === 'ER_DUP_ENTRY';
}

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function buildProformaEmail(
  proforma: Proforma,
  to: string,
  issuer: string,
): MailMessage {
  const text = `Bonjour, voici la proforma ${proforma.reference} de ${issuer}, montant TTC : ${proforma.totalTtc} ${proforma.currency}.`;
  const html = text.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
  return {
    to,
    subject: `Proforma ${proforma.reference} - ${issuer}`,
    text,
    html: `<p>${html}</p>`,
  };
}
