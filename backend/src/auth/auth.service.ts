import {
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { randomBytes, createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { User } from '../database/entities/user.entity';
import { RefreshToken } from '../database/entities/refresh-token.entity';
import { BusinessError } from '../common/errors/business.error';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const REFRESH_TOKEN_BYTES = 64;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: User;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly bcryptCost: number;
  private readonly graceSeconds: number;
  private readonly dummyHash: string;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly dataSource: DataSource,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    // 👇 Forcer la conversion en nombre pour éviter que bcrypt ne l'interprète comme un salt
    this.bcryptCost = Number(config.get<number>('BCRYPT_COST', 12));
    this.graceSeconds = Number(config.get<number>('REFRESH_GRACE_SECONDS', 10));

    // Vérification de sécurité au démarrage
    if (isNaN(this.bcryptCost) || this.bcryptCost < 4 || this.bcryptCost > 15) {
      this.bcryptCost = 12; // Fallback sécurisé
    }

    this.dummyHash = bcrypt.hashSync(
      'dummy-password-for-timing',
      this.bcryptCost,
    );
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.users.findOne({ where: { email } });
    if (existing) {
      throw new BusinessError(
        HttpStatus.CONFLICT,
        'EMAIL_ALREADY_USED',
        'Cet email est déjà utilisé.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptCost);
    const user = this.users.create({
      email,
      passwordHash,
      companyName: dto.companyName.trim(),
      defaultCurrency: 'XAF',
    });
    const saved = await this.users.save(user);

    const { accessToken, refreshToken } = await this.issueTokens(saved.id);
    return { accessToken, refreshToken, user: saved };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();

    const hash = user?.passwordHash ?? this.dummyHash;
    const ok = await bcrypt.compare(dto.password, hash);
    if (!user || !ok) {
      throw new BusinessError(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Email ou mot de passe incorrect.',
      );
    }

    const { accessToken, refreshToken } = await this.issueTokens(user.id);
    return { accessToken, refreshToken, user };
  }

  async refresh(rawToken: string): Promise<AuthResult> {
    if (!rawToken) {
      throw new UnauthorizedException('Jeton de rafraîchissement invalide.');
    }
    const tokenHash = this.hashRefreshToken(rawToken);
    const now = new Date();

    const owner = await this.refreshTokens.findOne({
      where: { tokenHash },
      select: ['id', 'userId'],
    });
    if (!owner) {
      throw new UnauthorizedException('Jeton de rafraîchissement invalide.');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const result = await queryRunner.manager
        .createQueryBuilder()
        .update(RefreshToken)
        .set({ revokedAt: now })
        .where('id = :id', { id: owner.id })
        .andWhere('revokedAt IS NULL')
        .andWhere('expiresAt > :now', { now })
        .execute();

      if (result.affected !== 1) {
        const current = await this.refreshTokens.findOne({
          where: { id: owner.id },
          select: ['revokedAt', 'expiresAt', 'userId'],
        });
        if (
          current?.revokedAt &&
          now.getTime() - current.revokedAt.getTime() <=
            this.graceSeconds * 1000
        ) {
          await queryRunner.rollbackTransaction();
          throw new UnauthorizedException(
            'Jeton de rafraîchissement invalide.',
          );
        }
        await queryRunner.rollbackTransaction();
        await this.revokeAllForUser(owner.userId);
        throw new UnauthorizedException('Jeton de rafraîchissement invalide.');
      }

      const user = await queryRunner.manager.findOne(User, {
        where: { id: owner.userId },
      });
      if (!user) {
        await queryRunner.rollbackTransaction();
        throw new UnauthorizedException('Jeton de rafraîchissement invalide.');
      }

      const accessToken = await this.jwt.signAsync(
        { sub: user.id },
        { expiresIn: '15m' },
      );
      const rawRefresh = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
      const entity = queryRunner.manager.create(RefreshToken, {
        userId: user.id,
        tokenHash: this.hashRefreshToken(rawRefresh),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
        revokedAt: null,
      });
      await queryRunner.manager.save(entity);

      await queryRunner.commitTransaction();
      return { accessToken, refreshToken: rawRefresh, user };
    } catch (err) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const tokenHash = this.hashRefreshToken(rawToken);
    await this.refreshTokens.update(
      { tokenHash, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private async revokeAllForUser(userId: number): Promise<void> {
    await this.refreshTokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    this.logger.warn(`Rejeu de refresh token détecté (user ${userId})`);
  }

  private async issueTokens(userId: number): Promise<{
    accessToken: string;
    refreshToken: string;
  }> {
    const accessToken = await this.jwt.signAsync(
      { sub: userId },
      { expiresIn: '15m' },
    );
    const rawRefresh = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const entity = this.refreshTokens.create({
      userId,
      tokenHash: this.hashRefreshToken(rawRefresh),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      revokedAt: null,
    });
    await this.refreshTokens.save(entity);
    return { accessToken, refreshToken: rawRefresh };
  }

  private hashRefreshToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }
}
