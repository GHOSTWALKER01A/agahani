import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../core/config/env';

export interface WhatsappSendResult {
  messageId: string;
  simulated: boolean;
}

/**
 * Dispatches outbound farmer notifications via Meta WhatsApp Cloud API when
 * WHATSAPP_CLOUD_TOKEN and WHATSAPP_PHONE_NUMBER_ID are configured.
 */
@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  get isConfigured(): boolean {
    return Boolean(
      this.config.get('WHATSAPP_CLOUD_TOKEN', { infer: true }) &&
      this.config.get('WHATSAPP_PHONE_NUMBER_ID', { infer: true }),
    );
  }

  private e164(phone10: string): string {
    const clean = phone10.replace(/\D/g, '');
    return clean.startsWith('91') && clean.length === 12 ? clean : `91${clean.slice(-10)}`;
  }

  async sendText(phone10: string, body: string): Promise<WhatsappSendResult> {
    const token = this.config.get('WHATSAPP_CLOUD_TOKEN', { infer: true });
    const phoneNumberId = this.config.get('WHATSAPP_PHONE_NUMBER_ID', { infer: true });

    if (!token || !phoneNumberId) {
      if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
        throw new Error('WhatsApp Cloud API credentials are not configured');
      }
      const simId = `wa-sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      this.logger.warn(
        `[dev] WhatsApp Cloud not configured. Simulated message to +${this.e164(phone10)} (${simId})`,
      );
      return { messageId: simId, simulated: true };
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: this.e164(phone10),
          type: 'text',
          text: { preview_url: false, body },
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`WhatsApp Cloud HTTP ${res.status}: ${errText.slice(0, 180)}`);
    }

    const payload = (await res.json()) as { messages?: { id?: string }[] };
    const messageId = payload.messages?.[0]?.id ?? `wa-${Date.now()}`;
    return { messageId, simulated: false };
  }
}
