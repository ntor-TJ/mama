import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { ActorType } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { RedisService } from '../../infra/redis/redis.service';
import { RateLimitService } from '../../infra/redis/rate-limit.service';
import { AuditService } from '../audit/audit.service';
import { AppError } from '../../common/errors/app-error';

/**
 * Admin authentication (Sprint 6, FRD AD-001/002). Password (argon2) + MFA
 * (TOTP) → short-lived role-bearing JWT. Login failures are rate-limited and
 * audited (dev guideline: alert on repeated admin login failures).
 */
@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly crypto: CryptoService,
    private readonly redis: RedisService,
    private readonly rateLimit: RateLimitService,
    private readonly audit: AuditService,
  ) {}

  async login(email: string, password: string, ctx: { ip?: string; requestId?: string }) {
    await this.rateLimit.enforce(`admin:login:${email.toLowerCase()}`, 10, 300);
    const admin = await this.prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
    const ok = admin && admin.status === 'active' && (await argon2.verify(admin.passwordHash, password));
    if (!admin || !ok) {
      await this.audit.record({
        actorType: ActorType.admin,
        action: 'admin.login_failed',
        targetType: 'admin_user',
        targetId: admin?.id ?? null,
        ipHash: ctx.ip ? this.crypto.hash(ctx.ip) : null,
        requestId: ctx.requestId,
      });
      throw AppError.unauthorized('Invalid credentials');
    }

    if (admin.mfaEnabled) {
      // Issue a short-lived MFA challenge token; second step verifies TOTP.
      const challenge = `mfa_${randomBytes(24).toString('hex')}`;
      await this.redis.set(`admin:mfa:${challenge}`, admin.id, 300);
      return { mfaRequired: true, challengeToken: challenge };
    }
    return this.issueSession(admin.id, ctx);
  }

  async verifyOtp(challengeToken: string, code: string, ctx: { ip?: string; requestId?: string }) {
    const adminId = await this.redis.get(`admin:mfa:${challengeToken}`);
    if (!adminId) throw AppError.unauthorized('MFA challenge expired');
    const admin = await this.prisma.adminUser.findUnique({ where: { id: adminId } });
    if (!admin || !admin.mfaSecret) throw AppError.unauthorized('MFA not configured');

    const valid = authenticator.check(code, admin.mfaSecret);
    if (!valid) {
      await this.audit.record({
        actorType: ActorType.admin,
        actorId: admin.id,
        action: 'admin.mfa_failed',
        targetType: 'admin_user',
        targetId: admin.id,
        requestId: ctx.requestId,
      });
      throw AppError.unauthorized('Invalid MFA code');
    }
    await this.redis.del(`admin:mfa:${challengeToken}`);
    return this.issueSession(admin.id, ctx);
  }

  private async issueSession(adminId: string, ctx: { ip?: string; requestId?: string }) {
    const admin = await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { lastLoginAt: new Date() },
    });
    const accessToken = await this.jwt.signAsync(
      { sub: admin.id, email: admin.email, role: admin.role, typ: 'admin_access' },
      {
        secret: this.config.get<string>('jwt.adminSecret'),
        expiresIn: this.config.get<string>('jwt.adminAccessTtl'),
      },
    );
    const refreshToken = `art_${randomBytes(32).toString('hex')}`;
    await this.prisma.adminSession.create({
      data: {
        adminId: admin.id,
        refreshTokenHash: this.crypto.hash(refreshToken),
        expiresAt: new Date(Date.now() + 12 * 3600 * 1000),
      },
    });
    await this.audit.record({
      actorType: ActorType.admin,
      actorId: admin.id,
      action: 'admin.login',
      targetType: 'admin_user',
      targetId: admin.id,
      ipHash: ctx.ip ? this.crypto.hash(ctx.ip) : null,
      requestId: ctx.requestId,
    });
    return {
      accessToken,
      refreshToken,
      role: admin.role,
      email: admin.email,
      accessExpiresIn: this.config.get<string>('jwt.adminAccessTtl'),
    };
  }
}
