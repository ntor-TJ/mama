import { Injectable, Logger } from '@nestjs/common';
import { ActorType, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface AuditEntry {
  actorId?: string | null;
  actorType: ActorType;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  reason?: string | null;
  ipHash?: string | null;
  requestId?: string | null;
}

/**
 * Append-only audit log (ADR 0003). Every sensitive admin action and
 * rider-level view must call this. Writes are best-effort-durable: a failure
 * to write audit is logged loudly but must not silently pass — callers that
 * require the audit (admin mutations) await it.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        actorType: entry.actorType,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        beforeJson: entry.before ?? Prisma.JsonNull,
        afterJson: entry.after ?? Prisma.JsonNull,
        reason: entry.reason ?? null,
        ipHash: entry.ipHash ?? null,
        requestId: entry.requestId ?? null,
      },
    });
  }
}
