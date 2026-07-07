import { Injectable } from '@nestjs/common';
import { ActorType, ConsentPermissionStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { AuditService } from '../audit/audit.service';
import { AppError, ErrorCode } from '../../common/errors/app-error';
import { AcceptConsentDto } from './dto';

/**
 * Consent ledger (ADR 0003/0004). Records are append-only and immutable:
 * withdrawal is a new permission-state row, never an update/delete of history.
 * Restricted event ingestion checks `hasScope` before accepting data.
 */
@Injectable()
export class ConsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async accept(
    riderId: string,
    dto: AcceptConsentDto,
    ctx: { ip?: string; requestId?: string },
  ) {
    const consentVersion = `${dto.termsVersion}|${dto.privacyVersion}`;
    const scopes = dto.scopes ?? dto.dataCategories;

    const record = await this.prisma.$transaction(async (tx) => {
      const created = await tx.consentRecord.create({
        data: {
          riderId,
          termsVersion: dto.termsVersion,
          privacyVersion: dto.privacyVersion,
          dataCategories: dto.dataCategories,
          scopes,
          locale: dto.locale ?? 'en',
          deviceId: dto.deviceId ?? null,
          ipHash: ctx.ip ? this.crypto.hash(ctx.ip) : null,
        },
      });

      // Upsert per-category permission state (accepted).
      for (const category of dto.dataCategories) {
        await tx.consentPermissionState.upsert({
          where: { riderId_category: { riderId, category } },
          create: {
            riderId,
            consentVersion,
            category,
            status: ConsentPermissionStatus.accepted,
            acceptedAt: new Date(),
            sourceScreen: 'onboarding',
          },
          update: {
            consentVersion,
            status: ConsentPermissionStatus.accepted,
            acceptedAt: new Date(),
            withdrawnAt: null,
          },
        });
      }
      return created;
    });

    await this.audit.record({
      actorType: ActorType.rider,
      actorId: riderId,
      action: 'consent.accept',
      targetType: 'rider',
      targetId: riderId,
      after: { consentVersion, categories: dto.dataCategories },
      requestId: ctx.requestId,
    });

    return { consentId: record.id, acceptedAt: record.acceptedAt };
  }

  async status(riderId: string) {
    const [latest, perms] = await Promise.all([
      this.prisma.consentRecord.findFirst({
        where: { riderId },
        orderBy: { acceptedAt: 'desc' },
      }),
      this.prisma.consentPermissionState.findMany({ where: { riderId } }),
    ]);
    return {
      termsVersion: latest?.termsVersion ?? null,
      privacyVersion: latest?.privacyVersion ?? null,
      acceptedAt: latest?.acceptedAt ?? null,
      categories: perms.map((p) => ({
        category: p.category,
        status: p.status,
        acceptedAt: p.acceptedAt,
        withdrawnAt: p.withdrawnAt,
      })),
    };
  }

  /** Withdraw a single data category (immutable: writes withdrawal, keeps history). */
  async withdraw(riderId: string, category: string, ctx: { requestId?: string }) {
    await this.prisma.consentPermissionState.updateMany({
      where: { riderId, category },
      data: { status: ConsentPermissionStatus.withdrawn, withdrawnAt: new Date() },
    });
    await this.audit.record({
      actorType: ActorType.rider,
      actorId: riderId,
      action: 'consent.withdraw',
      targetType: 'rider',
      targetId: riderId,
      after: { category },
      requestId: ctx.requestId,
    });
  }

  /** True if the rider currently consents to a data category. */
  async hasScope(riderId: string, category: string): Promise<boolean> {
    const p = await this.prisma.consentPermissionState.findUnique({
      where: { riderId_category: { riderId, category } },
    });
    return !!p && p.status === ConsentPermissionStatus.accepted;
  }

  /** Guard: throw CONSENT_REQUIRED if the rider hasn't consented to a category. */
  async requireScope(riderId: string, category: string): Promise<void> {
    if (!(await this.hasScope(riderId, category))) {
      throw new AppError(
        ErrorCode.CONSENT_REQUIRED,
        `Consent required for "${category}"`,
        403,
        { category },
      );
    }
  }
}
