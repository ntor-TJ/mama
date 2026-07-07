export interface AppConfiguration {
  env: string;
  port: number;
  apiPrefix: string;
  defaultTimezone: string;
  databaseUrl: string;
  redisUrl: string;
  jwt: {
    accessSecret: string;
    refreshSecret: string;
    accessTtl: string;
    refreshTtl: string;
    adminSecret: string;
    adminAccessTtl: string;
  };
  crypto: {
    encryptionKey: string;
    hashPepper: string;
  };
  otp: {
    ttlSeconds: number;
    resendCooldownSeconds: number;
    maxAttempts: number;
    provider: string;
    emailProvider: string;
  };
  rateLimits: {
    otpPerHour: number;
    authPerMinute: number;
    sharePerHour: number;
    eventsPerMinute: number;
  };
  featureFlags: {
    notificationParserEnabled: boolean;
    screenshotUploadEnabled: boolean;
    socialPostProofRequired: boolean;
  };
  growth: {
    shareChallengeRequiredCount: number;
    shareChallengeCreditHours: number;
    verifiedReferralBonusHours: number;
    shareCooldownSeconds: number;
  };
  seed: {
    superAdminEmail: string;
    superAdminPassword: string;
  };
}

const bool = (v: string | undefined, def = false) =>
  v === undefined ? def : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
const int = (v: string | undefined, def: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

export default (): AppConfiguration => ({
  env: process.env.NODE_ENV ?? 'development',
  port: int(process.env.PORT, 3000),
  apiPrefix: process.env.API_PREFIX ?? 'v1',
  defaultTimezone: process.env.DEFAULT_TIMEZONE ?? 'Asia/Kolkata',
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev_access_secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev_refresh_secret',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '30d',
    adminSecret: process.env.ADMIN_JWT_SECRET ?? 'dev_admin_secret',
    adminAccessTtl: process.env.ADMIN_ACCESS_TTL ?? '30m',
  },
  crypto: {
    encryptionKey: process.env.PII_ENCRYPTION_KEY ?? '',
    hashPepper: process.env.PII_HASH_PEPPER ?? 'dev_pepper',
  },
  otp: {
    ttlSeconds: int(process.env.OTP_TTL_SECONDS, 300),
    resendCooldownSeconds: int(process.env.OTP_RESEND_COOLDOWN_SECONDS, 30),
    maxAttempts: int(process.env.OTP_MAX_ATTEMPTS, 5),
    provider: process.env.OTP_PROVIDER ?? 'mock',
    emailProvider: process.env.EMAIL_PROVIDER ?? 'mock',
  },
  rateLimits: {
    otpPerHour: int(process.env.RL_OTP_PER_HOUR, 5),
    authPerMinute: int(process.env.RL_AUTH_PER_MINUTE, 10),
    sharePerHour: int(process.env.RL_SHARE_PER_HOUR, 20),
    eventsPerMinute: int(process.env.RL_EVENTS_PER_MINUTE, 120),
  },
  featureFlags: {
    notificationParserEnabled: bool(process.env.FF_NOTIFICATION_PARSER_ENABLED, false),
    screenshotUploadEnabled: bool(process.env.FF_SCREENSHOT_UPLOAD_ENABLED, false),
    socialPostProofRequired: bool(process.env.FF_SOCIAL_POST_PROOF_REQUIRED, false),
  },
  growth: {
    shareChallengeRequiredCount: int(process.env.SHARE_CHALLENGE_REQUIRED_COUNT, 5),
    shareChallengeCreditHours: int(process.env.SHARE_CHALLENGE_CREDIT_HOURS, 24),
    verifiedReferralBonusHours: int(process.env.VERIFIED_REFERRAL_BONUS_HOURS, 24),
    shareCooldownSeconds: int(process.env.SHARE_COOLDOWN_SECONDS, 60),
  },
  seed: {
    superAdminEmail: process.env.SEED_SUPERADMIN_EMAIL ?? 'admin@mama.local',
    superAdminPassword: process.env.SEED_SUPERADMIN_PASSWORD ?? 'ChangeMe!123',
  },
});
