import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ActorType, OtpChannel, OtpPurpose, OtpStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { AuditService } from '../audit/audit.service';
import { OtpService } from './otp.service';
import { AppError } from '../../common/errors/app-error';
import { isWeeklyDueNow, wednesdayDueAt, weekStart } from '../../common/util/dates';

/**
 * Weekly Wednesday re-verification (Sprint 3, FRD RA-007, AUTH-003..006).
 * due_at is computed server-side in the region timezone. If the rider misses
 * Wednesday, the due flag persists on the next app open (there's no completion
 * row for the current week). Completed with EITHER mobile or email OTP.
 */
@Injectable()
export class WeeklyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly otp: OtpService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  private tz(): string {
    return this.config.get<string>('defaultTimezone') ?? 'Asia/Kolkata';
  }

  /** Is weekly reverification currently due for this rider? */
  async status(riderId: string) {
    const now = new Date();
    const tz = this.tz();
    const wkStart = weekStart(now, tz);
    const dueAt = wednesdayDueAt(now, tz);

    const record = await this.prisma.weeklyVerification.findUnique({
      where: { riderId_weekStart: { riderId, weekStart: wkStart } },
    });

    const dueMomentPassed = isWeeklyDueNow(now, tz);
    const completedThisWeek = !!record?.completedAt;
    const due = dueMomentPassed && !completedThisWeek;

    // Lazily create the due record so admin monitoring can list it.
    if (due && !record) {
      await this.prisma.weeklyVerification.create({
        data: { riderId, weekStart: wkStart, dueAt, status: OtpStatus.pending },
      });
      await this.audit.record({
        actorType: ActorType.system,
        action: 'weekly.due',
        targetType: 'rider',
        targetId: riderId,
        after: { dueAt: dueAt.toISOString() },
      });
    }

    return {
      due,
      dueAt: dueAt.toISOString(),
      completedThisWeek,
      serverTime: now.toISOString(),
    };
  }

  /** Request an OTP for weekly reverification on the chosen channel. */
  async requestOtp(riderId: string, channel: OtpChannel, ctx: { requestId?: string }) {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) throw AppError.notFound('Rider not found');
    const target =
      channel === OtpChannel.mobile
        ? rider.mobileEncrypted && this.crypto.decrypt(rider.mobileEncrypted)
        : rider.emailEncrypted && this.crypto.decrypt(rider.emailEncrypted);
    if (!target) throw AppError.notFound(`No ${channel} on file`);
    return this.otp.request(channel, target, OtpPurpose.weekly_reverify, {
      riderId,
      requestId: ctx.requestId,
    });
  }

  /** Complete weekly reverification with a mobile or email OTP. */
  async verify(riderId: string, channel: OtpChannel, code: string, ctx: { requestId?: string }) {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) throw AppError.notFound('Rider not found');
    const target =
      channel === OtpChannel.mobile
        ? rider.mobileEncrypted && this.crypto.decrypt(rider.mobileEncrypted)
        : rider.emailEncrypted && this.crypto.decrypt(rider.emailEncrypted);
    if (!target) throw AppError.notFound(`No ${channel} on file`);

    await this.otp.verify(channel, target, code, { riderId, requestId: ctx.requestId });

    const now = new Date();
    const wkStart = weekStart(now, this.tz());
    await this.prisma.weeklyVerification.upsert({
      where: { riderId_weekStart: { riderId, weekStart: wkStart } },
      create: {
        riderId,
        weekStart: wkStart,
        dueAt: wednesdayDueAt(now, this.tz()),
        completedAt: now,
        channel,
        status: OtpStatus.verified,
      },
      update: { completedAt: now, channel, status: OtpStatus.verified },
    });

    await this.audit.record({
      actorType: ActorType.rider,
      actorId: riderId,
      action: 'weekly.completed',
      targetType: 'rider',
      targetId: riderId,
      after: { channel, weekStart: wkStart.toISOString().slice(0, 10) },
      requestId: ctx.requestId,
    });

    return { completed: true, serverTime: now.toISOString() };
  }
}
