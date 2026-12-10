import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Server } from 'node:http';
import { createTestApp, registerUser } from './helpers/test-app.helper';

// On définit les types exacts attendus pour éviter les "unsafe member access" d'ESLint
interface AuthResponse {
  accessToken: string;
  user: {
    id: number;
    email: string;
    companyName: string;
  };
}

interface ErrorResponse {
  statusCode: number;
  code?: string;
  message: string;
}

describe('Auth', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const setup = await createTestApp();
    app = setup.app;
  });

  afterAll(async () => {
    await app.close();
  });

  it('register — succès (201, token, cookie, pas de passwordHash)', async () => {
    const server = app.getHttpServer() as Server;
    const email = `reg_${Date.now()}@example.com`;
    const res = await request(server)
      .post('/api/auth/register')
      .send({ email, password: 'password123', companyName: 'Ma Boite' })
      .expect(201);

    const body = res.body as AuthResponse;
    expect(body).toHaveProperty('accessToken');
    expect(body.user.email).toBe(email);
    expect(body.user).not.toHaveProperty('passwordHash');

    // Vérifie le cookie
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toContain('refresh_token=');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('Path=/api/auth');
  });

  it('register — email déjà utilisé (409 EMAIL_ALREADY_USED)', async () => {
    const server = app.getHttpServer() as Server;
    const { email } = await registerUser(app, 'dup');
    const res = await request(server)
      .post('/api/auth/register')
      .send({ email, password: 'password123', companyName: 'Ma Boite' })
      .expect(409);

    const body = res.body as ErrorResponse;
    expect(body.code).toBe('EMAIL_ALREADY_USED');
  });

  it('login — succès (200, token, cookie)', async () => {
    const server = app.getHttpServer() as Server;
    const { email } = await registerUser(app, 'log');
    const res = await request(server)
      .post('/api/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);

    const body = res.body as AuthResponse;
    expect(body).toHaveProperty('accessToken');
  });

  it('login — mauvais mot de passe (401 INVALID_CREDENTIALS)', async () => {
    const server = app.getHttpServer() as Server;
    const { email } = await registerUser(app, 'log');
    const res = await request(server)
      .post('/api/auth/login')
      .send({ email, password: 'wrongpassword' })
      .expect(401);

    const body = res.body as ErrorResponse;
    expect(body.code).toBe('INVALID_CREDENTIALS');
  });

  it('login — email inconnu (401 INVALID_CREDENTIALS)', async () => {
    const server = app.getHttpServer() as Server;
    const res = await request(server)
      .post('/api/auth/login')
      .send({ email: 'inconnu@example.com', password: 'password123' })
      .expect(401);

    const body = res.body as ErrorResponse;
    expect(body.code).toBe('INVALID_CREDENTIALS');
  });
});
