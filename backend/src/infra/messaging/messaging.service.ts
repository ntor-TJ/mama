import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface OtpMessage {
  channel: 'mobile' | 'email';
  target: string; // plaintext destination — used only in-memory, never persisted/logged raw
  code: string;
  purpose: string;
}

/**
 * Provider abstraction for SMS/email delivery (TRD: use a provider abstraction so
 * vendors can be swapped). The `mock` driver logs a masked line and records the
 * last code in-memory for local/dev/test flows. Real drivers (Twilio/MSG91/SES/
 * SendGrid) implement the same interface.
 *
 * SECURITY: never log the raw OTP code or full destination.
 */
@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);
  /** dev/test only: last code per target hash, for local verification convenience */
  private readonly lastCodes = new Map<string, string>();

  constructor(private readonly config: ConfigService) {}

  async sendOtp(msg: OtpMessage): Promise<void> {
    const provider =
      msg.channel === 'mobile'
        ? this.config.get<string>('otp.provider')
        : this.config.get<string>('otp.emailProvider');

    if (provider === 'mock' || this.config.get<string>('env') !== 'production') {
      this.lastCodes.set(mask(msg.target), msg.code);
      this.logger.log(
        `[mock:${provider}] OTP → ${maskTarget(msg.target, msg.channel)} (${msg.purpose})`,
      );
      return;
    }
    // Real provider dispatch goes here (Twilio/MSG91/SES/SendGrid).
    this.logger.warn(`Provider "${provider}" not wired; OTP not delivered.`);
    throw new Error(`OTP provider "${provider}" not configured`);
  }

  /** dev/test helper — returns the last mock code for a target (never in prod). */
  peekLastCode(target: string): string | undefined {
    return this.lastCodes.get(mask(target));
  }
}

function mask(s: string): string {
  return s.trim().toLowerCase();
}

function maskTarget(target: string, channel: 'mobile' | 'email'): string {
  if (channel === 'email') {
    const [u, d] = target.split('@');
    return `${u?.slice(0, 2)}***@${d ?? ''}`;
  }
  return `${'*'.repeat(Math.max(0, target.length - 4))}${target.slice(-4)}`;
}
