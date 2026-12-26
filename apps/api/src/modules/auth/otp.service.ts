import { setTimeout as sleep } from 'node:timers/promises';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleDestroy,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { OtpChannel } from '@prisma/client';
import type { Env } from '../../core/config/env';
import { PrismaService } from '../../core/database/prisma.service';
import { lockForTransaction } from '../../core/database/transaction-lock';
import { CryptoService } from '../../core/security/crypto.service';
import { describeDeliveryError, isTemporary } from '../../integrations/messaging/delivery-error';
import { MailService } from '../../integrations/messaging/mail.service';
import { SmsService, type VerificationResult } from '../../integrations/messaging/sms.service';
import { otpEmail, otpSms } from '../../integrations/messaging/templates';

const TWILIO_VERIFY_MARKER = 'twilio-verify';
const HOUR_MS = 3_600_000;
const RETRY_DELAY_MS = 1_000;
const SHUTDOWN_WAIT_MS = 10_000;
/**
 * The least time a refused code takes when Twilio Verify checks codes. Only real accounts reach
 * Twilio, so without it a fast "not right" would mean "no such account".
 */
const REFUSAL_MIN_MS = 800;

const EXPIRED = 'This code has expired or was already used. Request a new one.';

@Injectable()
export class OtpService implements OnModuleDestroy {
  private readonly logger = new Logger(OtpService.name);
  private readonly deliveries = new Set<Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly mail: MailService,
    private readonly sms: SmsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Lets codes that are being sent leave before a deploy stops the process. */
  async onModuleDestroy() {
    await Promise.race([
      Promise.all(this.deliveries),
      sleep(SHUTDOWN_WAIT_MS, undefined, { ref: false }),
    ]);
  }

  /** Channels that can deliver a code. Outside production both work: unsent codes are logged. */
  get channels(): OtpChannel[] {
    const production = this.config.get('NODE_ENV', { infer: true }) === 'production';
    const channels: OtpChannel[] = [];
    if (!production || this.mail.isConfigured) channels.push('EMAIL');
    if (!production || this.sms.usesVerify || this.sms.canMessage) channels.push('SMS');
    return channels;
  }

  get resendCooldownSeconds() {
    return this.config.get('OTP_RESEND_COOLDOWN_SECONDS', { infer: true });
  }

  /**
   * Issues a code for `target`. `recipientName` is null when no active account matches: the same
   * limits still apply and a row is still written (its code is never delivered and never right), so
   * neither this answer nor a later wrong guess reveals which identifiers are staff accounts.
   */
  async send(channel: OtpChannel, target: string, recipientName: string | null, ip?: string) {
    if (!this.channels.includes(channel))
      throw new ServiceUnavailableException(
        `Sign-in by ${channel === 'SMS' ? 'SMS' : 'email'} is not available. Use your ${channel === 'SMS' ? 'email' : 'mobile number'} instead.`,
      );

    if (recipientName === null) {
      await this.record(channel, target, this.crypto.token(16), ip);
      return;
    }
    const fixedCode = this.fixedDevCode(target);
    if (this.twilioChecks(channel) && !fixedCode) {
      await this.record(channel, target, null, ip);
      this.deliver(channel, target, () => this.sms.startVerification(target));
      return;
    }

    const code = fixedCode ?? this.crypto.otp();
    await this.record(channel, target, code, ip);
    if (fixedCode) {
      this.logger.warn(`[dev] Fixed sign-in code for ${target}: ${code}`);
      return;
    }
    // Without SMTP or Twilio, outside production, these log the message instead of sending it.
    const minutes = Math.round(this.config.get('OTP_TTL_SECONDS', { infer: true }) / 60);
    this.deliver(channel, target, () =>
      channel === 'EMAIL'
        ? this.mail.send(target, otpEmail({ name: recipientName, code, minutes }))
        : this.sms.send(target, otpSms(code, minutes)),
    );
  }

  /** Resolves if `code` is right and uses it up. Every refusal reads the same for unknown accounts. */
  async verify(channel: OtpChannel, target: string, code: string) {
    const started = Date.now();
    const maxAttempts = this.config.get('OTP_MAX_ATTEMPTS', { infer: true });
    // The newest code only, used or not. Skipping used ones would revive the code it replaced.
    const otp = await this.prisma.otpCode.findFirst({
      where: { channel, target },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp || otp.consumedAt || otp.expiresAt <= new Date())
      throw new UnauthorizedException(EXPIRED);

    // Reserve the attempt before checking the code. The conditional UPDATE is atomic in Postgres, so
    // parallel guesses can't all read `attempts < max` and get more tries than OTP_MAX_ATTEMPTS allows.
    const reserved = await this.prisma.otpCode.updateManyAndReturn({
      where: { id: otp.id, consumedAt: null, attempts: { lt: maxAttempts } },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
    const attempt = reserved[0]?.attempts;
    if (attempt === undefined)
      throw new UnauthorizedException(this.exhausted(channel, otp.expiresAt));

    let result: VerificationResult;
    if (otp.codeHash === TWILIO_VERIFY_MARKER) {
      result = await this.sms.checkVerification(target, code).catch(async (err: unknown) => {
        // Twilio could not say whether the code is right, so this was not a wrong attempt.
        await this.prisma.otpCode.update({
          where: { id: otp.id },
          data: { attempts: { decrement: 1 } },
        });
        this.logger.error(`Checking a sign-in code failed: ${describeDeliveryError(err)}`);
        throw new ServiceUnavailableException(
          'We could not check the code just now. Wait a moment and try the same code again.',
        );
      });
    } else {
      const right = this.crypto.safeEqualHex(otp.codeHash, this.crypto.hashOtp(code, target));
      result = right ? 'approved' : 'wrong';
    }

    if (result !== 'approved') {
      if (this.twilioChecks(channel))
        await sleep(Math.max(0, REFUSAL_MIN_MS - (Date.now() - started)));
      if (result === 'expired') throw new UnauthorizedException(EXPIRED);
      const left = result === 'exhausted' ? 0 : maxAttempts - attempt;
      throw new UnauthorizedException(
        left > 0
          ? `That code is not right. ${left} attempt${left === 1 ? '' : 's'} left.`
          : this.exhausted(channel, otp.expiresAt),
      );
    }

    // Single use: only one of several parallel correct submissions may consume the code.
    const consumed = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) throw new UnauthorizedException(EXPIRED);
  }

  /** Drops sign-in codes once they can no longer affect verification or the hourly cap. */
  purgeStale(olderThan: Date) {
    return this.prisma.otpCode.deleteMany({ where: { createdAt: { lt: olderThan } } });
  }

  /** Whether Twilio Verify, not this API, creates and checks the codes of this channel. */
  private twilioChecks(channel: OtpChannel) {
    return channel === 'SMS' && this.sms.usesVerify;
  }

  /** Development or test deterministic code; never active in production. */
  private fixedDevCode(target: string): string | undefined {
    const nodeEnv = this.config.get('NODE_ENV', { infer: true });
    if (nodeEnv === 'test') return this.config.get('OTP_FIXED_CODE', { infer: true });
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

  /**
   * Checks the cooldown and hourly cap, then saves the code (null when Twilio Verify owns it). Both
   * happen under one lock per target, so parallel requests can't all pass the check.
   */
  private async record(channel: OtpChannel, target: string, code: string | null, ip?: string) {
    const maxPerHour = this.config.get('OTP_MAX_PER_HOUR', { infer: true });
    const ttlMs = this.config.get('OTP_TTL_SECONDS', { infer: true }) * 1000;
    await this.prisma.$transaction(async (tx) => {
      await lockForTransaction(tx, `otp:${channel}:${target}`);
      const now = Date.now();
      const recent = await tx.otpCode.findMany({
        where: { channel, target, createdAt: { gt: new Date(now - HOUR_MS) } },
        orderBy: { createdAt: 'desc' },
        take: maxPerHour,
      });
      const last = recent[0];
      const cooldownMs = last
        ? last.createdAt.getTime() + this.resendCooldownSeconds * 1000 - now
        : 0;
      if (cooldownMs > 0)
        throw tooManyCodes(cooldownMs, (wait) => `Wait ${wait} before requesting another code`);
      const oldest = recent[maxPerHour - 1];
      if (oldest)
        throw tooManyCodes(
          oldest.createdAt.getTime() + HOUR_MS - now,
          (wait) => `Too many codes requested. Try again in ${wait}.`,
        );

      // Until it expires or is used, Twilio Verify sends the same code again and keeps counting its
      // attempts. Match that here, or the attempts left and the expiry shown would be wrong.
      const running =
        this.twilioChecks(channel) && last && !last.consumedAt && last.expiresAt.getTime() > now
          ? last
          : undefined;
      if (running && running.attempts >= this.config.get('OTP_MAX_ATTEMPTS', { infer: true }))
        throw tooManyCodes(
          running.expiresAt.getTime() - now,
          (wait) => `Too many wrong attempts. Try again in ${wait}.`,
        );
      await tx.otpCode.create({
        data: {
          channel,
          target,
          codeHash: code === null ? TWILIO_VERIFY_MARKER : this.crypto.hashOtp(code, target),
          attempts: running?.attempts ?? 0,
          expiresAt: running?.expiresAt ?? new Date(now + ttlMs),
          ip,
        },
      });
    });
  }

  /** Twilio Verify refuses a new code until the exhausted one expires; our own codes don't. */
  private exhausted(channel: OtpChannel, expiresAt: Date) {
    return this.twilioChecks(channel)
      ? `Too many wrong attempts. Try again in ${waitText(expiresAt.getTime() - Date.now())}.`
      : 'Too many wrong attempts. Request a new code.';
  }

  /**
   * Hands the code to SMTP/Twilio without holding the HTTP response open: a slow or failing provider
   * must not make answers for real accounts look different from answers for unknown ones.
   */
  private deliver(channel: OtpChannel, target: string, op: () => Promise<unknown>) {
    const delivery = op()
      .catch(async (err: unknown) => {
        if (!isTemporary(err)) throw err;
        await sleep(RETRY_DELAY_MS);
        await op();
      })
      .then(
        () => undefined,
        (err: unknown) => {
          const masked =
            channel === 'EMAIL'
              ? target.replace(/^(.).*(@.*)$/, '$1***$2')
              : `******${target.slice(-4)}`;
          this.logger.error(
            `Sign-in code delivery by ${channel} to ${masked} failed: ${describeDeliveryError(err)}`,
          );
        },
      )
      .finally(() => this.deliveries.delete(delivery));
    this.deliveries.add(delivery);
  }
}

function waitText(ms: number) {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  return seconds < 120 ? `${seconds}s` : `${Math.ceil(seconds / 60)} minutes`;
}

function tooManyCodes(ms: number, message: (wait: string) => string) {
  return new HttpException(
    { statusCode: 429, message: message(waitText(ms)), retryAfter: Math.ceil(ms / 1000) },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}
