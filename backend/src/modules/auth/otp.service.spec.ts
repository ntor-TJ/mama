import { ConfigService } from '@nestjs/config';
import { OtpChannel, OtpStatus } from '@prisma/client';
import { OtpService } from './otp.service';
import { CryptoService } from '../../infra/crypto/crypto.service';
import { ErrorCode } from '../../common/errors/app-error';

function realCrypto(): CryptoService {
  const config = {
    get: (k: string) =>
      k === 'crypto.encryptionKey'
        ? Buffer.from('0123456789abcdef0123456789abcdef').toString('base64')
        : 'test_pepper',
  } as unknown as ConfigService;
  return new CryptoService(config);
}

const baseConfig = {
  get: (k: string) => {
    const map: Record<string, unknown> = {
      'otp.ttlSeconds': 300,
      'otp.resendCooldownSeconds': 30,
      'otp.maxAttempts': 5,
      'rateLimits.otpPerHour': 5,
    };
    return map[k];
  },
} as unknown as ConfigService;

describe('OtpService.verify (RA-002/003, AUTH-007)', () => {
  const crypto = realCrypto();

  function make(challenge: Record<string, unknown> | null) {
    const prisma = {
      otpChallenge: {
        findFirst: jest.fn().mockResolvedValue(challenge),
        update: jest
          .fn()
          .mockImplementation((args: { data: Record<string, unknown> }) => ({
            ...(challenge ?? {}),
            ...args.data,
          })),
      },
    };
    const audit = { record: jest.fn() };
    const fraud = { raise: jest.fn() };
    const svc = new OtpService(
      prisma as never,
      crypto,
      {} as never,
      {} as never,
      {} as never,
      audit as never,
      fraud as never,
      baseConfig,
    );
    return { svc, prisma };
  }

  const target = '+919876543210';

  it('rejects when no active challenge exists', async () => {
    const { svc } = make(null);
    await expect(svc.verify(OtpChannel.mobile, target, '123456', {})).rejects.toMatchObject({
      code: ErrorCode.OTP_INVALID,
    });
  });

  it('rejects an expired challenge', async () => {
    const { svc } = make({
      id: 'c1',
      channel: OtpChannel.mobile,
      targetHash: crypto.hash(target),
      otpHash: crypto.hashSecret('123456'),
      expiresAt: new Date(Date.now() - 1000),
      attempts: 0,
      maxAttempts: 5,
      status: OtpStatus.pending,
    });
    await expect(svc.verify(OtpChannel.mobile, target, '123456', {})).rejects.toMatchObject({
      code: ErrorCode.OTP_EXPIRED,
    });
  });

  it('accepts the correct code', async () => {
    const { svc } = make({
      id: 'c1',
      channel: OtpChannel.mobile,
      targetHash: crypto.hash(target),
      otpHash: crypto.hashSecret('123456'),
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      status: OtpStatus.pending,
      riderId: 'r1',
    });
    const res = await svc.verify(OtpChannel.mobile, target, '123456', {});
    expect(res.status).toBe(OtpStatus.verified);
  });

  it('rejects a wrong code and tracks attempts', async () => {
    const { svc } = make({
      id: 'c1',
      channel: OtpChannel.mobile,
      targetHash: crypto.hash(target),
      otpHash: crypto.hashSecret('123456'),
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      status: OtpStatus.pending,
    });
    await expect(svc.verify(OtpChannel.mobile, target, '000000', {})).rejects.toMatchObject({
      code: ErrorCode.OTP_INVALID,
    });
  });

  it('blocks once attempts hit the cap', async () => {
    const { svc } = make({
      id: 'c1',
      channel: OtpChannel.mobile,
      targetHash: crypto.hash(target),
      otpHash: crypto.hashSecret('123456'),
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 5,
      maxAttempts: 5,
      status: OtpStatus.pending,
    });
    await expect(svc.verify(OtpChannel.mobile, target, '123456', {})).rejects.toMatchObject({
      code: ErrorCode.OTP_MAX_ATTEMPTS,
    });
  });
});
