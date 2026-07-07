import {
  PrismaClient,
  AdminRole,
  ConsentKind,
  EntitlementSource,
  EntitlementStatus,
  Platform,
  RideSessionStatus,
  RiderStatus,
  EarningsSource,
  Prisma,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { createHmac, randomBytes } from 'crypto';

const prisma = new PrismaClient();

// Mirror CryptoService hashing so seeded lookups match runtime (dev pepper).
const pepper = process.env.PII_HASH_PEPPER ?? 'dev_hash_pepper_change_me';
const hash = (v: string) => createHmac('sha256', pepper).update(v.trim().toLowerCase()).digest('hex');
const encFallback = (v: string) => `seed.${Buffer.from(v).toString('base64')}`;

async function main() {
  console.log('Seeding Mama dev data…');

  // ── Consent versions ──
  await prisma.consentVersion.createMany({
    data: [
      { kind: ConsentKind.terms, version: '1.0', language: 'en', textHash: hash('terms-1.0'), effectiveAt: new Date('2026-07-01') },
      { kind: ConsentKind.privacy, version: '1.0', language: 'en', textHash: hash('privacy-1.0'), effectiveAt: new Date('2026-07-01'), url: 'https://mama.example/privacy' },
    ],
    skipDuplicates: true,
  });

  // ── Super admin (password + TOTP MFA) ──
  const adminEmail = (process.env.SEED_SUPERADMIN_EMAIL ?? 'admin@mama.local').toLowerCase();
  const adminPassword = process.env.SEED_SUPERADMIN_PASSWORD ?? 'ChangeMe!123';
  const mfaSecret = authenticator.generateSecret();
  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      passwordHash: await argon2.hash(adminPassword),
      role: AdminRole.super_admin,
      mfaEnabled: true,
      mfaSecret,
    },
    update: {},
  });
  const otpauth = authenticator.keyuri(adminEmail, 'Mama Admin', mfaSecret);
  console.log(`  Super admin: ${adminEmail}  /  ${adminPassword}`);
  console.log(`  MFA secret : ${mfaSecret}`);
  console.log(`  MFA otpauth: ${otpauth}`);
  console.log(`  MFA code now: ${authenticator.generate(mfaSecret)}`);

  // Additional role samples
  for (const [email, role] of [
    ['ops@mama.local', AdminRole.ops_admin],
    ['growth@mama.local', AdminRole.growth_admin],
    ['analyst@mama.local', AdminRole.data_analyst],
    ['support@mama.local', AdminRole.support],
  ] as const) {
    await prisma.adminUser.upsert({
      where: { email },
      create: {
        email,
        passwordHash: await argon2.hash(adminPassword),
        role,
        mfaEnabled: false,
      },
      update: {},
    });
  }

  // ── App config defaults (FRD §19.8) ──
  const configs: { key: string; value: Prisma.InputJsonValue }[] = [
    { key: 'shareChallengeRequiredCount', value: 5 },
    { key: 'shareChallengeCreditHours', value: 24 },
    { key: 'verifiedReferralBonusHours', value: 24 },
    { key: 'earningsRequired', value: false },
    { key: 'regionPrecision', value: 'city_zone' },
    {
      key: 'platformPackages',
      value: { uber: 'com.ubercab.driver', ola: 'com.olacabs.customer', rapido: 'com.rapido.passenger' },
    },
  ];
  for (const c of configs) {
    await prisma.appConfig.upsert({
      where: { key: c.key },
      create: { key: c.key, valueJson: c.value },
      update: {},
    });
  }

  // ── Regions ──
  const regions = await Promise.all(
    [
      { city: 'Bengaluru', zone: 'HSR Layout', geohash: 'tdr1y' },
      { city: 'Bengaluru', zone: 'Koramangala', geohash: 'tdr1z' },
      { city: 'Hyderabad', zone: 'Gachibowli', geohash: 'tdz2p' },
    ].map((r) =>
      prisma.region.create({ data: { country: 'IN', state: null, ...r, geohashPrecision: 5 } }),
    ),
  );

  // ── Sample riders + rides + earnings (analytics fixtures) ──
  const platforms = [Platform.uber, Platform.ola, Platform.rapido];
  for (let i = 0; i < 6; i++) {
    const mobile = `+9198765${String(43210 + i)}`;
    const email = `rider${i}@example.com`;
    const rider = await prisma.rider.create({
      data: {
        name: `Test Rider ${i}`,
        mobileHash: hash(mobile),
        mobileEncrypted: encFallback(mobile),
        emailHash: hash(email),
        emailEncrypted: encFallback(email),
        city: i % 2 === 0 ? 'Bengaluru' : 'Hyderabad',
        vehicleType: i % 3 === 0 ? 'bike' : 'auto',
        status: RiderStatus.active,
        mobileVerifiedAt: new Date(),
        emailVerifiedAt: new Date(),
        referralCode: `MAMA${1000 + i}`,
      },
    });

    // one active entitlement
    await prisma.entitlement.create({
      data: {
        riderId: rider.id,
        source: EntitlementSource.signup_verified,
        startAt: new Date(),
        endAt: new Date(Date.now() + 24 * 3600 * 1000),
        status: EntitlementStatus.active,
        reason: 'seed',
      },
    });

    const rides = 3 + (i % 4);
    for (let r = 0; r < rides; r++) {
      const platform = platforms[(i + r) % platforms.length];
      const region = regions[(i + r) % regions.length];
      const start = new Date(Date.now() - (r + 1) * 3600 * 1000);
      const end = new Date(start.getTime() + 25 * 60 * 1000);
      const session = await prisma.rideSession.create({
        data: {
          riderId: rider.id,
          platform,
          startAt: start,
          endAt: end,
          startRegionId: region.id,
          endRegionId: region.id,
          locationSource: 'coarse',
          status: RideSessionStatus.completed,
          idempotencyKey: `seed-${rider.id}-${r}-start`,
          endIdempotencyKey: `seed-${rider.id}-${r}-end`,
        },
      });
      await prisma.earningsEntry.create({
        data: {
          sessionId: session.id,
          riderId: rider.id,
          platform,
          serviceDate: start,
          amount: new Prisma.Decimal(80 + ((i * 13 + r * 7) % 220)),
          currency: 'INR',
          source: EarningsSource.manual,
          regionId: region.id,
          idempotencyKey: `seed-${rider.id}-${r}-earn`,
        },
      });
    }
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
