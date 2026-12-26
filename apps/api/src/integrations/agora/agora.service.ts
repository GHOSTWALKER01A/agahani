import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RtcRole, RtcTokenBuilder } from 'agora-token';
import type { VoiceCredentials } from '@agahani/shared';
import type { Env } from '../../core/config/env';

/**
 * Agora voice channels. Both people talk from a browser: Agora can also dial phone numbers, but only
 * for its AI agents (not for a person) and, through its own gateway, only for +1 numbers.
 */
@Injectable()
export class AgoraService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get isConfigured(): boolean {
    return Boolean(
      this.config.get('AGORA_APP_ID', { infer: true }) &&
      this.config.get('AGORA_APP_CERTIFICATE', { infer: true }),
    );
  }

  /** Lets one user into one channel for `ttlSeconds`. Agora then removes them, which ends the call. */
  credentials(channel: string, uid: number, ttlSeconds: number): VoiceCredentials {
    const appId = this.config.get('AGORA_APP_ID', { infer: true });
    const certificate = this.config.get('AGORA_APP_CERTIFICATE', { infer: true });
    if (!appId || !certificate) throw new Error('Agora is not configured');
    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      certificate,
      channel,
      uid,
      RtcRole.PUBLISHER,
      ttlSeconds,
      ttlSeconds,
    );
    return { appId, channel, token, uid };
  }
}
