import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import type { Env } from '../../core/config/env';

export interface SmsSendResult {
  messageId: string;
  simulated: boolean;
}

type TwilioClient = ReturnType<typeof twilio>;

/**
 * SMS via Twilio. Two modes:
 *  - Twilio Verify (TWILIO_VERIFY_SERVICE_SID): Twilio generates and checks OTPs and handles India DLT templates.
 *  - Programmable Messaging (TWILIO_MESSAGING_SERVICE_SID / TWILIO_FROM_NUMBER): we send our own text;
 *    in India the sender ID and template must be DLT-registered with your telecom operator first.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly client?: TwilioClient;

  constructor(private readonly config: ConfigService<Env, true>) {
    const sid = config.get('TWILIO_ACCOUNT_SID', { infer: true });
    const token = config.get('TWILIO_AUTH_TOKEN', { infer: true });
    if (sid && token) this.client = twilio(sid, token);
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

  async checkVerification(phone10: string, code: string): Promise<boolean> {
    const serviceSid = this.config.get('TWILIO_VERIFY_SERVICE_SID', { infer: true })!;
    try {
      const check = await this.client!.verify.v2.services(serviceSid).verificationChecks.create({
        to: this.e164(phone10),
        code,
      });
      return check.status === 'approved';
    } catch (e) {
      this.logger.warn(`Twilio Verify check failed: ${(e as Error).message}`);
      return false;
    }
  }
}
