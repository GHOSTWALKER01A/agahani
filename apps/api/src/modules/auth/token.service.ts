import { randomUUID } from 'node:crypto';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Response } from 'express';
import type { DeviceSession } from '@agahani/shared';
import type { Session, User } from '@prisma/client';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '../../core/security/auth-cookies';
import { ActiveSessionCache } from '../../core/security/active-session.cache';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { lockForTransaction } from '../../core/database/transaction-lock';
import { CryptoService } from '../../core/security/crypto.service';

/**
 * How long a just-replaced refresh token still gets its replacement again: two tabs refreshing at
 * once, or a phone on 2G that never received the first answer. The dashboard retries within it.
 */
const ROTATION_GRACE_MS = 60_000;
const DAY_MS = 86_400_000;

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

/** Every change to a user's sessions takes this lock, so a sign-out can't miss a refresh in progress. */
const sessionsLock = (userId: string) => `sessions:${userId}`;

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly crypto: CryptoService,
    private readonly config: ConfigService<Env, true>,
    private readonly activeSessions: ActiveSessionCache,
  ) {}

  /** Starts a session after a correct code and sets both cookies. */
  async issue(user: User, res: Response, client: ClientInfo) {
    const refresh = this.crypto.token();
    const signedInAt = new Date();
    const session = await this.prisma.session.create({
      data: {
        familyId: randomUUID(),
        signedInAt,
        userId: user.id,
        refreshTokenHash: this.crypto.sha256(refresh),
        expiresAt: this.expiry(signedInAt),
        ...this.clientColumns(client),
      },
    });
    await this.setCookies(res, session, refresh);
  }

  /**
   * Swaps a refresh token for a new pair. Each token works once. Presenting it again later means two
   * parties hold it, so that session (and only that one) is ended for both.
   */
  async rotate(refresh: string | undefined, res: Response, client: ClientInfo): Promise<User> {
    const session = refresh
      ? await this.prisma.session.findUnique({
          where: { refreshTokenHash: this.crypto.sha256(refresh) },
          include: { user: true },
        })
      : null;
    if (!refresh || !session) return this.reject(res, 'Sign in to continue');
    if (!session.user.isActive || session.expiresAt <= new Date())
      return this.reject(res, 'Your session has expired');
    if (session.revokedAt) {
      await this.replay(refresh, session, session.revokedAt, res);
      return session.user;
    }

    const rotationSalt = this.crypto.token(32);
    const nextRefresh = this.crypto.deriveToken(refresh, rotationSalt);
    const next = await this.prisma.$transaction(async (tx) => {
      await lockForTransaction(tx, sessionsLock(session.userId));
      const claim = await tx.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date(), rotationSalt },
      });
      if (claim.count === 0) return null;
      const created = await tx.session.create({
        data: {
          familyId: session.familyId,
          signedInAt: session.signedInAt,
          userId: session.userId,
          refreshTokenHash: this.crypto.sha256(nextRefresh),
          expiresAt: this.expiry(session.signedInAt),
          ...this.clientColumns(client),
        },
      });
      await tx.session.update({ where: { id: session.id }, data: { replacedById: created.id } });
      // Older salts have no use left. Without them, an old token can't be walked forward to the
      // live one even by someone who can read this table.
      await tx.session.updateMany({
        where: { familyId: session.familyId, id: { not: session.id }, rotationSalt: { not: null } },
        data: { rotationSalt: null },
      });
      return created;
    });
    // Another request replaced or ended this token a moment ago: answer as if this one came second.
    if (!next) return this.rotate(refresh, res, client);
    await this.setCookies(res, next, nextRefresh);
    return session.user;
  }

  /** Ends the session a refresh token belongs to, however old the token is. */
  async revoke(refresh: string | undefined) {
    if (!refresh) return;
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: this.crypto.sha256(refresh) },
      select: { userId: true, familyId: true },
    });
    if (session) await this.revokeSessions(session.userId, { only: session.familyId });
  }

  /** Ends a user's sessions: one (`only`), all but one (`except`), or all. Returns how many. */
  async revokeSessions(userId: string, which: { only?: string; except?: string } = {}) {
    const { count } = await this.prisma.$transaction(async (tx) => {
      await lockForTransaction(tx, sessionsLock(userId));
      return tx.session.updateMany({
        where: {
          userId,
          revokedAt: null,
          familyId: { equals: which.only, not: which.except },
        },
        data: { revokedAt: new Date() },
      });
    });
    this.activeSessions.forgetUser(userId);
    return count;
  }

  /** The devices a user is signed in on, most recently active first. */
  async list(userId: string, currentId: string): Promise<DeviceSession[]> {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    return sessions.map((s) => ({
      id: s.familyId,
      current: s.familyId === currentId,
      userAgent: s.userAgent,
      ip: s.ip,
      signedInAt: s.signedInAt.toISOString(),
      lastActiveAt: s.createdAt.toISOString(),
    }));
  }

  /** Deletes sessions that expired before `olderThan`; their tokens are unusable either way. */
  purgeExpired(olderThan: Date) {
    return this.prisma.session.deleteMany({ where: { expiresAt: { lt: olderThan } } });
  }

  clear(res: Response) {
    const base = this.cookieBase();
    res.clearCookie(ACCESS_COOKIE, base);
    res.clearCookie(REFRESH_COOKIE, base);
  }

  /** Handles a refresh token that no longer works: sends its replacement again, or refuses. */
  private async replay(refresh: string, session: Session, revokedAt: Date, res: Response) {
    // Ended by a sign-out or an admin. The user's other devices are not involved.
    if (!session.replacedById) return this.reject(res, 'Sign in to continue');

    if (session.rotationSalt && Date.now() - revokedAt.getTime() < ROTATION_GRACE_MS) {
      const next = await this.prisma.session.findUnique({ where: { id: session.replacedById } });
      if (!next || next.revokedAt) return this.reject(res, 'Sign in to continue');
      return this.setCookies(res, next, this.crypto.deriveToken(refresh, session.rotationSalt));
    }

    if (await this.revokeSessions(session.userId, { only: session.familyId }))
      this.logger.warn(
        `Refresh token reused: ended session ${session.familyId} of user ${session.userId}`,
      );
    return this.reject(res, 'This session was already used. Sign in again.');
  }

  private reject(res: Response, message: string): never {
    this.clear(res);
    throw new UnauthorizedException(message);
  }

  /** REFRESH_TTL_DAYS without use, and never more than SESSION_MAX_DAYS after the code was entered. */
  private expiry(signedInAt: Date): Date {
    const idle = Date.now() + this.config.get('REFRESH_TTL_DAYS', { infer: true }) * DAY_MS;
    const total =
      signedInAt.getTime() + this.config.get('SESSION_MAX_DAYS', { infer: true }) * DAY_MS;
    return new Date(Math.min(idle, total));
  }

  private clientColumns(client: ClientInfo) {
    return { ip: client.ip, userAgent: client.userAgent?.slice(0, 255) };
  }

  private cookieBase(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
      sameSite: 'lax',
      domain: this.config.get('COOKIE_DOMAIN', { infer: true }),
      path: '/',
    };
  }

  /** The access token holds only ids: names, emails and roles are read from the database. */
  private async setCookies(
    res: Response,
    session: Pick<Session, 'userId' | 'familyId' | 'expiresAt'>,
    refresh: string,
  ) {
    const base = this.cookieBase();
    const access = await this.jwt.signAsync({ sub: session.userId, sid: session.familyId });
    res.cookie(ACCESS_COOKIE, access, {
      ...base,
      maxAge: this.config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }) * 1000,
    });
    res.cookie(REFRESH_COOKIE, refresh, { ...base, expires: session.expiresAt });
  }
}
