import type { Invoice } from '../database/entities/invoice.entity';
import { ClientType, InvoiceStatus } from '../database/types/enums';
import type { PartySnapshot } from '../database/types/party-snapshot';
import type {
  Amounts,
  InvoiceCalculatorService,
} from './invoice-calculator.service';
import { computePaymentSummary, toDoualaDate } from './invoice-status.util';
import type { PaymentSummary } from './invoice-status.util';

export interface ClientSummary {
  id: number;
  type: ClientType;
  name: string;
  email: string | null;
  niu: string | null;
}

export interface LineResponse extends Amounts {
  id: number;
  position: number;
  description: string;
  quantity: string;
  unitPriceHt: string;
  taxRateId: number;
  appliedRate: string;
}

export interface InvoiceResponse extends Amounts {
  id: number;
  number: string | null;
  status: InvoiceStatus;
  client: ClientSummary;
  issuer: PartySnapshot | null;
  proformaId: number | null;
  currency: string;
  issueDate: string;
  dueDate: string;
  sentAt: string | null;
  notes: string | null;
  lines: LineResponse[];
  payment: PaymentSummary | null;
}

/** L'entité doit être chargée avec `client` et `lines`. */
export function toInvoiceResponse(
  invoice: Invoice,
  calculator: InvoiceCalculatorService,
  allocationAmounts: readonly string[] = [],
): InvoiceResponse {
  const lines = [...invoice.lines].sort((a, b) => a.position - b.position);
  const amounts = calculator.recalculer(lines).lines;
  // Facture envoyée : on affiche la copie figée, pas la fiche actuelle.
  const party =
    invoice.status === InvoiceStatus.ENVOYEE && invoice.clientSnapshot
      ? invoice.clientSnapshot
      : invoice.client;

  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    client: {
      id: invoice.clientId,
      type: invoice.client.type,
      name: party.name,
      email: party.email,
      niu: party.niu,
    },
    issuer: invoice.issuerSnapshot,
    proformaId: invoice.proformaId,
    currency: invoice.currency,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    sentAt: invoice.sentAt?.toISOString() ?? null,
    notes: invoice.notes,
    totalHt: invoice.totalHt,
    totalVat: invoice.totalVat,
    totalTtc: invoice.totalTtc,
    lines: lines.map((line, index) => ({
      id: line.id,
      position: line.position,
      description: line.description,
      quantity: line.quantity,
      unitPriceHt: line.unitPriceHt,
      taxRateId: line.taxRateId,
      appliedRate: line.appliedRate,
      ...amounts[index],
    })),
    payment: computePaymentSummary(
      invoice,
      allocationAmounts,
      toDoualaDate(new Date()),
    ),
  };
}
