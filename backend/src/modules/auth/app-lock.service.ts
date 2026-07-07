import { Injectable } from '@nestjs/common';
import { ActorType } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { AuditService } from '../audit/audit.service';
import { FraudService } from '../fraud/fraud.service';
import { AppError, ErrorCode } from '../../common/errors/app-error';
import { SetupAppLockDto } from './dto';

/**
 * App lock (Sprint 3, FRD RA-005/006, TRD §7.3). The PIN/pattern secret is
 * hashed server-side and never stored raw. 5 failed attempts → cooldown;
 * 10 → server risk flag. Recovery is via OTP reverification (handled by auth).
 *
 * Note: the primary app lock is enforced ON DEVICE (Keystore/BiometricPrompt).
 * This server mirror supports cross-device reset, lockout accounting, and audit.
 */
@Injectable()
export class AppLockService {
  private static readonly COOLDOWN_AFTER = 5;
  private static readonly RISK_FLAG_AFTER = 10;
  private static readonly COOLDOWN_MS = 60_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly fraud: FraudService,
  ) {}

  async setup(riderId: string, dto: SetupAppLockDto, ctx: { requestId?: string }) {
    await this.prisma.appLockConfig.upsert({
      where: { riderId },
      create: {
        riderId,
        method: dto.method,
        secretHash: this.crypto.hashSecret(dto.secret),
        biometricOptIn: !!dto.biometricOptIn,
      },
      update: {
        method: dto.method,
        secretHash: this.crypto.hashSecret(dto.secret),
        biometricOptIn: !!dto.biometricOptIn,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
    await this.audit.record({
      actorType: ActorType.rider,
      actorId: riderId,
      action: 'app_lock.setup',
      targetType: 'rider',
      targetId: riderId,
      after: { method: dto.method, biometric: !!dto.biometricOptIn },
      requestId: ctx.requestId,
    });
    return { configured: true };
  }

  async verify(riderId: string, secret: string, ctx: { requestId?: string }) {
    const cfg = await this.prisma.appLockConfig.findUnique({ where: { riderId } });
    if (!cfg) throw new AppError(ErrorCode.APP_LOCK_NOT_SET, 'App lock not configured', 400);

    if (cfg.lockedUntil && cfg.lockedUntil.getTime() > Date.now()) {
      throw new AppError(ErrorCode.APP_LOCK_LOCKED, 'Too many attempts, locked temporarily', 429, {
        retry_after_seconds: Math.ceil((cfg.lockedUntil.getTime() - Date.now()) / 1000),
      });
    }

    const ok = this.crypto.verifySecret(secret, cfg.secretHash);
    if (!ok) {
      const failed = cfg.failedAttempts + 1;
      const lockedUntil =
        failed >= AppLockService.COOLDOWN_AFTER
          ? new Date(Date.now() + AppLockService.COOLDOWN_MS)
          : null;
      await this.prisma.appLockConfig.update({
        where: { riderId },
        data: { failedAttempts: failed, lockedUntil },
      });
      await this.audit.record({
        actorType: ActorType.rider,
        actorId: riderId,
        action: 'app_lock.failed',
        targetType: 'rider',
        targetId: riderId,
        after: { failedAttempts: failed },
        requestId: ctx.requestId,
      });
      if (failed >= AppLockService.RISK_FLAG_AFTER) {
        await this.fraud.raise({
          riderId,
          signalType: 'otp_abuse',
          severity: 'high',
          evidence: { reason: 'app_lock_failures', failedAttempts: failed },
        });
      }
      throw new AppError(ErrorCode.APP_LOCK_INVALID, 'Incorrect app lock', 401, {
        attempts: failed,
      });
    }

    await this.prisma.appLockConfig.update({
      where: { riderId },
      data: { failedAttempts: 0, lockedUntil: null },
    });
    return { unlocked: true };
  }

  async isConfigured(riderId: string): Promise<boolean> {
    return (await this.prisma.appLockConfig.count({ where: { riderId } })) > 0;
  }

  /** Reset lock after OTP recovery — clears secret so rider re-configures. */
  async reset(riderId: string, ctx: { actorId?: string; actorType: ActorType; requestId?: string }) {
    await this.prisma.appLockConfig.deleteMany({ where: { riderId } });
    await this.audit.record({
      actorType: ctx.actorType,
      actorId: ctx.actorId ?? riderId,
      action: 'app_lock.reset',
      targetType: 'rider',
      targetId: riderId,
      requestId: ctx.requestId,
    });
    return { reset: true };
  }
}
