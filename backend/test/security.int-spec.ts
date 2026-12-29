import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';

jest.setTimeout(60_000);

interface Me {
  id: number;
  companyName: string;
  defaultCurrency: string;
}

describe('Sécurité', () => {
  let app: INestApplication;
  let server: Server;
  let auth: string;

  async function me(): Promise<Me> {
    const res = await request(server)
      .get('/api/users/me')
      .set('Authorization', auth)
      .expect(200);
    return res.body as Me;
  }

  const patchMe = (body: object): request.Test =>
    request(server)
      .patch('/api/users/me')
      .set('Authorization', auth)
      .send(body);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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

    const res = await request(server)
      .post('/api/auth/register')
      .send({
        email: `sec-${randomUUID()}@invoiceflow.test`,
        password: 'password123',
        companyName: 'Démo SARL',
      })
      .expect(201);
    auth = `Bearer ${(res.body as { accessToken: string }).accessToken}`;
  });

  afterAll(async () => {
    await app.close();
  });

  it('PATCH /users/me refuse la devise EUR', async () => {
    await patchMe({ defaultCurrency: 'EUR' }).expect(400);
    expect((await me()).defaultCurrency).toBe('XAF');
  });

  it.each([
    { id: 999999 },
    { email: 'autre@example.test' },
    { passwordHash: 'x' },
  ])('PATCH /users/me refuse %o sans rien modifier', async (forbidden) => {
    const before = await me();
    await patchMe({ companyName: 'Pirate', ...forbidden }).expect(400);
    expect(await me()).toEqual(before);
  });

  it('refuse null sur un champ obligatoire (400, pas 500)', async () => {
    await patchMe({ companyName: null }).expect(400);
    await patchMe({ defaultCurrency: null }).expect(400);
    const client = await request(server)
      .post('/api/clients')
      .set('Authorization', auth)
      .send({ type: 'PARTICULIER', name: 'Client' })
      .expect(201);
    await request(server)
      .patch(`/api/clients/${(client.body as { id: number }).id}`)
      .set('Authorization', auth)
      .send({ name: null })
      .expect(400);
  });

  it('refuse un userId envoyé dans le corps', async () => {
    await request(server)
      .post('/api/clients')
      .set('Authorization', auth)
      .send({ type: 'PARTICULIER', name: 'Client', userId: 1 })
      .expect(400);
  });

  it('plafonne la pagination des clients', async () => {
    await request(server)
      .get('/api/clients?limit=1000')
      .set('Authorization', auth)
      .expect(400);
  });

  it.each([
    'users/me',
    'clients',
    'invoices',
    'proformas',
    'payments',
    'dashboard',
    'tax-rates',
  ])('GET /%s exige un jeton', async (route) => {
    await request(server).get(`/api/${route}`).expect(401);
  });

  it('laisse /health public', async () => {
    const res = await request(server).get('/api/health').expect(200);
    expect(res.body).toHaveProperty('status', 'ok');
  });
});
