import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  ActorType,
  FraudReviewStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { AuditService } from '../audit/audit.service';
import { QueueService, Topic } from '../../infra/queue/queue.service';

export type FraudSignalType =
  | 'duplicate_device'
  | 'referral_ring'
  | 'self_referral'
  | 'otp_abuse'
  | 'impossible_ride_count'
  | 'impossible_location_time'
  | 'abnormal_share_behavior'
  | 'fake_earnings';

/**
 * Fraud + data-quality queue (Sprint 9, TRD §12, FRD §19.5).
 * Detection runs asynchronously off queue topics so rider APIs stay fast.
 * Admin review outcomes: false_positive, restrict_account, hold_credit, release_credit.
 */
@Injectable()
export class FraudService implements OnModuleInit {
  private readonly logger = new Logger(FraudService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly queue: QueueService,
  ) {}

  onModuleInit() {
    this.queue.subscribe(Topic.RIDE_COMPLETED, (p) => this.onRideCompleted(p));
    this.queue.subscribe(Topic.SHARE_INTENT, (p) => this.onShareIntent(p));
  }

  async raise(params: {
    riderId?: string | null;
    signalType: FraudSignalType;
    severity?: 'low' | 'medium' | 'high';
    evidence?: Record<string, unknown>;
  }) {
    const evidenceJson = params.evidence ?? {};
    const signal = await this.prisma.fraudSignal.create({
      data: {
        riderId: params.riderId ?? null,
        signalType: params.signalType,
        severity: params.severity ?? 'medium',
        evidenceHash: this.crypto.hash(JSON.stringify(evidenceJson)),
        evidenceJson: evidenceJson as Prisma.InputJsonValue,
        reviewStatus: FraudReviewStatus.open,
      },
    });
    this.logger.warn(`Fraud signal raised: ${params.signalType} (${signal.id})`);
    return signal;
  }

  async flagDataQuality(params: {
    riderId?: string | null;
    subjectType: string;
    subjectId?: string | null;
    flag: string;
    details?: Record<string, unknown>;
  }) {
    return this.prisma.dataQualityFlag.create({
      data: {
        riderId: params.riderId ?? null,
        subjectType: params.subjectType,
        subjectId: params.subjectId ?? null,
        flag: params.flag,
        detailsJson: (params.details ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async list(filter: { status?: FraudReviewStatus; severity?: string; skip: number; take: number }) {
    const where: Prisma.FraudSignalWhereInput = {};
    if (filter.status) where.reviewStatus = filter.status;
    if (filter.severity) where.severity = filter.severity;
    const [items, total] = await Promise.all([
      this.prisma.fraudSignal.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.fraudSignal.count({ where }),
    ]);
    return { items, total };
  }

  async review(
    id: string,
    outcome: FraudReviewStatus,
    actor: { adminId: string; requestId?: string },
  ) {
    const before = await this.prisma.fraudSignal.findUnique({ where: { id } });
    const updated = await this.prisma.fraudSignal.update({
      where: { id },
      data: {
        reviewStatus: outcome,
        reviewedBy: actor.adminId,
        reviewedAt: new Date(),
      },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: actor.adminId,
      action: 'fraud.review',
      targetType: 'fraud_signal',
      targetId: id,
      before: { status: before?.reviewStatus },
      after: { status: outcome },
      requestId: actor.requestId,
    });
    return updated;
  }

  // ── async detectors ──

  private async onRideCompleted(payload: unknown) {
    const p = payload as { riderId: string; sessionId: string; durationSeconds?: number };
    // Impossible ride: a completed session shorter than 20s is suspicious.
    if (p.durationSeconds !== undefined && p.durationSeconds < 20) {
      await this.raise({
        riderId: p.riderId,
        signalType: 'impossible_ride_count',
        severity: 'low',
        evidence: { sessionId: p.sessionId, durationSeconds: p.durationSeconds },
      });
    }
    // Excessive completions in the last hour.
    const oneHourAgo = new Date(Date.now() - 3600_000);
    const count = await this.prisma.rideSession.count({
      where: { riderId: p.riderId, endAt: { gte: oneHourAgo } },
    });
    if (count > 40) {
      await this.raise({
        riderId: p.riderId,
        signalType: 'impossible_ride_count',
        severity: 'high',
        evidence: { lastHourCompletions: count },
      });
    }
  }

  private async onShareIntent(payload: unknown) {
    const p = payload as { riderId: string };
    const fiveMinAgo = new Date(Date.now() - 300_000);
    const recent = await this.prisma.shareIntentEvent.count({
      where: { riderId: p.riderId, occurredAt: { gte: fiveMinAgo } },
    });
    if (recent > 15) {
      await this.raise({
        riderId: p.riderId,
        signalType: 'abnormal_share_behavior',
        severity: 'medium',
        evidence: { sharesLast5Min: recent },
      });
    }
  }
}
