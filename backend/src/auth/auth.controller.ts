import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { toPublicUser } from '../common/mappers/user.mapper';
import type { PublicUser } from '../common/mappers/user.mapper';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthService } from './auth.service';

const REFRESH_COOKIE = 'refresh_token';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle({
    default: {
      limit: Number(process.env.THROTTLE_REGISTER_LIMIT ?? 5),
      ttl: 60_000,
    },
  })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    const result = await this.auth.register(dto);
    this.setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: toPublicUser(result.user) };
  }

  @Public()
  @Throttle({
    default: {
      limit: Number(process.env.THROTTLE_LOGIN_LIMIT ?? 10),
      ttl: 60_000,
    },
  })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string; user: PublicUser }> {
    const result = await this.auth.login(dto);
    this.setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: toPublicUser(result.user) };
  }

  @Public()
  @Throttle({
    default: {
      limit: Number(process.env.THROTTLE_REFRESH_LIMIT ?? 30),
      ttl: 60_000,
    },
  })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string }> {
    // 👇 Sécurisation : on s'assure que req.cookies existe
    const cookies = req.cookies as
      Record<string, string | undefined> | undefined;
    const raw = cookies?.[REFRESH_COOKIE];

    const result = await this.auth.refresh(raw ?? '');
    this.setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken };
  }

  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    // 👇 Sécurisation : on s'assure que req.cookies existe
    const cookies = req.cookies as
      Record<string, string | undefined> | undefined;
    const raw = cookies?.[REFRESH_COOKIE];

    await this.auth.logout(raw);

    res.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: this.config.get<boolean>('COOKIE_SECURE', true),
      sameSite: 'strict',
      path: '/api/auth',
    });
  }

  private setRefreshCookie(res: Response, raw: string): void {
    res.cookie(REFRESH_COOKIE, raw, {
      httpOnly: true,
      secure: this.config.get<boolean>('COOKIE_SECURE', true),
      sameSite: 'strict',
      path: '/api/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}
