import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { ActiveUserCache } from '../active-user.cache';
import { ACCESS_COOKIE } from '../auth-cookies';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';

interface AccessPayload {
  sub: string;
  role: AuthUser['role'];
  name: string;
  email: string;
  exp?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: ActiveUserCache,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException('Sign in to continue');

    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(token);
    } catch {
      throw new UnauthorizedException('Your session has expired');
    }
    // jsonwebtoken accepts a token with no exp; every token this API signs has one.
    if (typeof payload.exp !== 'number' || typeof payload.sub !== 'string' || !payload.sub)
      throw new UnauthorizedException('Your session has expired');

    // Role and active flag come from the database, not the token, so revocations apply promptly.
    const user = await this.users.get(payload.sub);
    if (!user) throw new UnauthorizedException('Sign in to continue');
    req.user = user;
    return true;
  }

  private extractToken(req: Request): string | undefined {
    const fromCookie = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    if (fromCookie) return fromCookie;
    const [scheme, value] = (req.headers.authorization ?? '').split(' ');
    return scheme === 'Bearer' && value ? value : undefined;
  }
}
