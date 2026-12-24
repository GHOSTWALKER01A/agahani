import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Response } from 'express';
import type { SessionUser } from '@agahani/shared';
import type { User } from '@prisma/client';
import { withAdvisoryLock } from '../../core/database/advisory-lock';
import { PrismaService } from '../../core/database/prisma.service';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';
import type { RequestOtpDto, VerifyOtpDto } from './auth.dto';

export const toSessionUser = (u: User): SessionUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
});

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
  ) {}

  private findUser(channel: 'EMAIL' | 'SMS', identifier: string) {
    return this.prisma.user.findFirst({
      where: {
        isActive: true,
        ...(channel === 'EMAIL' ? { email: identifier } : { phone: identifier }),
      },
    });
  }

  /**
   * Always answers the same way, whether or not the account exists, so the endpoint
   * can't be used to discover staff emails or phone numbers.
   */
  async requestOtp(dto: RequestOtpDto, ip?: string) {
    const user = await this.findUser(dto.channel, dto.identifier);
    if (!user)
      this.logger.warn(`OTP requested for unknown ${dto.channel.toLowerCase()} identifier`);
    // Unknown identifiers go through the same cooldown and hourly cap, so a 429 doesn't confirm an account.
    await this.otp.send(
      dto.channel,
      dto.identifier,
      user ? (user.name.split(' ')[0] ?? user.name) : null,
      ip,
    );
    return {
      message:
        dto.channel === 'EMAIL'
          ? 'If this email belongs to a team member, a code is on its way.'
          : 'If this number belongs to a team member, a code is on its way.',
    };
  }

  async verifyOtp(dto: VerifyOtpDto, res: Response, client: { ip?: string; userAgent?: string }) {
    const user = await this.findUser(dto.channel, dto.identifier);
    if (!user) throw new UnauthorizedException('That code is not right');
    await this.otp.verify(dto.channel, dto.identifier, dto.code);
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    await this.tokens.issue(updated, res, client);
    return { user: toSessionUser(updated) };
  }

  async refresh(
    refresh: string | undefined,
    res: Response,
    client: { ip?: string; userAgent?: string },
  ) {
    const user = await this.tokens.rotate(refresh, res, client);
    return { user: toSessionUser(user) };
  }

  async logout(refresh: string | undefined, res: Response) {
    await this.tokens.revoke(refresh);
    this.tokens.clear(res);
    return { ok: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Sign in to continue');
    return toSessionUser(user);
  }

  /** Nightly: otp_codes and sessions otherwise grow forever. A day's margin keeps the hourly OTP cap exact. */
  @Cron('0 30 3 * * *', { name: 'auth-cleanup', timeZone: 'Asia/Kolkata' })
  async purgeStaleAuthRecords() {
    await withAdvisoryLock(this.prisma, 'auth:cleanup', this.logger, async () => {
      const cutoff = new Date(Date.now() - 86_400_000);
      const otps = await this.otp.purgeStale(cutoff);
      const sessions = await this.tokens.purgeExpired(cutoff);
      if (otps.count || sessions.count)
        this.logger.log(
          `Auth cleanup: removed ${otps.count} sign-in codes and ${sessions.count} expired sessions`,
        );
    });
  }
}
