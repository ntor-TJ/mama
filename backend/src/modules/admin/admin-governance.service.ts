import { Injectable } from '@nestjs/common';
import {
  ActorType,
  AdminRole,
  DeletionStatus,
  ExportStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QueueService } from '../../infra/queue/queue.service';
import { AuditService } from '../audit/audit.service';
import { ConfigStoreService } from '../config-store/config-store.service';
import { AdminPrincipal, ROLE_RANK } from '../../common/auth/principal';
import { AppError } from '../../common/errors/app-error';
import { paginate } from '../../common/dto/pagination.dto';

/**
 * Governance workflows (Sprint 8, FRD AD-013/015/016/017).
 * Exports are async jobs, role-gated, and watermarked (admin id, timestamp,
 * filters, row count). Config changes are versioned + audited. Audit search is
 * Super-Admin only.
 */
@Injectable()
export class AdminGovernanceService {
  /** Which role may export which report (AD-002/015, RBAC §14.1). */
  private static readonly EXPORT_MIN_ROLE: Record<string, AdminRole> = {
    riders: AdminRole.ops_admin,
    earnings: AdminRole.ops_admin,
    referral_funnel: AdminRole.growth_admin,
    consent: AdminRole.ops_admin,
    audit: AdminRole.super_admin,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService,
    private readonly audit: AuditService,
    private readonly configStore: ConfigStoreService,
  ) {}

  // ── Consent dashboard (AD-013) ──
  async consentDashboard() {
    const [byVersion, permissionStates, deletionRequests, exportCount] = await Promise.all([
      this.prisma.consentRecord.groupBy({
        by: ['termsVersion', 'privacyVersion'],
        _count: { _all: true },
      }),
      this.prisma.consentPermissionState.groupBy({
        by: ['category', 'status'],
        _count: { _all: true },
      }),
      this.prisma.deletionRequest.count({ where: { status: DeletionStatus.requested } }),
      this.prisma.exportJob.count(),
    ]);
    return {
      consentVersions: byVersion.map((v) => ({
        termsVersion: v.termsVersion,
        privacyVersion: v.privacyVersion,
        accepted: v._count._all,
      })),
      permissionAdoption: permissionStates.map((p) => ({
        category: p.category,
        status: p.status,
        count: p._count._all,
      })),
      pendingDeletionRequests: deletionRequests,
      totalExports: exportCount,
    };
  }

  // ── Deletion requests (AD-013, RA-021) ──
  async deletionRequests(status: DeletionStatus | undefined, skip: number, take: number, page: number, pageSize: number) {
    const where: Prisma.DeletionRequestWhereInput = status ? { status } : {};
    const [items, total] = await Promise.all([
      this.prisma.deletionRequest.findMany({ where, orderBy: { requestedAt: 'desc' }, skip, take }),
      this.prisma.deletionRequest.count({ where }),
    ]);
    return paginate(items, total, page, pageSize);
  }

  async resolveDeletion(
    id: string,
    status: DeletionStatus,
    admin: AdminPrincipal,
    requestId?: string,
  ) {
    const before = await this.prisma.deletionRequest.findUnique({ where: { id } });
    if (!before) throw AppError.notFound('Deletion request not found');
    const updated = await this.prisma.deletionRequest.update({
      where: { id },
      data: { status, resolvedAt: status === DeletionStatus.completed ? new Date() : null },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.adminId,
      action: 'admin.deletion_resolve',
      targetType: 'deletion_request',
      targetId: id,
      before: { status: before.status },
      after: { status },
      requestId,
    });
    return updated;
  }

  // ── Exports (AD-015): async job, role-gated, watermarked ──
  async createExport(
    report: string,
    filters: Record<string, unknown>,
    reason: string,
    admin: AdminPrincipal,
    requestId?: string,
  ) {
    const minRole = AdminGovernanceService.EXPORT_MIN_ROLE[report];
    if (!minRole) throw AppError.notFound(`Unknown report "${report}"`);
    if (ROLE_RANK[admin.role] < ROLE_RANK[minRole]) {
      throw AppError.forbidden('Your role cannot export this report', { report, minRole });
    }

    const watermark = {
      adminId: admin.adminId,
      email: admin.email,
      requestedAt: new Date().toISOString(),
      filters,
      purpose: reason,
    };
    const job = await this.prisma.exportJob.create({
      data: {
        adminId: admin.adminId,
        report,
        filtersJson: filters as Prisma.InputJsonValue,
        status: ExportStatus.pending,
        watermarkJson: watermark as Prisma.InputJsonValue,
        reason,
      },
    });

    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.adminId,
      action: 'admin.export_request',
      targetType: 'export_job',
      targetId: job.id,
      after: { report, filters } as unknown as Prisma.InputJsonValue,
      reason,
      requestId,
    });

    // Process async (MVP: compute row count + mark ready; file to object storage later).
    this.queue.enqueue('export.process', { jobId: job.id });
    void this.processExport(job.id);

    return { jobId: job.id, status: job.status };
  }

  async getExport(id: string) {
    const job = await this.prisma.exportJob.findUnique({ where: { id } });
    if (!job) throw AppError.notFound('Export not found');
    return job;
  }

  private async processExport(jobId: string) {
    try {
      const job = await this.prisma.exportJob.update({
        where: { id: jobId },
        data: { status: ExportStatus.processing },
      });
      const rowCount = await this.countForReport(job.report, job.filtersJson);
      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: {
          status: ExportStatus.ready,
          rowCount,
          fileKey: `exports/${job.report}/${jobId}.csv`,
          completedAt: new Date(),
        },
      });
    } catch {
      await this.prisma.exportJob.update({
        where: { id: jobId },
        data: { status: ExportStatus.failed },
      });
    }
  }

  private async countForReport(report: string, _filters: Prisma.JsonValue): Promise<number> {
    switch (report) {
      case 'riders':
        return this.prisma.rider.count();
      case 'earnings':
        return this.prisma.earningsEntry.count();
      case 'referral_funnel':
        return this.prisma.referralAttribution.count();
      case 'consent':
        return this.prisma.consentRecord.count();
      case 'audit':
        return this.prisma.auditLog.count();
      default:
        return 0;
    }
  }

  // ── Audit log search (AD-016, Super Admin) ──
  async searchAudit(
    filter: { actorId?: string; action?: string; targetId?: string; from?: Date; to?: Date },
    skip: number,
    take: number,
    page: number,
    pageSize: number,
  ) {
    const where: Prisma.AuditLogWhereInput = {};
    if (filter.actorId) where.actorId = filter.actorId;
    if (filter.action) where.action = { contains: filter.action };
    if (filter.targetId) where.targetId = filter.targetId;
    if (filter.from || filter.to) where.createdAt = { gte: filter.from, lte: filter.to };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginate(items, total, page, pageSize);
  }

  // ── Configuration (AD-017): versioned + audited ──
  async getConfig() {
    return this.configStore.get();
  }

  async updateConfig(key: string, rawValue: Record<string, unknown>, admin: AdminPrincipal, requestId?: string) {
    const value = rawValue as unknown as Prisma.InputJsonValue;
    const existing = await this.prisma.appConfig.findUnique({ where: { key } });
    const version = (existing?.version ?? 0) + 1;
    const updated = await this.prisma.appConfig.upsert({
      where: { key },
      create: { key, valueJson: value, version, updatedBy: admin.adminId },
      update: { valueJson: value, version, updatedBy: admin.adminId },
    });
    await this.prisma.configHistory.create({
      data: {
        key,
        oldValueJson: existing?.valueJson ?? Prisma.JsonNull,
        newValueJson: value,
        version,
        changedBy: admin.adminId,
      },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.adminId,
      action: 'admin.config_update',
      targetType: 'app_config',
      targetId: key,
      before: existing?.valueJson as Prisma.InputJsonValue,
      after: value,
      requestId,
    });
    await this.configStore.refresh();
    return { key, version: updated.version };
  }
}
