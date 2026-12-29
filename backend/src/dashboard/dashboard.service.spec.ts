import type { ObjectLiteral, Repository } from 'typeorm';
import { DashboardService } from './dashboard.service';
import type { Invoice } from '../database/entities/invoice.entity';
import type { Payment } from '../database/entities/payment.entity';
import type { PaymentAllocation } from '../database/entities/payment-allocation.entity';

interface FakeQb {
  select: (expr: string, alias?: string) => FakeQb;
  addSelect: (expr: string, alias?: string) => FakeQb;
  where: (expr: string, params?: Record<string, unknown>) => FakeQb;
  andWhere: (expr: string, params?: Record<string, unknown>) => FakeQb;
  setParameters: (params: Record<string, unknown>) => FakeQb;
  getQuery: () => string;
  getRawOne: () => Promise<Record<string, unknown>>;
  getRawMany: () => Promise<Record<string, unknown>[]>;
  innerJoin: (relation: string, alias: string) => FakeQb;
  orderBy: (expr: string, dir: 'ASC' | 'DESC') => FakeQb;
  addOrderBy: (expr: string, dir: 'ASC' | 'DESC') => FakeQb;
  limit: (n: number) => FakeQb;
}

interface FakeRepo {
  createQueryBuilder: () => FakeQb;
}

function makeQb(
  rawOne: Record<string, unknown> | null,
  rawMany: Record<string, unknown>[],
): FakeQb {
  const qb: FakeQb = {
    select: () => qb,
    addSelect: () => qb,
    where: () => qb,
    andWhere: () => qb,
    setParameters: () => qb,
    getQuery: () =>
      'SELECT COALESCE(SUM(a.amount), 0) FROM allocation_paiement a WHERE a.invoiceId = i.id',
    getRawOne: () => Promise.resolve(rawOne ?? {}),
    getRawMany: () => Promise.resolve(rawMany),
    innerJoin: () => qb,
    orderBy: () => qb,
    addOrderBy: () => qb,
    limit: () => qb,
  };
  return qb;
}

function repoFromQbs(qbs: FakeQb[]): FakeRepo {
  let i = 0;
  return {
    createQueryBuilder: (): FakeQb => {
      const qb = qbs[i];
      if (qb === undefined) throw new Error('QB manquant pour ce test');
      i++;
      return qb;
    },
  };
}

function asRepository<T extends ObjectLiteral>(fake: FakeRepo): Repository<T> {
  return fake as unknown as Repository<T>;
}

describe('DashboardService', () => {
  it('calcule les 6 champs sur un jeu de données manuel (user 1)', async () => {
    const revenueQb = makeQb({ total: '141928.72' }, []);
    const collectedQb = makeQb({ total: '20000.00' }, []);
    const outstandingQb = makeQb(
      {
        outstandingTotal: '229250.00',
        overdueTotal: '149250.00',
        overdueCount: '2',
      },
      [],
    );
    const overdueQb = makeQb(null, [
      {
        id: 2,
        number: 'FAC-2026-12-002',
        clientName: 'Client B',
        dueDate: '2026-12-15',
        balance: '30000.00',
      },
      {
        id: 1,
        number: 'FAC-2026-12-001',
        clientName: 'Client A',
        dueDate: '2026-12-20',
        balance: '119250.00',
      },
    ]);

    const invoices = repoFromQbs([revenueQb, outstandingQb, overdueQb]);
    const payments = repoFromQbs([collectedQb]);
    const allocations = repoFromQbs([makeQb(null, []), makeQb(null, [])]);

    const service = new DashboardService(
      asRepository<Invoice>(invoices),
      asRepository<Payment>(payments),
      asRepository<PaymentAllocation>(allocations),
    );

    const result = await service.getDashboard(1);

    expect(result.revenueHtMonth).toBe('141928.72');
    expect(result.collectedMonth).toBe('20000.00');
    expect(result.outstandingTotal).toBe('229250.00');
    expect(result.overdueTotal).toBe('149250.00');
    expect(result.overdueCount).toBe(2);
    expect(result.overdueInvoices).toEqual([
      {
        id: 2,
        number: 'FAC-2026-12-002',
        clientName: 'Client B',
        dueDate: '2026-12-15',
        balance: '30000.00',
      },
      {
        id: 1,
        number: 'FAC-2026-12-001',
        clientName: 'Client A',
        dueDate: '2026-12-20',
        balance: '119250.00',
      },
    ]);
  });

  it('répond avec des zéros et [] quand l’utilisateur n’a aucune donnée', async () => {
    const revenueQb = makeQb({ total: '0.00' }, []);
    const collectedQb = makeQb({ total: '0.00' }, []);
    const outstandingQb = makeQb(
      { outstandingTotal: '0.00', overdueTotal: '0.00', overdueCount: '0' },
      [],
    );
    const overdueQb = makeQb(null, []);

    const invoices = repoFromQbs([revenueQb, outstandingQb, overdueQb]);
    const payments = repoFromQbs([collectedQb]);
    const allocations = repoFromQbs([makeQb(null, []), makeQb(null, [])]);

    const service = new DashboardService(
      asRepository<Invoice>(invoices),
      asRepository<Payment>(payments),
      asRepository<PaymentAllocation>(allocations),
    );

    const result = await service.getDashboard(2);

    expect(result).toEqual({
      revenueHtMonth: '0.00',
      collectedMonth: '0.00',
      outstandingTotal: '0.00',
      overdueTotal: '0.00',
      overdueCount: 0,
      overdueInvoices: [],
    });
  });
});
