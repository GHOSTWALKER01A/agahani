import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import type { Env } from '../../core/config/env';

export interface SmsSendResult {
  messageId: string;
  simulated: boolean;
}

type TwilioClient = ReturnType<typeof twilio>;

/** `exhausted`: five wrong checks, after which Twilio refuses the number until the code expires. */
export type VerificationResult = 'approved' | 'wrong' | 'expired' | 'exhausted';

const TIMEOUT_MS = 10_000;
const MAX_CHECK_ATTEMPTS = 60202;

/**
 * SMS via Twilio. Two modes:
 *  - Twilio Verify (TWILIO_VERIFY_SERVICE_SID): Twilio generates and checks OTPs. The service must use
 *    6-digit codes that last OTP_TTL_SECONDS (Verify's own default is 10 minutes).
 *  - Programmable Messaging (TWILIO_MESSAGING_SERVICE_SID / TWILIO_FROM_NUMBER): we send our own text;
 *    in India the sender ID and template must be DLT-registered with your telecom operator first.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly client?: TwilioClient;

  constructor(private readonly config: ConfigService<Env, true>) {
    const accountSid = config.get('TWILIO_ACCOUNT_SID', { infer: true });
    const keySid = config.get('TWILIO_API_KEY_SID', { infer: true });
    const secret = keySid
      ? config.get('TWILIO_API_KEY_SECRET', { infer: true })
      : config.get('TWILIO_AUTH_TOKEN', { infer: true });
    if (accountSid && secret)
      this.client = twilio(keySid ?? accountSid, secret, { accountSid, timeout: TIMEOUT_MS });
  }

  private e164(phone10: string) {
    return `+91${phone10}`;
  }

  get usesVerify(): boolean {
    return Boolean(this.client && this.config.get('TWILIO_VERIFY_SERVICE_SID', { infer: true }));
  }

  get canMessage(): boolean {
    return Boolean(
      this.client &&
      (this.config.get('TWILIO_MESSAGING_SERVICE_SID', { infer: true }) ||
        this.config.get('TWILIO_FROM_NUMBER', { infer: true })),
    );
  }

  async send(phone10: string, body: string): Promise<SmsSendResult> {
    if (!this.client || !this.canMessage) {
      if (this.config.get('NODE_ENV', { infer: true }) === 'production')
        throw new Error('Twilio messaging is not configured');
      const simId = `sms-sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      this.logger.warn(`[dev] Twilio not configured. SMS to +91${phone10}: ${body}`);
      return { messageId: simId, simulated: true };
    }
    const messagingServiceSid = this.config.get('TWILIO_MESSAGING_SERVICE_SID', { infer: true });
    const msg = await this.client.messages.create({
      to: this.e164(phone10),
      body,
      ...(messagingServiceSid
        ? { messagingServiceSid }
        : { from: this.config.get('TWILIO_FROM_NUMBER', { infer: true })! }),
    });
    return { messageId: msg.sid ?? `sms-${Date.now()}`, simulated: false };
  }

  async startVerification(phone10: string): Promise<void> {
    const serviceSid = this.config.get('TWILIO_VERIFY_SERVICE_SID', { infer: true })!;
    await this.client!.verify.v2.services(serviceSid).verifications.create({
      to: this.e164(phone10),
      channel: 'sms',
    });
  }

  /** Throws if Twilio could not check the code (outage, timeout, bad credentials): that is not "wrong". */
  async checkVerification(phone10: string, code: string): Promise<VerificationResult> {
    const serviceSid = this.config.get('TWILIO_VERIFY_SERVICE_SID', { infer: true })!;
    try {
      const check = await this.client!.verify.v2.services(serviceSid).verificationChecks.create({
        to: this.e164(phone10),
        code,
      });
      if (check.status === 'approved') return 'approved';
      return check.status === 'pending' ? 'wrong' : 'expired';
    } catch (err) {
      const { status, code: twilioCode } = err as { status?: number; code?: number };
      if (twilioCode === MAX_CHECK_ATTEMPTS) return 'exhausted';
      // Twilio deletes a verification once it has expired, been approved or run out of attempts. A
      // wrong service SID is also a 404, so leave a trace.
      if (status === 404) {
        this.logger.warn('Twilio Verify has no open code for this number');
        return 'expired';
      }
      throw err;
    }
  }
}
