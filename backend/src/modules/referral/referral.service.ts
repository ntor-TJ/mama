import { Injectable } from '@nestjs/common';
import {
  ActorType,
  ChallengeStatus,
  EntitlementSource,
  ReferralStatus,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { QueueService, Topic } from '../../infra/queue/queue.service';
import { ConfigStoreService } from '../config-store/config-store.service';
import { EntitlementService } from '../entitlement/entitlement.service';
import { FraudService } from '../fraud/fraud.service';
import { AuditService } from '../audit/audit.service';
import { AppError, ErrorCode } from '../../common/errors/app-error';
import { ShareIntentDto } from './dto';

/**
 * Growth engine (Sprint 5, FRD §7 & §19.2, ENT-*, GR-*, AF-*).
 * - 5 valid share intents → one free day (share_challenge).
 * - Verified referral (referee OTP + first session) → bonus day to referrer.
 * Anti-abuse: share cooldown, self-referral block, duplicate-device checks.
 */
@Injectable()
export class ReferralService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly queue: QueueService,
    private readonly configStore: ConfigStoreService,
    private readonly entitlement: EntitlementService,
    private readonly fraud: FraudService,
    private readonly audit: AuditService,
  ) {}

  private async ensureChallenge(riderId: string) {
    const cfg = await this.configStore.get();
    let challenge = await this.prisma.shareChallenge.findFirst({
      where: { riderId, status: ChallengeStatus.in_progress },
    });
    if (!challenge) {
      challenge = await this.prisma.shareChallenge.create({
        data: {
          riderId,
          requiredShareCount: cfg.shareChallengeRequiredCount,
        },
      });
    }
    return challenge;
  }

  async challengeStatus(riderId: string) {
    const challenge = await this.ensureChallenge(riderId);
    const ent = await this.entitlement.status(riderId);
    return {
      valid: challenge.validShareCount,
      required: challenge.requiredShareCount,
      status: challenge.status,
      completedAt: challenge.completedAt,
      entitlement: ent,
    };
  }

  /** Record a user-initiated share; enforce cooldown; advance the challenge. */
  async recordShareIntent(
    riderId: string,
    dto: ShareIntentDto,
    ctx: { requestId?: string },
  ) {
    const cfg = await this.configStore.get();

    // Idempotency: repeated submit with same key returns the original outcome.
    if (dto.idempotencyKey) {
      const existing = await this.prisma.shareIntentEvent.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });
      if (existing) return this.challengeStatus(riderId);
    }

    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    const referralCode = rider?.referralCode ?? riderId;

    // Cooldown (anti-abuse AF-001): shares within the cooldown window don't count.
    const cooldownKey = `share:cooldown:${riderId}`;
    const onCooldown = await this.redis.exists(cooldownKey);

    let validFlag = true;
    let invalidReason: string | null = null;
    if (onCooldown) {
      validFlag = false;
      invalidReason = 'cooldown';
    }

    await this.prisma.shareIntentEvent.create({
      data: {
        riderId,
        referralCode,
        channel: dto.channel ?? null,
        templateVersion: dto.templateVersion ?? null,
        idempotencyKey: dto.idempotencyKey ?? null,
        validFlag,
        invalidReason,
      },
    });
    this.queue.enqueue(Topic.SHARE_INTENT, { riderId });

    if (!validFlag) {
      return this.challengeStatus(riderId);
    }

    await this.redis.set(cooldownKey, '1', cfg.shareCooldownSeconds);

    // Advance challenge; grant on completion.
    const challenge = await this.ensureChallenge(riderId);
    const newCount = challenge.validShareCount + 1;
    if (newCount >= challenge.requiredShareCount && challenge.status === ChallengeStatus.in_progress) {
      const grant = await this.entitlement.grant({
        riderId,
        source: EntitlementSource.share_challenge,
        hours: cfg.shareChallengeCreditHours,
        sourceEventId: challenge.id,
        reason: 'share_challenge_completed',
        requestId: ctx.requestId,
      });
      await this.prisma.shareChallenge.update({
        where: { id: challenge.id },
        data: {
          validShareCount: newCount,
          status: ChallengeStatus.completed,
          completedAt: new Date(),
          entitlementId: grant.id,
        },
      });
    } else {
      await this.prisma.shareChallenge.update({
        where: { id: challenge.id },
        data: { validShareCount: newCount },
      });
    }

    return this.challengeStatus(riderId);
  }

  /** Attribution on install/click — maps a referral code to a device. */
  async resolve(code: string, installId: string) {
    const referrer = await this.prisma.rider.findUnique({ where: { referralCode: code } });
    await this.prisma.referralAttribution.create({
      data: {
        referralCode: code,
        referrerId: referrer?.id ?? null,
        referredInstallId: installId,
        clickAt: new Date(),
        installAt: new Date(),
        status: referrer ? 'installed' : 'unknown_code',
      },
    });
    return { resolved: !!referrer };
  }

  /**
   * Called by the system when a referred rider completes OTP + first session.
   * Grants the referrer a verified-referral bonus (GR-005) subject to anti-abuse.
   */
  async activate(
    refereeRiderId: string,
    ctx: { installId?: string; deviceHash?: string; requestId?: string },
  ) {
    const attribution = await this.prisma.referralAttribution.findFirst({
      where: { referredRiderId: refereeRiderId },
      orderBy: { createdAt: 'desc' },
    });
    const attributionByInstall = attribution
      ? null
      : ctx.installId
        ? await this.prisma.referralAttribution.findFirst({
            where: { referredInstallId: ctx.installId },
            orderBy: { createdAt: 'desc' },
          })
        : null;
    const attr = attribution ?? attributionByInstall;
    if (!attr || !attr.referrerId) return { activated: false, reason: 'no_attribution' };

    // AF-002: self-referral block.
    if (attr.referrerId === refereeRiderId) {
      await this.fraud.raise({
        riderId: refereeRiderId,
        signalType: 'self_referral',
        severity: 'high',
        evidence: { referrerId: attr.referrerId },
      });
      throw new AppError(ErrorCode.SELF_REFERRAL, 'Self-referral is not allowed', 400);
    }

    // AF-002: duplicate device — same device_hash already used by referrer's tree.
    if (ctx.deviceHash) {
      const dupe = await this.prisma.riderDevice.findFirst({
        where: { deviceHash: ctx.deviceHash, riderId: attr.referrerId },
      });
      if (dupe) {
        await this.fraud.raise({
          riderId: refereeRiderId,
          signalType: 'duplicate_device',
          severity: 'high',
          evidence: { referrerId: attr.referrerId, deviceHash: ctx.deviceHash },
        });
        // Create a fraud-blocked referral; do not grant credit.
        await this.upsertReferral(attr.referrerId, refereeRiderId, attr.referralCode, ReferralStatus.fraud_blocked);
        throw new AppError(ErrorCode.DUPLICATE_DEVICE, 'Duplicate device detected', 400);
      }
    }

    const cfg = await this.configStore.get();
    const referral = await this.upsertReferral(
      attr.referrerId,
      refereeRiderId,
      attr.referralCode,
      ReferralStatus.verified_active,
    );

    await this.prisma.referralAttribution.update({
      where: { id: attr.id },
      data: {
        referredRiderId: refereeRiderId,
        otpVerifiedAt: new Date(),
        firstSessionAt: new Date(),
        status: 'activated',
      },
    });

    await this.entitlement.grant({
      riderId: attr.referrerId,
      source: EntitlementSource.verified_referral,
      hours: cfg.verifiedReferralBonusHours,
      sourceEventId: referral.id,
      reason: 'verified_referral',
      requestId: ctx.requestId,
    });

    this.queue.enqueue(Topic.REFERRAL_ACTIVATED, { referrerId: attr.referrerId, refereeRiderId });
    await this.audit.record({
      actorType: ActorType.system,
      action: 'referral.activate',
      targetType: 'rider',
      targetId: attr.referrerId,
      after: { refereeRiderId, referralId: referral.id },
      requestId: ctx.requestId,
    });
    return { activated: true, referrerId: attr.referrerId };
  }

  async status(riderId: string) {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    const [made, verified] = await Promise.all([
      this.prisma.referral.count({ where: { referrerId: riderId } }),
      this.prisma.referral.count({
        where: { referrerId: riderId, status: ReferralStatus.verified_active },
      }),
    ]);
    return {
      referralCode: rider?.referralCode ?? null,
      totalReferred: made,
      verifiedReferred: verified,
      message: 'You unlock more free access when invited riders verify and use the app.',
    };
  }

  private async upsertReferral(
    referrerId: string,
    refereeId: string,
    code: string,
    status: ReferralStatus,
  ) {
    const existing = await this.prisma.referral.findFirst({
      where: { referrerId, refereeId },
    });
    if (existing) {
      return this.prisma.referral.update({
        where: { id: existing.id },
        data: { status, verifiedAt: new Date(), firstSessionAt: new Date() },
      });
    }
    return this.prisma.referral.create({
      data: {
        referrerId,
        refereeId,
        code,
        status,
        verifiedAt: status === ReferralStatus.verified_active ? new Date() : null,
        firstSessionAt: status === ReferralStatus.verified_active ? new Date() : null,
      },
    });
  }
}
