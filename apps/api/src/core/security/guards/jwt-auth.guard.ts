import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { ACCESS_COOKIE } from '../auth-cookies';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';

interface AccessPayload {
  sub: string;
  role: AuthUser['role'];
  name: string;
  email: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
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

    try {
      const payload = await this.jwt.verifyAsync<AccessPayload>(token);
      req.user = { id: payload.sub, role: payload.role, name: payload.name, email: payload.email };
      return true;
    } catch {
      throw new UnauthorizedException('Your session has expired');
    }
  }

  private extractToken(req: Request): string | undefined {
    const fromCookie = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    if (fromCookie) return fromCookie;
    const [scheme, value] = (req.headers.authorization ?? '').split(' ');
    return scheme === 'Bearer' && value ? value : undefined;
  }
}
