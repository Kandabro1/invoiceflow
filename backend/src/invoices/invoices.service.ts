import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { ClientsService } from '../clients/clients.service';
import { BusinessError } from '../common/errors/business.error';
import { Client } from '../database/entities/client.entity';
import { InvoiceLine } from '../database/entities/invoice-line.entity';
import { Invoice } from '../database/entities/invoice.entity';
import { User } from '../database/entities/user.entity';
import { InvoiceStatus } from '../database/types/enums';
import { TaxRatesService } from '../tax-rates/tax-rates.service';
import type {
  CreateInvoiceDto,
  LineInputDto,
  QueryInvoicesDto,
  UpdateInvoiceDto,
  UpdateLineDto,
} from './dto/invoice.dto';
import { InvoiceCalculationError } from './invoice-calculation.error';
import { InvoiceCalculatorService } from './invoice-calculator.service';
import type { RecalculationResult } from './invoice-calculator.service';
import { buildInvoiceEmail } from './invoice-email';
import { InvoiceNumberingService } from './invoice-numbering.service';
import { filtrerParPaiement, sommesAllouees } from './invoice-payment.query';
import { toInvoiceResponse } from './invoice.mapper';
import type { InvoiceResponse } from './invoice.mapper';
import { toDoualaDate } from './invoice-status.util';
import { InvoicePdfPort, MailPort } from './ports/document-ports';
import {
  clientSnapshotOf,
  findMissing,
  issuerSnapshotOf,
} from './send-readiness';

/** Plus grande valeur d'un DECIMAL(15,2). */
const MAX_AMOUNT = 9_999_999_999_999.99;

export interface InvoicePage {
  items: InvoiceResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface SendResult {
  invoice: InvoiceResponse;
  warning: null | 'EMAIL_FAILED';
}

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(
    @InjectRepository(Invoice)
    private readonly invoices: Repository<Invoice>,
    private readonly clients: ClientsService,
    private readonly taxRates: TaxRatesService,
    private readonly calculator: InvoiceCalculatorService,
    private readonly numbering: InvoiceNumberingService,
    private readonly pdf: InvoicePdfPort,
    private readonly mail: MailPort,
  ) {}

  async lister(userId: number, query: QueryInvoicesDto): Promise<InvoicePage> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.invoices
      .createQueryBuilder('i')
      .leftJoinAndSelect('i.client', 'c')
      .leftJoinAndSelect('i.lines', 'l')
      .where('i.userId = :userId', { userId });

    if (query.status) {
      qb.andWhere('i.status = :status', { status: query.status });
    }
    if (query.clientId) {
      qb.andWhere('i.clientId = :clientId', { clientId: query.clientId });
    }

    filtrerParPaiement(qb, query, toDoualaDate(new Date()));

    const [items, total] = await qb
      .orderBy('i.createdAt', 'DESC')
      .addOrderBy('i.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const paid = await sommesAllouees(
      this.invoices.manager,
      items.map((i) => i.id),
    );

    return {
      items: items.map((i) => this.reponse(i, paid)),
      total,
      page,
      limit,
    };
  }

  async detail(userId: number, id: number): Promise<InvoiceResponse> {
    const invoice = await this.invoices.findOne({
      where: { id, userId },
      relations: { client: true, lines: true },
    });
    if (!invoice) throw new NotFoundException('Facture introuvable.');
    const paid = await sommesAllouees(this.invoices.manager, [invoice.id]);
    return this.reponse(invoice, paid);
  }

  /** PDF d'une facture envoyée uniquement. */
  async genererPdf(
    userId: number,
    id: number,
  ): Promise<{ filename: string; content: Buffer }> {
    const invoice = await this.invoices.findOne({
      where: { id, userId },
      relations: { lines: true },
    });
    if (!invoice) throw new NotFoundException('Facture introuvable.');
    if (invoice.status !== InvoiceStatus.ENVOYEE) {
      throw new BusinessError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVOICE_NOT_READY',
        "Le PDF n'existe qu'après l'envoi de la facture.",
      );
    }
    invoice.lines.sort((a, b) => a.position - b.position);
    return {
      filename: `${invoice.number}.pdf`,
      content: await this.pdf.genererPdf(invoice),
    };
  }

  private reponse(
    invoice: Invoice,
    paid: ReadonlyMap<number, string>,
  ): InvoiceResponse {
    const total = paid.get(invoice.id);
    return toInvoiceResponse(
      invoice,
      this.calculator,
      total === undefined ? [] : [total],
    );
  }

  async creer(userId: number, dto: CreateInvoiceDto): Promise<InvoiceResponse> {
    await this.clients.findOne(userId, dto.clientId);

    const id = await this.invoices.manager.transaction(async (manager) => {
      const user = await manager.findOneByOrFail(User, { id: userId });
      const invoice = await manager.save(
        manager.create(Invoice, {
          userId,
          clientId: dto.clientId,
          status: InvoiceStatus.BROUILLON,
          currency: user.defaultCurrency,
          issueDate: dto.issueDate ?? toDoualaDate(new Date()),
          dueDate: dto.dueDate,
          notes: dto.notes ?? null,
        }),
      );
      await this.remplacerLignes(manager, invoice.id, dto.lines ?? []);
      await this.majTotaux(manager, invoice.id);
      return invoice.id;
    });

    return this.detail(userId, id);
  }

  async modifier(
    userId: number,
    id: number,
    dto: UpdateInvoiceDto,
  ): Promise<InvoiceResponse> {
    return this.dansBrouillon(userId, id, async (manager) => {
      if (dto.clientId !== undefined) {
        await this.clients.findOne(userId, dto.clientId);
      }
      const { lines, ...header } = dto;
      // Les champs absents (undefined) ne sont pas écrits.
      const changes = Object.fromEntries(
        Object.entries(header).filter(([, value]) => value !== undefined),
      ) as Partial<Invoice>;
      if (Object.keys(changes).length > 0) {
        await manager.update(Invoice, { id, userId }, changes);
      }
      if (lines !== undefined) {
        await this.remplacerLignes(manager, id, lines);
      }
    });
  }

  async supprimer(userId: number, id: number): Promise<void> {
    await this.invoices.manager.transaction(async (manager) => {
      await this.verrouillerBrouillon(manager, userId, id);
      await manager.delete(InvoiceLine, { invoiceId: id });
      await manager.delete(Invoice, { id, userId });
    });
  }

  /** P09 : sans lineId on ajoute, avec lineId on modifie. */
  async enregistrerLigne(
    userId: number,
    invoiceId: number,
    dto: LineInputDto | UpdateLineDto,
    lineId?: number,
  ): Promise<InvoiceResponse> {
    return this.dansBrouillon(userId, invoiceId, async (manager) => {
      const lines = await manager.findBy(InvoiceLine, { invoiceId });

      if (lineId === undefined) {
        const input = dto as LineInputDto;
        const rates = await this.tauxParId();
        const position = Math.max(0, ...lines.map((l) => l.position)) + 1;
        await manager.insert(InvoiceLine, {
          invoiceId,
          position,
          description: input.description,
          quantity: input.quantity,
          unitPriceHt: input.unitPriceHt,
          taxRateId: input.taxRateId,
          appliedRate: this.taux(rates, input.taxRateId, 'taxRateId'),
        });
        return;
      }

      const line = lines.find((l) => l.id === lineId);
      if (!line) throw new NotFoundException('Ligne introuvable.');
      // Le taux n'est recopié que si taxRateId change (RG5).
      if (dto.taxRateId !== undefined && dto.taxRateId !== line.taxRateId) {
        const rates = await this.tauxParId();
        line.appliedRate = this.taux(rates, dto.taxRateId, 'taxRateId');
        line.taxRateId = dto.taxRateId;
      }
      line.description = dto.description ?? line.description;
      line.quantity = dto.quantity ?? line.quantity;
      line.unitPriceHt = dto.unitPriceHt ?? line.unitPriceHt;
      await manager.save(line);
    });
  }

  async supprimerLigne(
    userId: number,
    invoiceId: number,
    lineId: number,
  ): Promise<InvoiceResponse> {
    return this.dansBrouillon(userId, invoiceId, async (manager) => {
      const result = await manager.delete(InvoiceLine, {
        id: lineId,
        invoiceId,
      });
      if (!result.affected) {
        throw new NotFoundException('Ligne introuvable.');
      }
    });
  }

  /** P07a puis P07b : transaction d'abord, PDF et email après le commit. */
  async envoyerFacture(userId: number, id: number): Promise<SendResult> {
    await this.invoices.manager.transaction((manager) =>
      this.validerEnvoi(manager, userId, id),
    );
    const warning = await this.expedier(userId, id);
    return { invoice: await this.detail(userId, id), warning };
  }

  private async validerEnvoi(
    manager: EntityManager,
    userId: number,
    id: number,
  ): Promise<void> {
    // Verrou d'abord : un 2e envoi simultané attend, puis reçoit INVOICE_LOCKED.
    await this.verrouillerBrouillon(manager, userId, id);
    const invoice = await manager.findOneByOrFail(Invoice, { id, userId });
    const issuer = await manager.findOneByOrFail(User, { id: userId });
    const client = await manager.findOneByOrFail(Client, {
      id: invoice.clientId,
      userId,
    });
    const lineCount = await manager.countBy(InvoiceLine, { invoiceId: id });

    const now = new Date();
    const today = toDoualaDate(now);
    const missing = findMissing({
      lineCount,
      dueDate: invoice.dueDate,
      today,
      issuer,
      client,
    });
    if (missing.length > 0) {
      throw new BusinessError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVOICE_NOT_READY',
        "La facture n'est pas prête à être envoyée.",
        missing,
      );
    }

    // Si la suite échoue, le compteur est annulé aussi : pas de trou (RG3).
    const number = await this.numbering.prochainNumero(manager, userId, now);
    await this.majTotaux(manager, id);
    await manager.update(
      Invoice,
      { id, userId },
      {
        number,
        status: InvoiceStatus.ENVOYEE,
        issueDate: today,
        sentAt: now,
        issuerSnapshot: issuerSnapshotOf(issuer),
        clientSnapshot: clientSnapshotOf(client),
      },
    );
  }

  /** La facture est déjà validée : un échec ici ne l'annule jamais. */
  private async expedier(
    userId: number,
    id: number,
  ): Promise<SendResult['warning']> {
    try {
      const invoice = await this.invoices.findOneOrFail({
        where: { id, userId },
        relations: { lines: true },
      });
      const to = invoice.clientSnapshot?.email;
      if (!to) throw new Error('Email du client absent.');
      const pdf = await this.pdf.genererPdf(invoice);
      await this.mail.envoyerEmail(buildInvoiceEmail(invoice, to, pdf));
      return null;
    } catch (error: unknown) {
      // Ni adresse ni contenu dans les logs.
      const reason = error instanceof Error ? error.name : 'inconnue';
      this.logger.warn(`Envoi de la facture ${id} échoué (${reason}).`);
      return 'EMAIL_FAILED';
    }
  }

  /** Transaction commune : verrou, modification, totaux, relecture. */
  private async dansBrouillon(
    userId: number,
    id: number,
    work: (manager: EntityManager) => Promise<void>,
  ): Promise<InvoiceResponse> {
    await this.invoices.manager.transaction(async (manager) => {
      await this.verrouillerBrouillon(manager, userId, id);
      await work(manager);
      await this.majTotaux(manager, id);
    });
    return this.detail(userId, id);
  }

  /** RG1 (404) puis RG7 (422), avec SELECT ... FOR UPDATE. */
  private async verrouillerBrouillon(
    manager: EntityManager,
    userId: number,
    id: number,
  ): Promise<void> {
    const invoice = await manager.findOne(Invoice, {
      where: { id, userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!invoice) throw new NotFoundException('Facture introuvable.');
    if (invoice.status !== InvoiceStatus.BROUILLON) {
      throw new BusinessError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVOICE_LOCKED',
        'Cette facture est envoyée : elle ne peut plus être modifiée.',
      );
    }
  }

  private async remplacerLignes(
    manager: EntityManager,
    invoiceId: number,
    inputs: readonly LineInputDto[],
  ): Promise<void> {
    await manager.delete(InvoiceLine, { invoiceId });
    if (inputs.length === 0) return;
    const rates = await this.tauxParId();
    await manager.insert(
      InvoiceLine,
      inputs.map((input, index) => ({
        invoiceId,
        position: index + 1,
        description: input.description,
        quantity: input.quantity,
        unitPriceHt: input.unitPriceHt,
        taxRateId: input.taxRateId,
        appliedRate: this.taux(
          rates,
          input.taxRateId,
          `lines.${index}.taxRateId`,
        ),
      })),
    );
  }

  private async majTotaux(
    manager: EntityManager,
    invoiceId: number,
  ): Promise<void> {
    const lines = await manager.find(InvoiceLine, {
      where: { invoiceId },
      order: { position: 'ASC' },
    });
    let result: RecalculationResult;
    try {
      result = this.calculator.recalculer(lines);
    } catch (error: unknown) {
      if (error instanceof InvoiceCalculationError) {
        const field = `lines.${error.lineIndex ?? 0}`;
        throw new BadRequestException([`${field} ${error.message}`]);
      }
      throw error;
    }
    if (Number(result.totals.totalTtc) > MAX_AMOUNT) {
      throw new BadRequestException(['lines Montant total trop grand.']);
    }
    await manager.update(Invoice, { id: invoiceId }, result.totals);
  }

  private async tauxParId(): Promise<Map<number, string>> {
    const rates = await this.taxRates.findAll();
    return new Map(rates.map((r) => [r.id, r.rate]));
  }

  private taux(
    rates: ReadonlyMap<number, string>,
    id: number,
    field: string,
  ): string {
    const rate = rates.get(id);
    if (rate === undefined) {
      throw new BadRequestException([`${field} Taux de TVA inconnu.`]);
    }
    return rate;
  }
}
