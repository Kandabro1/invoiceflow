import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface AuthUser {
  id: number;
}

/** Injecte l'utilisateur authentifié (posé par JwtStrategy). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const user = (request as Request & { user?: AuthUser }).user;
    if (!user) {
      throw new Error('CurrentUser utilisé sans JwtAuthGuard');
    }
    return user;
  },
);
