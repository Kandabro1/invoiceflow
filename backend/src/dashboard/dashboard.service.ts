import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Invoice } from '../database/entities/invoice.entity';
import { Payment } from '../database/entities/payment.entity';
import { PaymentAllocation } from '../database/entities/payment-allocation.entity';
import { InvoiceStatus } from '../database/types/enums';
import type { DashboardResponse, OverdueInvoice } from './dashboard.types';

const DOUALA_TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Douala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const DOUALA_MONTH = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Douala',
  year: 'numeric',
  month: '2-digit',
});

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Invoice) private readonly invoices: Repository<Invoice>,
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(PaymentAllocation)
    private readonly allocations: Repository<PaymentAllocation>,
  ) {}

  async getDashboard(userId: number): Promise<DashboardResponse> {
    const now = new Date();
    const today = DOUALA_TODAY.format(now); // "2026-12-29"
    const month = DOUALA_MONTH.format(now); // "2026-12"

    const [revenueHtMonth, collectedMonth, outstandingRow, overdueInvoices] =
      await Promise.all([
        this.revenueHtMonth(userId, month),
        this.collectedMonth(userId, month),
        this.outstandingAndOverdue(userId, today),
        this.overdueInvoices(userId, today),
      ]);

    return {
      revenueHtMonth,
      collectedMonth,
      outstandingTotal: outstandingRow.outstandingTotal,
      overdueTotal: outstandingRow.overdueTotal,
      overdueCount: outstandingRow.overdueCount,
      overdueInvoices,
    };
  }

  private async revenueHtMonth(userId: number, month: string): Promise<string> {
    const row = await this.invoices
      .createQueryBuilder('i')
      .select('COALESCE(SUM(i.totalHt), 0)', 'total')
      .where('i.userId = :userId', { userId })
      .andWhere('i.status = :status', { status: InvoiceStatus.ENVOYEE })
      .andWhere("DATE_FORMAT(i.issueDate, '%Y-%m') = :month", { month })
      .getRawOne<{ total: string }>();
    return row?.total ?? '0.00';
  }

  private async collectedMonth(userId: number, month: string): Promise<string> {
    const row = await this.payments
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.amount), 0)', 'total')
      .where('p.userId = :userId', { userId })
      .andWhere("DATE_FORMAT(p.paymentDate, '%Y-%m') = :month", { month })
      .getRawOne<{ total: string }>();
    return row?.total ?? '0.00';
  }

  /** Sous-requête « total payé » d'une facture, entre parenthèses. */
  private paidSubQuery(): string {
    const query = this.allocations
      .createQueryBuilder('a')
      .select('COALESCE(SUM(a.amount), 0)')
      .where('a.invoiceId = i.id')
      .getQuery();
    return `(${query})`;
  }

  private async outstandingAndOverdue(
    userId: number,
    today: string,
  ): Promise<{
    outstandingTotal: string;
    overdueTotal: string;
    overdueCount: number;
  }> {
    const paidSub = this.paidSubQuery();

    const row = await this.invoices
      .createQueryBuilder('i')
      .select(
        'COALESCE(SUM(i.totalTtc - ' + paidSub + '), 0)',
        'outstandingTotal',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN i.dueDate < :today AND (i.totalTtc - ${paidSub}) > 0 THEN i.totalTtc - ${paidSub} ELSE 0 END), 0)`,
        'overdueTotal',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN i.dueDate < :today AND (i.totalTtc - ${paidSub}) > 0 THEN 1 ELSE 0 END), 0)`,
        'overdueCount',
      )
      .where('i.userId = :userId', { userId })
      .andWhere('i.status = :status', { status: InvoiceStatus.ENVOYEE })
      .setParameters({ today })
      .getRawOne<{
        outstandingTotal: string;
        overdueTotal: string;
        overdueCount: string;
      }>();

    return {
      outstandingTotal: row?.outstandingTotal ?? '0.00',
      overdueTotal: row?.overdueTotal ?? '0.00',
      overdueCount: row ? Number(row.overdueCount) : 0,
    };
  }

  private async overdueInvoices(
    userId: number,
    today: string,
  ): Promise<OverdueInvoice[]> {
    const paidSub = this.paidSubQuery();

    const rows = await this.invoices
      .createQueryBuilder('i')
      .innerJoin('i.client', 'c')
      .select('i.id', 'id')
      .addSelect('i.number', 'number')
      .addSelect(
        "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(i.client_snapshot, '$.name')), c.name)",
        'clientName',
      )
      // Format imposé par le contrat : sinon le pilote renvoie un objet Date.
      .addSelect("DATE_FORMAT(i.dueDate, '%Y-%m-%d')", 'dueDate')
      .addSelect(`i.totalTtc - ${paidSub}`, 'balance')
      .where('i.userId = :userId', { userId })
      .andWhere('i.status = :status', { status: InvoiceStatus.ENVOYEE })
      .andWhere('i.dueDate < :today', { today })
      .andWhere(`i.totalTtc - ${paidSub} > 0`)
      .orderBy('i.dueDate', 'ASC')
      .addOrderBy('i.id', 'ASC')
      .limit(5)
      .getRawMany<{
        id: number;
        number: string;
        clientName: string;
        dueDate: string;
        balance: string;
      }>();

    return rows.map((r) => ({
      id: Number(r.id),
      number: r.number,
      clientName: r.clientName,
      dueDate: r.dueDate,
      balance: r.balance,
    }));
  }
}
