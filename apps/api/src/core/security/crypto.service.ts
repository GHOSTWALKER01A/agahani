import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import type { Env } from '../config/env';

/** AES-256-GCM field cipher shared by CryptoService and database seeding. */
export function encryptFieldCiphertext(plain: string, key: Buffer, version = 'v1'): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    version,
    iv.toString('base64url'),
    tag.toString('base64url'),
    ct.toString('base64url'),
  ].join('.');
}

@Injectable()
export class CryptoService {
  private readonly keyring = new Map<string, Buffer>();
  private readonly activeVersion: string;
  private readonly pepper: string;

  constructor(config: ConfigService<Env, true>) {
    const v1 = config.get('FIELD_ENCRYPTION_KEY', { infer: true });
    this.keyring.set('v1', Buffer.from(v1, 'base64'));

    const v2 = config.get('FIELD_ENCRYPTION_KEY_V2', { infer: true });
    if (v2) {
      this.keyring.set('v2', Buffer.from(v2, 'base64'));
      this.activeVersion = 'v2';
    } else {
      this.activeVersion = 'v1';
    }

    this.pepper = config.get('OTP_PEPPER', { infer: true });
  }

  /** AES-256-GCM with active key version (v2 when configured, else v1). */
  encrypt(plain: string): string {
    return encryptFieldCiphertext(plain, this.keyring.get(this.activeVersion)!, this.activeVersion);
  }

  /** Decrypts any supported key version in the keyring (enables zero-downtime key rotation). */
  decrypt(payload: string): string {
    const [version, iv, tag, ct] = payload.split('.');
    const key = version ? this.keyring.get(version) : undefined;
    if (!key || !iv || !tag || !ct)
      throw new Error('Unsupported ciphertext format or missing key version');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(ct, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  needsReencryption(payload: string): boolean {
    const [version] = payload.split('.');
    return version !== this.activeVersion;
  }

  sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  hashOtp(code: string, target: string): string {
    return createHmac('sha256', this.pepper).update(`${target}:${code}`).digest('hex');
  }

  safeEqualHex(a: string, b: string): boolean {
    const ab = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    return ab.length === bb.length && timingSafeEqual(ab, bb);
  }

  otp(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  /** A token that only someone holding both `token` and `salt` can compute. */
  deriveToken(token: string, salt: string): string {
    return createHmac('sha256', salt).update(token).digest('base64url');
  }

  token(bytes = 48): string {
    return randomBytes(bytes).toString('base64url');
  }
}
