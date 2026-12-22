import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Response } from 'express';
import type { User } from '@prisma/client';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../../core/security/auth-cookies';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { CryptoService } from '../../core/security/crypto.service';

export { ACCESS_COOKIE, REFRESH_COOKIE };

interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly crypto: CryptoService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private cookieBase(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
      sameSite: 'lax',
      domain: this.config.get('COOKIE_DOMAIN', { infer: true }),
      path: '/',
    };
  }

  private async signAccess(user: Pick<User, 'id' | 'role' | 'name' | 'email'>) {
    return this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
    });
  }

  /** Creates a session, sets both cookies. */
  async issue(user: User, res: Response, client: ClientInfo) {
    const refresh = this.crypto.token();
    const days = this.config.get('REFRESH_TTL_DAYS', { infer: true });
    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.crypto.sha256(refresh),
        ip: client.ip,
        userAgent: client.userAgent?.slice(0, 255),
        expiresAt: new Date(Date.now() + days * 86_400_000),
      },
    });
    await this.setCookies(res, await this.signAccess(user), refresh);
  }

  /** Rotates the refresh token. Reusing an already-rotated token revokes every session of that user. */
  async rotate(refresh: string | undefined, res: Response, client: ClientInfo): Promise<User> {
    if (!refresh) {
      this.clear(res);
      throw new UnauthorizedException('Sign in to continue');
    }
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: this.crypto.sha256(refresh) },
      include: { user: true },
    });
    if (!session) {
      this.clear(res);
      throw new UnauthorizedException('Sign in to continue');
    }

    if (session.revokedAt) {
      await this.prisma.session.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.clear(res);
      throw new UnauthorizedException('This session was already used. Sign in again.');
    }
    if (session.expiresAt < new Date() || !session.user.isActive) {
      this.clear(res);
      throw new UnauthorizedException('Your session has expired');
    }

    const nextRefresh = this.crypto.token();
    const days = this.config.get('REFRESH_TTL_DAYS', { infer: true });
    await this.prisma.$transaction(async (tx) => {
      const next = await tx.session.create({
        data: {
          userId: session.userId,
          refreshTokenHash: this.crypto.sha256(nextRefresh),
          ip: client.ip,
          userAgent: client.userAgent?.slice(0, 255),
          expiresAt: new Date(Date.now() + days * 86_400_000),
        },
      });
      await tx.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date(), replacedById: next.id },
      });
    });
    await this.setCookies(res, await this.signAccess(session.user), nextRefresh);
    return session.user;
  }

  async revoke(refresh: string | undefined) {
    if (!refresh) return;
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: this.crypto.sha256(refresh), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async setCookies(res: Response, access: string, refresh: string) {
    const base = this.cookieBase();
    res.cookie(ACCESS_COOKIE, access, {
      ...base,
      maxAge: this.config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }) * 1000,
    });
    res.cookie(REFRESH_COOKIE, refresh, {
      ...base,
      maxAge: this.config.get('REFRESH_TTL_DAYS', { infer: true }) * 86_400_000,
    });
  }

  clear(res: Response) {
    const base = this.cookieBase();
    res.clearCookie(ACCESS_COOKIE, base);
    res.clearCookie(REFRESH_COOKIE, base);
  }
}
