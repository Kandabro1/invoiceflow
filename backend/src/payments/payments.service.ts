import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { ClientsService } from '../clients/clients.service';
import { BusinessError } from '../common/errors/business.error';
import { Invoice } from '../database/entities/invoice.entity';
import { PaymentAllocation } from '../database/entities/payment-allocation.entity';
import { Payment } from '../database/entities/payment.entity';
import { InvoiceCalculatorService } from '../invoices/invoice-calculator.service';
import { sommesAllouees } from '../invoices/invoice-payment.query';
import { toInvoiceResponse } from '../invoices/invoice.mapper';
import type { InvoiceResponse } from '../invoices/invoice.mapper';
import type { CreatePaymentDto, QueryPaymentsDto } from './dto/payment.dto';
import { verifierAllocations } from './payment-allocation.rules';
import { toPaymentResponse } from './payment.mapper';
import type { PaymentResponse } from './payment.mapper';

const RELATIONS = { allocations: { invoice: true } } as const;

export interface PaymentResult {
  payment: PaymentResponse;
  invoices: InvoiceResponse[];
}

export interface PaymentPage {
  items: PaymentResponse[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    private readonly clients: ClientsService,
    private readonly calculator: InvoiceCalculatorService,
  ) {}

  /** P08 : tout réussit, ou rien n'est écrit. */
  async enregistrerPaiement(
    userId: number,
    dto: CreatePaymentDto,
  ): Promise<PaymentResult> {
    await this.clients.findOne(userId, dto.clientId);
    const ids = [...new Set(dto.allocations.map((a) => a.invoiceId))].sort(
      (a, b) => a - b,
    );

    // READ COMMITTED : après l'attente du verrou, on lit les paiements validés.
    const paymentId = await this.payments.manager.transaction(
      'READ COMMITTED',
      async (manager) => {
        const invoices = await this.verrouillerFactures(manager, userId, ids);
        const details = verifierAllocations({
          clientId: dto.clientId,
          amount: dto.amount,
          allocations: dto.allocations,
          invoices,
          paid: await sommesAllouees(manager, ids),
        });
        if (details.length > 0) {
          // L'exception annule la transaction (rollback).
          throw new BusinessError(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'PAYMENT_ALLOCATION_INVALID',
            'La répartition du paiement est invalide.',
            details,
          );
        }

        const payment = await manager.save(
          manager.create(Payment, {
            userId,
            clientId: dto.clientId,
            paymentDate: dto.paymentDate,
            amount: dto.amount,
            method: dto.method,
          }),
        );
        await manager.insert(
          PaymentAllocation,
          dto.allocations.map((a) => ({
            paymentId: payment.id,
            invoiceId: a.invoiceId,
            amount: a.amount,
          })),
        );
        return payment.id;
      },
    );

    return {
      payment: await this.detail(userId, paymentId),
      invoices: await this.facturesAJour(userId, ids),
    };
  }

  async lister(userId: number, query: QueryPaymentsDto): Promise<PaymentPage> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [items, total] = await this.payments.findAndCount({
      where: {
        userId,
        ...(query.clientId && { clientId: query.clientId }),
      },
      relations: RELATIONS,
      order: { paymentDate: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { items: items.map(toPaymentResponse), total, page, limit };
  }

  async detail(userId: number, id: number): Promise<PaymentResponse> {
    const payment = await this.payments.findOne({
      where: { id, userId },
      relations: RELATIONS,
    });
    if (!payment) throw new NotFoundException('Paiement introuvable.');
    return toPaymentResponse(payment);
  }

  /** SELECT ... FOR UPDATE, toujours dans l'ordre des id (pas d'interblocage). */
  private async verrouillerFactures(
    manager: EntityManager,
    userId: number,
    ids: readonly number[],
  ): Promise<Map<number, Invoice>> {
    const invoices = await manager.find(Invoice, {
      where: { id: In([...ids]), userId },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    // Absente ou à un autre utilisateur : même réponse 404 (RG1).
    if (invoices.length !== ids.length) {
      throw new NotFoundException('Facture introuvable.');
    }
    return new Map(invoices.map((invoice) => [invoice.id, invoice]));
  }

  /** Deux requêtes pour toutes les factures (pas de N+1). */
  private async facturesAJour(
    userId: number,
    ids: readonly number[],
  ): Promise<InvoiceResponse[]> {
    const manager = this.payments.manager;
    const invoices = await manager.find(Invoice, {
      where: { id: In([...ids]), userId },
      relations: { client: true, lines: true },
      order: { id: 'ASC' },
    });
    const paid = await sommesAllouees(manager, ids);
    return invoices.map((invoice) => {
      const total = paid.get(invoice.id);
      return toInvoiceResponse(
        invoice,
        this.calculator,
        total === undefined ? [] : [total],
      );
    });
  }
}
