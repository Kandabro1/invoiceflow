import { Decimal } from 'decimal.js';
import type { ValidationDetail } from '../common/errors/business.error';
import type { Invoice } from '../database/entities/invoice.entity';
import { InvoiceStatus } from '../database/types/enums';
import { computeBalance } from '../invoices/invoice-status.util';
import type { AllocationInputDto } from './dto/payment.dto';

export interface AllocationCheck {
  clientId: number;
  amount: string;
  allocations: readonly AllocationInputDto[];
  invoices: ReadonlyMap<number, Invoice>;
  paid: ReadonlyMap<number, string>;
}

/** RG8 : règles pures, sans base de données. Liste vide = paiement valide. */
export function verifierAllocations(
  input: AllocationCheck,
): ValidationDetail[] {
  const details: ValidationDetail[] = [];
  const seen = new Set<number>();
  let total = new Decimal(0);

  input.allocations.forEach((allocation, index) => {
    const { invoiceId } = allocation;
    const amount = new Decimal(allocation.amount);
    total = total.plus(amount);
    const add = (field: 'invoiceId' | 'amount', message: string): void => {
      details.push({ field: `allocations.${index}.${field}`, message });
    };

    if (seen.has(invoiceId)) {
      add('invoiceId', 'Facture présente deux fois.');
      return;
    }
    seen.add(invoiceId);

    const invoice = input.invoices.get(invoiceId);
    if (!invoice) return;
    if (invoice.clientId !== input.clientId) {
      add('invoiceId', "Cette facture n'appartient pas à ce client.");
      return;
    }
    if (invoice.status !== InvoiceStatus.ENVOYEE) {
      add('invoiceId', "Cette facture n'est pas envoyée.");
      return;
    }
    const alreadyPaid = input.paid.get(invoiceId);
    const { balance } = computeBalance(
      invoice.totalTtc,
      alreadyPaid === undefined ? [] : [alreadyPaid],
    );
    if (amount.lte(0)) {
      add('amount', 'Le montant doit être supérieur à 0.');
    } else if (amount.gt(balance)) {
      add('amount', `Le montant dépasse le solde (${balance}).`);
    }
  });

  if (!total.equals(input.amount)) {
    details.push({
      field: 'amount',
      message: `La somme des allocations (${total.toFixed(2)}) doit égaler le montant du paiement.`,
    });
  }
  return details;
}
