import { Injectable } from '@nestjs/common';
import {
  EarningsSource,
  LocationSource,
  Prisma,
  RideSessionStatus,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QueueService, Topic } from '../../infra/queue/queue.service';
import { EntitlementService } from '../entitlement/entitlement.service';
import { ReferralService } from '../referral/referral.service';
import { AppError, ErrorCode } from '../../common/errors/app-error';
import { EndRideDto, StartRideDto } from './dto';

/**
 * Ride session logging (Sprint 4, FRD RA-010/011, DC-002).
 * - Start/end are idempotent (unique idempotency keys) — duplicate end taps
 *   never double-count (FRD error-handling: "Duplicate ride end tap").
 * - Main ride logging requires active entitlement (ENT-002); security/privacy
 *   screens stay open even when expired (enforced elsewhere).
 * - First completed session triggers verified-referral activation (GR-005).
 */
@Injectable()
export class RideService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly entitlement: EntitlementService,
    private readonly referral: ReferralService,
  ) {}

  private async requireAccess(riderId: string) {
    const ent = await this.entitlement.status(riderId);
    if (ent.status === 'frozen') {
      throw new AppError(ErrorCode.ENTITLEMENT_FROZEN, 'Access is frozen pending review', 403);
    }
    if (!ent.active) {
      throw new AppError(ErrorCode.ENTITLEMENT_EXPIRED, 'Free access expired — unlock to continue', 403, {
        unlock: 'share_or_referral',
      });
    }
  }

  async start(riderId: string, dto: StartRideDto) {
    await this.requireAccess(riderId);

    // Idempotent create: same key returns the existing session.
    const existing = await this.prisma.rideSession.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (existing) return this.view(existing);

    const session = await this.prisma.rideSession.create({
      data: {
        riderId,
        platform: dto.platform,
        startAt: new Date(),
        startRegionId: dto.regionId ?? null,
        locationSource: dto.locationSource ?? LocationSource.unknown,
        status: RideSessionStatus.active,
        idempotencyKey: dto.idempotencyKey,
      },
    });

    if (dto.geohash) {
      await this.prisma.locationPing.create({
        data: {
          riderId,
          sessionId: session.id,
          geohash: dto.geohash,
          permissionState: dto.locationSource ?? LocationSource.unknown,
          capturedAt: new Date(),
        },
      });
    }

    return this.view(session);
  }

  async end(riderId: string, sessionId: string, dto: EndRideDto) {
    await this.requireAccess(riderId);

    // Duplicate end-tap protection via unique end idempotency key.
    const dupe = await this.prisma.rideSession.findUnique({
      where: { endIdempotencyKey: dto.idempotencyKey },
    });
    if (dupe) return this.view(dupe);

    const session = await this.prisma.rideSession.findFirst({
      where: { id: sessionId, riderId },
    });
    if (!session) throw AppError.notFound('Ride session not found');
    if (session.status === RideSessionStatus.completed) {
      return this.view(session); // already ended, no double count
    }

    const endAt = new Date();
    const completed = await this.prisma.rideSession.update({
      where: { id: session.id },
      data: {
        status: RideSessionStatus.completed,
        endAt,
        endRegionId: dto.regionId ?? session.startRegionId,
        endIdempotencyKey: dto.idempotencyKey,
      },
    });

    // Optional earnings captured at ride end.
    if (dto.earningsAmount !== undefined) {
      await this.prisma.earningsEntry.create({
        data: {
          sessionId: session.id,
          riderId,
          platform: session.platform,
          serviceDate: endAt,
          amount: new Prisma.Decimal(dto.earningsAmount),
          currency: 'INR',
          source: dto.earningsSource ?? EarningsSource.manual,
          regionId: dto.regionId ?? session.startRegionId,
        },
      });
    }

    const durationSeconds = Math.round((endAt.getTime() - session.startAt.getTime()) / 1000);
    this.queue.enqueue(Topic.RIDE_COMPLETED, {
      riderId,
      sessionId: session.id,
      durationSeconds,
    });

    // First completed session activates verified referral for the referrer (best-effort).
    const completedCount = await this.prisma.rideSession.count({
      where: { riderId, status: RideSessionStatus.completed },
    });
    if (completedCount === 1) {
      const device = await this.prisma.riderDevice.findFirst({
        where: { riderId },
        orderBy: { createdAt: 'desc' },
      });
      await this.referral
        .activate(riderId, { installId: device?.installId, deviceHash: device?.deviceHash })
        .catch(() => undefined);
    }

    return this.view(completed);
  }

  private view(s: {
    id: string;
    platform: string;
    status: string;
    startAt: Date;
    endAt: Date | null;
    locationSource: string;
  }) {
    return {
      sessionId: s.id,
      platform: s.platform,
      status: s.status,
      startAt: s.startAt,
      endAt: s.endAt,
      locationSource: s.locationSource,
      serverTime: new Date().toISOString(),
    };
  }
}
