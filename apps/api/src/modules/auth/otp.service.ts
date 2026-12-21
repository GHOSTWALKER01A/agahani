import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { OtpChannel } from '@prisma/client';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { CryptoService } from '../../core/security/crypto.service';
import { MailService } from '../../integrations/messaging/mail.service';
import { SmsService } from '../../integrations/messaging/sms.service';
import { otpEmail, otpSms } from '../../integrations/messaging/templates';

const TWILIO_VERIFY_MARKER = 'twilio-verify';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly mail: MailService,
    private readonly sms: SmsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private get ttlSeconds() {
    return this.config.get('OTP_TTL_SECONDS', { infer: true });
  }

  /** Development or test deterministic code; never active in production. */
  private fixedDevCode(target: string): string | undefined {
    const nodeEnv = this.config.get('NODE_ENV', { infer: true });
    if (nodeEnv === 'test') {
      const testCode = this.config.get('OTP_FIXED_CODE', { infer: true });
      if (testCode) return testCode;
    }
    if (nodeEnv !== 'development') return undefined;
    const targets = this.config
      .get('DEV_FIXED_OTP_TARGETS', { infer: true })
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    return targets.includes(target.toLowerCase())
      ? this.config.get('DEV_FIXED_OTP_CODE', { infer: true })
      : undefined;
  }

  /** Enforces resend cooldown and hourly cap per target. */
  private async assertRateLimits(channel: OtpChannel, target: string) {
    const cooldown = this.config.get('OTP_RESEND_COOLDOWN_SECONDS', { infer: true });
    const maxPerHour = this.config.get('OTP_MAX_PER_HOUR', { infer: true });
    const last = await this.prisma.otpCode.findFirst({
      where: { channel, target },
      orderBy: { createdAt: 'desc' },
    });
    if (last && Date.now() - last.createdAt.getTime() < cooldown * 1000) {
      const retryAfter = Math.ceil(
        (cooldown * 1000 - (Date.now() - last.createdAt.getTime())) / 1000,
      );
      throw new HttpException(
        {
          statusCode: 429,
          message: `Wait ${retryAfter}s before requesting another code`,
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const recent = await this.prisma.otpCode.count({
      where: { channel, target, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
    });
    if (recent >= maxPerHour) {
      throw new HttpException(
        { statusCode: 429, message: 'Too many codes requested. Try again in an hour.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async send(channel: OtpChannel, target: string, recipientName: string, ip?: string) {
    await this.assertRateLimits(channel, target);
    const minutes = Math.round(this.ttlSeconds / 60);
    const expiresAt = new Date(Date.now() + this.ttlSeconds * 1000);

    if (channel === 'SMS' && this.sms.usesVerify) {
      await this.sms.startVerification(target);
      await this.prisma.otpCode.create({
        data: { channel, target, codeHash: TWILIO_VERIFY_MARKER, expiresAt, ip },
      });
      return;
    }

    const code = this.fixedDevCode(target) ?? this.crypto.otp();
    await this.prisma.otpCode.create({
      data: { channel, target, codeHash: this.crypto.hashOtp(code, target), expiresAt, ip },
    });
    if (channel === 'EMAIL') {
      await this.mail.send(target, otpEmail({ name: recipientName, code, minutes }));
    } else {
      await this.sms.send(target, otpSms(code, minutes));
    }
    if (
      this.config.get('NODE_ENV', { infer: true }) === 'development' &&
      !(channel === 'EMAIL' ? this.mail.isConfigured : this.sms.canMessage)
    ) {
      this.logger.warn(`[dev] OTP for ${target}: ${code}`);
    }
  }

  async verify(channel: OtpChannel, target: string, code: string) {
    const otp = await this.prisma.otpCode.findFirst({
      where: { channel, target, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const maxAttempts = this.config.get('OTP_MAX_ATTEMPTS', { infer: true });
    if (!otp || otp.expiresAt < new Date())
      throw new UnauthorizedException('This code has expired. Request a new one.');
    if (otp.attempts >= maxAttempts)
      throw new UnauthorizedException('Too many wrong attempts. Request a new code.');

    let valid: boolean;
    if (otp.codeHash === TWILIO_VERIFY_MARKER) {
      valid = await this.sms.checkVerification(target, code);
    } else {
      valid = this.crypto.safeEqualHex(otp.codeHash, this.crypto.hashOtp(code, target));
    }

    if (!valid) {
      await this.prisma.otpCode.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      const left = maxAttempts - otp.attempts - 1;
      throw new UnauthorizedException(
        left > 0
          ? `That code is not right. ${left} attempt${left === 1 ? '' : 's'} left.`
          : 'Too many wrong attempts. Request a new code.',
      );
    }
    await this.prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
  }
}
