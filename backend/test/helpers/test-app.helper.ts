import {
  INestApplication,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import type { Server } from 'node:http';
import * as dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';
import { AuthModule } from '../../src/auth/auth.module';
import { UsersModule } from '../../src/users/users.module';
import { ClientsModule } from '../../src/clients/clients.module';
import { TaxRatesModule } from '../../src/tax-rates/tax-rates.module';
import { AllExceptionsFilter } from '../../src/common/filters/http-exception.filter';
import { TaxRate } from '../../src/database/entities/tax-rate.entity';
import { databaseSsl } from '../../src/database/ssl';

dotenv.config();

export const TEST_SECRET = 'test_secret_at_least_32_characters_long_ok';

@Injectable()
export class FakeJwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: TEST_SECRET,
    });
  }

  validate(payload: { sub: number }): { id: number } {
    if (typeof payload.sub !== 'number') throw new UnauthorizedException();
    return { id: payload.sub };
  }
}

export async function createTestApp(options?: {
  graceSeconds?: string;
}): Promise<{
  app: INestApplication;
  jwtService: JwtService;
}> {
  process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || TEST_SECRET;
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || TEST_SECRET;
  process.env.BCRYPT_COST = '4';
  process.env.COOKIE_SECURE = process.env.COOKIE_SECURE || 'false';

  if (options?.graceSeconds !== undefined) {
    process.env.REFRESH_GRACE_SECONDS = options.graceSeconds;
  }

  const dbHost = process.env.DB_HOST || 'localhost';
  const dbPort = Number(process.env.DB_PORT || 3306);
  const dbUser = process.env.DB_USER || 'invoiceflow_user';
  const dbPassword = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'invoiceflow_test';

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      TypeOrmModule.forRoot({
        type: 'mysql',
        host: dbHost,
        port: dbPort,
        username: dbUser,
        password: dbPassword,
        database: dbName,
        ssl: databaseSsl(), // <- ligne à ajouter
        entities: [
          join(__dirname, '..', '..', 'src', '**', '*.entity{.ts,.js}'),
        ],
        synchronize: false,
      }),
      PassportModule.register({ defaultStrategy: 'jwt' }),
      JwtModule.register({
        secret: TEST_SECRET,
        signOptions: { expiresIn: '15m' },
      }),
      AuthModule,
      UsersModule,
      ClientsModule,
      TaxRatesModule,
    ],
    providers: [
      FakeJwtStrategy,
      JwtAuthGuard,
      Reflector,
      { provide: APP_GUARD, useClass: JwtAuthGuard },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  // --- NETTOYAGE ET SETUP DE LA BDD DE TEST ---
  const dataSource = app.get(DataSource);

  // 👇 GARDE DE SÉCURITÉ OBLIGATOIRE (sans assertion de type as Array)
  const dbResult = await dataSource.query<Array<{ db: string | null }>>(
    'SELECT DATABASE() as db',
  );
  const currentDb = dbResult[0]?.db;

  if (!currentDb || !currentDb.endsWith('_test')) {
    throw new Error(
      `SÉCURITÉ : Tentative de TRUNCATE sur la base "${currentDb || 'inconnue'}". ` +
        `Le nom de la base doit se terminer par "_test" pour autoriser la suppression.`,
    );
  }

  // Désactiver les contraintes de clés étrangères pour vider les tables
  await dataSource.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const entity of dataSource.entityMetadatas) {
    await dataSource.query(`TRUNCATE TABLE \`${entity.tableName}\``);
  }
  await dataSource.query('SET FOREIGN_KEY_CHECKS = 1');

  // Insertion des taux de TVA obligatoires
  const taxRepo = dataSource.getRepository(TaxRate);
  await taxRepo.save([
    taxRepo.create({ code: 'NORMAL', rate: '19.25', isExempt: false }),
    taxRepo.create({ code: 'EXONERE', rate: '0.00', isExempt: true }),
  ]);

  return { app, jwtService: app.get(JwtService) };
}

export async function registerUser(
  app: INestApplication,
  emailPrefix = 'test',
) {
  const server = app.getHttpServer() as Server;
  const email = `${emailPrefix}_${Date.now()}_${Math.random()}@example.com`;
  const res = await request(server)
    .post('/api/auth/register')
    .send({ email, password: 'password123', companyName: 'Test SARL' })
    .expect(201);

  const cookies = res.headers['set-cookie'] as unknown as string[];
  const cookie = cookies.find((c) => c.startsWith('refresh_token='));

  return {
    token: (res.body as { accessToken: string }).accessToken,
    refreshCookie: cookie ? cookie.split(';')[0] : '',
    userId: (res.body as { user: { id: number } }).user.id,
    email,
  };
}
