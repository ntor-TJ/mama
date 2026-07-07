import { Injectable } from '@nestjs/common';
import { Platform, Prisma, RideSessionStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface AnalyticsFilter {
  from?: Date;
  to?: Date;
  platform?: Platform;
  city?: string;
  riderId?: string;
}

/**
 * Admin operational intelligence (Sprint 7, FRD AD-003..010, §19.6).
 * MVP reads from transactional tables with PostgreSQL aggregation; the same
 * queries back materialized views (prisma/sql) once volume grows (TRD §9.2).
 * All numbers are consistent across cards/charts/exports because they share
 * these builders. Rider-level PII is never exposed here (pseudonymized IDs only).
 */
@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private dateWhere(f: AnalyticsFilter): Prisma.RideSessionWhereInput {
    const where: Prisma.RideSessionWhereInput = { status: RideSessionStatus.completed };
    if (f.from || f.to) where.startAt = { gte: f.from, lte: f.to };
    if (f.platform) where.platform = f.platform;
    if (f.riderId) where.riderId = f.riderId;
    return where;
  }

  async overview(f: AnalyticsFilter) {
    const rideWhere = this.dateWhere(f);
    const earnWhere: Prisma.EarningsEntryWhereInput = {};
    if (f.from || f.to) earnWhere.serviceDate = { gte: f.from, lte: f.to };
    if (f.platform) earnWhere.platform = f.platform;

    const since30 = new Date(Date.now() - 30 * 24 * 3600 * 1000);

    const [totalRiders, activeRiders, rides, earnings, platformMix, referralUnlocks, otpIssues] =
      await Promise.all([
        this.prisma.rider.count(),
        this.prisma.rider.count({ where: { status: 'active', updatedAt: { gte: since30 } } }),
        this.prisma.rideSession.count({ where: rideWhere }),
        this.prisma.earningsEntry.aggregate({ where: earnWhere, _sum: { amount: true } }),
        this.prisma.rideSession.groupBy({
          by: ['platform'],
          where: rideWhere,
          _count: { _all: true },
        }),
        this.prisma.entitlement.count({
          where: { source: { in: ['share_challenge', 'verified_referral'] } },
        }),
        this.prisma.otpChallenge.count({ where: { status: 'failed' } }),
      ]);

    const top = [...platformMix].sort((a, b) => b._count._all - a._count._all)[0];

    return {
      totalRiders,
      activeRiders,
      completedRides: rides,
      totalEarnings: Number(earnings._sum.amount ?? 0),
      topPlatform: top?.platform ?? null,
      platformMix: platformMix.map((p) => ({ platform: p.platform, rides: p._count._all })),
      referralUnlocks,
      otpIssues,
      freshnessAt: new Date().toISOString(),
    };
  }

  async platform(f: AnalyticsFilter) {
    const rideWhere = this.dateWhere(f);
    const [rides, earnings] = await Promise.all([
      this.prisma.rideSession.groupBy({
        by: ['platform'],
        where: rideWhere,
        _count: { _all: true },
      }),
      this.prisma.earningsEntry.groupBy({
        by: ['platform'],
        where: f.from || f.to ? { serviceDate: { gte: f.from, lte: f.to } } : {},
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);
    const earnMap = new Map(earnings.map((e) => [e.platform, e]));
    return Object.values(Platform).map((p) => {
      const r = rides.find((x) => x.platform === p);
      const e = earnMap.get(p);
      const rideCount = r?._count._all ?? 0;
      const total = Number(e?._sum.amount ?? 0);
      return {
        platform: p,
        rides: rideCount,
        earnings: total,
        avgEarningPerRide: rideCount > 0 ? Number((total / rideCount).toFixed(2)) : 0,
      };
    });
  }

  async region(_f: AnalyticsFilter) {
    // Region rollup via raw SQL joining sessions→regions (coarse city/zone).
    const rows = await this.prisma.$queryRaw<
      { city: string | null; zone: string | null; rides: bigint; riders: bigint }[]
    >`
      SELECT r.city, r.zone,
             COUNT(rs.id) AS rides,
             COUNT(DISTINCT rs.rider_id) AS riders
      FROM ride_sessions rs
      LEFT JOIN regions r ON r.id = rs.start_region_id
      WHERE rs.status = 'completed'
      GROUP BY r.city, r.zone
      ORDER BY rides DESC
      LIMIT 200`;
    return rows.map((row) => ({
      city: row.city,
      zone: row.zone,
      rides: Number(row.rides),
      riders: Number(row.riders),
    }));
  }

  async earnings(f: AnalyticsFilter) {
    const where: Prisma.EarningsEntryWhereInput = {};
    if (f.from || f.to) where.serviceDate = { gte: f.from, lte: f.to };
    if (f.platform) where.platform = f.platform;
    const [bySource, agg] = await Promise.all([
      this.prisma.earningsEntry.groupBy({
        by: ['source'],
        where,
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.earningsEntry.aggregate({
        where,
        _sum: { amount: true },
        _avg: { amount: true },
        _count: { _all: true },
      }),
    ]);
    return {
      total: Number(agg._sum.amount ?? 0),
      avgPerEntry: Number(agg._avg.amount ?? 0),
      entries: agg._count._all,
      bySource: bySource.map((s) => ({
        source: s.source,
        total: Number(s._sum.amount ?? 0),
        count: s._count._all,
      })),
    };
  }

  async referralFunnel(_f: AnalyticsFilter) {
    const [shares, validShares, attributions, activated, credits] = await Promise.all([
      this.prisma.shareIntentEvent.count(),
      this.prisma.shareIntentEvent.count({ where: { validFlag: true } }),
      this.prisma.referralAttribution.count(),
      this.prisma.referralAttribution.count({ where: { status: 'activated' } }),
      this.prisma.entitlement.count({
        where: { source: { in: ['share_challenge', 'verified_referral'] } },
      }),
    ]);
    const leaderboard = await this.prisma.referral.groupBy({
      by: ['referrerId'],
      where: { status: 'verified_active' },
      _count: { _all: true },
      orderBy: { _count: { referrerId: 'desc' } },
      take: 10,
    });
    return {
      shareAttempts: shares,
      validShares,
      installs: attributions,
      activations: activated,
      creditsGranted: credits,
      leaderboard: leaderboard.map((l) => ({
        riderId: l.referrerId,
        verifiedReferrals: l._count._all,
      })),
    };
  }

  async dataQuality() {
    const [missingRegion, flags, deadLetters] = await Promise.all([
      this.prisma.rideSession.count({ where: { startRegionId: null } }),
      this.prisma.dataQualityFlag.groupBy({ by: ['flag'], _count: { _all: true } }),
      this.prisma.eventDeadLetter.count(),
    ]);
    return {
      ridesMissingRegion: missingRegion,
      deadLetterEvents: deadLetters,
      flags: flags.map((x) => ({ flag: x.flag, count: x._count._all })),
    };
  }
}
