import {
  BadRequestException,
  ConflictException,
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
import { InvoiceLine } from '../database/entities/invoice-line.entity';
import { Invoice } from '../database/entities/invoice.entity';
import { ProformaLine } from '../database/entities/proforma-line.entity';
import { Proforma } from '../database/entities/proforma.entity';
import { User } from '../database/entities/user.entity';
import { InvoiceStatus, ProformaStatus } from '../database/types/enums';
import type { LineInputDto } from '../invoices/dto/invoice.dto';
import { InvoiceCalculationError } from '../invoices/invoice-calculation.error';
import { InvoiceCalculatorService } from '../invoices/invoice-calculator.service';
import type { RecalculationResult } from '../invoices/invoice-calculator.service';
import { toDoualaDate } from '../invoices/invoice-status.util';
import type { InvoiceResponse } from '../invoices/invoice.mapper';
import { InvoicesService } from '../invoices/invoices.service';
import { MailPort } from '../invoices/ports/document-ports';
import { TaxRatesService } from '../tax-rates/tax-rates.service';
import type {
  CreateProformaDto,
  QueryProformasDto,
  UpdateProformaDto,
} from './dto/proforma.dto';
import { toProformaResponse } from './proforma.mapper';
import type { ProformaResponse } from './proforma.mapper';
import {
  buildProformaEmail,
  isDuplicateKey,
  nouvelleReference,
} from './proforma.util';

const MAX_AMOUNT = 9_999_999_999_999.99;
const DUE_DELAY_MS = 30 * 24 * 60 * 60 * 1000;
const RELATIONS = {
  client: true,
  invoice: true,
  lines: { taxRate: true },
} as const;

export interface ProformaPage {
  items: ProformaResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface ProformaSendResult {
  proforma: ProformaResponse;
  warning: null | 'EMAIL_FAILED';
}

@Injectable()
export class ProformasService {
  private readonly logger = new Logger(ProformasService.name);

  constructor(
    @InjectRepository(Proforma)
    private readonly proformas: Repository<Proforma>,
    private readonly clients: ClientsService,
    private readonly taxRates: TaxRatesService,
    private readonly calculator: InvoiceCalculatorService,
    private readonly invoices: InvoicesService,
    private readonly mail: MailPort,
  ) {}

  async lister(
    userId: number,
    query: QueryProformasDto,
  ): Promise<ProformaPage> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [items, total] = await this.proformas.findAndCount({
      where: {
        userId,
        ...(query.status && { status: query.status }),
        ...(query.clientId && { clientId: query.clientId }),
      },
      relations: RELATIONS,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      items: items.map((p) => toProformaResponse(p, this.calculator)),
      total,
      page,
      limit,
    };
  }

  async detail(userId: number, id: number): Promise<ProformaResponse> {
    const proforma = await this.proformas.findOne({
      where: { id, userId },
      relations: RELATIONS,
    });
    if (!proforma) throw new NotFoundException('Proforma introuvable.');
    return toProformaResponse(proforma, this.calculator);
  }

  async creer(
    userId: number,
    dto: CreateProformaDto,
  ): Promise<ProformaResponse> {
    await this.clients.findOne(userId, dto.clientId);
    const today = toDoualaDate(new Date());

    // Référence aléatoire : nouvel essai si elle existe déjà.
    for (let attempt = 1; ; attempt += 1) {
      try {
        const id = await this.proformas.manager.transaction(async (manager) => {
          const user = await manager.findOneByOrFail(User, { id: userId });
          const proforma = await manager.save(
            manager.create(Proforma, {
              userId,
              clientId: dto.clientId,
              reference: nouvelleReference(today),
              status: ProformaStatus.BROUILLON,
              currency: user.defaultCurrency,
              issueDate: dto.issueDate ?? today,
              validUntil: dto.validUntil ?? null,
              notes: dto.notes ?? null,
            }),
          );
          await this.remplacerLignes(manager, proforma.id, dto.lines ?? []);
          return proforma.id;
        });
        return await this.detail(userId, id);
      } catch (error: unknown) {
        if (!isDuplicateKey(error) || attempt >= 5) throw error;
      }
    }
  }

  async modifier(
    userId: number,
    id: number,
    dto: UpdateProformaDto,
  ): Promise<ProformaResponse> {
    await this.proformas.manager.transaction(async (manager) => {
      await this.verrouiller(manager, userId, id, ProformaStatus.BROUILLON);
      if (dto.clientId !== undefined) {
        await this.clients.findOne(userId, dto.clientId);
      }
      const { lines, ...header } = dto;
      const changes = Object.fromEntries(
        Object.entries(header).filter(([, value]) => value !== undefined),
      ) as Partial<Proforma>;
      if (Object.keys(changes).length > 0) {
        await manager.update(Proforma, { id, userId }, changes);
      }
      if (lines !== undefined) {
        await this.remplacerLignes(manager, id, lines);
      }
    });
    return this.detail(userId, id);
  }

  /** Suppression d'un brouillon (les lignes suivent par CASCADE). */
  async supprimer(userId: number, id: number): Promise<void> {
    await this.proformas.manager.transaction(async (manager) => {
      await this.verrouiller(manager, userId, id, ProformaStatus.BROUILLON);
      await manager.delete(Proforma, { id, userId });
    });
  }

  async envoyer(userId: number, id: number): Promise<ProformaSendResult> {
    await this.proformas.manager.transaction(async (manager) => {
      const proforma = await this.verrouiller(
        manager,
        userId,
        id,
        ProformaStatus.BROUILLON,
      );
      const client = await this.clients.findOne(userId, proforma.clientId);
      const lineCount = await manager.countBy(ProformaLine, { proformaId: id });
      const details = [
        ...(lineCount === 0
          ? [{ field: 'lines', message: 'Ajoutez au moins une ligne.' }]
          : []),
        ...(!client.email?.trim()
          ? [
              {
                field: 'client.email',
                message: "Renseignez l'email du client.",
              },
            ]
          : []),
      ];
      if (details.length > 0) {
        throw new BusinessError(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'INVOICE_NOT_READY',
          "La proforma n'est pas prête à être envoyée.",
          details,
        );
      }
      await manager.update(
        Proforma,
        { id, userId },
        { status: ProformaStatus.ENVOYEE },
      );
    });

    const warning = await this.expedier(userId, id);
    return { proforma: await this.detail(userId, id), warning };
  }

  async repondre(
    userId: number,
    id: number,
    status: ProformaStatus.ACCEPTEE | ProformaStatus.REFUSEE,
  ): Promise<ProformaResponse> {
    await this.proformas.manager.transaction(async (manager) => {
      await this.verrouiller(manager, userId, id, ProformaStatus.ENVOYEE);
      await manager.update(Proforma, { id, userId }, { status });
    });
    return this.detail(userId, id);
  }

  /** P10 : facture brouillon, sans numéro ; la proforma reste ACCEPTEE. */
  async convertir(userId: number, id: number): Promise<InvoiceResponse> {
    const invoiceId = await this.proformas.manager.transaction(
      async (manager) => {
        // Le verrou empêche deux conversions simultanées.
        const proforma = await manager.findOne(Proforma, {
          where: { id, userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!proforma) throw new NotFoundException('Proforma introuvable.');
        if (proforma.status !== ProformaStatus.ACCEPTEE) {
          throw new BusinessError(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'PROFORMA_NOT_ACCEPTED',
            'Seule une proforma acceptée peut être convertie.',
          );
        }
        if (await manager.existsBy(Invoice, { proformaId: id, userId })) {
          throw new BusinessError(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'PROFORMA_ALREADY_CONVERTED',
            'Cette proforma a déjà été convertie.',
          );
        }

        const lines = await manager.find(ProformaLine, {
          where: { proformaId: id },
          relations: { taxRate: true },
          order: { position: 'ASC' },
        });
        const copies = lines.map((line) => ({
          position: line.position,
          description: line.description,
          quantity: line.quantity,
          unitPriceHt: line.unitPriceHt,
          taxRateId: line.taxRateId,
          appliedRate: line.taxRate.rate,
        }));
        const now = Date.now();
        const invoice = await manager.save(
          manager.create(Invoice, {
            userId,
            clientId: proforma.clientId,
            proformaId: id,
            status: InvoiceStatus.BROUILLON,
            currency: proforma.currency,
            issueDate: toDoualaDate(new Date(now)),
            dueDate: toDoualaDate(new Date(now + DUE_DELAY_MS)),
            ...this.calculer(copies).totals,
          }),
        );
        if (copies.length > 0) {
          await manager.insert(
            InvoiceLine,
            copies.map((line) => ({ ...line, invoiceId: invoice.id })),
          );
        }
        return invoice.id;
      },
    );
    return this.invoices.detail(userId, invoiceId);
  }

  /** RG1 (404) puis contrôle du statut attendu (409). */
  private async verrouiller(
    manager: EntityManager,
    userId: number,
    id: number,
    expected: ProformaStatus,
  ): Promise<Proforma> {
    const proforma = await manager.findOne(Proforma, {
      where: { id, userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!proforma) throw new NotFoundException('Proforma introuvable.');
    if (proforma.status !== expected) {
      throw new ConflictException(
        `Action impossible : la proforma doit être au statut ${expected}.`,
      );
    }
    return proforma;
  }

  private async remplacerLignes(
    manager: EntityManager,
    proformaId: number,
    inputs: readonly LineInputDto[],
  ): Promise<void> {
    const rates = new Map(
      (await this.taxRates.findAll()).map((r) => [r.id, r.rate]),
    );
    const lines = inputs.map((input, index) => {
      const appliedRate = rates.get(input.taxRateId);
      if (appliedRate === undefined) {
        throw new BadRequestException([
          `lines.${index}.taxRateId Taux de TVA inconnu.`,
        ]);
      }
      return { ...input, appliedRate };
    });
    const { totals } = this.calculer(lines);

    await manager.delete(ProformaLine, { proformaId });
    if (inputs.length > 0) {
      await manager.insert(
        ProformaLine,
        inputs.map((input, index) => ({
          proformaId,
          position: index + 1,
          description: input.description,
          quantity: input.quantity,
          unitPriceHt: input.unitPriceHt,
          taxRateId: input.taxRateId,
        })),
      );
    }
    await manager.update(Proforma, { id: proformaId }, totals);
  }

  private calculer(
    lines: Parameters<InvoiceCalculatorService['recalculer']>[0],
  ): RecalculationResult {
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
    return result;
  }

  private async expedier(
    userId: number,
    id: number,
  ): Promise<ProformaSendResult['warning']> {
    try {
      const proforma = await this.proformas.findOneOrFail({
        where: { id, userId },
        relations: { client: true, user: true },
      });
      const to = proforma.client.email;
      if (!to) throw new Error('Email du client absent.');
      await this.mail.envoyerEmail(
        buildProformaEmail(proforma, to, proforma.user.companyName),
      );
      return null;
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.name : 'inconnue';
      this.logger.warn(`Envoi de la proforma ${id} échoué (${reason}).`);
      return 'EMAIL_FAILED';
    }
  }
}
