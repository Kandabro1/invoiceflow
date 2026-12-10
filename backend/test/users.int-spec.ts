import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Server } from 'node:http';
import { createTestApp, registerUser } from './helpers/test-app.helper';

describe('Users', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const setup = await createTestApp();
    app = setup.app;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /users/me — succès et aucun champ sensible', async () => {
    const { token, email } = await registerUser(app, 'user');
    const server = app.getHttpServer() as Server;
    const res = await request(server)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect((res.body as { email: string }).email).toBe(email);
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('PATCH /users/me — mise à jour des champs', async () => {
    const { token } = await registerUser(app, 'user');
    const server = app.getHttpServer() as Server;
    const res = await request(server)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ companyName: 'Nouvelle Boite', niu: 'M123456789' })
      .expect(200);

    expect((res.body as { companyName: string }).companyName).toBe(
      'Nouvelle Boite',
    );
    expect((res.body as { niu: string }).niu).toBe('M123456789');
    expect(res.body).not.toHaveProperty('passwordHash');
  });
});
