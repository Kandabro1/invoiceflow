import {
  Controller,
  Get,
  Injectable,
  Module,
  UnauthorizedException,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import type { Server } from 'node:http';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { Public } from '../src/common/decorators/public.decorator';

const TEST_SECRET = 'test_secret_at_least_32_characters_long_ok';

@Injectable()
class FakeJwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: TEST_SECRET,
    });
  }

  validate(payload: { sub: number }): { id: number } {
    if (typeof payload.sub !== 'number') {
      throw new UnauthorizedException('Jeton invalide');
    }
    return { id: payload.sub };
  }
}

@Controller('probe')
class ProbeController {
  @Get('protected')
  protectedRoute(): { ok: true } {
    return { ok: true };
  }

  @Public()
  @Get('public')
  publicRoute(): { ok: true } {
    return { ok: true };
  }
}

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: TEST_SECRET,
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [ProbeController],
  providers: [
    FakeJwtStrategy,
    JwtAuthGuard,
    Reflector,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
class ProbeModule {}

describe('JwtAuthGuard global (contrat G)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProbeModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('route protégée sans jeton -> 401', async () => {
    const server = app.getHttpServer() as Server;
    await request(server).get('/api/probe/protected').expect(401);
  });

  it('route @Public sans jeton -> 200', async () => {
    const server = app.getHttpServer() as Server;
    await request(server).get('/api/probe/public').expect(200);
  });

  it('route protégée avec jeton valide -> 200', async () => {
    const server = app.getHttpServer() as Server;
    const jwtService = app.get(JwtService);
    const token = await jwtService.signAsync({ sub: 1 });
    await request(server)
      .get('/api/probe/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });
});
