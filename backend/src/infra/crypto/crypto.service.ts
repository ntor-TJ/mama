import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'crypto';

/**
 * Centralizes PII handling (ADR 0004):
 *  - encrypt/decrypt: AES-256-GCM for values we must recover (mobile/email).
 *  - hash: HMAC-SHA256 with a server pepper for lookup/dedup (deterministic).
 *  - hashSecret/verifySecret: for OTP codes and app-lock secrets (with per-value salt).
 *
 * Keys come from env/secrets manager. Never log plaintext PII, OTPs, or secrets.
 */
@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);
  private readonly key: Buffer;
  private readonly pepper: string;

  constructor(private readonly config: ConfigService) {
    const b64 = this.config.get<string>('crypto.encryptionKey') ?? '';
    let key = Buffer.from(b64, 'base64');
    if (key.length !== 32) {
      this.logger.warn(
        'PII_ENCRYPTION_KEY is not a 32-byte base64 key; deriving a dev fallback. Set a real key in production.',
      );
      key = createHmac('sha256', 'mama-dev-fallback').update(b64 || 'dev').digest();
    }
    this.key = key;
    this.pepper = this.config.get<string>('crypto.hashPepper') ?? 'dev_pepper';
  }

  /** AES-256-GCM encrypt → "iv.tag.ciphertext" (all base64). */
  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv.toString('base64'), tag.toString('base64'), ct.toString('base64')].join('.');
  }

  decrypt(payload: string): string {
    const [ivB64, tagB64, ctB64] = payload.split('.');
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ct = Buffer.from(ctB64, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
  }

  /** Deterministic HMAC hash for lookup/dedup (same input → same hash). */
  hash(value: string): string {
    return createHmac('sha256', this.pepper)
      .update(value.trim().toLowerCase())
      .digest('hex');
  }

  /** Salted hash for secrets (OTP codes, app-lock secrets) → "salt.hash". */
  hashSecret(secret: string): string {
    const salt = randomBytes(16).toString('hex');
    const h = createHmac('sha256', this.pepper).update(salt + secret).digest('hex');
    return `${salt}.${h}`;
  }

  verifySecret(secret: string, stored: string): boolean {
    const [salt, h] = stored.split('.');
    if (!salt || !h) return false;
    const check = createHmac('sha256', this.pepper).update(salt + secret).digest('hex');
    const a = Buffer.from(h);
    const b = Buffer.from(check);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}
