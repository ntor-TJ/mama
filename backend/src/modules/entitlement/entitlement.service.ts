import { Injectable } from '@nestjs/common';
import {
  ActorType,
  EntitlementSource,
  EntitlementStatus,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { QueueService, Topic } from '../../infra/queue/queue.service';
import { addHours } from '../../common/util/dates';

export interface EntitlementStatusView {
  active: boolean;
  status: 'active' | 'expired' | 'frozen' | 'none';
  activeUntil: Date | null;
  source: EntitlementSource | null;
  serverTime: string;
  pendingCredits: number;
}

/**
 * Entitlement is an append-only ledger, never a mutable boolean (ADR 0003).
 * Current access = the newest non-revoked, non-frozen row whose window covers now.
 */
@Injectable()
export class EntitlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly queue: QueueService,
  ) {}

  /** Append a grant row and return it. Used by signup, share challenge, referral, admin. */
  async grant(params: {
    riderId: string;
    source: EntitlementSource;
    hours: number;
    sourceEventId?: string | null;
    grantedBy?: string | null;
    reason?: string | null;
    actorType?: ActorType;
    requestId?: string | null;
  }) {
    const start = new Date();
    const end = addHours(start, params.hours);
    const row = await this.prisma.entitlement.create({
      data: {
        riderId: params.riderId,
        source: params.source,
        sourceEventId: params.sourceEventId ?? null,
        startAt: start,
        endAt: end,
        status: EntitlementStatus.active,
        grantedBy: params.grantedBy ?? null,
        reason: params.reason ?? null,
      },
    });
    await this.audit.record({
      actorType: params.actorType ?? ActorType.system,
      actorId: params.grantedBy ?? null,
      action: 'entitlement.grant',
      targetType: 'rider',
      targetId: params.riderId,
      after: { entitlementId: row.id, source: params.source, endAt: end.toISOString() },
      reason: params.reason,
      requestId: params.requestId,
    });
    this.queue.enqueue(Topic.ENTITLEMENT_CHANGED, { riderId: params.riderId, entitlementId: row.id });
    return row;
  }

  /** Evaluate current entitlement from the ledger. */
  async status(riderId: string): Promise<EntitlementStatusView> {
    const now = new Date();
    const rows = await this.prisma.entitlement.findMany({
      where: { riderId },
      orderBy: { endAt: 'desc' },
      take: 20,
    });

    const frozen = rows.find((r) => r.status === EntitlementStatus.frozen);
    const activeRow = rows.find(
      (r) =>
        r.status === EntitlementStatus.active &&
        r.startAt <= now &&
        r.endAt > now,
    );

    let status: EntitlementStatusView['status'] = 'none';
    if (frozen) status = 'frozen';
    else if (activeRow) status = 'active';
    else if (rows.length > 0) status = 'expired';

    return {
      active: !!activeRow && !frozen,
      status,
      activeUntil: activeRow?.endAt ?? null,
      source: activeRow?.source ?? null,
      serverTime: now.toISOString(),
      pendingCredits: 0,
    };
  }

  /** Extend the current/last entitlement by N hours (admin). */
  async extend(riderId: string, hours: number, actor: { adminId: string; reason: string; requestId?: string }) {
    const current = await this.status(riderId);
    const base = current.activeUntil && current.activeUntil > new Date() ? current.activeUntil : new Date();
    const row = await this.prisma.entitlement.create({
      data: {
        riderId,
        source: EntitlementSource.admin_grant,
        startAt: new Date(),
        endAt: addHours(base, hours),
        status: EntitlementStatus.active,
        grantedBy: actor.adminId,
        reason: actor.reason,
      },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: actor.adminId,
      action: 'entitlement.extend',
      targetType: 'rider',
      targetId: riderId,
      after: { entitlementId: row.id, endAt: row.endAt.toISOString() },
      reason: actor.reason,
      requestId: actor.requestId,
    });
    return row;
  }

  async revoke(riderId: string, actor: { adminId: string; reason: string; requestId?: string }) {
    await this.prisma.entitlement.updateMany({
      where: { riderId, status: EntitlementStatus.active },
      data: { status: EntitlementStatus.revoked },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: actor.adminId,
      action: 'entitlement.revoke',
      targetType: 'rider',
      targetId: riderId,
      reason: actor.reason,
      requestId: actor.requestId,
    });
  }

  /** Freeze pending review (fraud). Access is blocked while frozen. */
  async freeze(riderId: string, actor: { adminId: string; reason: string; requestId?: string }) {
    await this.prisma.entitlement.updateMany({
      where: { riderId, status: EntitlementStatus.active },
      data: { status: EntitlementStatus.frozen },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: actor.adminId,
      action: 'entitlement.freeze',
      targetType: 'rider',
      targetId: riderId,
      reason: actor.reason,
      requestId: actor.requestId,
    });
  }
}
