import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../infra/prisma/prisma.service';

/**
 * Runtime configuration + feature flags (FRD AD-017, §19.8 defaults).
 * Values live in the `app_config` table (versioned, audited on change) with a
 * fallback to env defaults. Optional-signal flags default OFF and require a
 * config change (and compliance sign-off) to enable.
 */
export interface RuntimeConfig {
  platformPackages: Record<string, string>;
  shareTemplates: { version: string; text: string }[];
  shareChallengeRequiredCount: number;
  shareChallengeCreditHours: number;
  verifiedReferralBonusHours: number;
  shareCooldownSeconds: number;
  otpCooldownSeconds: number;
  regionPrecision: string;
  earningsRequired: boolean;
  riderDashboardAnalyticsVisibility: string;
  flags: {
    notificationParserEnabled: boolean;
    screenshotUploadEnabled: boolean;
    socialPostProofRequired: boolean;
  };
}

@Injectable()
export class ConfigStoreService implements OnModuleInit {
  private readonly logger = new Logger(ConfigStoreService.name);
  private cache: RuntimeConfig | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly env: ConfigService,
  ) {}

  async onModuleInit() {
    await this.refresh().catch((e) =>
      this.logger.warn(`Config preload skipped: ${e.message}`),
    );
  }

  private defaults(): RuntimeConfig {
    return {
      platformPackages: {
        uber: 'com.ubercab.driver',
        ola: 'com.olacabs.customer',
        rapido: 'com.rapido.passenger',
      },
      shareTemplates: [
        {
          version: 'v1',
          text: 'Join me on Mama — track your rides & earnings across platforms. {link}',
        },
      ],
      shareChallengeRequiredCount: this.env.get<number>('growth.shareChallengeRequiredCount', 5),
      shareChallengeCreditHours: this.env.get<number>('growth.shareChallengeCreditHours', 24),
      verifiedReferralBonusHours: this.env.get<number>('growth.verifiedReferralBonusHours', 24),
      shareCooldownSeconds: this.env.get<number>('growth.shareCooldownSeconds', 60),
      otpCooldownSeconds: this.env.get<number>('otp.resendCooldownSeconds', 30),
      regionPrecision: 'city_zone',
      earningsRequired: false,
      riderDashboardAnalyticsVisibility: 'ride_count_only',
      flags: {
        notificationParserEnabled: this.env.get<boolean>(
          'featureFlags.notificationParserEnabled',
          false,
        ),
        screenshotUploadEnabled: this.env.get<boolean>(
          'featureFlags.screenshotUploadEnabled',
          false,
        ),
        socialPostProofRequired: this.env.get<boolean>(
          'featureFlags.socialPostProofRequired',
          false,
        ),
      },
    };
  }

  /** Reload config from DB, overlaying stored keys on env defaults. */
  async refresh(): Promise<RuntimeConfig> {
    const base = this.defaults();
    try {
      const rows = await this.prisma.appConfig.findMany();
      const merged: Record<string, unknown> = {};
      for (const row of rows) merged[row.key] = row.valueJson;
      this.cache = { ...base, ...deepOverlay(base, merged) };
    } catch {
      this.cache = base;
    }
    return this.cache;
  }

  async get(): Promise<RuntimeConfig> {
    return this.cache ?? (await this.refresh());
  }

  /** Synchronous access to the cached config (after onModuleInit). */
  snapshot(): RuntimeConfig {
    return this.cache ?? this.defaults();
  }

  async flag(name: keyof RuntimeConfig['flags']): Promise<boolean> {
    return (await this.get()).flags[name];
  }
}

function deepOverlay(base: RuntimeConfig, stored: Record<string, unknown>): Partial<RuntimeConfig> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(base) as (keyof RuntimeConfig)[]) {
    if (stored[key] !== undefined) out[key] = stored[key];
  }
  return out as Partial<RuntimeConfig>;
}
