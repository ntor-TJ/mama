import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { AppError } from '../../common/errors/app-error';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: string;
}

/**
 * Rider token issuance with refresh-token rotation (dev guideline: short-lived
 * access + rotating refresh). Refresh tokens are stored only as hashes.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async issue(riderId: string, deviceId: string, fullyVerified: boolean): Promise<TokenPair> {
    const accessTtl = this.config.get<string>('jwt.accessTtl')!;
    const accessToken = await this.jwt.signAsync(
      { sub: riderId, did: deviceId, fv: fullyVerified, typ: 'rider_access' },
      { secret: this.config.get<string>('jwt.accessSecret'), expiresIn: accessTtl },
    );

    const refreshToken = `rt_${randomBytes(32).toString('hex')}`;
    const refreshTtlDays = 30;
    await this.prisma.authSession.create({
      data: {
        riderId,
        deviceId,
        refreshTokenHash: this.crypto.hash(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtlDays * 24 * 3600 * 1000),
      },
    });

    return { accessToken, refreshToken, accessExpiresIn: accessTtl };
  }

  /** Rotate: validate old refresh, revoke it, issue a fresh pair. */
  async rotate(refreshToken: string): Promise<TokenPair> {
    const hash = this.crypto.hash(refreshToken);
    const session = await this.prisma.authSession.findUnique({
      where: { refreshTokenHash: hash },
    });
    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw AppError.unauthorized('Invalid or expired refresh token');
    }
    await this.prisma.authSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return this.issue(session.riderId, session.deviceId, true);
  }

  async revokeAll(riderId: string): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { riderId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
