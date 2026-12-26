import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Env } from '../../core/config/env';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter?: Transporter;
  private readonly from: string;

  constructor(private readonly config: ConfigService<Env, true>) {
    this.from = config.get('MAIL_FROM', { infer: true });
    const host = config.get('SMTP_HOST', { infer: true });
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: config.get('SMTP_PORT', { infer: true }),
        secure: config.get('SMTP_SECURE', { infer: true }),
        // Nodemailer waits minutes by default; a sign-in code that late is useless.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
        auth: config.get('SMTP_USER', { infer: true })
          ? {
              user: config.get('SMTP_USER', { infer: true })!,
              pass: config.get('SMTP_PASS', { infer: true }) ?? '',
            }
          : undefined,
      });
    }
  }

  get isConfigured() {
    return Boolean(this.transporter);
  }

  async send(to: string, message: { subject: string; text: string; html?: string }): Promise<void> {
    if (!this.transporter) {
      if (this.config.get('NODE_ENV', { infer: true }) === 'production')
        throw new Error('SMTP is not configured');
      this.logger.warn(
        `[dev] SMTP not configured. Email to ${to}: ${message.subject}\n${message.text}`,
      );
      return;
    }
    await this.transporter.sendMail({ from: this.from, to, ...message });
  }
}
