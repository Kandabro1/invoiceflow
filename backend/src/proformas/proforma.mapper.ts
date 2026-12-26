import type { Proforma } from '../database/entities/proforma.entity';
import type { ProformaStatus } from '../database/types/enums';
import type {
  Amounts,
  InvoiceCalculatorService,
} from '../invoices/invoice-calculator.service';
import type { ClientSummary, LineResponse } from '../invoices/invoice.mapper';

export interface ProformaResponse extends Amounts {
  id: number;
  reference: string;
  status: ProformaStatus;
  client: ClientSummary;
  currency: string;
  issueDate: string | null;
  validUntil: string | null;
  notes: string | null;
  lines: LineResponse[];
  invoiceId: number | null;
}

/** L'entité doit être chargée avec `client`, `invoice` et `lines.taxRate`. */
export function toProformaResponse(
  proforma: Proforma,
  calculator: InvoiceCalculatorService,
): ProformaResponse {
  // ligne_proforma n'a pas de taux_applique : on lit le taux de taux_tva.
  const lines = [...proforma.lines]
    .sort((a, b) => a.position - b.position)
    .map((line) => ({
      id: line.id,
      position: line.position,
      description: line.description,
      quantity: line.quantity,
      unitPriceHt: line.unitPriceHt,
      taxRateId: line.taxRateId,
      appliedRate: line.taxRate.rate,
    }));
  const amounts = calculator.recalculer(lines).lines;
  const { client } = proforma;

  return {
    id: proforma.id,
    reference: proforma.reference,
    status: proforma.status,
    client: {
      id: client.id,
      type: client.type,
      name: client.name,
      email: client.email,
      niu: client.niu,
    },
    currency: proforma.currency,
    issueDate: proforma.issueDate,
    validUntil: proforma.validUntil,
    notes: proforma.notes,
    totalHt: proforma.totalHt,
    totalVat: proforma.totalVat,
    totalTtc: proforma.totalTtc,
    lines: lines.map((line, index) => ({ ...line, ...amounts[index] })),
    invoiceId: proforma.invoice?.id ?? null,
  };
}
