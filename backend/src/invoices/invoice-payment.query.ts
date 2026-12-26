import type { EntityManager, SelectQueryBuilder } from 'typeorm';
import type { Invoice } from '../database/entities/invoice.entity';
import { PaymentAllocation } from '../database/entities/payment-allocation.entity';
import { InvoiceStatus } from '../database/types/enums';
import type { PaymentStatus } from './invoice-status.util';

export interface PaymentFilters {
  paymentStatus?: PaymentStatus;
  overdue?: boolean;
}

/** Total payé par facture, en UNE requête (pas de N+1). */
export async function sommesAllouees(
  manager: EntityManager,
  invoiceIds: readonly number[],
): Promise<Map<number, string>> {
  if (invoiceIds.length === 0) return new Map();
  const rows = await manager
    .createQueryBuilder(PaymentAllocation, 'a')
    .select('a.invoiceId', 'invoiceId')
    .addSelect('SUM(a.amount)', 'total')
    .where('a.invoiceId IN (:...invoiceIds)', { invoiceIds })
    .groupBy('a.invoiceId')
    .getRawMany<{ invoiceId: number; total: string }>();
  return new Map(rows.map((row) => [Number(row.invoiceId), row.total]));
}

/**
 * Mêmes règles que invoice-status.util, écrites en SQL : le filtre doit
 * s'appliquer AVANT la pagination, sinon `total` serait faux.
 */
export function filtrerParPaiement(
  qb: SelectQueryBuilder<Invoice>,
  filters: PaymentFilters,
  today: string,
): void {
  const { paymentStatus, overdue } = filters;
  if (paymentStatus === undefined && overdue === undefined) return;

  const paid = `(${qb
    .subQuery()
    .select('COALESCE(SUM(a.amount), 0)')
    .from(PaymentAllocation, 'a')
    .where('a.invoiceId = i.id')
    .getQuery()
    .slice(1, -1)})`;
  qb.setParameter('sent', InvoiceStatus.ENVOYEE);

  if (paymentStatus !== undefined) {
    const conditions: Record<PaymentStatus, string> = {
      PAYEE: `${paid} >= i.totalTtc`,
      PARTIELLEMENT_PAYEE: `${paid} > 0 AND ${paid} < i.totalTtc`,
      NON_PAYEE: `${paid} = 0 AND i.totalTtc > 0`,
    };
    qb.andWhere(`(i.status = :sent AND ${conditions[paymentStatus]})`);
  }

  if (overdue !== undefined) {
    const late = `(i.status = :sent AND i.dueDate < :today AND i.totalTtc - ${paid} > 0)`;
    qb.andWhere(overdue ? late : `NOT ${late}`, { today });
  }
}
