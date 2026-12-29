import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { AppDataSource } from '../database/data-source';
import { Client } from '../database/entities/client.entity';
import { InvoiceCounter } from '../database/entities/invoice-counter.entity';
import { Invoice } from '../database/entities/invoice.entity';
import { Proforma } from '../database/entities/proforma.entity';
import { TaxRate } from '../database/entities/tax-rate.entity';
import { User } from '../database/entities/user.entity';
import {
  ClientType,
  InvoiceStatus,
  ProformaStatus,
} from '../database/types/enums';
import { ProformasModule } from '../proformas/proformas.module';
import { ProformasService } from '../proformas/proformas.service';
import { InvoicesModule } from './invoices.module';
import { InvoicesService } from './invoices.service';
import { InvoicePdfPort, MailPort } from './ports/document-ports';

describe('Factures et proformas (intégration MySQL)', () => {
  let app: TestingModule;
  let db: DataSource;
  let invoices: InvoicesService;
  let proformas: ProformasService;
  let taxRateId: number;
  const userIds: number[] = [];
  const statusSeenByPdf: InvoiceStatus[] = [];

  // Lit la base avec une AUTRE connexion : ENVOYEE n'est visible qu'après le commit.
  const pdf = {
    genererPdf: jest.fn(async (invoice: Invoice): Promise<Buffer> => {
      const saved = await db
        .getRepository(Invoice)
        .findOneByOrFail({ id: invoice.id });
      statusSeenByPdf.push(saved.status);
      return Buffer.from('%PDF-test');
    }),
  };
  const mail = { envoyerEmail: jest.fn<Promise<void>, [unknown]>() };

  async function createAccount(): Promise<{
    userId: number;
    clientId: number;
  }> {
    const user = await db.getRepository(User).save({
      email: `int-${randomUUID()}@invoiceflow.test`,
      passwordHash: 'not-a-real-hash',
      companyName: 'Démo SARL',
      niu: 'M000000000000A',
      rccm: 'RC/DEMO/2026/B/001',
      vatRegime: 'Régime normal',
      address: 'Quartier Démo',
      city: 'Maroua',
      country: 'Cameroun',
    });
    userIds.push(user.id);
    const client = await db.getRepository(Client).save({
      userId: user.id,
      type: ClientType.PARTICULIER,
      name: 'Client Démo',
      email: 'client@example.test',
    });
    return { userId: user.id, clientId: client.id };
  }

  const line = (): {
    description: string;
    quantity: string;
    unitPriceHt: string;
    taxRateId: number;
  } => ({
    description: 'Prestation',
    quantity: '2.000',
    unitPriceHt: '50000.00',
    taxRateId,
  });

  async function createDraft(
    userId: number,
    clientId: number,
  ): Promise<number> {
    const invoice = await invoices.creer(userId, {
      clientId,
      dueDate: '2099-12-31',
      lines: [line()],
    });
    return invoice.id;
  }

  beforeAll(async () => {
    app = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot(AppDataSource.options),
        InvoicesModule,
        ProformasModule,
      ],
    })
      .overrideProvider(InvoicePdfPort)
      .useValue(pdf)
      .overrideProvider(MailPort)
      .useValue(mail)
      .compile();
    db = app.get(DataSource);
    invoices = app.get(InvoicesService);
    proformas = app.get(ProformasService);
    const rates = db.getRepository(TaxRate);
    const rate =
      (await rates.findOneBy({ code: 'NORMAL' })) ??
      (await rates.save({ code: 'NORMAL', rate: '19.25' }));
    taxRateId = rate.id;
  }, 30_000);

  beforeEach(() => {
    mail.envoyerEmail.mockReset().mockResolvedValue(undefined);
    pdf.genererPdf.mockClear();
    statusSeenByPdf.length = 0;
  });

  afterAll(async () => {
    if (userIds.length > 0) {
      const where = { userId: In(userIds) };
      await db.getRepository(Invoice).delete(where);
      await db.getRepository(Proforma).delete(where);
      await db.getRepository(Client).delete(where);
      await db.getRepository(InvoiceCounter).delete(where);
      await db.getRepository(User).delete(userIds);
    }
    await app.close();
  });

  it('envoie : numéro, snapshots, date, puis PDF et email après le commit', async () => {
    const { userId, clientId } = await createAccount();
    const id = await createDraft(userId, clientId);

    const { invoice, warning } = await invoices.envoyerFacture(userId, id);

    expect(warning).toBeNull();
    expect(invoice.number).toMatch(/^FAC-\d{4}-\d{2}-001$/);
    expect(invoice.totalTtc).toBe('119250.00');
    expect(invoice.issuer?.name).toBe('Démo SARL');
    expect(invoice.client.name).toBe('Client Démo');
    expect(invoice.issueDate).toBe(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Douala' }).format(),
    );
    expect(invoice.payment?.balance).toBe('119250.00');
    expect(statusSeenByPdf).toEqual([InvoiceStatus.ENVOYEE]);
    expect(pdf.genererPdf.mock.invocationCallOrder[0]).toBeLessThan(
      mail.envoyerEmail.mock.invocationCallOrder[0],
    );
  });

  it('garde la facture envoyée si l’email échoue', async () => {
    const { userId, clientId } = await createAccount();
    const id = await createDraft(userId, clientId);
    mail.envoyerEmail.mockRejectedValue(new Error('panne'));

    const { invoice, warning } = await invoices.envoyerFacture(userId, id);

    expect(warning).toBe('EMAIL_FAILED');
    expect(invoice.status).toBe(InvoiceStatus.ENVOYEE);
  });

  it('verrouille une facture envoyée (RG7)', async () => {
    const { userId, clientId } = await createAccount();
    const id = await createDraft(userId, clientId);
    const { invoice } = await invoices.envoyerFacture(userId, id);
    const lineId = invoice.lines[0].id;

    const attempts = [
      (): Promise<unknown> => invoices.modifier(userId, id, { notes: 'x' }),
      (): Promise<unknown> => invoices.enregistrerLigne(userId, id, line()),
      (): Promise<unknown> =>
        invoices.enregistrerLigne(userId, id, { quantity: '3' }, lineId),
      (): Promise<unknown> => invoices.supprimerLigne(userId, id, lineId),
      (): Promise<unknown> => invoices.supprimer(userId, id),
      (): Promise<unknown> => invoices.envoyerFacture(userId, id),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toMatchObject({
        response: { code: 'INVOICE_LOCKED' },
      });
    }
  });

  it('un double envoi simultané ne consomme qu’un numéro', async () => {
    const { userId, clientId } = await createAccount();
    const id = await createDraft(userId, clientId);

    const results = await Promise.allSettled([
      invoices.envoyerFacture(userId, id),
      invoices.envoyerFacture(userId, id),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const next = await invoices.envoyerFacture(
      userId,
      await createDraft(userId, clientId),
    );
    expect(next.invoice.number).toMatch(/-002$/);
  });

  it('filtre par statut de paiement et par retard', async () => {
    const { userId, clientId } = await createAccount();
    const id = await createDraft(userId, clientId);
    await invoices.envoyerFacture(userId, id);

    const count = async (query: object): Promise<number> =>
      (await invoices.lister(userId, query)).total;

    expect(await count({ paymentStatus: 'NON_PAYEE' })).toBe(1);
    expect(await count({ paymentStatus: 'PAYEE' })).toBe(0);
    expect(await count({ overdue: true })).toBe(0);
    await db.getRepository(Invoice).update({ id }, { dueDate: '2000-01-01' });
    expect(await count({ overdue: true })).toBe(1);
  });

  it('convertit : refus, succès, puis déjà convertie', async () => {
    const { userId, clientId } = await createAccount();
    const { id } = await proformas.creer(userId, {
      clientId,
      lines: [line()],
    });

    await expect(proformas.convertir(userId, id)).rejects.toMatchObject({
      response: { code: 'PROFORMA_NOT_ACCEPTED' },
    });

    await proformas.envoyer(userId, id);
    await proformas.repondre(userId, id, ProformaStatus.ACCEPTEE);
    const invoice = await proformas.convertir(userId, id);

    expect(invoice.status).toBe(InvoiceStatus.BROUILLON);
    expect(invoice.number).toBeNull();
    expect(invoice.proformaId).toBe(id);
    expect(invoice.totalTtc).toBe('119250.00');
    expect((await proformas.detail(userId, id)).status).toBe('ACCEPTEE');
    await expect(proformas.convertir(userId, id)).rejects.toMatchObject({
      response: { code: 'PROFORMA_ALREADY_CONVERTED' },
    });
  });

  it('supprime une proforma brouillon, pas une proforma envoyée', async () => {
    const { userId, clientId } = await createAccount();
    const draft = await proformas.creer(userId, { clientId, lines: [line()] });
    await proformas.supprimer(userId, draft.id);
    await expect(proformas.detail(userId, draft.id)).rejects.toMatchObject({
      status: 404,
    });

    const sent = await proformas.creer(userId, { clientId, lines: [line()] });
    await proformas.envoyer(userId, sent.id);
    await expect(proformas.supprimer(userId, sent.id)).rejects.toMatchObject({
      status: 409,
    });
  });

  it('isole A et B : 404 sur factures et proformas', async () => {
    const a = await createAccount();
    const b = await createAccount();
    const invoiceId = await createDraft(a.userId, a.clientId);
    const proforma = await proformas.creer(a.userId, {
      clientId: a.clientId,
      lines: [line()],
    });

    const attempts = [
      (): Promise<unknown> => invoices.detail(b.userId, invoiceId),
      (): Promise<unknown> => invoices.modifier(b.userId, invoiceId, {}),
      (): Promise<unknown> =>
        invoices.enregistrerLigne(b.userId, invoiceId, line()),
      (): Promise<unknown> => invoices.supprimer(b.userId, invoiceId),
      (): Promise<unknown> => invoices.envoyerFacture(b.userId, invoiceId),
      (): Promise<unknown> => invoices.genererPdf(b.userId, invoiceId),
      (): Promise<unknown> => createDraft(b.userId, a.clientId),
      (): Promise<unknown> => proformas.detail(b.userId, proforma.id),
      (): Promise<unknown> => proformas.modifier(b.userId, proforma.id, {}),
      (): Promise<unknown> => proformas.supprimer(b.userId, proforma.id),
      (): Promise<unknown> => proformas.envoyer(b.userId, proforma.id),
      (): Promise<unknown> => proformas.convertir(b.userId, proforma.id),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toMatchObject({ status: 404 });
    }
    expect((await invoices.lister(b.userId, {})).total).toBe(0);
    expect((await proformas.lister(b.userId, {})).total).toBe(0);
  });
});
