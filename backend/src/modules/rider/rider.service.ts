import { Injectable } from '@nestjs/common';
import { ActorType, DeletionStatus, RiderStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { EntitlementService } from '../entitlement/entitlement.service';
import { AuditService } from '../audit/audit.service';
import { AppError } from '../../common/errors/app-error';

interface UpdateProfile {
  name?: string;
  city?: string;
  vehicleType?: string;
  locale?: string;
}

/**
 * Rider profile & account controls (FRD RA-008 home summary, RA-021 deletion).
 * The rider-facing surface exposes only ride count + access status + settings —
 * never admin-grade analytics (business rule §15).
 */
@Injectable()
export class RiderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlement: EntitlementService,
    private readonly audit: AuditService,
  ) {}

  /** Rider "home" model: minimal by design. */
  async me(riderId: string) {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) throw AppError.notFound('Rider not found');

    const [rideCount, entitlement, challenge] = await Promise.all([
      this.prisma.rideSession.count({
        where: { riderId, status: 'completed' },
      }),
      this.entitlement.status(riderId),
      this.prisma.shareChallenge.findFirst({
        where: { riderId, status: 'in_progress' },
      }),
    ]);

    return {
      riderId: rider.id,
      name: rider.name,
      city: rider.city,
      status: rider.status,
      locale: rider.locale,
      mobileVerified: !!rider.mobileVerifiedAt,
      emailVerified: !!rider.emailVerifiedAt,
      referralCode: rider.referralCode,
      // rider-facing metrics only
      rideCount,
      access: {
        active: entitlement.active,
        status: entitlement.status,
        activeUntil: entitlement.activeUntil,
      },
      shareProgress: challenge
        ? { valid: challenge.validShareCount, required: challenge.requiredShareCount }
        : { valid: 0, required: 5 },
      serverTime: new Date().toISOString(),
    };
  }

  async update(riderId: string, dto: UpdateProfile) {
    const rider = await this.prisma.rider.update({
      where: { id: riderId },
      data: {
        name: dto.name,
        city: dto.city,
        vehicleType: dto.vehicleType,
        locale: dto.locale,
      },
    });
    return { riderId: rider.id, updated: true };
  }

  /** Account deletion request (RA-021). Always available even if entitlement expired. */
  async requestDeletion(riderId: string, ctx: { requestId?: string }) {
    const existing = await this.prisma.deletionRequest.findFirst({
      where: { riderId, status: { in: [DeletionStatus.requested, DeletionStatus.in_progress] } },
    });
    if (existing) return { ticketId: existing.id, status: existing.status };

    const ticket = await this.prisma.deletionRequest.create({
      data: { riderId, status: DeletionStatus.requested },
    });
    await this.prisma.rider.update({
      where: { id: riderId },
      data: { status: RiderStatus.deletion_requested },
    });
    await this.audit.record({
      actorType: ActorType.rider,
      actorId: riderId,
      action: 'account.deletion_request',
      targetType: 'rider',
      targetId: riderId,
      requestId: ctx.requestId,
    });
    return {
      ticketId: ticket.id,
      status: ticket.status,
      note: 'Some records are retained where legally required; identity data will be anonymized.',
    };
  }
}
