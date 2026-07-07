import { Injectable } from '@nestjs/common';
import { ActorType, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { AuditService } from '../audit/audit.service';
import { EntitlementService } from '../entitlement/entitlement.service';
import { AppLockService } from '../auth/app-lock.service';
import { AdminPrincipal } from '../../common/auth/principal';
import { AppError } from '../../common/errors/app-error';
import { paginate } from '../../common/dto/pagination.dto';

export interface RiderSearchFilter {
  q?: string; // mobile/email plaintext for hash lookup, or rider id / referral code
  city?: string;
  status?: string;
  skip: number;
  take: number;
  page: number;
  pageSize: number;
}

/**
 * Admin rider operations (Sprint 6, FRD AD-007/008/011/012).
 * Every rider-level view and mutation is audited (dev guideline). Lookups use
 * hashed mobile/email — plaintext is only hashed transiently for search.
 */
@Injectable()
export class AdminRiderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly entitlement: EntitlementService,
    private readonly appLock: AppLockService,
  ) {}

  async search(filter: RiderSearchFilter, admin: AdminPrincipal, requestId?: string) {
    const where: Prisma.RiderWhereInput = {};
    if (filter.city) where.city = { contains: filter.city, mode: 'insensitive' };
    if (filter.status) where.status = filter.status as Prisma.RiderWhereInput['status'];
    if (filter.q) {
      const q = filter.q.trim();
      const or: Prisma.RiderWhereInput[] = [
        { id: q },
        { referralCode: q.toUpperCase() },
      ];
      // If it looks like a phone/email, add hash lookups.
      if (/^\+?[0-9]{8,15}$/.test(q)) or.push({ mobileHash: this.crypto.hash(q) });
      if (q.includes('@')) or.push({ emailHash: this.crypto.hash(q) });
      where.OR = or;
    }

    const [rows, total] = await Promise.all([
      this.prisma.rider.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: filter.skip,
        take: filter.take,
        select: {
          id: true,
          name: true,
          city: true,
          status: true,
          referralCode: true,
          mobileVerifiedAt: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.rider.count({ where }),
    ]);

    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.adminId,
      action: 'admin.rider_search',
      targetType: 'rider_list',
      after: { filter: { q: !!filter.q, city: filter.city, status: filter.status }, total },
      requestId,
    });

    return paginate(rows, total, filter.page, filter.pageSize);
  }

  async detail(riderId: string, admin: AdminPrincipal, requestId?: string) {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) throw AppError.notFound('Rider not found');

    const [rides, earnings, entitlement, entitlements, consents, referrals, platformUsage] =
      await Promise.all([
        this.prisma.rideSession.count({ where: { riderId, status: 'completed' } }),
        this.prisma.earningsEntry.aggregate({ where: { riderId }, _sum: { amount: true }, _count: { _all: true } }),
        this.entitlement.status(riderId),
        this.prisma.entitlement.findMany({ where: { riderId }, orderBy: { createdAt: 'desc' }, take: 20 }),
        this.prisma.consentRecord.findMany({ where: { riderId }, orderBy: { acceptedAt: 'desc' }, take: 10 }),
        this.prisma.referral.findMany({ where: { referrerId: riderId }, take: 20 }),
        this.prisma.rideSession.groupBy({ by: ['platform'], where: { riderId }, _count: { _all: true } }),
      ]);

    // AUDIT: rider-level sensitive view.
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.adminId,
      action: 'admin.rider_view',
      targetType: 'rider',
      targetId: riderId,
      requestId,
    });

    return {
      riderId: rider.id,
      name: rider.name,
      city: rider.city,
      status: rider.status,
      referralCode: rider.referralCode,
      verification: {
        mobileVerified: !!rider.mobileVerifiedAt,
        emailVerified: !!rider.emailVerifiedAt,
        joinedAt: rider.createdAt,
      },
      entitlement,
      entitlementLedger: entitlements,
      rideCount: rides,
      platformUsage: platformUsage.map((p) => ({ platform: p.platform, rides: p._count._all })),
      earnings: {
        total: Number(earnings._sum.amount ?? 0),
        records: earnings._count._all,
      },
      consentVersions: consents.map((c) => ({
        termsVersion: c.termsVersion,
        privacyVersion: c.privacyVersion,
        acceptedAt: c.acceptedAt,
        categories: c.dataCategories,
      })),
      referralActivity: referrals.map((r) => ({ refereeId: r.refereeId, status: r.status })),
    };
  }

  async manageEntitlement(
    riderId: string,
    action: 'grant' | 'extend' | 'revoke' | 'freeze',
    hours: number,
    reason: string,
    admin: AdminPrincipal,
    requestId?: string,
  ) {
    if (!reason || reason.trim().length < 3) {
      throw AppError.forbidden('A reason is required for entitlement changes');
    }
    switch (action) {
      case 'grant':
        return this.entitlement.grant({
          riderId,
          source: 'admin_grant',
          hours,
          grantedBy: admin.adminId,
          reason,
          actorType: ActorType.admin,
          requestId,
        });
      case 'extend':
        return this.entitlement.extend(riderId, hours, { adminId: admin.adminId, reason, requestId });
      case 'revoke':
        await this.entitlement.revoke(riderId, { adminId: admin.adminId, reason, requestId });
        return { revoked: true };
      case 'freeze':
        await this.entitlement.freeze(riderId, { adminId: admin.adminId, reason, requestId });
        return { frozen: true };
    }
  }

  /** Support reset for OTP/app-lock issues (AD-012). */
  async supportReset(
    riderId: string,
    target: 'app_lock' | 'otp_state',
    admin: AdminPrincipal,
    requestId?: string,
  ) {
    if (target === 'app_lock') {
      await this.appLock.reset(riderId, {
        actorId: admin.adminId,
        actorType: ActorType.admin,
        requestId,
      });
      return { reset: 'app_lock' };
    }
    // Reset OTP failure state so the rider can retry.
    await this.prisma.otpChallenge.updateMany({
      where: { riderId, status: 'failed' },
      data: { status: 'expired' },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.adminId,
      action: 'admin.support_reset_otp',
      targetType: 'rider',
      targetId: riderId,
      requestId,
    });
    return { reset: 'otp_state' };
  }
}
