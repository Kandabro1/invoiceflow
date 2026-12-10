import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Server } from 'node:http';
import { createTestApp } from './helpers/test-app.helper';
import { TaxRateResponse } from '../src/tax-rates/dto/tax-rate.dto';
import { JwtService } from '@nestjs/jwt';

jest.setTimeout(30000);

describe('TaxRates (GET /tax-rates)', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    // Utilisation du helper commun qui gère la connexion,
    // le nettoyage de la base et l'insertion des taux
    const setup = await createTestApp();
    app = setup.app;

    // On génère un jeton valide pour passer la garde JWT
    const jwtService = app.get(JwtService);
    token = await jwtService.signAsync({ sub: 1 });
  });

  afterAll(async () => {
    await app.close();
  });

  it('renvoie [NORMAL, EXONERE] dans cet ordre avec de vraies chaînes décimales et des IDs number', async () => {
    const server = app.getHttpServer() as Server;
    const res = await request(server)
      .get('/api/tax-rates')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const data = res.body as TaxRateResponse[];

    // 1. Vérification de l'ordre et des codes
    expect(data.length).toBeGreaterThanOrEqual(2);
    expect(data[0].code).toBe('NORMAL');
    expect(data[1].code).toBe('EXONERE');

    // 2. Vérification des types d'ID
    expect(typeof data[0].id).toBe('number');
    expect(typeof data[1].id).toBe('number');

    // 3. Vérification des chaînes décimales
    expect(data[0].rate).toBe('19.25');
    expect(data[1].rate).toBe('0.00');

    // 4. Vérification du flag exonéré
    expect(data[0].isExempt).toBe(false);
    expect(data[1].isExempt).toBe(true);
  });
});
