import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Server } from 'node:http';
import { createTestApp, registerUser } from './helpers/test-app.helper';

describe('Clients — Isolation A/B (RG1)', () => {
  let app: INestApplication;
  let tokenA: string;
  let tokenB: string;
  let clientAId: number;
  let clientBId: number;

  beforeAll(async () => {
    const setup = await createTestApp();
    app = setup.app;

    // Création de l'utilisateur A et de son client
    const userA = await registerUser(app, 'usera');
    tokenA = userA.token;
    const server = app.getHttpServer() as Server;
    const resA = await request(server)
      .post('/api/clients')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ type: 'PARTICULIER', name: 'Client A' })
      .expect(201);
    clientAId = (resA.body as { id: number }).id;

    // Création de l'utilisateur B et de son client
    const userB = await registerUser(app, 'userb');
    tokenB = userB.token;
    const resB = await request(server)
      .post('/api/clients')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ type: 'ENTREPRISE', name: 'Client B' })
      .expect(201);
    clientBId = (resB.body as { id: number }).id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('A ne voit que ses clients dans la liste', async () => {
    const server = app.getHttpServer() as Server;
    const res = await request(server)
      .get('/api/clients')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    const items = (res.body as { items: { id: number }[] }).items;
    expect(items.map((i) => i.id)).toContain(clientAId);
    expect(items.map((i) => i.id)).not.toContain(clientBId);
  });

  it('A ne peut pas lire le client de B (404)', async () => {
    const server = app.getHttpServer() as Server;
    await request(server)
      .get(`/api/clients/${clientBId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(404);
  });

  it('A ne peut pas modifier le client de B (404)', async () => {
    const server = app.getHttpServer() as Server;
    await request(server)
      .patch(`/api/clients/${clientBId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Hacked' })
      .expect(404);
  });

  it('A ne peut pas archiver le client de B (404)', async () => {
    const server = app.getHttpServer() as Server;
    await request(server)
      .post(`/api/clients/${clientBId}/archive`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(404);
  });
});
