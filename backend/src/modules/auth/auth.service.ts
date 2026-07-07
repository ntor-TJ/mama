import { Injectable } from '@nestjs/common';
import { customAlphabet } from 'nanoid';
import {
  EntitlementSource,
  OtpChannel,
  OtpPurpose,
  RiderStatus,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { EntitlementService } from '../entitlement/entitlement.service';
import { ReferralService } from '../referral/referral.service';
import { AppError, ErrorCode } from '../../common/errors/app-error';
import { OtpService } from './otp.service';
import { TokenService, TokenPair } from './token.service';
import {
  RequestEmailOtpDto,
  RequestMobileOtpDto,
  VerifyEmailOtpDto,
  VerifyMobileOtpDto,
} from './dto';

const refCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 8);

interface HttpCtx {
  ip?: string;
  requestId?: string;
}

/**
 * Onboarding orchestration (Sprint 2). First-time verification requires BOTH
 * mobile and email OTP (AUTH-001). Tokens are only issued once both are verified;
 * a one-day signup entitlement is granted, and referral attribution is activated.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    private readonly entitlement: EntitlementService,
    private readonly referral: ReferralService,
  ) {}

  private deviceHash(installId: string): string {
    return this.crypto.hash(installId);
  }

  /** Find-or-create a pending rider keyed by mobile hash. */
  async requestMobileOtp(dto: RequestMobileOtpDto, ctx: HttpCtx) {
    const mobileHash = this.crypto.hash(dto.mobile);
    let rider = await this.prisma.rider.findUnique({ where: { mobileHash } });
    if (!rider) {
      rider = await this.prisma.rider.create({
        data: {
          mobileHash,
          mobileEncrypted: this.crypto.encrypt(dto.mobile),
          status: RiderStatus.pending,
        },
      });
    }
    await this.upsertDevice(rider.id, dto.installId);

    // Record referral attribution if a code came in with the install.
    if (dto.referralCode) {
      await this.referral.resolve(dto.referralCode, dto.installId).catch(() => undefined);
    }

    return this.otp.request(OtpChannel.mobile, dto.mobile, OtpPurpose.onboarding, {
      riderId: rider.id,
      deviceHash: this.deviceHash(dto.installId),
      ipHash: ctx.ip ? this.crypto.hash(ctx.ip) : null,
      requestId: ctx.requestId,
    });
  }

  async verifyMobileOtp(dto: VerifyMobileOtpDto, ctx: HttpCtx) {
    const mobileHash = this.crypto.hash(dto.mobile);
    const rider = await this.prisma.rider.findUnique({ where: { mobileHash } });
    if (!rider) throw AppError.notFound('Rider not found');

    await this.otp.verify(OtpChannel.mobile, dto.mobile, dto.code, {
      riderId: rider.id,
      requestId: ctx.requestId,
    });

    await this.prisma.rider.update({
      where: { id: rider.id },
      data: { mobileVerifiedAt: new Date() },
    });
    await this.upsertDevice(rider.id, dto.installId, dto.osVersion, dto.appVersion);

    return {
      riderId: rider.id,
      mobileVerified: true,
      emailVerified: !!rider.emailVerifiedAt,
      nextStep: rider.emailVerifiedAt ? 'app_lock' : 'email_otp',
    };
  }

  async requestEmailOtp(riderId: string, dto: RequestEmailOtpDto, ctx: HttpCtx) {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) throw AppError.notFound('Rider not found');
    if (!rider.mobileVerifiedAt) {
      throw new AppError(ErrorCode.MOBILE_NOT_VERIFIED, 'Verify mobile first', 400);
    }
    const emailHash = this.crypto.hash(dto.email);
    await this.prisma.rider.update({
      where: { id: riderId },
      data: { emailHash, emailEncrypted: this.crypto.encrypt(dto.email) },
    });
    return this.otp.request(OtpChannel.email, dto.email, OtpPurpose.onboarding, {
      riderId,
      ipHash: ctx.ip ? this.crypto.hash(ctx.ip) : null,
      requestId: ctx.requestId,
    });
  }

  /** Verify email OTP; if both channels verified, activate account + issue tokens. */
  async verifyEmailOtp(
    riderId: string,
    dto: VerifyEmailOtpDto,
    ctx: HttpCtx,
  ): Promise<{ tokens: TokenPair; riderId: string } | { emailVerified: true; nextStep: string }> {
    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider) throw AppError.notFound('Rider not found');

    await this.otp.verify(OtpChannel.email, dto.email, dto.code, {
      riderId,
      requestId: ctx.requestId,
    });
    await this.prisma.rider.update({
      where: { id: riderId },
      data: { emailVerifiedAt: new Date() },
    });

    if (!rider.mobileVerifiedAt) {
      throw new AppError(ErrorCode.MOBILE_NOT_VERIFIED, 'Verify mobile first', 400);
    }

    // Both verified → activate, assign referral code, grant signup entitlement.
    const activated = await this.prisma.rider.update({
      where: { id: riderId },
      data: {
        status: RiderStatus.active,
        referralCode: rider.referralCode ?? (await this.uniqueRefCode()),
      },
    });

    await this.entitlement.grant({
      riderId,
      source: EntitlementSource.signup_verified,
      hours: 24,
      reason: 'signup_verified',
      requestId: ctx.requestId,
    });

    // Verified-referral activation for the referrer (GR-005), best-effort.
    const device = await this.prisma.riderDevice.findFirst({
      where: { riderId },
      orderBy: { createdAt: 'desc' },
    });
    await this.referral
      .activate(riderId, {
        installId: device?.installId,
        deviceHash: device?.deviceHash,
        requestId: ctx.requestId,
      })
      .catch(() => undefined);

    const primaryDevice = device ?? (await this.prisma.riderDevice.findFirst({ where: { riderId } }));
    const tokens = await this.tokens.issue(riderId, primaryDevice?.id ?? 'unknown', true);
    return { tokens, riderId: activated.id };
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    return this.tokens.rotate(refreshToken);
  }

  async logout(riderId: string): Promise<void> {
    await this.tokens.revokeAll(riderId);
  }

  private async upsertDevice(
    riderId: string,
    installId: string,
    osVersion?: string,
    appVersion?: string,
  ) {
    const deviceHash = this.deviceHash(installId);
    await this.prisma.riderDevice.upsert({
      where: { riderId_installId: { riderId, installId } },
      create: { riderId, installId, deviceHash, osVersion, appVersion },
      update: { lastSeenAt: new Date(), osVersion, appVersion },
    });
  }

  private async uniqueRefCode(): Promise<string> {
    for (let i = 0; i < 5; i++) {
      const code = refCode();
      const exists = await this.prisma.rider.findUnique({ where: { referralCode: code } });
      if (!exists) return code;
    }
    return `${refCode()}${Date.now().toString(36).slice(-3).toUpperCase()}`;
  }
}
