import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { Invoice } from '../src/database/entities/invoice.entity';
import { TaxRate } from '../src/database/entities/tax-rate.entity';
import { InvoiceNumberingService } from '../src/invoices/invoice-numbering.service';
import { MailPort } from '../src/invoices/ports/document-ports';

jest.setTimeout(60_000);

interface PaymentInfo {
  paidAmount: string;
  balance: string;
  status: string;
  isOverdue: boolean;
}
interface InvoiceBody {
  id: number;
  number: string | null;
  totalTtc: string;
  payment: PaymentInfo | null;
}
interface SendBody {
  invoice: InvoiceBody;
  warning: string | null;
}
interface PayBody {
  payment: { id: number };
  invoices: InvoiceBody[];
}
interface DashboardBody {
  outstandingTotal: string;
  overdueTotal: string;
  overdueCount: number;
  overdueInvoices: { dueDate: string; balance: string }[];
}
interface Account {
  token: string;
  clientId: number;
}

describe('Facturation de bout en bout', () => {
  let app: INestApplication;
  let db: DataSource;
  let server: Server;
  let taxRateId: number;
  let a: Account;
  let b: Account;
  const mail = { envoyerEmail: jest.fn<Promise<void>, [unknown]>() };

  const get = (token: string, url: string): request.Test =>
    request(server).get(`/api${url}`).set('Authorization', `Bearer ${token}`);
  const post = (token: string, url: string, body: object = {}): request.Test =>
    request(server)
      .post(`/api${url}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const line = (): object => ({
    description: 'Prestation',
    quantity: '2.000',
    unitPriceHt: '50000.00',
    taxRateId,
  });

  async function createAccount(): Promise<Account> {
    const registered = await request(server)
      .post('/api/auth/register')
      .send({
        email: `e2e-${randomUUID()}@invoiceflow.test`,
        password: 'password123',
        companyName: 'Démo SARL',
      })
      .expect(201);
    const token = (registered.body as { accessToken: string }).accessToken;
    await request(server)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        niu: 'M000000000000A',
        rccm: 'RC/DEMO/2026/B/001',
        vatRegime: 'Régime normal',
        address: 'Quartier Démo',
        city: 'Maroua',
        country: 'Cameroun',
      })
      .expect(200);
    const client = await post(token, '/clients', {
      type: 'ENTREPRISE',
      name: 'Client Démo',
      email: 'client@example.test',
      niu: 'M000000000001B',
    }).expect(201);
    return { token, clientId: (client.body as { id: number }).id };
  }

  async function createDraft(account: Account): Promise<number> {
    const res = await post(account.token, '/invoices', {
      clientId: account.clientId,
      dueDate: '2099-12-31',
      lines: [line()],
    }).expect(201);
    return (res.body as InvoiceBody).id;
  }

  async function send(account: Account, id: number): Promise<SendBody> {
    const res = await post(account.token, `/invoices/${id}/send`).expect(200);
    return res.body as SendBody;
  }

  const pay = (
    account: Account,
    invoiceId: number,
    amount: string,
    clientId: number = account.clientId,
  ): request.Test =>
    post(account.token, '/payments', {
      clientId,
      paymentDate: '2026-12-29',
      amount,
      method: 'MOBILE_MONEY',
      allocations: [{ invoiceId, amount }],
    });

  async function summary(account: Account, id: number): Promise<PaymentInfo> {
    const res = await get(account.token, `/invoices/${id}`).expect(200);
    const { payment } = res.body as InvoiceBody;
    if (payment === null) throw new Error('Facture non envoyée.');
    return payment;
  }

  async function dashboard(account: Account): Promise<DashboardBody> {
    const res = await get(account.token, '/dashboard').expect(200);
    return res.body as DashboardBody;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailPort)
      .useValue(mail)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    server = app.getHttpServer() as Server;
    db = app.get(DataSource);

    const rows = await db.query<{ db: string }[]>('SELECT DATABASE() AS db');
    if (!rows[0]?.db.endsWith('_test')) {
      throw new Error(
        'Ces tests exigent une base dont le nom finit par _test.',
      );
    }

    const rates = db.getRepository(TaxRate);
    const rate =
      (await rates.findOneBy({ code: 'NORMAL' })) ??
      (await rates.save({ code: 'NORMAL', rate: '19.25' }));
    taxRateId = rate.id;
    mail.envoyerEmail.mockResolvedValue(undefined);
    a = await createAccount();
    b = await createAccount();
  });

  afterAll(async () => {
    await app.close();
  });

  it('paiement partiel, retard, puis paiement final', async () => {
    const id = await createDraft(a);
    const { invoice } = await send(a, id);
    expect(invoice.totalTtc).toBe('119250.00');

    await pay(a, id, '50000.00').expect(201);
    expect(await summary(a, id)).toMatchObject({
      paidAmount: '50000.00',
      balance: '69250.00',
      status: 'PARTIELLEMENT_PAYEE',
      isOverdue: false,
    });

    // Une échéance passée est impossible à l'envoi : on la force en base.
    await db.getRepository(Invoice).update({ id }, { dueDate: '2000-01-01' });
    expect((await summary(a, id)).isOverdue).toBe(true);
    const late = await dashboard(a);
    expect(late).toMatchObject({
      outstandingTotal: '69250.00',
      overdueTotal: '69250.00',
      overdueCount: 1,
    });
    expect(late.overdueInvoices[0]).toMatchObject({
      dueDate: '2000-01-01',
      balance: '69250.00',
    });

    const last = await pay(a, id, '69250.00').expect(201);
    expect((last.body as PayBody).invoices[0].payment).toMatchObject({
      balance: '0.00',
      status: 'PAYEE',
      isOverdue: false,
    });
    expect((await dashboard(a)).overdueCount).toBe(0);
  });

  it('deux paiements simultanés : un seul réussit', async () => {
    const id = await createDraft(a);
    await send(a, id);

    const results = await Promise.all([
      pay(a, id, '70000.00'),
      pay(a, id, '70000.00'),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 422]);
    expect((await summary(a, id)).balance).toBe('49250.00');
  });

  it('isolation : B reçoit 404 sur les données de A', async () => {
    const invoiceId = await createDraft(a);
    await send(a, invoiceId);
    const paid = await pay(a, invoiceId, '1000.00').expect(201);
    const proforma = await post(a.token, '/proformas', {
      clientId: a.clientId,
      lines: [line()],
    }).expect(201);

    const urls = [
      `/clients/${a.clientId}`,
      `/proformas/${(proforma.body as { id: number }).id}`,
      `/invoices/${invoiceId}`,
      `/invoices/${invoiceId}/pdf`,
      `/payments/${(paid.body as PayBody).payment.id}`,
    ];
    for (const url of urls) {
      await get(b.token, url).expect(404);
    }
    await pay(b, invoiceId, '10.00').expect(404);
    await pay(b, invoiceId, '10.00', a.clientId).expect(404);
    const list = await get(b.token, '/payments').expect(200);
    expect((list.body as { total: number }).total).toBe(0);
  });

  it('une facture envoyée ne se modifie pas', async () => {
    const id = await createDraft(a);
    await send(a, id);
    const auth = `Bearer ${a.token}`;

    const responses = [
      await request(server)
        .patch(`/api/invoices/${id}`)
        .set('Authorization', auth)
        .send({ notes: 'x' }),
      await request(server)
        .delete(`/api/invoices/${id}`)
        .set('Authorization', auth),
      await post(a.token, `/invoices/${id}/lines`, line()),
    ];

    for (const res of responses) {
      expect(res.status).toBe(422);
      expect((res.body as { code: string }).code).toBe('INVOICE_LOCKED');
    }
  });

  it('aucun trou après un envoi annulé ni après un email en échec', async () => {
    const account = await createAccount();
    const first = await createDraft(account);
    const numbering = app.get(InvoiceNumberingService);
    const original = numbering.prochainNumero.bind(numbering);
    // Le numéro est pris, puis la transaction échoue : il doit être rendu.
    const spy = jest
      .spyOn(numbering, 'prochainNumero')
      .mockImplementationOnce(async (manager, userId, date) => {
        await original(manager, userId, date);
        throw new Error('échec simulé');
      });

    await post(account.token, `/invoices/${first}/send`).expect(500);
    spy.mockRestore();
    expect((await send(account, first)).invoice.number).toMatch(/-001$/);

    mail.envoyerEmail.mockRejectedValueOnce(new Error('panne'));
    const second = await send(account, await createDraft(account));
    expect(second.warning).toBe('EMAIL_FAILED');
    expect(second.invoice.number).toMatch(/-002$/);
  });
});
