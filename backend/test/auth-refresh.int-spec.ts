import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Server } from 'node:http';
import { DataSource, Repository } from 'typeorm';
import { createTestApp, registerUser } from './helpers/test-app.helper';
import { RefreshToken } from '../src/database/entities/refresh-token.entity';

jest.setTimeout(30000);

describe('Auth Refresh & Logout (Intégration)', () => {
  let app: INestApplication | undefined;
  let dataSource: DataSource;
  let refreshRepo: Repository<RefreshToken>;

  beforeAll(async () => {
    // On définit une petite tolérance (1s) par défaut pour les tests globaux
    process.env.REFRESH_GRACE_SECONDS = '1';
    process.env.COOKIE_SECURE = 'true';
    const setup = await createTestApp();
    app = setup.app;
    dataSource = app.get(DataSource);
    refreshRepo = dataSource.getRepository(RefreshToken);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('vérifie les attributs stricts du cookie', async () => {
    const server = app!.getHttpServer() as Server;
    const res = await request(server)
      .post('/api/auth/register')
      .send({
        email: `cookie_${Date.now()}@ex.com`,
        password: 'p',
        companyName: 'C',
      })
      .expect(201);

    const cookies = res.headers['set-cookie'] as unknown as string[];
    const rc = cookies.find((c) => c.startsWith('refresh_token='));
    expect(rc).toContain('HttpOnly');
    expect(rc).toContain('SameSite=Strict');
    expect(rc).toContain('Path=/api/auth');
    expect(rc).toContain('Secure');
  });

  it('deux refresh simultanés : un seul passe, session valide', async () => {
    const { refreshCookie, userId } = await registerUser(app!, 'sim');
    const server = app!.getHttpServer() as Server;

    const [r1, r2] = await Promise.all([
      request(server).post('/api/auth/refresh').set('Cookie', refreshCookie),
      request(server).post('/api/auth/refresh').set('Cookie', refreshCookie),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([200, 401]);

    const actives = await refreshRepo.find({ where: { userId } });
    expect(actives.filter((t) => t.revokedAt === null).length).toBe(1);
  });

  it('rejeu > REFRESH_GRACE_SECONDS révoque tout', async () => {
    // 1. On crée une NOUVELLE application spécifique pour ce test avec grace = 0
    const setupRejeu = await createTestApp({ graceSeconds: '0' });
    const appRejeu = setupRejeu.app;
    const dataSourceRejeu = appRejeu.get(DataSource);
    const refreshRepoRejeu = dataSourceRejeu.getRepository(RefreshToken);

    try {
      const { refreshCookie, userId } = await registerUser(appRejeu, 'rej');
      const server = appRejeu.getHttpServer() as Server;

      // 1er refresh : réussit
      await request(server)
        .post('/api/auth/refresh')
        .set('Cookie', refreshCookie)
        .expect(200);

      // On attend un tout petit peu pour être sûr de dépasser la fenêtre de 0s
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Rejeu de l'ancien jeton : échoue (401) et révoque TOUT
      await request(server)
        .post('/api/auth/refresh')
        .set('Cookie', refreshCookie)
        .expect(401);

      const actives = await refreshRepoRejeu.find({ where: { userId } });
      expect(actives.filter((t) => t.revokedAt === null).length).toBe(0);
    } finally {
      await appRejeu.close();
    }
  });

  it('logout : jeton révoqué et cookie effacé', async () => {
    const { token, refreshCookie, userId } = await registerUser(app!, 'out');
    const server = app!.getHttpServer() as Server;

    const res = await request(server)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', refreshCookie)
      .expect(204);

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toContain('refresh_token=;');
    // Express utilise Expires pour effacer le cookie, c'est équivalent à Max-Age=0
    expect(cookies[0]).toMatch(/Expires=Thu, 01 Jan 1970/);

    const actives = await refreshRepo.find({ where: { userId } });
    expect(actives.filter((t) => t.revokedAt === null).length).toBe(0);
  });
});
