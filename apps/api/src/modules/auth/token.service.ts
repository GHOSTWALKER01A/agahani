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

/** How long a just-rotated refresh token is treated as a parallel refresh rather than a replay. */
const ROTATION_GRACE_MS = 15_000;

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

  /**
   * Rotates the refresh token. Reusing an already-rotated token revokes every session of that user,
   * except within ROTATION_GRACE_MS of the rotation: that is two tabs refreshing at once, not theft.
   * Such a late request gets 200 with no new cookies (the browser already holds the winner's), so
   * the dashboard neither logs out nor gains a second session chain.
   */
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
      if (this.justRotated(session) && session.user.isActive) return session.user;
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
    const rotated = await this.prisma.$transaction(async (tx) => {
      // Claim the old session first. The conditional UPDATE row-locks it, so of several parallel
      // refreshes with the same token exactly one sees count === 1 and mints the successor.
      const claim = await tx.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (claim.count === 0) return false;
      const next = await tx.session.create({
        data: {
          userId: session.userId,
          refreshTokenHash: this.crypto.sha256(nextRefresh),
          ip: client.ip,
          userAgent: client.userAgent?.slice(0, 255),
          expiresAt: new Date(Date.now() + days * 86_400_000),
        },
      });
      await tx.session.update({ where: { id: session.id }, data: { replacedById: next.id } });
      return true;
    });
    if (!rotated) return session.user;
    await this.setCookies(res, await this.signAccess(session.user), nextRefresh);
    return session.user;
  }

  /** A rotation (not a logout or deactivation, which leave replacedById empty) a moment ago. */
  private justRotated(session: { revokedAt: Date | null; replacedById: string | null }) {
    return (
      session.replacedById !== null &&
      session.revokedAt !== null &&
      Date.now() - session.revokedAt.getTime() < ROTATION_GRACE_MS
    );
  }

  /** Deletes sessions that expired before `olderThan`; their tokens are unusable either way. */
  purgeExpired(olderThan: Date) {
    return this.prisma.session.deleteMany({ where: { expiresAt: { lt: olderThan } } });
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
